-- =====================================================================
-- CreativeModularEC · Migración 0001 · Fundación (Fase 0)
-- ---------------------------------------------------------------------
-- Qué hace:
--   1. Crea el esquema privado `app_private` para funciones internas.
--   2. Crea la función estándar para mantener `updated_at`.
--   3. Crea la bitácora de auditoría `activity_logs` (solo se agrega,
--      nunca se edita ni se borra) y el disparador genérico para auditar
--      cualquier tabla que se cree en fases siguientes.
--
-- Qué NO hace todavía: tablas de negocio (clientes, proyectos, etc.).
-- Esas llegan en la Fase 1 con sus políticas de Row Level Security.
-- =====================================================================

create schema if not exists app_private;
revoke all on schema app_private from public;

comment on schema app_private is
  'Funciones y datos internos. Nunca se expone por la API pública.';

-- ---------------------------------------------------------------------
-- 1. updated_at automático
-- ---------------------------------------------------------------------
create or replace function app_private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function app_private.set_updated_at() is
  'Disparador BEFORE UPDATE: actualiza la columna updated_at.';

-- ---------------------------------------------------------------------
-- 2. Bitácora de auditoría (inmutable)
-- ---------------------------------------------------------------------
create table public.activity_logs (
  id           bigint generated always as identity primary key,
  occurred_at  timestamptz not null default now(),
  actor_id     uuid,                       -- usuario que hizo el cambio (auth.uid())
  table_name   text not null,
  record_id    text,
  action       text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data     jsonb,
  new_data     jsonb
);

comment on table public.activity_logs is
  'Historial de cambios. Solo se agregan filas: no se editan ni se borran.';

create index activity_logs_table_record_idx
  on public.activity_logs (table_name, record_id);
create index activity_logs_occurred_at_idx
  on public.activity_logs (occurred_at desc);
create index activity_logs_actor_idx
  on public.activity_logs (actor_id);

-- Seguridad: RLS activado y SIN políticas = nadie lo lee desde la app
-- hasta que la Fase 1 defina que solo la dueña puede consultarlo.
alter table public.activity_logs enable row level security;
revoke all on table public.activity_logs from anon, authenticated;

-- Inmutabilidad: bloquea UPDATE y DELETE para todos, incluso administradores
-- conectados por la API. Una corrección se registra como un evento nuevo.
create or replace function app_private.prevent_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'La tabla % es de solo agregar: no se puede % registros.',
    tg_table_name, lower(tg_op)
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger activity_logs_no_update
  before update or delete on public.activity_logs
  for each row execute function app_private.prevent_mutation();

create trigger activity_logs_no_truncate
  before truncate on public.activity_logs
  for each statement execute function app_private.prevent_mutation();

-- ---------------------------------------------------------------------
-- 3. Disparador genérico de auditoría
--    Uso en fases siguientes:
--      create trigger clients_audit
--        after insert or update or delete on public.clients
--        for each row execute function app_private.audit_row();
-- ---------------------------------------------------------------------
create or replace function app_private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
begin
  insert into public.activity_logs (actor_id, table_name, record_id, action, old_data, new_data)
  values (
    auth.uid(),
    tg_table_name,
    coalesce(v_new ->> 'id', v_old ->> 'id'),
    tg_op,
    v_old,
    v_new
  );
  return coalesce(new, old);
end;
$$;

comment on function app_private.audit_row() is
  'Disparador AFTER INSERT/UPDATE/DELETE: registra el cambio en activity_logs.';

revoke all on function app_private.audit_row() from public;
revoke all on function app_private.set_updated_at() from public;
revoke all on function app_private.prevent_mutation() from public;
