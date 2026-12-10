-- Pedidos y fotos de cada diseño de Modular Studio (Ivanna, 10 dic 2026).
-- Un espacio dentro del diseño para escribir los cambios que se quieren
-- hacer y subir imágenes (por ejemplo, el logo que envía el cliente).
-- Solo crea objetos nuevos.

create table if not exists public.studio_notes (
  id          uuid primary key default gen_random_uuid(),
  space_id    uuid not null references public.studio_spaces (id) on delete cascade,
  body        text check (body is null or length(body) <= 4000),
  image_data  text check (image_data is null or
                ((image_data like 'data:image/png;base64,%' or image_data like 'data:image/jpeg;base64,%')
                 and length(image_data) <= 950000)),
  done_at     timestamptz,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint studio_notes_not_empty check (coalesce(length(trim(body)), 0) > 0 or image_data is not null)
);
comment on table public.studio_notes is
  'Modular Studio: pedidos de cambios y fotos (logos, referencias) de un diseño.';
alter table public.studio_notes enable row level security;
create index if not exists studio_notes_space_idx on public.studio_notes (space_id, created_at);

revoke all on public.studio_notes from anon, authenticated;
grant select, insert, update, delete on public.studio_notes to authenticated;

create policy studio_notes_read on public.studio_notes for select to authenticated
  using ((select app_private.can_see_space(space_id)));
create policy studio_notes_insert on public.studio_notes for insert to authenticated
  with check ((select app_private.is_owner()) and created_by = (select auth.uid()));
create policy studio_notes_update on public.studio_notes for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy studio_notes_delete on public.studio_notes for delete to authenticated
  using ((select app_private.is_owner()));

create or replace trigger studio_notes_audit after insert or update or delete on public.studio_notes
  for each row execute function app_private.audit_row();
