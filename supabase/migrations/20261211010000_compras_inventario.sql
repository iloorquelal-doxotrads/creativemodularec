-- =====================================================================
-- CreativeModularEC · Migración 0011 · Proveedores, compras e inventario
-- (Fase 3, primera parte)
-- ---------------------------------------------------------------------
-- Crea:
--   * suppliers: proveedores (Novocentro Zurita y los demás). También
--     servicios externos y transportistas (tipo). No se borran: se archivan.
--   * materials.supplier_id: proveedor habitual de cada material.
--     materials.min_stock: cantidad mínima en bodega (aviso "por reponer").
--   * purchases + purchase_items: compras de material.
--       pedida  → alguien anota lo que hace falta (lista de compras)
--       aprobada → un dueño la aprueba
--       recibida → se compró y llegó. Al recibir se puede registrar el
--                  gasto en Finanzas y/o guardar el material en bodega,
--                  todo de una vez (función receive_purchase).
--       rechazada / anulada → con motivo.
--   * inventory_movements: LIBRO de bodega (entradas por compra, sobrantes
--     que vuelven de un proyecto, salidas para un proyecto y ajustes por
--     conteo). Nunca se edita ni se borra: un error se corrige con un ajuste.
--   * Vista inventory_stock: cuánto hay de cada material.
--
-- Permisos: los dueños (Dueña y Kitim). Luisao no ve compras ni montos;
-- él avisa "me falta material" desde su tarea, como hasta ahora.
-- Solo agrega objetos nuevos y columnas nuevas (no borra nada).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Proveedores
-- ---------------------------------------------------------------------
create table if not exists public.suppliers (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) between 2 and 150),
  kind          text not null default 'materiales' check (kind in
                  ('materiales', 'herrajes', 'servicio', 'transporte', 'otro')),
  contact_name  text check (contact_name is null or length(contact_name) <= 120),
  phone         text check (phone is null or length(phone) <= 40),
  whatsapp      text check (whatsapp is null or length(whatsapp) <= 40),
  email         text check (email is null or length(email) <= 150),
  address       text check (address is null or length(address) <= 300),
  city          text check (city is null or length(city) <= 80),
  ruc           text check (ruc is null or length(ruc) <= 20),
  payment_terms text check (payment_terms is null or length(payment_terms) <= 500),
  notes         text check (notes is null or length(notes) <= 2000),
  archived_at   timestamptz,
  created_by    uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.suppliers is 'Proveedores de materiales, servicios externos y transporte. No se borran: se archivan.';
alter table public.suppliers enable row level security;
create unique index if not exists suppliers_name_unique on public.suppliers (lower(name)) where archived_at is null;
create or replace trigger suppliers_updated_at before update on public.suppliers
  for each row execute function app_private.set_updated_at();

-- Primer proveedor real (Ivanna, 10 dic 2026).
insert into public.suppliers (name, kind, city, notes)
select 'Novocentro Zurita', 'materiales', 'Manta',
       'Proveedor principal. Factura como Diverzu (grupo Zurita). En el ticket el P.V.P. de cada línea ya trae el descuento; el IVA va aparte.'
where not exists (select 1 from public.suppliers where lower(name) like 'novocentro%');

-- Material: proveedor habitual y mínimo en bodega.
alter table public.materials add column if not exists supplier_id uuid references public.suppliers (id) on delete set null;
alter table public.materials add column if not exists min_stock numeric(12,2) check (min_stock is null or min_stock >= 0);
create index if not exists materials_supplier_idx on public.materials (supplier_id);
update public.materials m set supplier_id = s.id
from public.suppliers s
where m.supplier_id is null and lower(s.name) = 'novocentro zurita' and m.supplier_name ilike 'novocentro%';

-- ---------------------------------------------------------------------
-- 2. Compras
-- ---------------------------------------------------------------------
create table if not exists public.purchases (
  id             uuid primary key default gen_random_uuid(),
  number         bigint generated always as identity unique,
  status         text not null default 'pedida' check (status in
                   ('pedida', 'aprobada', 'recibida', 'rechazada', 'anulada')),
  supplier_id    uuid references public.suppliers (id) on delete restrict,
  project_id     uuid references public.projects (id) on delete restrict,
  needed_by      date,
  notes          text check (notes is null or length(notes) <= 1000),
  approved_by    uuid references public.profiles (id) on delete set null,
  approved_at    timestamptz,
  received_at    timestamptz,
  received_on    date,
  amount_paid    numeric(12,2) check (amount_paid is null or (amount_paid > 0 and amount_paid <= 10000000)),
  document_ref   text check (document_ref is null or length(document_ref) <= 100),
  transaction_id uuid references public.transactions (id) on delete restrict,
  to_stock       boolean,
  closed_reason  text check (closed_reason is null or length(closed_reason) <= 500),
  created_by     uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint purchases_closed_reason check (
    status not in ('rechazada', 'anulada') or (closed_reason is not null and length(trim(closed_reason)) > 0))
);
comment on table public.purchases is
  'Compras de material: pedida → aprobada → recibida (o rechazada/anulada con motivo). No se borran.';
alter table public.purchases enable row level security;
create index if not exists purchases_status_idx on public.purchases (status, created_at desc);
create index if not exists purchases_project_idx on public.purchases (project_id);
create index if not exists purchases_supplier_idx on public.purchases (supplier_id);
create or replace trigger purchases_updated_at before update on public.purchases
  for each row execute function app_private.set_updated_at();

create table if not exists public.purchase_items (
  id          uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  position    smallint not null default 0,
  material_id uuid references public.materials (id) on delete restrict,
  description text not null check (length(trim(description)) between 1 and 200),
  quantity    numeric(12,2) not null check (quantity > 0 and quantity <= 1000000),
  unit        text not null default 'unidad' check (length(unit) between 1 and 30),
  -- Costo estimado por unidad (precio del catálogo al pedir), solo de referencia.
  unit_cost   numeric(12,4) check (unit_cost is null or unit_cost >= 0),
  created_at  timestamptz not null default now()
);
comment on table public.purchase_items is 'Lo que se pide en cada compra. Se puede cambiar mientras la compra no esté recibida.';
alter table public.purchase_items enable row level security;
create index if not exists purchase_items_purchase_idx on public.purchase_items (purchase_id, position);

-- Una compra recibida, rechazada o anulada ya no cambia (solo sus notas).
create or replace function app_private.purchases_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status in ('recibida', 'rechazada', 'anulada') then
    if (to_jsonb(new) - 'notes' - 'updated_at') is distinct from (to_jsonb(old) - 'notes' - 'updated_at') then
      raise exception 'Esta compra ya está cerrada: no se puede cambiar.' using errcode = 'P0001';
    end if;
  end if;
  if new.status = 'aprobada' and old.status = 'pedida' then
    new.approved_by := coalesce(new.approved_by, auth.uid());
    new.approved_at := coalesce(new.approved_at, now());
  end if;
  return new;
end;
$$;
create or replace trigger purchases_guard before update on public.purchases
  for each row execute function app_private.purchases_guard();

create or replace function app_private.purchase_items_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
begin
  select status into v_status from public.purchases
  where id = case when tg_op = 'DELETE' then old.purchase_id else new.purchase_id end;
  if v_status in ('recibida', 'rechazada', 'anulada') then
    raise exception 'Esta compra ya está cerrada: no se puede cambiar lo pedido.' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create or replace trigger purchase_items_guard before insert or update or delete on public.purchase_items
  for each row execute function app_private.purchase_items_guard();

-- ---------------------------------------------------------------------
-- 3. Bodega (inventario)
-- ---------------------------------------------------------------------
create table if not exists public.inventory_movements (
  id          uuid primary key default gen_random_uuid(),
  number      bigint generated always as identity unique,
  occurred_on date not null default ((now() at time zone 'America/Guayaquil')::date),
  material_id uuid not null references public.materials (id) on delete restrict,
  kind        text not null check (kind in ('compra', 'sobrante', 'salida', 'ajuste')),
  -- + entra a bodega, − sale de bodega.
  quantity    numeric(12,2) not null check (quantity <> 0 and abs(quantity) <= 1000000),
  project_id  uuid references public.projects (id) on delete restrict,
  purchase_id uuid references public.purchases (id) on delete restrict,
  notes       text check (notes is null or length(notes) <= 500),
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint inventory_movements_sign check (
    (kind in ('compra', 'sobrante') and quantity > 0) or (kind = 'salida' and quantity < 0) or kind = 'ajuste'),
  constraint inventory_movements_adjust_reason check (
    kind <> 'ajuste' or (notes is not null and length(trim(notes)) > 0))
);
comment on table public.inventory_movements is
  'Libro de bodega: entradas (compra, sobrante), salidas a proyectos y ajustes por conteo. Solo se agregan filas.';
alter table public.inventory_movements enable row level security;
create index if not exists inventory_movements_material_idx on public.inventory_movements (material_id, occurred_on desc);
create index if not exists inventory_movements_project_idx on public.inventory_movements (project_id);
create or replace trigger inventory_movements_no_update before update or delete on public.inventory_movements
  for each row execute function app_private.prevent_mutation();
create or replace trigger inventory_movements_no_truncate before truncate on public.inventory_movements
  for each statement execute function app_private.prevent_mutation();

-- No se puede sacar más de lo que hay (salvo un ajuste por conteo).
create or replace function app_private.inventory_movements_check_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock numeric;
begin
  if new.kind = 'salida' then
    select coalesce(sum(quantity), 0) into v_stock from public.inventory_movements where material_id = new.material_id;
    if v_stock + new.quantity < 0 then
      raise exception 'En bodega solo hay % de este material. Si el conteo real es distinto, haz un ajuste primero.',
        trim(to_char(v_stock, 'FM999999990.##')) using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
create or replace trigger inventory_movements_check_stock before insert on public.inventory_movements
  for each row execute function app_private.inventory_movements_check_stock();

create or replace view public.inventory_stock with (security_invoker = true) as
select m.id as material_id, m.name, m.category, m.unit, m.color, m.min_stock, m.supplier_id,
       coalesce(sum(i.quantity), 0)::numeric(12,2) as stock,
       (m.min_stock is not null and coalesce(sum(i.quantity), 0) < m.min_stock) as below_min,
       max(i.occurred_on) as last_movement_on,
       count(i.id) as movements
from public.materials m
left join public.inventory_movements i on i.material_id = m.id
where m.archived_at is null
group by m.id;
comment on view public.inventory_stock is 'Cuánto hay en bodega de cada material, y si está por debajo del mínimo.';

-- ---------------------------------------------------------------------
-- 4. Recibir una compra (todo de una vez)
-- ---------------------------------------------------------------------
-- p_to_stock: guardar en bodega los materiales del catálogo. Si la compra
-- es para un proyecto, lo normal es que vaya directo al proyecto (false).
-- p_account + p_amount: registra el gasto en Finanzas (categoría materiales).
create or replace function public.receive_purchase(
  p_purchase uuid, p_received_on date, p_to_stock boolean,
  p_amount numeric, p_account uuid, p_method text, p_document_ref text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.purchases;
  v_tx uuid;
  v_supplier text;
  v_day date := coalesce(p_received_on, (now() at time zone 'America/Guayaquil')::date);
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden recibir compras.' using errcode = '42501';
  end if;
  select * into p from public.purchases where id = p_purchase for update;
  if not found then raise exception 'Compra no encontrada.' using errcode = 'P0001'; end if;
  if p.status not in ('pedida', 'aprobada') then
    raise exception 'Esta compra ya está cerrada.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.purchase_items where purchase_id = p_purchase) then
    raise exception 'La compra no tiene nada anotado.' using errcode = 'P0001';
  end if;
  if (p_amount is null) <> (p_account is null) then
    raise exception 'Para registrar el gasto escribe el monto pagado y de qué cuenta salió.' using errcode = 'P0001';
  end if;

  if p_amount is not null then
    select name into v_supplier from public.suppliers where id = p.supplier_id;
    insert into public.transactions (account_id, kind, category, amount, project_id, method, description,
                                     supplier_name, document_ref, occurred_on)
    values (p_account, 'gasto', 'materiales', round(p_amount, 2), p.project_id, coalesce(p_method, 'efectivo'),
            left('Compra N.º ' || p.number || coalesce(': ' || p.notes, ''), 500), v_supplier,
            nullif(trim(coalesce(p_document_ref, '')), ''), v_day)
    returning id into v_tx;
  end if;

  if coalesce(p_to_stock, false) then
    insert into public.inventory_movements (occurred_on, material_id, kind, quantity, purchase_id, project_id, notes)
    select v_day, i.material_id, 'compra', sum(i.quantity), p_purchase, null, 'Compra N.º ' || p.number
    from public.purchase_items i
    where i.purchase_id = p_purchase and i.material_id is not null
    group by i.material_id;
  end if;

  update public.purchases
  set status = 'recibida', received_at = now(), received_on = v_day, to_stock = coalesce(p_to_stock, false),
      amount_paid = case when p_amount is null then null else round(p_amount, 2) end,
      document_ref = nullif(trim(coalesce(p_document_ref, '')), ''), transaction_id = v_tx,
      approved_by = coalesce(approved_by, auth.uid()), approved_at = coalesce(approved_at, now())
  where id = p_purchase;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Auditoría y permisos
-- ---------------------------------------------------------------------
create or replace trigger suppliers_audit after insert or update or delete on public.suppliers
  for each row execute function app_private.audit_row();
create or replace trigger purchases_audit after insert or update or delete on public.purchases
  for each row execute function app_private.audit_row();
create or replace trigger inventory_movements_audit after insert on public.inventory_movements
  for each row execute function app_private.audit_row();

revoke all on public.suppliers, public.purchases, public.purchase_items, public.inventory_movements,
  public.inventory_stock from anon, authenticated;
grant select, insert, update on public.suppliers, public.purchases to authenticated;
grant select, insert, update, delete on public.purchase_items to authenticated;
grant select, insert on public.inventory_movements to authenticated;
grant select on public.inventory_stock to authenticated;
revoke all on function public.receive_purchase(uuid, date, boolean, numeric, uuid, text, text) from public, anon;
grant execute on function public.receive_purchase(uuid, date, boolean, numeric, uuid, text, text) to authenticated;
revoke all on function app_private.purchases_guard(), app_private.purchase_items_guard(),
  app_private.inventory_movements_check_stock() from public;

create policy suppliers_owner on public.suppliers for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy purchases_owner on public.purchases for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy purchase_items_owner on public.purchase_items for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy inventory_movements_read on public.inventory_movements for select to authenticated
  using ((select app_private.is_owner()));
create policy inventory_movements_insert on public.inventory_movements for insert to authenticated
  with check ((select app_private.is_owner()));
