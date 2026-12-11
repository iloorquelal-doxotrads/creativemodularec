-- =====================================================================
-- CreativeModularEC · Migración 0013 · Fotos, calidad, transporte e
-- instalación (Fase 3, tercera parte)
-- ---------------------------------------------------------------------
-- Crea:
--   * photos + carpeta privada "fotos" en Supabase Storage: fotos de
--     avance y evidencias en cada tarea (pendiente de la Fase 1) y en las
--     revisiones de calidad. Se comprimen en el teléfono antes de subir
--     (~150 KB) para no llenar el 1 GB gratis.
--   * quality_checks: lista de revisión OBLIGATORIA en las tareas de
--     "Revisión de calidad" (en el taller) e "Instalación" (al entregar).
--     Si todo está bien, la tarea se marca terminada sola; si algo falla,
--     se avisa a los dueños. No se edita ni se borra (es la constancia).
--   * transport_bookings: quién lleva el mueble (Don Gato u otro
--     transportista externo, que es un proveedor de tipo "transporte"),
--     de dónde a dónde, cuánto cuesta y, al pagar, el gasto en Finanzas.
--     Solo dueños (son montos).
-- Solo agrega objetos nuevos (no borra nada).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Revisiones de calidad
-- ---------------------------------------------------------------------
create table if not exists public.quality_checks (
  id            uuid primary key default gen_random_uuid(),
  number        bigint generated always as identity unique,
  project_id    uuid not null references public.projects (id) on delete restrict,
  task_id       uuid references public.tasks (id) on delete set null,
  work_order_id uuid references public.work_orders (id) on delete set null,
  stage         text not null check (stage in ('taller', 'entrega')),
  -- [{"label": "Medidas según el plano", "ok": true}, …]
  items         jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 60),
  result        text not null check (result in ('aprobado', 'con_observaciones', 'rechazado')),
  notes         text check (notes is null or length(notes) <= 2000),
  received_by   text check (received_by is null or length(received_by) <= 150),
  checked_by    uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  constraint quality_checks_notes_when_not_ok check (
    result = 'aprobado' or (notes is not null and length(trim(notes)) > 0))
);
comment on table public.quality_checks is
  'Revisiones de calidad (taller) y actas de entrega (instalación). Constancia: no se edita ni se borra.';
alter table public.quality_checks enable row level security;
create index if not exists quality_checks_project_idx on public.quality_checks (project_id, created_at desc);
create index if not exists quality_checks_task_idx on public.quality_checks (task_id);
create or replace trigger quality_checks_no_update before update or delete on public.quality_checks
  for each row execute function app_private.prevent_mutation();

create or replace function app_private.quality_checks_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record;
begin
  if new.task_id is not null then
    select project_id, work_order_id into t from public.tasks where id = new.task_id;
    if not found then raise exception 'La tarea no existe.' using errcode = 'P0001'; end if;
    new.project_id := coalesce(t.project_id, new.project_id);
    new.work_order_id := coalesce(new.work_order_id, t.work_order_id);
  end if;
  new.checked_by := auth.uid();
  -- El resultado sale de las casillas: todo bien = aprobado.
  if new.result = 'aprobado' and exists (
       select 1 from jsonb_array_elements(new.items) e where coalesce((e ->> 'ok')::boolean, false) = false) then
    raise exception 'Hay puntos sin marcar como bien. Elige "Con observaciones" y explica qué falta.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create or replace trigger quality_checks_before_insert before insert on public.quality_checks
  for each row execute function app_private.quality_checks_before_insert();

-- Aprobado → la tarea queda terminada. Con problemas → aviso a los dueños.
create or replace function app_private.quality_checks_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if new.task_id is not null and new.result = 'aprobado' then
    update public.tasks set status = 'completada'
    where id = new.task_id and status not in ('completada', 'cancelada');
  end if;
  if new.result <> 'aprobado' then
    select code into v_code from public.projects where id = new.project_id;
    perform app_private.notify_owners('tarea_problema',
      format('Revisión %s: %s', case new.result when 'rechazado' then 'NO aprobada' else 'con observaciones' end, v_code),
      format('%s: %s', app_private.actor_name(), left(new.notes, 300)),
      case when new.task_id is not null then format('/app/tareas/%s', new.task_id) else format('/app/proyectos/%s', new.project_id) end);
  end if;
  return new;
end;
$$;
create or replace trigger quality_checks_after_insert after insert on public.quality_checks
  for each row execute function app_private.quality_checks_after_insert();

-- ---------------------------------------------------------------------
-- 2. Fotos
-- ---------------------------------------------------------------------
create table if not exists public.photos (
  id               uuid primary key default gen_random_uuid(),
  project_id       uuid references public.projects (id) on delete restrict,
  task_id          uuid references public.tasks (id) on delete set null,
  quality_check_id uuid references public.quality_checks (id) on delete set null,
  -- Ruta dentro de la carpeta "fotos": <proyecto o "sin-proyecto">/<tarea>/<archivo>.jpg
  path             text not null unique check (length(path) between 5 and 300 and path !~ '\.\.'),
  caption          text check (caption is null or length(caption) <= 300),
  size_bytes       integer check (size_bytes is null or size_bytes between 1 and 5242880),
  created_by       uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  constraint photos_has_parent check (task_id is not null or project_id is not null)
);
comment on table public.photos is 'Fotos de avance y evidencias (archivo en Storage, carpeta privada "fotos").';
alter table public.photos enable row level security;
create index if not exists photos_task_idx on public.photos (task_id, created_at);
create index if not exists photos_project_idx on public.photos (project_id, created_at);

create or replace function app_private.photos_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.task_id is not null and new.project_id is null then
    select project_id into new.project_id from public.tasks where id = new.task_id;
  end if;
  new.created_by := auth.uid();
  return new;
end;
$$;
create or replace trigger photos_before_insert before insert on public.photos
  for each row execute function app_private.photos_before_insert();

-- Quién puede ver/subir según la ruta del archivo (1ª carpeta = proyecto,
-- 2ª = tarea).
create or replace function app_private.can_use_photo_path(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parts text[] := string_to_array(p_name, '/');
begin
  if not app_private.is_staff() then return false; end if;
  if app_private.is_owner() then return true; end if;
  if array_length(parts, 1) < 3 then return false; end if;
  if parts[2] ~ '^[0-9a-f-]{36}$' and app_private.can_see_task(parts[2]::uuid) then return true; end if;
  if parts[1] ~ '^[0-9a-f-]{36}$' and app_private.can_see_project(parts[1]::uuid) then return true; end if;
  return false;
end;
$$;

-- Carpeta privada en Storage (solo en Supabase; en las pruebas locales no existe).
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage')
     and to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('fotos', 'fotos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'fotos_read') then
      execute $p$create policy fotos_read on storage.objects for select to authenticated
        using (bucket_id = 'fotos' and app_private.can_use_photo_path(name))$p$;
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'fotos_insert') then
      execute $p$create policy fotos_insert on storage.objects for insert to authenticated
        with check (bucket_id = 'fotos' and app_private.can_use_photo_path(name))$p$;
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'fotos_delete') then
      execute $p$create policy fotos_delete on storage.objects for delete to authenticated
        using (bucket_id = 'fotos' and (app_private.is_owner() or owner_id = auth.uid()::text))$p$;
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 3. Transporte
-- ---------------------------------------------------------------------
create table if not exists public.transport_bookings (
  id             uuid primary key default gen_random_uuid(),
  task_id        uuid not null unique references public.tasks (id) on delete cascade,
  supplier_id    uuid references public.suppliers (id) on delete restrict,
  pickup         text check (pickup is null or length(pickup) <= 300),
  dropoff        text check (dropoff is null or length(dropoff) <= 300),
  cost           numeric(12,2) check (cost is null or (cost >= 0 and cost <= 100000)),
  notes          text check (notes is null or length(notes) <= 1000),
  transaction_id uuid references public.transactions (id) on delete restrict,
  created_by     uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
comment on table public.transport_bookings is
  'Transporte de una tarea: transportista externo (proveedor tipo transporte), ruta, costo y su pago en Finanzas.';
alter table public.transport_bookings enable row level security;
create or replace trigger transport_bookings_updated_at before update on public.transport_bookings
  for each row execute function app_private.set_updated_at();

-- Pagar el transporte: crea el gasto (categoría transporte) en el proyecto.
create or replace function public.pay_transport(p_task uuid, p_account uuid, p_method text, p_paid_on date)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  b public.transport_bookings;
  v_project uuid; v_title text; v_supplier text; v_tx uuid;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños registran pagos.' using errcode = '42501';
  end if;
  select * into b from public.transport_bookings where task_id = p_task for update;
  if not found or b.cost is null or b.cost <= 0 then
    raise exception 'Primero escribe cuánto cuesta el transporte.' using errcode = 'P0001';
  end if;
  if b.transaction_id is not null then
    raise exception 'Este transporte ya está pagado.' using errcode = 'P0001';
  end if;
  select project_id, title into v_project, v_title from public.tasks where id = p_task;
  select name into v_supplier from public.suppliers where id = b.supplier_id;
  insert into public.transactions (account_id, kind, category, amount, project_id, method, description, supplier_name, occurred_on)
  values (p_account, 'gasto', 'transporte', b.cost, v_project, coalesce(p_method, 'efectivo'), left('Transporte: ' || v_title, 500),
          v_supplier, coalesce(p_paid_on, (now() at time zone 'America/Guayaquil')::date))
  returning id into v_tx;
  update public.transport_bookings set transaction_id = v_tx where id = b.id;
  return v_tx;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Auditoría y permisos
-- ---------------------------------------------------------------------
create or replace trigger quality_checks_audit after insert on public.quality_checks
  for each row execute function app_private.audit_row();
create or replace trigger photos_audit after insert or delete on public.photos
  for each row execute function app_private.audit_row();
create or replace trigger transport_bookings_audit after insert or update or delete on public.transport_bookings
  for each row execute function app_private.audit_row();

revoke all on public.quality_checks, public.photos, public.transport_bookings from anon, authenticated;
grant select, insert on public.quality_checks to authenticated;
grant select, insert, delete on public.photos to authenticated;
grant select, insert, update on public.transport_bookings to authenticated;
revoke all on function public.pay_transport(uuid, uuid, text, date) from public, anon;
grant execute on function public.pay_transport(uuid, uuid, text, date) to authenticated;
revoke all on function app_private.quality_checks_before_insert(), app_private.quality_checks_after_insert(),
  app_private.photos_before_insert() from public;
grant execute on function app_private.can_use_photo_path(text) to authenticated;

create policy quality_checks_read on public.quality_checks for select to authenticated
  using ((select app_private.can_see_project(project_id))
         or (task_id is not null and (select app_private.can_see_task(task_id))));
create policy quality_checks_insert on public.quality_checks for insert to authenticated
  with check ((select app_private.is_owner())
              or (task_id is not null and (select app_private.is_task_assignee(task_id))));

create policy photos_read on public.photos for select to authenticated
  using ((select app_private.is_owner())
         or (task_id is not null and (select app_private.can_see_task(task_id)))
         or (project_id is not null and (select app_private.can_see_project(project_id))));
create policy photos_insert on public.photos for insert to authenticated
  with check ((select app_private.is_owner())
              or (task_id is not null and (select app_private.can_see_task(task_id))));
create policy photos_delete on public.photos for delete to authenticated
  using ((select app_private.is_owner()) or created_by = (select auth.uid()));

create policy transport_bookings_owner on public.transport_bookings for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
