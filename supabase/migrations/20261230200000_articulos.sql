-- =====================================================================
-- CreativeModularEC · Migración 0015 · Tendencias y artículos
-- ---------------------------------------------------------------------
-- Crea:
--   * articles: artículos del sitio (www.creativemodularec.com/tendencias).
--     Los visitantes solo ven los publicados, y nunca las notas internas.
--   * app_private.save_article_draft(): por aquí guarda sus borradores el
--     agente que escribe. SIEMPRE quedan como borrador y avisan a los
--     dueños: publicar es decisión de una persona en CreativeOS.
-- Solo agrega objetos nuevos (no borra nada).
-- =====================================================================

create table if not exists public.articles (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 80),
  kind         text not null default 'tendencia' check (kind in ('tendencia', 'consejo')),
  title        text not null check (length(trim(title)) between 5 and 150),
  excerpt      text not null check (length(trim(excerpt)) between 20 and 300),
  body         text not null check (length(trim(body)) between 100 and 20000),
  service_slug text check (service_slug is null or length(service_slug) <= 40),
  cover_key    text check (cover_key is null or length(cover_key) <= 40),
  cover_path   text check (cover_path is null or (length(cover_path) between 5 and 300 and cover_path !~ '\.\.')),
  sources      jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  status       text not null default 'borrador' check (status in ('borrador', 'publicado', 'descartado')),
  origin       text not null default 'equipo' check (origin in ('equipo', 'agente')),
  agent_note   text check (agent_note is null or length(agent_note) <= 2000),
  feedback     text check (feedback is null or length(feedback) <= 2000),
  published_at timestamptz,
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.articles is 'Tendencias y artículos del sitio. Solo se muestran los publicados.';
comment on column public.articles.agent_note is 'Nota del agente para la dueña (interna).';
comment on column public.articles.feedback is 'Cambios que la dueña le pide al agente (interno). El agente la vacía al corregir.';
alter table public.articles enable row level security;
create index if not exists articles_published_idx on public.articles (published_at desc) where status = 'publicado';

create or replace trigger articles_updated_at before update on public.articles
  for each row execute function app_private.set_updated_at();

-- La fecha de publicación se pone sola la primera vez.
create or replace function app_private.article_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'publicado' and new.published_at is null then new.published_at := now(); end if;
  return new;
end;
$$;
create or replace trigger articles_published_at before insert or update on public.articles
  for each row execute function app_private.article_published_at();
create or replace trigger articles_audit after insert or update or delete on public.articles
  for each row execute function app_private.audit_row();

-- ---------------------------------------------------------------------
-- Entrada del agente: crea un borrador, o corrige uno que sigue en borrador
-- (con "id"). No puede publicar ni tocar algo ya publicado o descartado.
-- ---------------------------------------------------------------------
create or replace function app_private.save_article_draft(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (p ->> 'id')::uuid;
  v_sources jsonb := coalesce(p -> 'sources', '[]'::jsonb);
  v_title text := trim(p ->> 'title');
begin
  if jsonb_typeof(v_sources) <> 'array' or jsonb_array_length(v_sources) = 0 then
    raise exception 'El borrador necesita al menos una fuente.' using errcode = 'P0001';
  end if;
  if exists (select 1 from jsonb_array_elements(v_sources) s
             where coalesce(s ->> 'url', '') !~ '^https://' or coalesce(trim(s ->> 'title'), '') = '') then
    raise exception 'Cada fuente necesita título y dirección https.' using errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.articles (slug, kind, title, excerpt, body, service_slug, cover_key, sources, agent_note, origin, status, created_by)
    values (p ->> 'slug', coalesce(p ->> 'kind', 'tendencia'), v_title, trim(p ->> 'excerpt'), trim(p ->> 'body'),
            p ->> 'service_slug', p ->> 'cover_key', v_sources, p ->> 'agent_note', 'agente', 'borrador', null)
    returning id into v_id;
  else
    update public.articles set
      kind = coalesce(p ->> 'kind', kind), title = v_title, excerpt = trim(p ->> 'excerpt'), body = trim(p ->> 'body'),
      service_slug = p ->> 'service_slug', cover_key = p ->> 'cover_key', sources = v_sources,
      agent_note = p ->> 'agent_note', feedback = null
    where id = v_id and status = 'borrador';
    if not found then raise exception 'Ese artículo no existe o ya no es un borrador.' using errcode = 'P0001'; end if;
  end if;

  perform app_private.notify_owners('sistema', left('Artículo por revisar: ' || v_title, 200),
    'Hay un borrador listo. Léelo y decide si se publica en el sitio.', format('/app/sitio-web/articulos/%s', v_id));
  return v_id;
end;
$$;
revoke all on function app_private.save_article_draft(jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Permisos: el visitante no puede leer las columnas internas.
-- ---------------------------------------------------------------------
revoke all on public.articles from anon, authenticated;
grant select (id, slug, kind, title, excerpt, body, service_slug, cover_key, cover_path, sources, status, published_at, updated_at)
  on public.articles to anon;
grant select, insert, update, delete on public.articles to authenticated;

create policy articles_anon on public.articles for select to anon using (status = 'publicado');
create policy articles_owner on public.articles for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
