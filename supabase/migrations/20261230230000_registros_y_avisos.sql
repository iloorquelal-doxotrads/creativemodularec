-- =====================================================================
-- CreativeModularEC · Registros por audio y avisos al teléfono
-- ---------------------------------------------------------------------
-- Pedido de Ivanna (30 dic 2026): que Kitim registre lo que hace sin
-- "usar un sistema". Crea:
--   * field_reports: lo que el equipo cuenta con un audio, una foto o un
--     texto. Queda "nuevo" hasta que un dueño lo revisa y lo pasa a donde va.
--   * Carpeta privada "audios" en Storage.
--   * push_subscriptions: teléfonos que aceptaron recibir avisos.
--   * Avisos programados (lunes a sábado): mañana (tareas y clientes por
--     atender), tarde y recordatorio para Kitim e Ivanna, y resumen para la Dueña. Los revisa pg_cron cada 5
--     minutos y los envía la función "avisos" de Supabase.
-- Solo agrega objetos nuevos (no borra nada).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Registros
-- ---------------------------------------------------------------------
create table if not exists public.field_reports (
  id            uuid primary key default gen_random_uuid(),
  number        bigint generated always as identity unique,
  profile_id    uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  kind          text not null default 'nota' check (kind in
                  ('terminado', 'avance', 'compra', 'material', 'problema', 'nota')),
  body          text check (body is null or length(body) <= 5000),
  audio_paths   text[] not null default '{}' check (cardinality(audio_paths) <= 10),
  photo_paths   text[] not null default '{}' check (cardinality(photo_paths) <= 20),
  project_id    uuid references public.projects (id) on delete set null,
  status        text not null default 'nuevo' check (status in ('nuevo', 'revisado', 'descartado')),
  reviewed_by   uuid references public.profiles (id) on delete set null,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint field_reports_not_empty check (
    length(trim(coalesce(body, ''))) > 0 or cardinality(audio_paths) > 0 or cardinality(photo_paths) > 0)
);
comment on table public.field_reports is
  'Lo que el equipo cuenta por audio, foto o texto. Un dueño lo revisa y lo pasa a donde corresponde.';
alter table public.field_reports enable row level security;
create index if not exists field_reports_status_idx on public.field_reports (status, created_at desc);
create index if not exists field_reports_profile_idx on public.field_reports (profile_id, created_at desc);
create index if not exists field_reports_project_idx on public.field_reports (project_id);
create or replace trigger field_reports_updated_at before update on public.field_reports
  for each row execute function app_private.set_updated_at();

create or replace function app_private.field_reports_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'nuevo';
    new.reviewed_by := null;
    new.reviewed_at := null;
    return new;
  end if;
  if new.status is distinct from old.status then
    if not app_private.is_owner() then
      raise exception 'Solo los dueños revisan los registros.' using errcode = 'insufficient_privilege';
    end if;
    new.reviewed_by := case when new.status = 'nuevo' then null else auth.uid() end;
    new.reviewed_at := case when new.status = 'nuevo' then null else now() end;
  end if;
  return new;
end;
$$;
create or replace trigger field_reports_guard before insert or update on public.field_reports
  for each row execute function app_private.field_reports_guard();

-- Aviso dentro de CreativeOS a los dueños (menos a quien lo mandó).
create or replace function app_private.field_reports_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app_private.notify_owners('sistema',
    format('%s mandó un registro', app_private.actor_name()),
    left(coalesce(nullif(trim(new.body), ''),
      case when cardinality(new.audio_paths) > 0 then 'Audio sin texto: escúchalo.' else 'Foto.' end), 300),
    '/app/registros');
  return new;
end;
$$;
create or replace trigger field_reports_after_insert after insert on public.field_reports
  for each row execute function app_private.field_reports_after_insert();
create or replace trigger field_reports_audit after insert or update on public.field_reports
  for each row execute function app_private.audit_row();

revoke all on public.field_reports from anon, authenticated;
grant select, insert on public.field_reports to authenticated;
grant update (kind, body, project_id, audio_paths, photo_paths, status) on public.field_reports to authenticated;

create policy field_reports_read on public.field_reports for select to authenticated
  using ((select app_private.is_owner()) or (profile_id = (select auth.uid()) and (select app_private.is_staff())));
create policy field_reports_insert on public.field_reports for insert to authenticated
  with check (profile_id = (select auth.uid()) and (select app_private.is_staff()));
create policy field_reports_update on public.field_reports for update to authenticated
  using ((select app_private.is_owner())
         or (profile_id = (select auth.uid()) and status = 'nuevo' and (select app_private.is_staff())))
  with check ((select app_private.is_owner())
         or (profile_id = (select auth.uid()) and (select app_private.is_staff())));

-- Fotos de registros: registros/<persona>/<archivo>.jpg en la carpeta "fotos".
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
  if parts[1] = 'registros' then return parts[2] = auth.uid()::text; end if;
  if parts[2] ~ '^[0-9a-f-]{36}$' and app_private.can_see_task(parts[2]::uuid) then return true; end if;
  if parts[1] ~ '^[0-9a-f-]{36}$' and app_private.can_see_project(parts[1]::uuid) then return true; end if;
  return false;
end;
$$;

-- Audios: <persona>/<archivo>. Cada quien sube y oye los suyos; los dueños, todos.
create or replace function app_private.can_use_audio_path(p_name text, p_write boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_staff()
    and (split_part(p_name, '/', 1) = auth.uid()::text or (not p_write and app_private.is_owner()))
$$;
revoke all on function app_private.can_use_audio_path(text, boolean),
  app_private.field_reports_guard(), app_private.field_reports_after_insert() from public;
grant execute on function app_private.can_use_audio_path(text, boolean) to authenticated;

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('audios', 'audios', false, 5242880, array['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/aac'])
    on conflict (id) do nothing;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'audios_read') then
      execute $p$create policy audios_read on storage.objects for select to authenticated
        using (bucket_id = 'audios' and app_private.can_use_audio_path(name, false))$p$;
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'audios_insert') then
      execute $p$create policy audios_insert on storage.objects for insert to authenticated
        with check (bucket_id = 'audios' and app_private.can_use_audio_path(name, true))$p$;
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Teléfonos que reciben avisos
-- ---------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Solo los servicios de avisos de Google, Apple, Mozilla y Microsoft.
  endpoint    text not null unique check (length(endpoint) <= 1000 and endpoint ~
                '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  p256dh      text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth        text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  created_at  timestamptz not null default now(),
  last_ok_at  timestamptz
);
comment on table public.push_subscriptions is 'Teléfonos donde cada persona aceptó recibir avisos.';
alter table public.push_subscriptions enable row level security;
create index if not exists push_subscriptions_profile_idx on public.push_subscriptions (profile_id);
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
create policy push_subscriptions_own_read on public.push_subscriptions for select to authenticated
  using (profile_id = (select auth.uid()));
create policy push_subscriptions_own_delete on public.push_subscriptions for delete to authenticated
  using (profile_id = (select auth.uid()));

-- Guarda el teléfono a nombre de quien tiene la sesión abierta en él.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app_private.is_staff() then
    raise exception 'Solo el equipo puede activar avisos.' using errcode = 'insufficient_privilege';
  end if;
  insert into public.push_subscriptions (profile_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set profile_id = excluded.profile_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Avisos programados
-- ---------------------------------------------------------------------
create table if not exists app_private.push_config (
  id            boolean primary key default true check (id),
  function_url  text not null default 'https://funwzeaitkacxnxqentj.supabase.co/functions/v1/avisos',
  -- La función "avisos" solo obedece si recibe esta clave.
  cron_secret   text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  -- Par de claves de los avisos; las crea la función la primera vez.
  vapid_public  text,
  vapid_private jsonb,
  -- Horas de Ecuador. Días: 1 = lunes … 7 = domingo.
  days          int[] not null default '{1,2,3,4,5,6}',
  morning_at    time not null default '07:00',
  evening_at    time not null default '17:30',
  followup_at   time not null default '19:00',
  summary_at    time not null default '19:30'
);
alter table app_private.push_config enable row level security;
insert into app_private.push_config (id) values (true) on conflict (id) do nothing;

create table if not exists app_private.push_sent (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  slot       text not null,
  sent_at    timestamptz not null default now(),
  primary key (profile_id, day, slot)
);
alter table app_private.push_sent enable row level security;
revoke all on app_private.push_config, app_private.push_sent from public, anon, authenticated;

-- Qué avisos tocan en este momento y aún no se han enviado.
create or replace function app_private.push_pending(p_now timestamptz)
returns table (profile_id uuid, day date, slot text, title text, body text, url text)
language sql
stable
security definer
set search_path = ''
as $$
  with cfg as (
    select c.*, (p_now at time zone 'America/Guayaquil')::date as d,
           (p_now at time zone 'America/Guayaquil')::time as t
    from app_private.push_config c
  ),
  people as (
    select p.id, p.role, split_part(trim(p.full_name), ' ', 1) as name
    from public.profiles p
    where p.is_active and p.role in ('kitim', 'owner')
      and exists (select 1 from public.push_subscriptions s where s.profile_id = p.id)
  ),
  slots as (
    select r.role, x.slot, x.at, x.span
    from cfg
    cross join (values ('kitim'), ('owner')) r(role)
    cross join lateral (values
      ('manana', cfg.morning_at, interval '3 hours'),
      ('tarde', cfg.evening_at, interval '80 minutes'),
      ('recordatorio', cfg.followup_at, interval '25 minutes')) x(slot, at, span)
    union all select 'owner', 'resumen', summary_at, interval '2 hours' from cfg
  ),
  due as (
    select pe.id, pe.name, s.slot, cfg.d
    from cfg
    join slots s on cfg.t >= s.at and cfg.t < s.at + s.span
    join people pe on pe.role = s.role
    where extract(isodow from cfg.d)::int = any (cfg.days)
      and not exists (select 1 from app_private.push_sent x
                      where x.profile_id = pe.id and x.day = cfg.d and x.slot = s.slot)
  ),
  today_tasks as (
    select d.id as profile_id, count(*) as n,
           string_agg(t.title, ', ' order by t.starts_at nulls last, t.number) filter (where t.rn <= 3) as titles
    from (select distinct id, d from due where slot = 'manana') d
    join lateral (
      select t.title, t.starts_at, t.number, row_number() over (order by t.starts_at nulls last, t.number) as rn
      from public.tasks t join public.task_assignees a on a.task_id = t.id
      where a.profile_id = d.id and t.status not in ('completada', 'cancelada')
        and (t.status = 'en_progreso' or t.due_date <= d.d
             or (t.starts_at at time zone 'America/Guayaquil')::date <= d.d)
    ) t on true
    group by d.id
  ),
  -- Clientes a los que hay que llamar o escribir hoy (próxima acción vencida o de hoy).
  calls as (
    select count(*) as n, string_agg(x.full_name, ', ' order by x.next_action_at) filter (where x.rn <= 3) as names
    from (select c.full_name, l.next_action_at, row_number() over (order by l.next_action_at) as rn
          from cfg, public.leads l join public.clients c on c.id = l.client_id
          where l.archived_at is null and l.stage not in ('ganado', 'perdido')
            and (l.next_action_at at time zone 'America/Guayaquil')::date <= cfg.d) x
  ),
  team as (
    select k.name,
      (select count(*) from public.field_reports r
        where r.profile_id = k.id and (r.created_at at time zone 'America/Guayaquil')::date = cfg.d) as reports,
      (select count(*) from public.tasks t join public.task_assignees a on a.task_id = t.id
        where a.profile_id = k.id and t.status = 'completada'
          and (t.completed_at at time zone 'America/Guayaquil')::date = cfg.d) as done
    from cfg, (select id, split_part(trim(full_name), ' ', 1) as name
               from public.profiles where role = 'kitim' and is_active) k
  )
  select due.id, due.d, due.slot,
    case due.slot
      when 'manana' then format('Buenos días, %s', due.name)
      when 'tarde' then format('%s, ¿qué hiciste hoy?', due.name)
      when 'recordatorio' then format('%s, falta contar tu día', due.name)
      else 'Resumen del día'
    end,
    case due.slot
      when 'manana' then coalesce(nullif(concat_ws(' ',
        (select 'Hoy te toca: ' || left(tt.titles, 200) || case when tt.n > 3 then format(' y %s más', tt.n - 3) else '' end || '.'
         from today_tasks tt where tt.profile_id = due.id),
        (select 'Clientes por atender: ' || left(calls.names, 150) || case when calls.n > 3 then format(' y %s más', calls.n - 3) else '' end || '.'
         from calls where calls.n > 0)), ''),
        'Toca aquí y cuéntame con un audio qué vas a hacer hoy.')
      when 'tarde' then 'Toca aquí y mándame un audio: qué terminaste, qué compraste y qué falta.'
      when 'recordatorio' then 'Toca aquí, aprieta el botón y habla. Es un minuto.'
      else (select coalesce(string_agg(case when team.reports + team.done = 0
                 then format('%s no registró nada hoy.', team.name)
                 else format('%s hoy: registros %s, tareas terminadas %s.', team.name, team.reports, team.done) end, ' '), '')
            from team)
           || (select format(' Por revisar: %s.', count(*)) from public.field_reports where status = 'nuevo')
    end,
    case when due.slot = 'resumen' then '/app/registros' else '/app' end
  from due
  where due.slot <> 'recordatorio'
     or not exists (select 1 from public.field_reports r
                    where r.profile_id = due.id
                      and (r.created_at at time zone 'America/Guayaquil')::date = due.d
                      and (r.created_at at time zone 'America/Guayaquil')::time >= '12:00')
$$;

-- La función "avisos" pide aquí las claves y los avisos por enviar.
create or replace function public.push_claim(p_secret text, p_vapid_public text default null,
                                             p_vapid_private jsonb default null, p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c app_private.push_config;
  v_messages jsonb;
begin
  select * into c from app_private.push_config for update;
  if p_secret is null or p_secret is distinct from c.cron_secret then
    raise exception 'Clave no válida.' using errcode = 'insufficient_privilege';
  end if;
  if c.vapid_public is null and p_vapid_public is not null and p_vapid_private is not null then
    update app_private.push_config set vapid_public = p_vapid_public, vapid_private = p_vapid_private
    returning * into c;
  end if;
  if c.vapid_public is null then
    return jsonb_build_object('needs_keys', true);
  end if;
  with pending as materialized (select * from app_private.push_pending(p_now)),
  claimed as (
    insert into app_private.push_sent (profile_id, day, slot)
    select p.profile_id, p.day, p.slot from pending p
    on conflict do nothing returning profile_id, day, slot
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'title', p.title, 'body', p.body, 'url', p.url, 'tag', p.slot,
           'subscription_id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
  into v_messages
  from claimed x
  join pending p using (profile_id, day, slot)
  join public.push_subscriptions s on s.profile_id = p.profile_id;
  return jsonb_build_object('vapid_public', c.vapid_public, 'vapid_private', c.vapid_private, 'messages', v_messages);
end;
$$;

-- Resultado de cada envío: borra los teléfonos que ya no existen.
create or replace function public.push_result(p_secret text, p_ok uuid[], p_gone uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from app_private.push_config where cron_secret = p_secret) then
    raise exception 'Clave no válida.' using errcode = 'insufficient_privilege';
  end if;
  update public.push_subscriptions set last_ok_at = now() where id = any (p_ok);
  delete from public.push_subscriptions where id = any (p_gone);
end;
$$;

-- Clave pública para que el teléfono se suscriba (null = aún no está listo).
create or replace function public.push_public_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when app_private.is_staff() then (select vapid_public from app_private.push_config) end
$$;

-- Cada 5 minutos: si hay algo que enviar (o faltan las claves), llama a la función.
create or replace function app_private.push_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c app_private.push_config;
begin
  select * into c from app_private.push_config;
  if c.vapid_public is null or exists (select 1 from app_private.push_pending(now())) then
    perform net.http_post(
      url := c.function_url,
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-avisos-clave', c.cron_secret),
      timeout_milliseconds := 20000);
  end if;
end;
$$;

revoke all on function app_private.push_pending(timestamptz), app_private.push_tick() from public;
revoke all on function public.save_push_subscription(text, text, text), public.push_public_key(),
  public.push_claim(text, text, jsonb, timestamptz), public.push_result(text, uuid[], uuid[])
  from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text), public.push_public_key() to authenticated;
grant execute on function public.push_claim(text, text, jsonb, timestamptz), public.push_result(text, uuid[], uuid[])
  to service_role;

-- Programación (solo en Supabase; en las pruebas locales no existe pg_cron).
do $$
begin
  if (select count(*) from pg_available_extensions where name in ('pg_cron', 'pg_net')) = 2 then
    execute 'create extension if not exists pg_cron';
    execute 'create extension if not exists pg_net with schema extensions';
    execute $c$select cron.schedule('avisos-al-telefono', '*/5 * * * *', 'select app_private.push_tick()')$c$;
    execute $c$select cron.schedule('limpiar-historial-cron', '15 8 * * *',
      'delete from cron.job_run_details where end_time < now() - interval ''7 days''')$c$;
  end if;
end $$;
