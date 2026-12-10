-- Simula lo mínimo de Supabase (roles y auth.uid()) para probar las
-- migraciones en un PostgreSQL normal, sin Docker. Solo para pruebas.
do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

create schema if not exists auth;
create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- Supabase da por defecto estos permisos a las tablas nuevas de "public":
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;

-- Tabla mínima de usuarios de Supabase Auth (la real tiene muchas más columnas).
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
