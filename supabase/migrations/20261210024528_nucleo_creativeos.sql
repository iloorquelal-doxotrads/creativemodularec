-- =====================================================================
-- CreativeModularEC · Migración 0002 · Núcleo de CreativeOS (Fase 1)
-- ---------------------------------------------------------------------
-- Crea: roles y perfiles, CRM (clientes, prospectos, actividades),
-- proyectos (código CM-AAAA-NNNN, historial de estados, equipo),
-- tareas (varios responsables, dependencias, comentarios, recurrencia),
-- calendario (eventos, asistentes, reservas y choques de horario) y
-- notificaciones internas.
--
-- Seguridad:
--   * RLS activado en todas las tablas; sin política = sin acceso.
--   * "anon" (visitantes sin sesión) no tiene permiso sobre nada.
--   * La dueña (owner) ve y edita todo. Kitim y Luisao solo ven los
--     proyectos donde participan y las tareas asignadas a ellos, y solo
--     pueden cambiar estado, avance, horas reales y motivo de bloqueo.
--   * Nadie que no sea la dueña ve prospectos ni montos.
--   * Los cambios importantes quedan en activity_logs (auditoría).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Utilidades
-- ---------------------------------------------------------------------

-- Normaliza un teléfono de Ecuador a solo dígitos con código de país.
-- "099 123 4567" y "+593 99 123 4567" quedan iguales: 593991234567.
create or replace function app_private.normalize_phone(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when d is null or d = '' then null
    when left(d, 1) = '0' and length(d) = 10 then '593' || substr(d, 2)
    else d
  end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) s
$$;

-- ---------------------------------------------------------------------
-- 1. Roles y perfiles
-- ---------------------------------------------------------------------
create table public.roles (
  code        text primary key check (code ~ '^[a-z_]+$'),
  name        text not null,
  description text not null,
  is_active   boolean not null default true,
  sort_order  smallint not null default 0
);
comment on table public.roles is 'Roles del sistema. Los inactivos son roles futuros (aún sin permisos propios).';
alter table public.roles enable row level security;

insert into public.roles (code, name, description, is_active, sort_order) values
  ('owner',         'Dueña',              'Control total del sistema.', true, 1),
  ('kitim',         'Kitim',              'Operaciones asignadas, planificación modular, producción y compras.', true, 2),
  ('luisao',        'Luisao',             'Producción asignada, soldadura e instalación.', true, 3),
  ('comercial',     'Comercial',          'Rol futuro: ventas y prospectos.', false, 4),
  ('contabilidad',  'Contabilidad',       'Rol futuro: finanzas.', false, 5),
  ('jefe_proyecto', 'Jefe de proyecto',   'Rol futuro: coordinación de proyectos.', false, 6);

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (length(trim(full_name)) between 1 and 120),
  email       text,
  phone       text,
  role        text references public.roles (code),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.profiles is
  'Un perfil por usuario de Supabase Auth. Sin rol = cuenta pendiente, sin acceso a datos.';
comment on column public.profiles.role is 'Lo asigna la dueña. Null = sin acceso.';
alter table public.profiles enable row level security;
create index profiles_role_idx on public.profiles (role) where is_active;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function app_private.set_updated_at();

-- Crea el perfil automáticamente cuando se crea un usuario en Supabase Auth.
create or replace function app_private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, 'usuario'), '@', 1)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function app_private.handle_new_user();

-- Procedimiento seguro para la PRIMERA cuenta de dueña.
-- Solo funciona si: no hay ninguna dueña todavía Y existe exactamente un
-- usuario. No se puede llamar desde la aplicación (esquema privado, sin
-- permiso para authenticated): solo desde el panel SQL de Supabase.
create or replace function app_private.bootstrap_owner()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_users int;
  v_id uuid;
begin
  if exists (select 1 from public.profiles where role = 'owner') then
    raise exception 'Ya existe una cuenta de dueña. Este procedimiento solo sirve una vez.';
  end if;
  select count(*) into v_users from auth.users;
  if v_users <> 1 then
    raise exception 'Debe existir exactamente 1 usuario (hay %). Crea solo la cuenta de la dueña primero.', v_users;
  end if;
  select id into v_id from auth.users limit 1;
  insert into public.profiles (id, full_name, email)
    select u.id, split_part(coalesce(u.email, 'duena'), '@', 1), u.email from auth.users u where u.id = v_id
    on conflict (id) do nothing;
  update public.profiles set role = 'owner', is_active = true where id = v_id;
  return 'Listo: la cuenta quedó como dueña.';
end;
$$;
revoke all on function app_private.bootstrap_owner() from public;

-- ---------------------------------------------------------------------
-- 2. Funciones de permisos (usadas por las políticas RLS)
--    SECURITY DEFINER para leer perfiles sin recursión de políticas.
-- ---------------------------------------------------------------------
create or replace function app_private.my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = auth.uid() and p.is_active
$$;

create or replace function app_private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(app_private.my_role() = 'owner', false)
$$;

create or replace function app_private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.my_role() is not null
$$;

-- ---------------------------------------------------------------------
-- 3. CRM: clientes
-- ---------------------------------------------------------------------
create table public.clients (
  id                  uuid primary key default gen_random_uuid(),
  number              bigint generated always as identity unique,
  full_name           text not null check (length(trim(full_name)) between 2 and 200),
  phone               text check (phone is null or length(phone) <= 40),
  whatsapp            text check (whatsapp is null or length(whatsapp) <= 40),
  whatsapp_normalized text generated always as (app_private.normalize_phone(whatsapp)) stored,
  phone_normalized    text generated always as (app_private.normalize_phone(phone)) stored,
  email               text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  city                text check (city is null or length(city) <= 100),
  address             text check (address is null or length(address) <= 300),
  category            text not null default 'residencial' check (category in
                        ('residencial', 'comercial', 'arquitecto', 'disenador_interiores',
                         'constructora', 'inmobiliaria', 'inversionista', 'otro')),
  source              text not null default 'otro' check (source in
                        ('instagram', 'facebook', 'google', 'sitio_web', 'whatsapp',
                         'referido', 'arquitecto', 'otro')),
  notes               text check (notes is null or length(notes) <= 5000),
  assigned_to         uuid references public.profiles (id) on delete set null,
  archived_at         timestamptz,
  created_by          uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint clients_contact_required check (phone is not null or whatsapp is not null or email is not null)
);
comment on table public.clients is 'Clientes y contactos. No se borran: se archivan.';
alter table public.clients enable row level security;

-- Evita clientes duplicados: mismo WhatsApp o mismo correo.
create unique index clients_whatsapp_unique on public.clients (whatsapp_normalized)
  where whatsapp_normalized is not null and archived_at is null;
create unique index clients_email_unique on public.clients (lower(email))
  where email is not null and archived_at is null;
create index clients_phone_idx on public.clients (phone_normalized);
create index clients_name_idx on public.clients (lower(full_name));

create trigger clients_updated_at before update on public.clients
  for each row execute function app_private.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. CRM: prospectos (embudo de ventas)
-- ---------------------------------------------------------------------
create table public.leads (
  id               uuid primary key default gen_random_uuid(),
  number           bigint generated always as identity unique,
  client_id        uuid not null references public.clients (id) on delete restrict,
  title            text not null check (length(trim(title)) between 2 and 200),
  service_category text check (service_category is null or length(service_category) <= 100),
  stage            text not null default 'nuevo' check (stage in
                     ('nuevo', 'contactado', 'cita_medicion', 'diseno', 'preparando_cotizacion',
                      'cotizacion_enviada', 'negociacion', 'ganado', 'perdido')),
  source           text not null default 'otro' check (source in
                     ('instagram', 'facebook', 'google', 'sitio_web', 'whatsapp',
                      'referido', 'arquitecto', 'otro')),
  estimated_value  numeric(12,2) check (estimated_value is null or estimated_value >= 0),
  next_action      text check (next_action is null or length(next_action) <= 300),
  next_action_at   timestamptz,
  assigned_to      uuid references public.profiles (id) on delete set null,
  lost_reason      text check (lost_reason is null or length(lost_reason) <= 1000),
  notes            text check (notes is null or length(notes) <= 5000),
  closed_at        timestamptz,
  archived_at      timestamptz,
  created_by       uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- Regla del negocio: todo prospecto activo tiene una próxima acción con fecha.
  constraint leads_next_action_required check (
    stage in ('ganado', 'perdido')
    or (next_action is not null and length(trim(next_action)) > 0 and next_action_at is not null)
  ),
  constraint leads_lost_reason_required check (
    stage <> 'perdido' or (lost_reason is not null and length(trim(lost_reason)) > 0)
  )
);
comment on table public.leads is 'Prospectos (oportunidades de venta). Solo la dueña los ve.';
alter table public.leads enable row level security;
create index leads_client_idx on public.leads (client_id);
create index leads_stage_idx on public.leads (stage) where archived_at is null;
create index leads_next_action_idx on public.leads (next_action_at) where stage not in ('ganado', 'perdido');

create trigger leads_updated_at before update on public.leads
  for each row execute function app_private.set_updated_at();

create table public.lead_activities (
  id          bigint generated always as identity primary key,
  lead_id     uuid not null references public.leads (id) on delete restrict,
  kind        text not null default 'nota' check (kind in
                ('nota', 'llamada', 'whatsapp', 'visita', 'correo', 'reunion', 'etapa', 'sistema')),
  body        text not null check (length(trim(body)) between 1 and 5000),
  occurred_at timestamptz not null default now(),
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
comment on table public.lead_activities is 'Historial de contacto con el prospecto. Solo se agregan registros.';
alter table public.lead_activities enable row level security;
create index lead_activities_lead_idx on public.lead_activities (lead_id, occurred_at desc);

-- Al cambiar de etapa: registra el cambio y la fecha de cierre.
create or replace function app_private.leads_stage_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  labels constant jsonb := '{"nuevo":"Nuevo","contactado":"Contactado","cita_medicion":"Cita de medición",
    "diseno":"Diseño en proceso","preparando_cotizacion":"Preparando cotización",
    "cotizacion_enviada":"Cotización enviada","negociacion":"Negociación","ganado":"Ganado","perdido":"Perdido"}';
begin
  if tg_op = 'UPDATE' and new.stage is distinct from old.stage then
    insert into public.lead_activities (lead_id, kind, body, created_by)
    values (new.id, 'etapa',
      format('Etapa: %s → %s', labels ->> old.stage, labels ->> new.stage)
        || case when new.stage = 'perdido' then '. Motivo: ' || new.lost_reason else '' end,
      auth.uid());
  end if;
  return new;
end;
$$;

create or replace function app_private.leads_set_closed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.stage in ('ganado', 'perdido') then
    if tg_op = 'INSERT' or old.stage not in ('ganado', 'perdido') then
      new.closed_at := now();
    end if;
  else
    new.closed_at := null;
  end if;
  return new;
end;
$$;

create trigger leads_set_closed before insert or update of stage on public.leads
  for each row execute function app_private.leads_set_closed();
create trigger leads_stage_log after update of stage on public.leads
  for each row execute function app_private.leads_stage_change();

-- ---------------------------------------------------------------------
-- 5. Proyectos
-- ---------------------------------------------------------------------
create table app_private.project_counters (
  year       int primary key,
  last_value int not null
);
comment on table app_private.project_counters is 'Último número de proyecto usado por año (CM-AAAA-NNNN).';
alter table app_private.project_counters enable row level security;
revoke all on app_private.project_counters from public;

create table public.projects (
  id                       uuid primary key default gen_random_uuid(),
  code                     text not null unique check (code ~ '^CM-\d{4}-\d{4,}$'),
  client_id                uuid not null references public.clients (id) on delete restrict,
  lead_id                  uuid unique references public.leads (id) on delete set null,
  name                     text not null check (length(trim(name)) between 2 and 200),
  furniture_type           text check (furniture_type is null or length(furniture_type) <= 100),
  location                 text check (location is null or length(location) <= 300),
  description              text check (description is null or length(description) <= 5000),
  status                   text not null default 'diseno' check (status in
                             ('prospecto', 'diseno', 'cotizacion', 'esperando_aprobacion',
                              'esperando_anticipo', 'planificacion', 'compras', 'listo_produccion',
                              'fabricacion', 'armado', 'control_calidad', 'listo_transporte',
                              'instalacion', 'entregado', 'posventa', 'cerrado', 'cancelado')),
  priority                 text not null default 'media' check (priority in ('baja', 'media', 'alta', 'urgente')),
  workflow                 text not null default 'estandar' check (workflow in
                             ('estandar', 'fabricacion_externa', 'armado_en_sitio')),
  start_date               date,
  planned_delivery         date,
  delivery_confirmed       boolean not null default false,
  actual_delivery          date,
  notes                    text check (notes is null or length(notes) <= 5000),
  archived_at              timestamptz,
  created_by               uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint projects_dates_order check (planned_delivery is null or start_date is null or planned_delivery >= start_date),
  constraint projects_confirmed_needs_date check (not delivery_confirmed or planned_delivery is not null)
);
comment on table public.projects is 'Proyectos. El código CM-AAAA-NNNN se genera solo y no cambia.';
comment on column public.projects.delivery_confirmed is
  'La dueña aprobó comunicar esta fecha al cliente. El sistema nunca promete fechas por su cuenta.';
alter table public.projects enable row level security;
create index projects_client_idx on public.projects (client_id);
create index projects_status_idx on public.projects (status) where archived_at is null;
create index projects_delivery_idx on public.projects (planned_delivery);

create trigger projects_updated_at before update on public.projects
  for each row execute function app_private.set_updated_at();

create or replace function app_private.projects_assign_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_year int := extract(year from (now() at time zone 'America/Guayaquil'))::int;
  v_n int;
begin
  if tg_op = 'INSERT' then
    insert into app_private.project_counters as c (year, last_value) values (v_year, 1)
      on conflict (year) do update set last_value = c.last_value + 1
      returning last_value into v_n;
    new.code := format('CM-%s-%s', v_year, lpad(v_n::text, 4, '0'));
  elsif new.code is distinct from old.code then
    raise exception 'El código del proyecto no se puede cambiar.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger projects_code before insert or update of code on public.projects
  for each row execute function app_private.projects_assign_code();

create table public.project_stages (
  id         bigint generated always as identity primary key,
  project_id uuid not null references public.projects (id) on delete cascade,
  status     text not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references public.profiles (id) on delete set null
);
comment on table public.project_stages is 'Historial de estados del proyecto (línea de tiempo). Lo llena el sistema.';
alter table public.project_stages enable row level security;
create index project_stages_project_idx on public.project_stages (project_id, changed_at);

create or replace function app_private.projects_log_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.project_stages (project_id, status, changed_by)
    values (new.id, new.status, auth.uid());
  end if;
  return new;
end;
$$;

create trigger projects_status_log after insert or update of status on public.projects
  for each row execute function app_private.projects_log_status();

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  added_at   timestamptz not null default now(),
  primary key (project_id, profile_id)
);
comment on table public.project_members is 'Equipo del proyecto (quién puede verlo).';
alter table public.project_members enable row level security;
create index project_members_profile_idx on public.project_members (profile_id);

-- ---------------------------------------------------------------------
-- 6. Tareas
-- ---------------------------------------------------------------------
create table public.tasks (
  id                   uuid primary key default gen_random_uuid(),
  number               bigint generated always as identity unique,
  project_id           uuid references public.projects (id) on delete restrict,
  title                text not null check (length(trim(title)) between 2 and 200),
  description          text check (description is null or length(description) <= 5000),
  kind                 text not null default 'general' check (kind in
                         ('general', 'medicion', 'diseno', 'compra', 'fabricacion', 'armado',
                          'control_calidad', 'transporte', 'instalacion', 'entrega_proveedor',
                          'cita_cliente', 'mantenimiento', 'posventa')),
  status               text not null default 'pendiente' check (status in
                         ('pendiente', 'lista', 'en_progreso', 'bloqueada', 'en_revision',
                          'completada', 'cancelada')),
  priority             text not null default 'media' check (priority in ('baja', 'media', 'alta', 'urgente')),
  starts_at            timestamptz,
  ends_at              timestamptz,
  due_date             date,
  estimated_hours      numeric(6,2) check (estimated_hours is null or estimated_hours >= 0),
  actual_hours         numeric(6,2) check (actual_hours is null or actual_hours >= 0),
  progress             smallint not null default 0 check (progress between 0 and 100),
  blocked_reason       text check (blocked_reason is null or length(blocked_reason) <= 1000),
  recurrence           text not null default 'ninguna' check (recurrence in ('ninguna', 'semanal', 'mensual')),
  recurrence_parent_id uuid references public.tasks (id) on delete set null,
  completed_at         timestamptz,
  created_by           uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint tasks_schedule_pair check ((starts_at is null) = (ends_at is null)),
  constraint tasks_schedule_order check (ends_at is null or ends_at > starts_at),
  constraint tasks_blocked_reason check (status <> 'bloqueada' or (blocked_reason is not null and length(trim(blocked_reason)) > 0))
);
comment on table public.tasks is 'Tareas y trabajos. starts_at/ends_at las ubican en el calendario.';
alter table public.tasks enable row level security;
create index tasks_project_idx on public.tasks (project_id);
create index tasks_status_idx on public.tasks (status);
create index tasks_starts_idx on public.tasks (starts_at) where starts_at is not null;
create index tasks_due_idx on public.tasks (due_date) where due_date is not null;

create trigger tasks_updated_at before update on public.tasks
  for each row execute function app_private.set_updated_at();

create table public.task_assignees (
  task_id     uuid not null references public.tasks (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete restrict,
  assigned_at timestamptz not null default now(),
  assigned_by uuid default auth.uid() references public.profiles (id) on delete set null,
  primary key (task_id, profile_id)
);
comment on table public.task_assignees is 'Personas asignadas a cada tarea (una o varias).';
alter table public.task_assignees enable row level security;
create index task_assignees_profile_idx on public.task_assignees (profile_id);

create table public.task_dependencies (
  task_id       uuid not null references public.tasks (id) on delete cascade,
  depends_on_id uuid not null references public.tasks (id) on delete cascade,
  primary key (task_id, depends_on_id),
  constraint task_dependencies_not_self check (task_id <> depends_on_id)
);
comment on table public.task_dependencies is 'task_id no debería empezar antes de terminar depends_on_id.';
alter table public.task_dependencies enable row level security;
create index task_dependencies_depends_idx on public.task_dependencies (depends_on_id);

-- Evita dependencias circulares (A depende de B y B de A).
create or replace function app_private.task_dependencies_no_cycle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    with recursive chain(id) as (
      select new.depends_on_id
      union
      select d.depends_on_id from public.task_dependencies d join chain c on d.task_id = c.id
    )
    select 1 from chain where id = new.task_id
  ) then
    raise exception 'Dependencia circular: esa tarea ya depende de esta.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger task_dependencies_cycle before insert or update on public.task_dependencies
  for each row execute function app_private.task_dependencies_no_cycle();

create table public.task_comments (
  id         bigint generated always as identity primary key,
  task_id    uuid not null references public.tasks (id) on delete cascade,
  kind       text not null default 'comentario' check (kind in
               ('comentario', 'avance', 'problema', 'material_necesario')),
  body       text not null check (length(trim(body)) between 1 and 3000),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);
comment on table public.task_comments is 'Comentarios, avances, problemas y materiales pedidos. Solo se agregan.';
alter table public.task_comments enable row level security;
create index task_comments_task_idx on public.task_comments (task_id, created_at);
create index task_comments_created_idx on public.task_comments (created_at);

-- Visibilidad de proyectos y tareas para el equipo
create or replace function app_private.can_see_project(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_owner()
    or (app_private.is_staff() and (
      exists (select 1 from public.project_members m where m.project_id = p_project and m.profile_id = auth.uid())
      or exists (select 1 from public.tasks t join public.task_assignees a on a.task_id = t.id
                 where t.project_id = p_project and a.profile_id = auth.uid())
    ))
$$;

create or replace function app_private.is_task_assignee(p_task uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_staff()
    and exists (select 1 from public.task_assignees a where a.task_id = p_task and a.profile_id = auth.uid())
$$;

create or replace function app_private.can_see_task(p_task uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_owner()
    or app_private.is_task_assignee(p_task)
    or (app_private.is_staff() and exists (
      select 1 from public.tasks t join public.project_members m on m.project_id = t.project_id
      where t.id = p_task and m.profile_id = auth.uid()))
$$;

create or replace function app_private.can_see_client(p_client uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_owner()
    or exists (select 1 from public.projects p
               where p.client_id = p_client and app_private.can_see_project(p.id))
$$;

-- El equipo (no dueña) solo puede cambiar estado, avance, horas reales y
-- motivo de bloqueo de sus tareas. No puede cancelarlas.
create or replace function app_private.tasks_guard_team_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  allowed constant text[] := array['status', 'progress', 'actual_hours', 'blocked_reason', 'updated_at', 'completed_at'];
begin
  if app_private.is_owner() or auth.uid() is null then
    return new;
  end if;
  if (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then
    raise exception 'Solo puedes cambiar estado, avance, horas reales y motivo de bloqueo.'
      using errcode = 'insufficient_privilege';
  end if;
  if new.status = 'cancelada' and old.status <> 'cancelada' then
    raise exception 'Solo la dueña puede cancelar tareas.' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger tasks_guard before update on public.tasks
  for each row execute function app_private.tasks_guard_team_update();

-- Completar: fecha de cierre y 100 %. Bloqueo: limpiar motivo al salir.
create or replace function app_private.tasks_status_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completada' then
    new.progress := 100;
    if tg_op = 'INSERT' or old.status <> 'completada' then
      new.completed_at := now();
    end if;
  else
    new.completed_at := null;
  end if;
  if new.status <> 'bloqueada' then
    new.blocked_reason := null;
  end if;
  return new;
end;
$$;

create trigger tasks_status_fields before insert or update of status on public.tasks
  for each row execute function app_private.tasks_status_fields();

-- ---------------------------------------------------------------------
-- 7. Calendario
-- ---------------------------------------------------------------------
create table public.calendar_events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(trim(title)) between 2 and 200),
  kind        text not null default 'otro' check (kind in
                ('cita_cliente', 'medicion', 'entrega_proveedor', 'compra', 'transporte',
                 'instalacion', 'plazo_entrega', 'otro')),
  project_id  uuid references public.projects (id) on delete set null,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  location    text check (location is null or length(location) <= 300),
  notes       text check (notes is null or length(notes) <= 3000),
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint calendar_events_order check (ends_at > starts_at)
);
comment on table public.calendar_events is 'Citas, entregas de proveedores, transporte y otros eventos que no son tareas.';
alter table public.calendar_events enable row level security;
create index calendar_events_starts_idx on public.calendar_events (starts_at);
create index calendar_events_project_idx on public.calendar_events (project_id);

create trigger calendar_events_updated_at before update on public.calendar_events
  for each row execute function app_private.set_updated_at();

create table public.calendar_event_attendees (
  event_id   uuid not null references public.calendar_events (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  primary key (event_id, profile_id)
);
alter table public.calendar_event_attendees enable row level security;
create index calendar_event_attendees_profile_idx on public.calendar_event_attendees (profile_id);

create or replace function app_private.can_see_event(p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_owner()
    or (app_private.is_staff() and (
      exists (select 1 from public.calendar_event_attendees a where a.event_id = p_event and a.profile_id = auth.uid())
      or exists (select 1 from public.calendar_events e where e.id = p_event
                 and e.project_id is not null and app_private.can_see_project(e.project_id))
    ))
$$;

-- Reservas de tiempo de cada persona (tareas activas y eventos).
create view public.resource_bookings
with (security_invoker = true)
as
  select 'tarea'::text as source, t.id as source_id, a.profile_id, t.title, t.project_id,
         t.starts_at, t.ends_at
  from public.tasks t
  join public.task_assignees a on a.task_id = t.id
  where t.starts_at is not null and t.status not in ('completada', 'cancelada')
  union all
  select 'evento'::text, e.id, a.profile_id, e.title, e.project_id, e.starts_at, e.ends_at
  from public.calendar_events e
  join public.calendar_event_attendees a on a.event_id = e.id;
comment on view public.resource_bookings is 'Tiempo reservado por persona. Respeta los permisos de quien consulta.';

-- Choques de horario: la misma persona en dos cosas a la vez.
create or replace function public.schedule_conflicts(p_from timestamptz, p_to timestamptz)
returns table (
  profile_id uuid,
  a_source text, a_id uuid, a_title text, a_starts timestamptz, a_ends timestamptz,
  b_source text, b_id uuid, b_title text, b_starts timestamptz, b_ends timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.profile_id,
         a.source, a.source_id, a.title, a.starts_at, a.ends_at,
         b.source, b.source_id, b.title, b.starts_at, b.ends_at
  from public.resource_bookings a
  join public.resource_bookings b
    on a.profile_id = b.profile_id
   and (a.source, a.source_id::text) < (b.source, b.source_id::text)
   and tstzrange(a.starts_at, a.ends_at) && tstzrange(b.starts_at, b.ends_at)
  where tstzrange(a.starts_at, a.ends_at) && tstzrange(p_from, p_to)
  order by a.starts_at
$$;
comment on function public.schedule_conflicts(timestamptz, timestamptz) is
  'Devuelve pares de reservas que se cruzan para la misma persona. Avisa, no bloquea.';

-- ---------------------------------------------------------------------
-- 8. Notificaciones internas
-- ---------------------------------------------------------------------
create table public.notifications (
  id           bigint generated always as identity primary key,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in
                 ('tarea_asignada', 'tarea_estado', 'tarea_problema', 'proyecto_estado',
                  'choque_horario', 'sistema')),
  title        text not null,
  body         text,
  link         text check (link is null or link ~ '^/app(/|$)'),
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
comment on table public.notifications is 'Avisos dentro de la aplicación. Los crea el sistema; cada quien ve solo los suyos.';
alter table public.notifications enable row level security;
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;

create or replace function app_private.notify(
  p_recipient uuid, p_kind text, p_title text, p_body text, p_link text
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (recipient_id, kind, title, body, link)
  select p_recipient, p_kind, p_title, p_body, p_link
  where p_recipient is not null and p_recipient is distinct from auth.uid()
$$;

create or replace function app_private.notify_owners(
  p_kind text, p_title text, p_body text, p_link text
) returns void
language sql
security definer
set search_path = ''
as $$
  select app_private.notify(p.id, p_kind, p_title, p_body, p_link)
  from public.profiles p where p.role = 'owner' and p.is_active
$$;

create or replace function app_private.actor_name()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select full_name from public.profiles where id = auth.uid()), 'El sistema')
$$;

-- Avisa a la dueña si una persona queda en dos cosas a la vez.
create or replace function app_private.check_task_conflicts(p_task uuid, p_profile uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select distinct p.full_name, t.title as t_title, o.title as o_title, t.number
    from public.tasks t
    join public.task_assignees a on a.task_id = t.id
    join public.profiles p on p.id = a.profile_id
    join public.resource_bookings o
      on o.profile_id = a.profile_id
     and not (o.source = 'tarea' and o.source_id = t.id)
     and tstzrange(o.starts_at, o.ends_at) && tstzrange(t.starts_at, t.ends_at)
    where t.id = p_task and t.starts_at is not null and t.status not in ('completada', 'cancelada')
      and (p_profile is null or a.profile_id = p_profile)
  loop
    -- A la dueña siempre (aunque ella misma haya causado el choque), sin repetir
    -- un aviso idéntico que siga sin leer.
    insert into public.notifications (recipient_id, kind, title, body, link)
    select o.id, 'choque_horario',
           format('Choque de horario: %s', r.full_name),
           format('"%s" se cruza con "%s".', r.t_title, r.o_title),
           '/app/calendario'
    from public.profiles o
    where o.role = 'owner' and o.is_active
      and not exists (select 1 from public.notifications n
                      where n.recipient_id = o.id and n.kind = 'choque_horario' and n.read_at is null
                        and n.body = format('"%s" se cruza con "%s".', r.t_title, r.o_title));
  end loop;
end;
$$;

create or replace function app_private.task_assignees_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record;
begin
  select number, title into t from public.tasks where id = new.task_id;
  perform app_private.notify(new.profile_id, 'tarea_asignada',
    format('Nueva tarea: %s', t.title),
    format('%s te asignó la tarea T-%s.', app_private.actor_name(), lpad(t.number::text, 4, '0')),
    format('/app/tareas/%s', new.task_id));
  perform app_private.check_task_conflicts(new.task_id, new.profile_id);
  return new;
end;
$$;

create trigger task_assignees_notify after insert on public.task_assignees
  for each row execute function app_private.task_assignees_after_insert();

create or replace function app_private.tasks_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  labels constant jsonb := '{"pendiente":"Pendiente","lista":"Lista","en_progreso":"En progreso",
    "bloqueada":"Bloqueada","en_revision":"En revisión","completada":"Completada","cancelada":"Cancelada"}';
begin
  if new.status is distinct from old.status and not app_private.is_owner()
     and new.status in ('bloqueada', 'en_revision', 'completada') then
    perform app_private.notify_owners('tarea_estado',
      format('%s: %s', labels ->> new.status, new.title),
      format('%s cambió la tarea T-%s a "%s".', app_private.actor_name(), lpad(new.number::text, 4, '0'), labels ->> new.status)
        || case when new.status = 'bloqueada' then ' Motivo: ' || new.blocked_reason else '' end,
      format('/app/tareas/%s', new.id));
  end if;
  if (new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at
      or (new.status is distinct from old.status and old.status in ('completada', 'cancelada')))
     and new.starts_at is not null then
    perform app_private.check_task_conflicts(new.id);
  end if;
  -- Tarea recurrente completada: se crea la siguiente con las mismas personas.
  if new.status = 'completada' and old.status <> 'completada' and new.recurrence <> 'ninguna' then
    perform app_private.create_next_recurrence(new.id);
  end if;
  return new;
end;
$$;

create or replace function app_private.create_next_recurrence(p_task uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tasks;
  step interval;
  v_new uuid;
begin
  select * into t from public.tasks where id = p_task;
  step := case t.recurrence when 'semanal' then interval '1 week' else interval '1 month' end;
  insert into public.tasks (project_id, title, description, kind, priority, starts_at, ends_at,
                            due_date, estimated_hours, recurrence, recurrence_parent_id, created_by)
  values (t.project_id, t.title, t.description, t.kind, t.priority,
          t.starts_at + step, t.ends_at + step, (t.due_date + step)::date, t.estimated_hours,
          t.recurrence, coalesce(t.recurrence_parent_id, t.id), t.created_by)
  returning id into v_new;
  insert into public.task_assignees (task_id, profile_id, assigned_by)
    select v_new, a.profile_id, t.created_by from public.task_assignees a where a.task_id = p_task;
  return v_new;
end;
$$;

create trigger tasks_after_update after update on public.tasks
  for each row execute function app_private.tasks_after_update();

create or replace function app_private.task_comments_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record;
begin
  if new.kind in ('problema', 'material_necesario') and not app_private.is_owner() then
    select number, title into t from public.tasks where id = new.task_id;
    perform app_private.notify_owners('tarea_problema',
      format('%s en T-%s', case new.kind when 'problema' then 'Problema' else 'Material necesario' end,
             lpad(t.number::text, 4, '0')),
      format('%s: %s', app_private.actor_name(), left(new.body, 300)),
      format('/app/tareas/%s', new.task_id));
  end if;
  return new;
end;
$$;

create trigger task_comments_notify after insert on public.task_comments
  for each row execute function app_private.task_comments_after_insert();

create or replace function app_private.projects_notify_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform app_private.notify(m.profile_id, 'proyecto_estado',
      format('%s: nuevo estado', new.code),
      format('El proyecto "%s" cambió de estado.', new.name),
      format('/app/proyectos/%s', new.id))
    from public.project_members m where m.project_id = new.id;
  end if;
  return new;
end;
$$;

create trigger projects_notify_status after update of status on public.projects
  for each row execute function app_private.projects_notify_status();

-- ---------------------------------------------------------------------
-- 9. Operaciones de varias tablas (en una sola transacción)
-- ---------------------------------------------------------------------
-- Convierte un prospecto ganado en proyecto. Solo la dueña (lo exige RLS).
create or replace function public.convert_lead_to_project(
  p_lead_id uuid,
  p_name text,
  p_planned_delivery date default null
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  l public.leads;
  v_project uuid;
begin
  if not app_private.is_owner() then
    raise exception 'Solo la dueña puede convertir prospectos en proyectos.' using errcode = 'insufficient_privilege';
  end if;
  select * into l from public.leads where id = p_lead_id for update;
  if not found then
    raise exception 'Prospecto no encontrado.';
  end if;
  if exists (select 1 from public.projects where lead_id = p_lead_id) then
    raise exception 'Este prospecto ya tiene un proyecto.' using errcode = 'unique_violation';
  end if;
  insert into public.projects (client_id, lead_id, name, furniture_type, planned_delivery, status)
  values (l.client_id, l.id, coalesce(nullif(trim(p_name), ''), l.title), l.service_category, p_planned_delivery, 'diseno')
  returning id into v_project;
  update public.leads set stage = 'ganado' where id = p_lead_id and stage <> 'ganado';
  return v_project;
end;
$$;

-- ---------------------------------------------------------------------
-- 10. Auditoría
-- ---------------------------------------------------------------------
create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function app_private.audit_row();
create trigger clients_audit after insert or update or delete on public.clients
  for each row execute function app_private.audit_row();
create trigger leads_audit after insert or update or delete on public.leads
  for each row execute function app_private.audit_row();
create trigger projects_audit after insert or update or delete on public.projects
  for each row execute function app_private.audit_row();
create trigger project_members_audit after insert or update or delete on public.project_members
  for each row execute function app_private.audit_row();
create trigger tasks_audit after insert or update or delete on public.tasks
  for each row execute function app_private.audit_row();
create trigger task_assignees_audit after insert or update or delete on public.task_assignees
  for each row execute function app_private.audit_row();
create trigger calendar_events_audit after insert or update or delete on public.calendar_events
  for each row execute function app_private.audit_row();

-- ---------------------------------------------------------------------
-- 11. Permisos: nada para anon; authenticated sujeto a RLS
-- ---------------------------------------------------------------------
revoke all on public.roles, public.profiles, public.clients, public.leads, public.lead_activities,
  public.projects, public.project_stages, public.project_members, public.tasks, public.task_assignees,
  public.task_dependencies, public.task_comments, public.calendar_events, public.calendar_event_attendees,
  public.notifications, public.resource_bookings
  from anon, authenticated;
revoke all on function public.schedule_conflicts(timestamptz, timestamptz) from public, anon;
revoke all on function public.convert_lead_to_project(uuid, text, date) from public, anon;

grant select on public.roles to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.clients, public.leads, public.projects to authenticated;
grant select, insert on public.lead_activities, public.task_comments to authenticated;
grant select on public.project_stages, public.resource_bookings to authenticated;
grant select, insert, delete on public.project_members, public.task_assignees, public.task_dependencies,
  public.calendar_event_attendees to authenticated;
grant select, insert, update, delete on public.tasks, public.calendar_events to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant execute on function public.schedule_conflicts(timestamptz, timestamptz) to authenticated;
grant execute on function public.convert_lead_to_project(uuid, text, date) to authenticated;

-- La dueña puede leer la bitácora de auditoría (nadie puede editarla).
grant select on public.activity_logs to authenticated;

-- Las políticas necesitan llamar a las funciones de permisos.
grant usage on schema app_private to authenticated;
revoke all on all functions in schema app_private from public;
grant execute on function
  app_private.my_role(), app_private.is_owner(), app_private.is_staff(),
  app_private.can_see_project(uuid), app_private.can_see_task(uuid), app_private.is_task_assignee(uuid),
  app_private.can_see_client(uuid), app_private.can_see_event(uuid), app_private.normalize_phone(text)
  to authenticated;

-- ---------------------------------------------------------------------
-- 12. Políticas RLS
-- ---------------------------------------------------------------------
create policy roles_read on public.roles for select to authenticated using (true);

create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select app_private.is_staff()));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_update_owner on public.profiles for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));

-- Solo la dueña cambia roles o activa/desactiva cuentas, y nunca deja el
-- sistema sin dueña.
create or replace function app_private.profiles_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not app_private.is_owner()
     and (new.role is distinct from old.role or new.is_active is distinct from old.is_active
          or new.email is distinct from old.email) then
    raise exception 'Solo la dueña puede cambiar roles o activar cuentas.' using errcode = 'insufficient_privilege';
  end if;
  if old.role = 'owner' and old.is_active and (new.role is distinct from 'owner' or not new.is_active)
     and not exists (select 1 from public.profiles where role = 'owner' and is_active and id <> old.id) then
    raise exception 'Debe quedar al menos una cuenta de dueña activa.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles
  for each row execute function app_private.profiles_guard();

-- Clientes
create policy clients_read on public.clients for select to authenticated
  using ((select app_private.can_see_client(id)));
create policy clients_insert on public.clients for insert to authenticated
  with check ((select app_private.is_owner()));
create policy clients_update on public.clients for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));

-- Prospectos: solo la dueña
create policy leads_owner on public.leads for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy lead_activities_read on public.lead_activities for select to authenticated
  using ((select app_private.is_owner()));
create policy lead_activities_insert on public.lead_activities for insert to authenticated
  with check ((select app_private.is_owner()) and created_by = (select auth.uid()));

-- Proyectos
create policy projects_read on public.projects for select to authenticated
  using ((select app_private.can_see_project(id)));
create policy projects_insert on public.projects for insert to authenticated
  with check ((select app_private.is_owner()));
create policy projects_update on public.projects for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy project_stages_read on public.project_stages for select to authenticated
  using ((select app_private.can_see_project(project_id)));
create policy project_members_read on public.project_members for select to authenticated
  using ((select app_private.can_see_project(project_id)));
create policy project_members_write on public.project_members for insert to authenticated
  with check ((select app_private.is_owner()));
create policy project_members_delete on public.project_members for delete to authenticated
  using ((select app_private.is_owner()));

-- Tareas
create policy tasks_read on public.tasks for select to authenticated
  using ((select app_private.can_see_task(id)));
create policy tasks_insert on public.tasks for insert to authenticated
  with check ((select app_private.is_owner()));
create policy tasks_update on public.tasks for update to authenticated
  using ((select app_private.is_owner()) or (select app_private.is_task_assignee(id)))
  with check ((select app_private.is_owner()) or (select app_private.is_task_assignee(id)));
create policy tasks_delete on public.tasks for delete to authenticated
  using ((select app_private.is_owner()));

create policy task_assignees_read on public.task_assignees for select to authenticated
  using ((select app_private.can_see_task(task_id)));
create policy task_assignees_insert on public.task_assignees for insert to authenticated
  with check ((select app_private.is_owner()));
create policy task_assignees_delete on public.task_assignees for delete to authenticated
  using ((select app_private.is_owner()));

create policy task_dependencies_read on public.task_dependencies for select to authenticated
  using ((select app_private.can_see_task(task_id)));
create policy task_dependencies_insert on public.task_dependencies for insert to authenticated
  with check ((select app_private.is_owner()));
create policy task_dependencies_delete on public.task_dependencies for delete to authenticated
  using ((select app_private.is_owner()));

create policy task_comments_read on public.task_comments for select to authenticated
  using ((select app_private.can_see_task(task_id)));
create policy task_comments_insert on public.task_comments for insert to authenticated
  with check ((select app_private.can_see_task(task_id)) and created_by = (select auth.uid()));

-- Calendario
create policy calendar_events_read on public.calendar_events for select to authenticated
  using ((select app_private.can_see_event(id)));
create policy calendar_events_insert on public.calendar_events for insert to authenticated
  with check ((select app_private.is_owner()));
create policy calendar_events_update on public.calendar_events for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy calendar_events_delete on public.calendar_events for delete to authenticated
  using ((select app_private.is_owner()));
create policy calendar_event_attendees_read on public.calendar_event_attendees for select to authenticated
  using ((select app_private.can_see_event(event_id)));
create policy calendar_event_attendees_insert on public.calendar_event_attendees for insert to authenticated
  with check ((select app_private.is_owner()));
create policy calendar_event_attendees_delete on public.calendar_event_attendees for delete to authenticated
  using ((select app_private.is_owner()));

-- Notificaciones: cada quien las suyas
create policy notifications_read on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()));
create policy notifications_mark_read on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));

-- Auditoría: solo la dueña
create policy activity_logs_owner_read on public.activity_logs for select to authenticated
  using ((select app_private.is_owner()));
