-- Kitim es co-dueño (decisión de Ivanna, 10 dic 2026).
-- * is_owner()  = "dueños del negocio" (owner y kitim): ven y manejan clientes,
--   prospectos, proyectos, tareas, calendario, montos y auditoría.
-- * is_admin()  = solo la cuenta "owner" (Dueña): cambia roles, activa cuentas
--   y la configuración del sistema. Kitim NO puede desconfigurar el sistema.
-- Las políticas RLS existentes ya llaman a is_owner(), así que heredan el cambio.

create or replace function app_private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(app_private.my_role() = 'owner', false)
$$;

create or replace function app_private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(app_private.my_role() in ('owner', 'kitim'), false)
$$;
comment on function app_private.is_owner() is 'Dueños del negocio: owner y kitim (co-dueño).';
comment on function app_private.is_admin() is 'Administración del sistema (roles, cuentas, configuración): solo owner.';

revoke all on function app_private.is_admin() from public;
grant execute on function app_private.is_admin() to authenticated;

-- Roles y cuentas: solo la Dueña (administradora).
drop policy profiles_update_owner on public.profiles;
create policy profiles_update_admin on public.profiles for update to authenticated
  using ((select app_private.is_admin())) with check ((select app_private.is_admin()));

create or replace function app_private.profiles_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not app_private.is_admin()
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

-- Avisos de "dueños" (choques, tareas bloqueadas, material): a Ivanna y a Kitim.
create or replace function app_private.notify_owners(
  p_kind text, p_title text, p_body text, p_link text
) returns void
language sql
security definer
set search_path = ''
as $$
  select app_private.notify(p.id, p_kind, p_title, p_body, p_link)
  from public.profiles p where p.role in ('owner', 'kitim') and p.is_active
$$;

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
    -- A los dueños siempre (aunque ella misma haya causado el choque), sin repetir
    -- un aviso idéntico que siga sin leer.
    insert into public.notifications (recipient_id, kind, title, body, link)
    select o.id, 'choque_horario',
           format('Choque de horario: %s', r.full_name),
           format('"%s" se cruza con "%s".', r.t_title, r.o_title),
           '/app/calendario'
    from public.profiles o
    where o.role in ('owner', 'kitim') and o.is_active
      and not exists (select 1 from public.notifications n
                      where n.recipient_id = o.id and n.kind = 'choque_horario' and n.read_at is null
                        and n.body = format('"%s" se cruza con "%s".', r.t_title, r.o_title));
  end loop;
end;
$$;

-- El aviso a los dueños se dispara cuando cambia algo alguien que no es la
-- administradora (así Ivanna se entera también de lo que hace Kitim).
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
  if new.status is distinct from old.status and not app_private.is_admin()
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

create or replace function app_private.task_comments_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record;
begin
  if new.kind in ('problema', 'material_necesario') and not app_private.is_admin() then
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

update public.roles
set name = 'Kitim (co-dueño)',
    description = 'Co-dueño: ve todo el negocio (clientes, prospectos, proyectos, montos, finanzas). No cambia configuración ni cuentas.'
where code = 'kitim';
update public.roles set description = 'Control total del sistema: configuración, cuentas y roles.' where code = 'owner';
