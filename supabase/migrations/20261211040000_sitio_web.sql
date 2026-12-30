-- =====================================================================
-- CreativeModularEC · Migración 0014 · Sitio web público (Fase 4)
-- ---------------------------------------------------------------------
-- Crea:
--   * portfolio_items / portfolio_photos: trabajos REALES para el
--     portafolio del sitio. Solo se muestran los publicados. Fotos en la
--     carpeta PÚBLICA "portafolio" de Storage (solo los dueños suben).
--   * reviews: reseñas REALES de clientes, con su permiso (consent). Solo
--     se publican si hay permiso.
--   * web_quote_requests + submit_quote_request(): el formulario
--     "Cotiza tu proyecto" del sitio crea (o reutiliza) el CLIENTE y crea
--     un PROSPECTO nuevo con origen "Sitio web" y próxima acción
--     "Responder" para hoy, y avisa a los dueños. Límite contra abuso:
--     3 solicitudes por teléfono al día y 30 en total por hora.
-- Solo agrega objetos nuevos (no borra nada).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Portafolio
-- ---------------------------------------------------------------------
create table if not exists public.portfolio_items (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 80),
  title       text not null check (length(trim(title)) between 2 and 150),
  category    text check (category is null or length(category) <= 100),
  description text check (description is null or length(description) <= 3000),
  city        text check (city is null or length(city) <= 80),
  year        smallint check (year is null or year between 2000 and 2100),
  project_id  uuid references public.projects (id) on delete set null,
  published   boolean not null default false,
  sort        integer not null default 0,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.portfolio_items is 'Trabajos reales para el portafolio del sitio. Solo se muestran los publicados.';
alter table public.portfolio_items enable row level security;
create or replace trigger portfolio_items_updated_at before update on public.portfolio_items
  for each row execute function app_private.set_updated_at();

create table if not exists public.portfolio_photos (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.portfolio_items (id) on delete cascade,
  path       text not null unique check (length(path) between 5 and 300 and path !~ '\.\.'),
  caption    text check (caption is null or length(caption) <= 200),
  sort       integer not null default 0,
  width      integer,
  height     integer,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
comment on table public.portfolio_photos is 'Fotos de cada trabajo del portafolio (carpeta pública "portafolio"). La primera es la portada.';
alter table public.portfolio_photos enable row level security;
create index if not exists portfolio_photos_item_idx on public.portfolio_photos (item_id, sort, created_at);

-- ---------------------------------------------------------------------
-- 2. Reseñas reales
-- ---------------------------------------------------------------------
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  client_name text not null check (length(trim(client_name)) between 2 and 120),
  body        text not null check (length(trim(body)) between 5 and 1500),
  rating      smallint check (rating is null or rating between 1 and 5),
  city        text check (city is null or length(city) <= 80),
  project_id  uuid references public.projects (id) on delete set null,
  consent     boolean not null default false,
  published   boolean not null default false,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint reviews_publish_needs_consent check (not published or consent)
);
comment on table public.reviews is 'Reseñas REALES de clientes. Solo se publican con su permiso.';
alter table public.reviews enable row level security;

-- ---------------------------------------------------------------------
-- 3. Solicitudes de cotización desde el sitio
-- ---------------------------------------------------------------------
create table if not exists public.web_quote_requests (
  id               uuid primary key default gen_random_uuid(),
  full_name        text not null,
  phone            text not null,
  phone_normalized text not null,
  email            text,
  city             text,
  service          text,
  message          text,
  client_id        uuid references public.clients (id) on delete set null,
  lead_id          uuid references public.leads (id) on delete set null,
  created_at       timestamptz not null default now()
);
comment on table public.web_quote_requests is 'Copia de cada solicitud del formulario del sitio (también sirve para limitar abusos).';
alter table public.web_quote_requests enable row level security;
create index if not exists web_quote_requests_phone_idx on public.web_quote_requests (phone_normalized, created_at desc);
create index if not exists web_quote_requests_created_idx on public.web_quote_requests (created_at desc);

create or replace function public.submit_quote_request(
  p_name text, p_phone text, p_email text, p_city text, p_service text, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := left(trim(coalesce(p_name, '')), 200);
  v_phone text := left(trim(coalesce(p_phone, '')), 40);
  v_norm text := app_private.normalize_phone(p_phone);
  v_email text := nullif(lower(left(trim(coalesce(p_email, '')), 150)), '');
  v_city text := nullif(left(trim(coalesce(p_city, '')), 100), '');
  v_service text := nullif(left(trim(coalesce(p_service, '')), 100), '');
  v_message text := nullif(left(trim(coalesce(p_message, '')), 2000), '');
  v_client uuid;
  v_lead uuid;
begin
  if length(v_name) < 2 then raise exception 'Escribe tu nombre.' using errcode = 'P0001'; end if;
  if v_norm is null or length(v_norm) < 9 or length(v_norm) > 15 then
    raise exception 'Escribe un número de WhatsApp válido.' using errcode = 'P0001';
  end if;
  if v_email is not null and v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then v_email := null; end if;
  if (select count(*) from public.web_quote_requests where phone_normalized = v_norm and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.web_quote_requests where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Ya recibimos tu solicitud. Te escribiremos pronto por WhatsApp.' using errcode = 'P0001';
  end if;

  select id into v_client from public.clients
  where archived_at is null and (whatsapp_normalized = v_norm or phone_normalized = v_norm)
  order by created_at limit 1;
  if v_client is null and v_email is not null then
    select id into v_client from public.clients where archived_at is null and lower(email) = v_email order by created_at limit 1;
  end if;
  if v_client is null then
    insert into public.clients (full_name, whatsapp, email, city, source, notes)
    values (v_name, v_phone, v_email, v_city, 'sitio_web', 'Llegó por el formulario del sitio web.')
    returning id into v_client;
  end if;

  insert into public.leads (client_id, title, service_category, stage, source, next_action, next_action_at, notes)
  values (v_client, left('Solicitud web: ' || coalesce(v_service, 'proyecto a medida'), 200), v_service, 'nuevo', 'sitio_web',
          'Responder la solicitud de la web por WhatsApp', now(), v_message)
  returning id into v_lead;

  insert into public.lead_activities (lead_id, kind, body)
  values (v_lead, 'sistema', left(format('Solicitud desde el sitio web. Nombre: %s · WhatsApp: %s%s%s%s', v_name, v_phone,
    coalesce(' · Correo: ' || v_email, ''), coalesce(' · Ciudad: ' || v_city, ''), coalesce(E'\n' || v_message, '')), 5000));

  insert into public.web_quote_requests (full_name, phone, phone_normalized, email, city, service, message, client_id, lead_id)
  values (v_name, v_phone, v_norm, v_email, v_city, v_service, v_message, v_client, v_lead);

  perform app_private.notify_owners('sistema', format('Nueva solicitud web: %s', v_name),
    format('%s quiere cotizar %s. WhatsApp %s.', v_name, coalesce(lower(v_service), 'un proyecto'), v_phone),
    format('/app/prospectos/%s', v_lead));
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Carpeta pública del portafolio (solo en Supabase)
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('portafolio', 'portafolio', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'portafolio_owner_insert') then
      execute $p$create policy portafolio_owner_insert on storage.objects for insert to authenticated
        with check (bucket_id = 'portafolio' and app_private.is_owner())$p$;
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'portafolio_owner_delete') then
      execute $p$create policy portafolio_owner_delete on storage.objects for delete to authenticated
        using (bucket_id = 'portafolio' and app_private.is_owner())$p$;
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 5. Auditoría y permisos
-- ---------------------------------------------------------------------
create or replace trigger portfolio_items_audit after insert or update or delete on public.portfolio_items
  for each row execute function app_private.audit_row();
create or replace trigger reviews_audit after insert or update or delete on public.reviews
  for each row execute function app_private.audit_row();

revoke all on public.portfolio_items, public.portfolio_photos, public.reviews, public.web_quote_requests from anon, authenticated;
grant select on public.portfolio_items, public.portfolio_photos, public.reviews to anon;
grant select, insert, update, delete on public.portfolio_items, public.portfolio_photos, public.reviews to authenticated;
grant select on public.web_quote_requests to authenticated;
revoke all on function public.submit_quote_request(text, text, text, text, text, text) from public;
grant execute on function public.submit_quote_request(text, text, text, text, text, text) to anon, authenticated;

-- anon (visitantes del sitio) solo ve lo publicado. Los dueños ven y cambian todo.
create policy portfolio_items_anon on public.portfolio_items for select to anon using (published);
create policy portfolio_items_read on public.portfolio_items for select to authenticated
  using (published or (select app_private.is_owner()));
create policy portfolio_items_owner on public.portfolio_items for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy portfolio_photos_anon on public.portfolio_photos for select to anon
  using (exists (select 1 from public.portfolio_items i where i.id = item_id and i.published));
create policy portfolio_photos_read on public.portfolio_photos for select to authenticated
  using (exists (select 1 from public.portfolio_items i where i.id = item_id and i.published) or (select app_private.is_owner()));
create policy portfolio_photos_owner on public.portfolio_photos for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy reviews_anon on public.reviews for select to anon using (published);
create policy reviews_read on public.reviews for select to authenticated
  using (published or (select app_private.is_owner()));
create policy reviews_owner on public.reviews for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy web_quote_requests_owner on public.web_quote_requests for select to authenticated
  using ((select app_private.is_owner()));
