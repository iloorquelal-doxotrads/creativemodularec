-- Pruebas de la migración de fundación. Cada bloque falla con un error
-- claro si algo no se cumple.
\set ON_ERROR_STOP on

-- Tabla de prueba auditada (solo existe dentro de esta prueba)
create table public.prueba_auditoria (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  updated_at timestamptz not null default now()
);
create trigger prueba_updated_at before update on public.prueba_auditoria
  for each row execute function app_private.set_updated_at();
create trigger prueba_audit after insert or update or delete on public.prueba_auditoria
  for each row execute function app_private.audit_row();

-- 1. La auditoría registra INSERT, UPDATE y DELETE con el usuario
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.prueba_auditoria (nombre) values ('PRUEBA cliente');
update public.prueba_auditoria set nombre = 'PRUEBA cliente editado';
delete from public.prueba_auditoria;

do $$
declare n int; actor uuid;
begin
  select count(*) into n from public.activity_logs where table_name = 'prueba_auditoria';
  if n <> 3 then raise exception 'FALLÓ: se esperaban 3 registros de auditoría, hay %', n; end if;
  select distinct actor_id into actor from public.activity_logs where table_name = 'prueba_auditoria';
  if actor <> '11111111-1111-1111-1111-111111111111' then raise exception 'FALLÓ: actor_id incorrecto'; end if;
  if not exists (select 1 from public.activity_logs where action = 'UPDATE'
                 and old_data->>'nombre' = 'PRUEBA cliente'
                 and new_data->>'nombre' = 'PRUEBA cliente editado') then
    raise exception 'FALLÓ: el UPDATE no guardó valores antes/después';
  end if;
  raise notice 'OK: auditoría de INSERT/UPDATE/DELETE';
end $$;

-- 2. La bitácora no se puede editar ni borrar
do $$
begin
  begin
    update public.activity_logs set table_name = 'x';
    raise exception 'FALLÓ: se permitió editar la bitácora';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.activity_logs;
    raise exception 'FALLÓ: se permitió borrar la bitácora';
  exception when insufficient_privilege then null;
  end;
  begin
    truncate public.activity_logs;
    raise exception 'FALLÓ: se permitió vaciar la bitácora';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: la bitácora es inmutable';
end $$;

-- 3. Usuarios de la app (anon / authenticated) no pueden leer la bitácora
do $$
begin
  -- Desde la Fase 1, authenticated tiene SELECT pero RLS solo deja ver a la dueña
  -- (se prueba en 0002). anon nunca.
  if has_table_privilege('anon', 'public.activity_logs', 'select') then
    raise exception 'FALLÓ: anon puede leer activity_logs';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.activity_logs'::regclass) then
    raise exception 'FALLÓ: RLS no está activado en activity_logs';
  end if;
  if has_schema_privilege('anon', 'app_private', 'usage') then
    raise exception 'FALLÓ: anon tiene acceso al esquema privado';
  end if;
  raise notice 'OK: permisos y RLS';
end $$;

-- 4. updated_at se actualiza solo
do $$
declare antes timestamptz; despues timestamptz;
begin
  insert into public.prueba_auditoria (nombre, updated_at) values ('PRUEBA', now() - interval '1 day')
    returning updated_at into antes;
  update public.prueba_auditoria set nombre = 'PRUEBA 2' returning updated_at into despues;
  if despues <= antes then raise exception 'FALLÓ: updated_at no cambió'; end if;
  raise notice 'OK: updated_at automático';
end $$;
