-- =====================================================================
-- CreativeModularEC · Migración 0007 · Cotizaciones y catálogo de materiales
-- ---------------------------------------------------------------------
-- Crea:
--   * materials / material_prices: catálogo de materiales con HISTORIAL de
--     precios (un precio nuevo nunca borra el anterior).
--   * quote_settings: datos de la empresa para el PDF, numeración, IVA y
--     valores por defecto. Una sola fila. Solo la Dueña la cambia.
--   * quote_margins: margen objetivo por categoría de servicio. Lo pone la
--     Dueña; el sistema no trae márgenes inventados.
--   * quotations / quotation_versions / quotation_items / quotation_costs:
--     cotizaciones con versiones. Una versión enviada al cliente queda
--     CONGELADA (no se puede cambiar); para corregir se crea otra versión.
--   * Al aprobar una versión se crea (o se usa) el proyecto. El valor
--     contratado es el total de esa versión: vive en la cotización (Luisao
--     ve los proyectos, pero no montos).
--
-- Fórmula (sección 14 del documento maestro):
--   costo  = suma de costos (+ desperdicio sobre materiales y canto
--            + indirectos sobre todo)
--   precio = costo / (1 − margen)
--   Ajuste manual autorizado: precio escrito a mano, con motivo obligatorio.
--
-- Permisos: Dueña y Kitim (dueños) hacen cotizaciones y cargan precios.
-- Solo la Dueña cambia la configuración y los márgenes. Luisao no ve nada
-- de esto (son montos). anon no tiene acceso.
--
-- Solo crea objetos nuevos (no borra ni cambia tablas existentes).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Catálogo de materiales
-- ---------------------------------------------------------------------
create table if not exists public.materials (
  id            uuid primary key default gen_random_uuid(),
  number        bigint generated always as identity unique,
  name          text not null check (length(trim(name)) between 2 and 200),
  category      text not null default 'otro' check (category in
                  ('tablero', 'mdf', 'triplex', 'madera', 'vidrio', 'metal', 'canto', 'herraje',
                   'tornilleria', 'iluminacion', 'electrico', 'acabado', 'otro')),
  unit          text not null default 'unidad' check (unit in
                  ('plancha', 'metro', 'metro_cuadrado', 'unidad', 'par', 'juego', 'caja',
                   'rollo', 'litro', 'galon', 'kilo')),
  brand         text check (brand is null or length(brand) <= 100),
  color         text check (color is null or length(color) <= 100),
  thickness_mm  numeric(6,2) check (thickness_mm is null or thickness_mm between 0.1 and 200),
  width_mm      integer check (width_mm is null or width_mm between 1 and 20000),
  length_mm     integer check (length_mm is null or length_mm between 1 and 20000),
  supplier_name text check (supplier_name is null or length(supplier_name) <= 150),
  supplier_code text check (supplier_code is null or length(supplier_code) <= 60),
  notes         text check (notes is null or length(notes) <= 2000),
  archived_at   timestamptz,
  created_by    uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.materials is 'Catálogo de materiales. El precio vive en material_prices (con historial). No se borran: se archivan.';
alter table public.materials enable row level security;
create unique index if not exists materials_name_unique on public.materials (lower(name)) where archived_at is null;
create index if not exists materials_category_idx on public.materials (category) where archived_at is null;
create or replace trigger materials_updated_at before update on public.materials
  for each row execute function app_private.set_updated_at();

create table if not exists public.material_prices (
  id             uuid primary key default gen_random_uuid(),
  material_id    uuid not null references public.materials (id) on delete restrict,
  -- Precio por unidad SIN IVA (como viene en la factura, ya con descuento).
  price          numeric(12,4) not null check (price >= 0 and price <= 1000000),
  vat_pct        numeric(5,2) not null default 15 check (vat_pct between 0 and 30),
  price_with_vat numeric(12,4) generated always as (round(price * (1 + vat_pct / 100), 4)) stored,
  valid_from     date not null default ((now() at time zone 'America/Guayaquil')::date),
  supplier_name  text check (supplier_name is null or length(supplier_name) <= 150),
  source         text check (source is null or length(source) <= 200),
  notes          text check (notes is null or length(notes) <= 1000),
  created_by     uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now()
);
comment on table public.material_prices is
  'Historial de precios de cada material. Solo se agregan filas: un precio nuevo no cambia cotizaciones viejas.';
alter table public.material_prices enable row level security;
create index if not exists material_prices_material_idx on public.material_prices (material_id, valid_from desc, created_at desc);
create or replace trigger material_prices_no_update before update or delete on public.material_prices
  for each row execute function app_private.prevent_mutation();

-- Precio vigente de cada material (el más reciente).
create or replace view public.material_current_prices with (security_invoker = true) as
select distinct on (p.material_id)
  p.material_id, p.id as price_id, p.price, p.vat_pct, p.price_with_vat, p.valid_from, p.supplier_name, p.source
from public.material_prices p
order by p.material_id, p.valid_from desc, p.created_at desc;
comment on view public.material_current_prices is 'Precio vigente (el más reciente) de cada material.';

-- ---------------------------------------------------------------------
-- 2. Configuración de cotizaciones (una sola fila)
-- ---------------------------------------------------------------------
create table if not exists public.quote_settings (
  id                   boolean primary key default true check (id),
  business_name        text not null default 'CreativeModularEC' check (length(trim(business_name)) between 2 and 150),
  phone                text check (phone is null or length(phone) <= 40),
  email                text check (email is null or length(email) <= 150),
  ruc                  text check (ruc is null or length(ruc) <= 20),
  social               text check (social is null or length(social) <= 100),
  tax_note             text check (tax_note is null or length(tax_note) <= 200),
  address              text check (address is null or length(address) <= 300),
  -- IVA que se le cobra al cliente (0 = no se cobra, por ejemplo RIMPE negocio popular).
  vat_pct              numeric(5,2) not null default 0 check (vat_pct between 0 and 30),
  -- true = el IVA pagado en las compras es parte del costo (no se recupera).
  cost_includes_vat    boolean not null default true,
  default_waste_pct    numeric(5,2) not null default 0 check (default_waste_pct between 0 and 100),
  default_indirect_pct numeric(5,2) not null default 0 check (default_indirect_pct between 0 and 100),
  validity_days        smallint check (validity_days is null or validity_days between 1 and 365),
  payment_terms        text check (payment_terms is null or length(payment_terms) <= 2000),
  conditions           text check (conditions is null or length(conditions) <= 4000),
  warranty             text check (warranty is null or length(warranty) <= 2000),
  default_board_material_id uuid references public.materials (id) on delete set null,
  default_edge_material_id  uuid references public.materials (id) on delete set null,
  next_number          integer not null default 1 check (next_number between 1 and 999999999),
  updated_by           uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_at           timestamptz not null default now()
);
comment on table public.quote_settings is
  'Datos de la empresa para las cotizaciones, IVA, numeración y valores por defecto. Una sola fila; solo la Dueña la cambia.';
alter table public.quote_settings enable row level security;
create or replace trigger quote_settings_updated_at before update on public.quote_settings
  for each row execute function app_private.set_updated_at();
insert into public.quote_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.quote_margins (
  category   text primary key check (length(trim(category)) between 2 and 100),
  margin_pct numeric(5,2) not null check (margin_pct >= 0 and margin_pct < 90),
  updated_by uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
comment on table public.quote_margins is
  'Margen bruto objetivo (%) por categoría de servicio. "General" se usa cuando la categoría no tiene uno propio. Los pone la Dueña.';
alter table public.quote_margins enable row level security;
create or replace trigger quote_margins_updated_at before update on public.quote_margins
  for each row execute function app_private.set_updated_at();

-- ---------------------------------------------------------------------
-- 3. Cotizaciones
-- ---------------------------------------------------------------------
create table if not exists public.quotations (
  id                  uuid primary key default gen_random_uuid(),
  number              integer not null unique,
  client_id           uuid not null references public.clients (id) on delete restrict,
  lead_id             uuid references public.leads (id) on delete restrict,
  project_id          uuid references public.projects (id) on delete restrict,
  studio_space_id     uuid references public.studio_spaces (id) on delete restrict,
  title               text not null check (length(trim(title)) between 2 and 200),
  category            text check (category is null or length(category) <= 100),
  status              text not null default 'borrador' check (status in
                        ('borrador', 'enviada', 'aprobada', 'rechazada', 'anulada')),
  approved_version_id uuid,
  approved_at         timestamptz,
  closed_reason       text check (closed_reason is null or length(closed_reason) <= 1000),
  archived_at         timestamptz,
  created_by          uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
comment on table public.quotations is 'Cotizaciones. El número sigue la numeración de la empresa (Configuración). No se borran: se anulan.';
alter table public.quotations enable row level security;
create index if not exists quotations_client_idx on public.quotations (client_id);
create index if not exists quotations_lead_idx on public.quotations (lead_id);
create index if not exists quotations_project_idx on public.quotations (project_id);
create index if not exists quotations_space_idx on public.quotations (studio_space_id);
create index if not exists quotations_status_idx on public.quotations (status) where archived_at is null;
create or replace trigger quotations_updated_at before update on public.quotations
  for each row execute function app_private.set_updated_at();

-- Número consecutivo desde la configuración (no se repite ni se cambia).
create or replace function app_private.quotations_assign_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  if tg_op = 'INSERT' then
    insert into public.quote_settings (id) values (true) on conflict (id) do nothing;
    update public.quote_settings set next_number = next_number + 1 where id
      returning next_number - 1 into v_n;
    -- Si alguien bajó el contador a un número ya usado, saltar al siguiente libre.
    while exists (select 1 from public.quotations where number = v_n) loop
      v_n := v_n + 1;
      update public.quote_settings set next_number = v_n + 1 where id;
    end loop;
    new.number := v_n;
  elsif new.number is distinct from old.number then
    raise exception 'El número de la cotización no se puede cambiar.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create or replace trigger quotations_number before insert or update of number on public.quotations
  for each row execute function app_private.quotations_assign_number();

create table if not exists public.quotation_versions (
  id                uuid primary key default gen_random_uuid(),
  quotation_id      uuid not null references public.quotations (id) on delete restrict,
  version           smallint not null check (version between 1 and 999),
  status            text not null default 'borrador' check (status in
                      ('borrador', 'enviada', 'aprobada', 'rechazada', 'reemplazada')),
  quote_date        date not null default ((now() at time zone 'America/Guayaquil')::date),
  margin_pct        numeric(5,2) check (margin_pct is null or (margin_pct >= 0 and margin_pct < 90)),
  waste_pct         numeric(5,2) not null default 0 check (waste_pct between 0 and 100),
  indirect_pct      numeric(5,2) not null default 0 check (indirect_pct between 0 and 100),
  vat_pct           numeric(5,2) not null default 0 check (vat_pct between 0 and 30),
  validity_days     smallint check (validity_days is null or validity_days between 1 and 365),
  delivery_estimate text check (delivery_estimate is null or length(delivery_estimate) <= 300),
  payment_terms     text check (payment_terms is null or length(payment_terms) <= 2000),
  conditions        text check (conditions is null or length(conditions) <= 4000),
  warranty          text check (warranty is null or length(warranty) <= 2000),
  measurements      text check (measurements is null or length(measurements) <= 2000),
  scope             text check (scope is null or length(scope) <= 4000),
  show_render       boolean not null default true,
  internal_notes    text check (internal_notes is null or length(internal_notes) <= 4000),
  sent_at           timestamptz,
  decided_at        timestamptz,
  created_by        uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (quotation_id, version)
);
comment on table public.quotation_versions is
  'Versiones de una cotización. Al enviarla al cliente queda congelada; los cambios van en una versión nueva.';
alter table public.quotation_versions enable row level security;
create unique index if not exists quotation_versions_one_draft on public.quotation_versions (quotation_id)
  where status = 'borrador';
create or replace trigger quotation_versions_updated_at before update on public.quotation_versions
  for each row execute function app_private.set_updated_at();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'quotations_approved_version_fk') then
    alter table public.quotations add constraint quotations_approved_version_fk
      foreign key (approved_version_id) references public.quotation_versions (id) on delete restrict;
  end if;
end $$;

-- Artículos que ve el cliente (por ejemplo "Mueble de TV", cantidad 1).
create table if not exists public.quotation_items (
  id                uuid primary key default gen_random_uuid(),
  version_id        uuid not null references public.quotation_versions (id) on delete cascade,
  sort              smallint not null default 0,
  name              text not null check (length(trim(name)) between 1 and 200),
  description       text check (description is null or length(description) <= 3000),
  qty               numeric(10,2) not null default 1 check (qty > 0 and qty <= 10000),
  -- Ajuste manual autorizado: precio unitario escrito a mano, con motivo.
  manual_unit_price numeric(12,2) check (manual_unit_price is null or manual_unit_price between 0 and 10000000),
  manual_reason     text check (manual_reason is null or length(manual_reason) <= 500),
  constraint quotation_items_manual_reason check (
    manual_unit_price is null or (manual_reason is not null and length(trim(manual_reason)) > 0))
);
comment on table public.quotation_items is 'Artículos de una versión (lo que ve el cliente). Sus costos están en quotation_costs.';
alter table public.quotation_items enable row level security;
create index if not exists quotation_items_version_idx on public.quotation_items (version_id, sort);

-- Costos internos de UNA unidad del artículo (el cliente no los ve).
create table if not exists public.quotation_costs (
  id                uuid primary key default gen_random_uuid(),
  item_id           uuid not null references public.quotation_items (id) on delete cascade,
  sort              smallint not null default 0,
  kind              text not null default 'material' check (kind in
                      ('material', 'canto', 'herraje', 'corte', 'mano_obra', 'servicio_externo',
                       'transporte', 'instalacion', 'otro')),
  material_id       uuid references public.materials (id) on delete restrict,
  material_price_id uuid references public.material_prices (id) on delete restrict,
  description       text not null check (length(trim(description)) between 1 and 300),
  unit              text check (unit is null or length(unit) <= 30),
  qty               numeric(12,3) not null default 1 check (qty >= 0 and qty <= 1000000),
  -- Copia del costo unitario en el momento de cotizar (no cambia si sube el precio).
  unit_cost         numeric(12,4) not null default 0 check (unit_cost >= 0 and unit_cost <= 10000000),
  total             numeric(12,2) generated always as (round(qty * unit_cost, 2)) stored
);
comment on table public.quotation_costs is
  'Costos de una unidad del artículo. unit_cost es una copia del precio usado: cambiar el catálogo no altera cotizaciones.';
alter table public.quotation_costs enable row level security;
create index if not exists quotation_costs_item_idx on public.quotation_costs (item_id, sort);

-- ---------------------------------------------------------------------
-- 4. Cálculo (vistas: siempre coinciden con los datos guardados)
-- ---------------------------------------------------------------------
create or replace view public.quotation_item_totals with (security_invoker = true) as
with c as (
  select i.id as item_id,
         coalesce(sum(k.total), 0)::numeric(12,2) as direct_cost,
         coalesce(sum(k.total) filter (where k.kind in ('material', 'canto')), 0)::numeric(12,2) as wasteable,
         count(k.id) filter (where k.unit_cost = 0 and k.qty > 0) as unpriced
  from public.quotation_items i
  left join public.quotation_costs k on k.item_id = i.id
  group by i.id
), u as (
  select i.id as item_id, i.version_id, i.qty, i.manual_unit_price, v.margin_pct, c.direct_cost, c.unpriced,
         round(c.wasteable * v.waste_pct / 100, 2) as waste_cost
  from public.quotation_items i
  join public.quotation_versions v on v.id = i.version_id
  join c on c.item_id = i.id
), w as (
  select u.*, round((u.direct_cost + u.waste_cost) * v.indirect_pct / 100, 2) as indirect_cost
  from u join public.quotation_versions v on v.id = u.version_id
), x as (
  select w.*, (w.direct_cost + w.waste_cost + w.indirect_cost)::numeric(12,2) as unit_cost,
         case when w.margin_pct is null then null
              else round((w.direct_cost + w.waste_cost + w.indirect_cost) / (1 - w.margin_pct / 100), 2) end as calc_unit_price
  from w
)
select x.item_id, x.version_id, x.qty, x.direct_cost, x.waste_cost, x.indirect_cost, x.unit_cost, x.unpriced,
       x.calc_unit_price,
       coalesce(x.manual_unit_price, x.calc_unit_price) as unit_price,
       round(coalesce(x.manual_unit_price, x.calc_unit_price) * x.qty, 2) as line_total,
       round(x.unit_cost * x.qty, 2) as line_cost
from x;
comment on view public.quotation_item_totals is 'Costo y precio de cada artículo: precio = costo / (1 − margen), o el precio manual.';

create or replace view public.quotation_version_totals with (security_invoker = true) as
with t as (
  select v.id as version_id, v.vat_pct,
         coalesce(sum(it.line_cost), 0)::numeric(12,2) as total_cost,
         coalesce(sum(it.line_total), 0)::numeric(12,2) as subtotal,
         count(it.item_id) as items,
         count(it.item_id) filter (where it.unit_price is null) as items_without_price,
         coalesce(sum(it.unpriced), 0)::integer as unpriced_costs
  from public.quotation_versions v
  left join public.quotation_item_totals it on it.version_id = v.id
  group by v.id, v.vat_pct
)
select t.version_id, t.total_cost, t.subtotal, t.items, t.items_without_price, t.unpriced_costs,
       round(t.subtotal * t.vat_pct / 100, 2) as vat_amount,
       t.subtotal + round(t.subtotal * t.vat_pct / 100, 2) as total,
       t.subtotal - t.total_cost as gross_profit,
       case when t.subtotal > 0 then round((t.subtotal - t.total_cost) / t.subtotal * 100, 1) end as gross_margin_pct
from t;
comment on view public.quotation_version_totals is 'Totales de cada versión: costo, subtotal, IVA, total y margen bruto real.';

-- ---------------------------------------------------------------------
-- 5. Versiones congeladas
-- ---------------------------------------------------------------------
create or replace function app_private.quotation_versions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'borrador' then
      raise exception 'Una versión enviada al cliente no se puede borrar.' using errcode = 'check_violation';
    end if;
    return old;
  end if;
  if old.status <> 'borrador'
     and (to_jsonb(new) - array['status', 'decided_at', 'updated_at'])
         is distinct from (to_jsonb(old) - array['status', 'decided_at', 'updated_at']) then
    raise exception 'Esta versión ya se envió al cliente y no se puede cambiar. Crea una versión nueva.'
      using errcode = 'check_violation';
  end if;
  if new.status is distinct from old.status and not (
       (old.status = 'borrador' and new.status = 'enviada')
    or (old.status = 'enviada' and new.status in ('aprobada', 'rechazada', 'reemplazada'))) then
    raise exception 'Cambio de estado no permitido (de % a %).', old.status, new.status using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create or replace trigger quotation_versions_guard before update or delete on public.quotation_versions
  for each row execute function app_private.quotation_versions_guard();

create or replace function app_private.quotation_lines_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_version uuid;
begin
  if tg_table_name = 'quotation_items' then
    v_version := coalesce(new.version_id, old.version_id);
    if tg_op = 'UPDATE' and new.version_id is distinct from old.version_id then
      raise exception 'Un artículo no se puede mover a otra versión.' using errcode = 'check_violation';
    end if;
  else
    if tg_op = 'UPDATE' and new.item_id is distinct from old.item_id then
      raise exception 'Un costo no se puede mover a otro artículo.' using errcode = 'check_violation';
    end if;
    select i.version_id into v_version from public.quotation_items i where i.id = coalesce(new.item_id, old.item_id);
  end if;
  select status into v_status from public.quotation_versions where id = v_version;
  -- Si la versión ya no existe (borrado en cascada de un borrador), dejar pasar.
  if v_status is not null and v_status <> 'borrador' then
    raise exception 'Esta versión ya se envió al cliente y no se puede cambiar. Crea una versión nueva.'
      using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end;
$$;
create or replace trigger quotation_items_guard before insert or update or delete on public.quotation_items
  for each row execute function app_private.quotation_lines_guard();
create or replace trigger quotation_costs_guard before insert or update or delete on public.quotation_costs
  for each row execute function app_private.quotation_lines_guard();

-- ---------------------------------------------------------------------
-- 6. Operaciones (cada una en una sola transacción)
-- ---------------------------------------------------------------------
-- Margen objetivo para una categoría: el de la categoría o el "General".
create or replace function public.quote_margin_for(p_category text)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (select margin_pct from public.quote_margins where category = p_category),
    (select margin_pct from public.quote_margins where category = 'General'))
$$;

create or replace function public.create_quotation(
  p_client uuid,
  p_title text,
  p_category text default null,
  p_lead uuid default null,
  p_project uuid default null,
  p_space uuid default null
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  s public.quote_settings;
  v_client uuid := p_client;
  v_q uuid;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden hacer cotizaciones.' using errcode = '42501';
  end if;
  if p_lead is not null then
    select client_id into v_client from public.leads where id = p_lead;
    if v_client is null then raise exception 'No se encontró el prospecto.' using errcode = 'P0001'; end if;
    if p_client is not null and p_client <> v_client then
      raise exception 'El prospecto es de otro cliente.' using errcode = 'P0001';
    end if;
  end if;
  if p_project is not null and not exists (select 1 from public.projects where id = p_project and client_id = v_client) then
    raise exception 'El proyecto no existe o es de otro cliente.' using errcode = 'P0001';
  end if;
  if p_space is not null and not exists (
       select 1 from public.studio_spaces where id = p_space and (client_id is null or client_id = v_client)) then
    raise exception 'El diseño no existe o es de otro cliente.' using errcode = 'P0001';
  end if;
  if v_client is null then raise exception 'Elige el cliente.' using errcode = 'P0001'; end if;

  select * into s from public.quote_settings where id;
  insert into public.quotations (client_id, lead_id, project_id, studio_space_id, title, category, number)
  values (v_client, p_lead, p_project, p_space, trim(p_title), nullif(trim(p_category), ''), 0)
  returning id into v_q;

  insert into public.quotation_versions (quotation_id, version, margin_pct, waste_pct, indirect_pct, vat_pct,
    validity_days, payment_terms, conditions, warranty)
  values (v_q, 1, public.quote_margin_for(nullif(trim(p_category), '')),
    coalesce(s.default_waste_pct, 0), coalesce(s.default_indirect_pct, 0), coalesce(s.vat_pct, 0),
    s.validity_days, s.payment_terms, s.conditions, s.warranty);

  -- El prospecto pasa a "Preparando cotización" si estaba antes en el embudo.
  if p_lead is not null then
    update public.leads set stage = 'preparando_cotizacion'
    where id = p_lead and stage in ('nuevo', 'contactado', 'cita_medicion', 'diseno');
  end if;
  return v_q;
end;
$$;

-- Nueva versión copiando la última (artículos y costos con sus precios congelados).
create or replace function public.new_quotation_version(p_quotation uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  last public.quotation_versions;
  v_new uuid;
  it record;
  v_item uuid;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden hacer cotizaciones.' using errcode = '42501';
  end if;
  if exists (select 1 from public.quotations where id = p_quotation and status in ('aprobada', 'anulada')) then
    raise exception 'Esta cotización ya está aprobada o anulada.' using errcode = 'P0001';
  end if;
  select * into last from public.quotation_versions where quotation_id = p_quotation order by version desc limit 1;
  if not found then raise exception 'Cotización no encontrada.' using errcode = 'P0001'; end if;
  if last.status = 'borrador' then
    raise exception 'Ya hay una versión en borrador: cámbiala a ella.' using errcode = 'P0001';
  end if;

  insert into public.quotation_versions (quotation_id, version, margin_pct, waste_pct, indirect_pct, vat_pct,
    validity_days, delivery_estimate, payment_terms, conditions, warranty, measurements, scope, show_render, internal_notes)
  values (p_quotation, last.version + 1, last.margin_pct, last.waste_pct, last.indirect_pct, last.vat_pct,
    last.validity_days, last.delivery_estimate, last.payment_terms, last.conditions, last.warranty,
    last.measurements, last.scope, last.show_render, last.internal_notes)
  returning id into v_new;

  for it in select * from public.quotation_items where version_id = last.id order by sort loop
    insert into public.quotation_items (version_id, sort, name, description, qty, manual_unit_price, manual_reason)
    values (v_new, it.sort, it.name, it.description, it.qty, it.manual_unit_price, it.manual_reason)
    returning id into v_item;
    insert into public.quotation_costs (item_id, sort, kind, material_id, material_price_id, description, unit, qty, unit_cost)
    select v_item, c.sort, c.kind, c.material_id, c.material_price_id, c.description, c.unit, c.qty, c.unit_cost
    from public.quotation_costs c where c.item_id = it.id;
  end loop;

  update public.quotations set status = 'borrador' where id = p_quotation and status = 'rechazada';
  return v_new;
end;
$$;

-- Marcar una versión como enviada al cliente: queda congelada.
create or replace function public.send_quotation_version(p_version uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.quotation_versions;
  t public.quotation_version_totals;
  q public.quotations;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden enviar cotizaciones.' using errcode = '42501';
  end if;
  select * into v from public.quotation_versions where id = p_version for update;
  if not found then raise exception 'Versión no encontrada.' using errcode = 'P0001'; end if;
  if v.status <> 'borrador' then raise exception 'Esta versión ya se envió.' using errcode = 'P0001'; end if;
  select * into q from public.quotations where id = v.quotation_id;
  if q.status in ('aprobada', 'anulada') then
    raise exception 'Esta cotización ya está aprobada o anulada.' using errcode = 'P0001';
  end if;
  select * into t from public.quotation_version_totals where version_id = p_version;
  if t.items = 0 then raise exception 'Agrega al menos un artículo.' using errcode = 'P0001'; end if;
  if t.items_without_price > 0 then
    raise exception 'Falta el margen (o un precio manual) para calcular el precio.' using errcode = 'P0001';
  end if;
  if t.subtotal <= 0 then raise exception 'El total de la cotización es 0.' using errcode = 'P0001'; end if;

  update public.quotation_versions set status = 'enviada', sent_at = now() where id = p_version;
  update public.quotations set status = 'enviada' where id = v.quotation_id;
  if q.lead_id is not null then
    update public.leads set stage = 'cotizacion_enviada'
    where id = q.lead_id and stage in ('nuevo', 'contactado', 'cita_medicion', 'diseno', 'preparando_cotizacion');
  end if;
end;
$$;

-- El cliente aprobó una versión: se crea (o se usa) el proyecto.
create or replace function public.approve_quotation_version(p_version uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.quotation_versions;
  q public.quotations;
  v_project uuid;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden aprobar cotizaciones.' using errcode = '42501';
  end if;
  select * into v from public.quotation_versions where id = p_version for update;
  if not found then raise exception 'Versión no encontrada.' using errcode = 'P0001'; end if;
  if v.status <> 'enviada' then
    raise exception 'Solo se aprueba una versión enviada al cliente.' using errcode = 'P0001';
  end if;
  select * into q from public.quotations where id = v.quotation_id for update;
  if q.status in ('aprobada', 'anulada') then
    raise exception 'Esta cotización ya está aprobada o anulada.' using errcode = 'P0001';
  end if;

  v_project := q.project_id;
  if v_project is null and q.lead_id is not null then
    select id into v_project from public.projects where lead_id = q.lead_id;
    if v_project is null then
      v_project := public.convert_lead_to_project(q.lead_id, q.title, null);
    end if;
  end if;
  if v_project is null then
    insert into public.projects (client_id, name, furniture_type, status)
    values (q.client_id, q.title, q.category, 'esperando_anticipo')
    returning id into v_project;
  end if;

  update public.projects
  set status = case when status in ('prospecto', 'diseno', 'cotizacion', 'esperando_aprobacion')
                    then 'esperando_anticipo' else status end
  where id = v_project;

  update public.quotation_versions set status = 'aprobada', decided_at = now() where id = p_version;
  update public.quotation_versions set status = 'reemplazada', decided_at = now()
  where quotation_id = q.id and id <> p_version and status = 'enviada';
  delete from public.quotation_versions where quotation_id = q.id and status = 'borrador';
  update public.quotations
  set status = 'aprobada', approved_version_id = p_version, approved_at = now(), project_id = v_project
  where id = q.id;
  if q.studio_space_id is not null then
    update public.studio_spaces set project_id = v_project where id = q.studio_space_id and project_id is null;
  end if;
  if q.lead_id is not null then
    update public.leads set stage = 'ganado' where id = q.lead_id and stage <> 'ganado';
  end if;
  return v_project;
end;
$$;

-- El cliente no aceptó (o se anula): queda registrada con su motivo.
create or replace function public.close_quotation(p_quotation uuid, p_status text, p_reason text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden cerrar cotizaciones.' using errcode = '42501';
  end if;
  if p_status not in ('rechazada', 'anulada') then
    raise exception 'Estado no válido.' using errcode = 'P0001';
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'Escribe el motivo.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.quotations where id = p_quotation and status = 'aprobada') then
    raise exception 'Una cotización aprobada no se puede rechazar ni anular.' using errcode = 'P0001';
  end if;
  update public.quotation_versions set status = 'rechazada', decided_at = now()
  where quotation_id = p_quotation and status = 'enviada';
  delete from public.quotation_versions where quotation_id = p_quotation and status = 'borrador'
    and exists (select 1 from public.quotation_versions o where o.quotation_id = p_quotation and o.status <> 'borrador');
  update public.quotations set status = p_status, closed_reason = trim(p_reason) where id = p_quotation;
end;
$$;

-- Actualiza los costos de un borrador al precio vigente del catálogo.
create or replace function public.refresh_quotation_prices(p_version uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_n integer;
  v_with_vat boolean;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden cambiar cotizaciones.' using errcode = '42501';
  end if;
  select cost_includes_vat into v_with_vat from public.quote_settings where id;
  update public.quotation_costs c
  set material_price_id = p.price_id,
      unit_cost = case when coalesce(v_with_vat, true) then p.price_with_vat else p.price end
  from public.quotation_items i, public.material_current_prices p
  where c.item_id = i.id and i.version_id = p_version and p.material_id = c.material_id
    and c.material_price_id is distinct from p.price_id;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Auditoría
-- ---------------------------------------------------------------------
create or replace trigger materials_audit after insert or update or delete on public.materials
  for each row execute function app_private.audit_row();
create or replace trigger material_prices_audit after insert on public.material_prices
  for each row execute function app_private.audit_row();
create or replace trigger quote_settings_audit after insert or update on public.quote_settings
  for each row execute function app_private.audit_row();
create or replace trigger quote_margins_audit after insert or update or delete on public.quote_margins
  for each row execute function app_private.audit_row();
create or replace trigger quotations_audit after insert or update or delete on public.quotations
  for each row execute function app_private.audit_row();
create or replace trigger quotation_versions_audit after insert or update or delete on public.quotation_versions
  for each row execute function app_private.audit_row();

-- ---------------------------------------------------------------------
-- 8. Permisos
-- ---------------------------------------------------------------------
revoke all on public.materials, public.material_prices, public.quote_settings, public.quote_margins,
  public.quotations, public.quotation_versions, public.quotation_items, public.quotation_costs,
  public.material_current_prices, public.quotation_item_totals, public.quotation_version_totals
  from anon, authenticated;
grant select, insert, update on public.materials, public.quotations, public.quotation_versions to authenticated;
grant select, insert on public.material_prices to authenticated;
grant select, update on public.quote_settings to authenticated;
grant select, insert, update, delete on public.quote_margins, public.quotation_items, public.quotation_costs to authenticated;
grant delete on public.quotation_versions to authenticated;
grant select on public.material_current_prices, public.quotation_item_totals, public.quotation_version_totals to authenticated;

revoke all on function public.quote_margin_for(text), public.create_quotation(uuid, text, text, uuid, uuid, uuid),
  public.new_quotation_version(uuid), public.send_quotation_version(uuid), public.approve_quotation_version(uuid),
  public.close_quotation(uuid, text, text), public.refresh_quotation_prices(uuid) from public, anon;
grant execute on function public.quote_margin_for(text), public.create_quotation(uuid, text, text, uuid, uuid, uuid),
  public.new_quotation_version(uuid), public.send_quotation_version(uuid), public.approve_quotation_version(uuid),
  public.close_quotation(uuid, text, text), public.refresh_quotation_prices(uuid) to authenticated;
revoke all on function app_private.quotations_assign_number(), app_private.quotation_versions_guard(),
  app_private.quotation_lines_guard() from public;

-- Materiales y precios: los dueños (Dueña y Kitim).
create policy materials_read on public.materials for select to authenticated
  using ((select app_private.is_owner()));
create policy materials_insert on public.materials for insert to authenticated
  with check ((select app_private.is_owner()));
create policy materials_update on public.materials for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy material_prices_read on public.material_prices for select to authenticated
  using ((select app_private.is_owner()));
create policy material_prices_insert on public.material_prices for insert to authenticated
  with check ((select app_private.is_owner()));

-- Configuración y márgenes: los dueños la ven; solo la Dueña la cambia.
create policy quote_settings_read on public.quote_settings for select to authenticated
  using ((select app_private.is_owner()));
create policy quote_settings_update on public.quote_settings for update to authenticated
  using ((select app_private.is_admin())) with check ((select app_private.is_admin()));
create policy quote_margins_read on public.quote_margins for select to authenticated
  using ((select app_private.is_owner()));
create policy quote_margins_write on public.quote_margins for all to authenticated
  using ((select app_private.is_admin())) with check ((select app_private.is_admin()));

-- Cotizaciones: los dueños.
create policy quotations_owner on public.quotations for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy quotation_versions_owner on public.quotation_versions for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy quotation_items_owner on public.quotation_items for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy quotation_costs_owner on public.quotation_costs for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
