-- =====================================================================
-- CreativeModularEC · Posventa y Marketing
-- ---------------------------------------------------------------------
-- Crea:
--   * after_sales_cases: garantías, reclamos, ajustes y mantenimientos
--     de proyectos ya entregados. Cada caso puede tener una tarea de
--     reparación (tasks.kind = 'posventa').
--   * after_sales_followups: seguimiento después de entregar. Cuando un
--     proyecto pasa a "entregado" se crean solos 3 recordatorios:
--     llamar a los 7 días, pedir reseña y fotos a los 15 días y revisión
--     de mantenimiento a los 6 meses.
--   * marketing_posts: plan de publicaciones (Instagram, Facebook, etc.)
--     ligado a los trabajos del portafolio y a los proyectos.
-- Solo los dueños (Ivanna y Kitim) ven y editan estas tablas.
-- Solo agrega objetos nuevos (no borra nada).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Casos de posventa
-- ---------------------------------------------------------------------
create table if not exists public.after_sales_cases (
  id           uuid primary key default gen_random_uuid(),
  number       bigint generated always as identity unique,
  project_id   uuid not null references public.projects (id) on delete restrict,
  client_id    uuid references public.clients (id) on delete restrict,
  kind         text not null default 'reclamo' check (kind in
                 ('garantia', 'reclamo', 'ajuste', 'mantenimiento', 'consulta')),
  title        text not null check (length(trim(title)) between 2 and 200),
  description  text check (description is null or length(description) <= 5000),
  status       text not null default 'abierto' check (status in ('abierto', 'en_proceso', 'resuelto', 'cerrado')),
  priority     text not null default 'media' check (priority in ('baja', 'media', 'alta', 'urgente')),
  reported_on  date not null default ((now() at time zone 'America/Guayaquil')::date),
  task_id      uuid unique references public.tasks (id) on delete set null,
  resolution   text check (resolution is null or length(resolution) <= 3000),
  resolved_at  timestamptz,
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint after_sales_resolution_required check (
    status not in ('resuelto', 'cerrado') or (resolution is not null and length(trim(resolution)) > 0)
  )
);
comment on table public.after_sales_cases is 'Posventa: garantías, reclamos, ajustes y mantenimientos de trabajos entregados.';
alter table public.after_sales_cases enable row level security;
create index if not exists after_sales_cases_project_idx on public.after_sales_cases (project_id);
create index if not exists after_sales_cases_open_idx on public.after_sales_cases (status) where status in ('abierto', 'en_proceso');

create or replace trigger after_sales_cases_updated_at before update on public.after_sales_cases
  for each row execute function app_private.set_updated_at();
create or replace trigger after_sales_cases_audit after insert or update or delete on public.after_sales_cases
  for each row execute function app_private.audit_row();

-- Toma el cliente del proyecto y marca la fecha de solución.
create or replace function app_private.after_sales_cases_fill()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.project_id is distinct from old.project_id then
    select p.client_id into new.client_id from public.projects p where p.id = new.project_id;
  end if;
  if new.status in ('resuelto', 'cerrado') then
    if tg_op = 'INSERT' or old.status not in ('resuelto', 'cerrado') then new.resolved_at := now(); end if;
  else
    new.resolved_at := null;
  end if;
  return new;
end;
$$;
create or replace trigger after_sales_cases_fill before insert or update on public.after_sales_cases
  for each row execute function app_private.after_sales_cases_fill();

-- Aviso a los dueños cuando entra un caso nuevo.
create or replace function app_private.after_sales_cases_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_code text;
begin
  select p.code into v_code from public.projects p where p.id = new.project_id;
  perform app_private.notify_owners('sistema', 'Posventa: ' || new.title,
    'Proyecto ' || coalesce(v_code, '') || '. Caso n.º ' || new.number || '.', '/app/posventa/' || new.id);
  return new;
end;
$$;
create or replace trigger after_sales_cases_notify after insert on public.after_sales_cases
  for each row execute function app_private.after_sales_cases_notify();

-- ---------------------------------------------------------------------
-- 2. Seguimiento después de entregar
-- ---------------------------------------------------------------------
create table if not exists public.after_sales_followups (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete restrict,
  kind        text not null check (kind in ('llamada', 'resena', 'mantenimiento', 'otro')),
  title       text not null check (length(trim(title)) between 2 and 200),
  due_on      date not null,
  done_at     timestamptz,
  result      text check (result is null or length(result) <= 2000),
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
comment on table public.after_sales_followups is 'Recordatorios de seguimiento a clientes después de entregar.';
alter table public.after_sales_followups enable row level security;
create index if not exists after_sales_followups_due_idx on public.after_sales_followups (due_on) where done_at is null;
-- Los automáticos no se repiten si el proyecto vuelve a "entregado".
create unique index if not exists after_sales_followups_auto_unique on public.after_sales_followups (project_id, kind)
  where kind in ('llamada', 'resena', 'mantenimiento');

create or replace function app_private.projects_after_sales_followups()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare d date;
begin
  if new.status = 'entregado' and (tg_op = 'INSERT' or old.status is distinct from 'entregado') then
    d := coalesce(new.actual_delivery, (now() at time zone 'America/Guayaquil')::date);
    insert into public.after_sales_followups (project_id, kind, title, due_on)
    values
      (new.id, 'llamada', 'Llamar al cliente: ¿todo bien con el mueble?', d + 7),
      (new.id, 'resena', 'Pedir reseña, permiso para publicarla y fotos del mueble en uso', d + 15),
      (new.id, 'mantenimiento', 'Revisión de mantenimiento (bisagras, rieles, nivelación)', d + 180)
    on conflict do nothing;
  end if;
  return new;
end;
$$;
create or replace trigger projects_after_sales_followups after insert or update of status on public.projects
  for each row execute function app_private.projects_after_sales_followups();

-- ---------------------------------------------------------------------
-- 3. Plan de publicaciones (marketing)
-- ---------------------------------------------------------------------
create table if not exists public.marketing_posts (
  id                 uuid primary key default gen_random_uuid(),
  title              text not null check (length(trim(title)) between 2 and 200),
  channel            text not null default 'instagram_feed' check (channel in
                       ('instagram_feed', 'instagram_historia', 'instagram_reel', 'facebook', 'tiktok',
                        'whatsapp_estado', 'otro')),
  status             text not null default 'idea' check (status in ('idea', 'preparando', 'programada', 'publicada', 'descartada')),
  planned_on         date,
  published_on       date,
  portfolio_item_id  uuid references public.portfolio_items (id) on delete set null,
  project_id         uuid references public.projects (id) on delete set null,
  caption            text check (caption is null or length(caption) <= 2200),
  link               text check (link is null or (length(link) <= 500 and link ~* '^https?://')),
  notes              text check (notes is null or length(notes) <= 2000),
  created_by         uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint marketing_posts_published_date check (status <> 'publicada' or published_on is not null)
);
comment on table public.marketing_posts is 'Plan de publicaciones en redes, con los trabajos reales del portafolio.';
alter table public.marketing_posts enable row level security;
create index if not exists marketing_posts_planned_idx on public.marketing_posts (planned_on);
create or replace trigger marketing_posts_updated_at before update on public.marketing_posts
  for each row execute function app_private.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. Permisos: solo dueños (Ivanna y Kitim)
-- ---------------------------------------------------------------------
revoke all on public.after_sales_cases, public.after_sales_followups, public.marketing_posts from anon, authenticated;
grant select, insert, update on public.after_sales_cases, public.after_sales_followups, public.marketing_posts to authenticated;
grant delete on public.after_sales_followups, public.marketing_posts to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'after_sales_cases' and policyname = 'after_sales_cases_owner') then
    create policy after_sales_cases_owner on public.after_sales_cases for all to authenticated
      using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'after_sales_followups' and policyname = 'after_sales_followups_owner') then
    create policy after_sales_followups_owner on public.after_sales_followups for all to authenticated
      using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'marketing_posts' and policyname = 'marketing_posts_owner') then
    create policy marketing_posts_owner on public.marketing_posts for all to authenticated
      using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
  end if;
end $$;

-- Proyectos que ya estaban entregados: crear su seguimiento (desde hoy).
insert into public.after_sales_followups (project_id, kind, title, due_on)
select p.id, v.kind, v.title, coalesce(p.actual_delivery, (now() at time zone 'America/Guayaquil')::date) + v.days
from public.projects p
cross join (values
  ('llamada', 'Llamar al cliente: ¿todo bien con el mueble?', 7),
  ('resena', 'Pedir reseña, permiso para publicarla y fotos del mueble en uso', 15),
  ('mantenimiento', 'Revisión de mantenimiento (bisagras, rieles, nivelación)', 180)
) as v(kind, title, days)
where p.status in ('entregado', 'posventa') and p.archived_at is null
on conflict do nothing;
