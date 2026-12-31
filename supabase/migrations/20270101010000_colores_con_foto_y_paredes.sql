-- =====================================================================
-- Modular Studio · fotos de planchas como colores y paredes reales
-- Pedido por Ivanna (31 dic 2026).
--   1. studio_color_images: fotos de planchas de melamina (u otro material)
--      que se usan como color en cualquier diseño. Cada foto tiene un color
--      propio (#RRGGBB, su tono promedio) que la identifica en los muebles.
--   2. studio_spaces.surroundings: acabado de cada pared (ladrillo visto…),
--      muros interiores y techo del local.
-- Solo agrega cosas nuevas. No borra ni cambia datos existentes.
-- =====================================================================

create table if not exists public.studio_color_images (
  id          uuid primary key default gen_random_uuid(),
  color       text not null unique check (color ~ '^#[0-9a-f]{6}$'),
  name        text not null check (length(trim(name)) between 2 and 100),
  image_data  text not null check (image_data like 'data:image/jpeg;base64,%' and length(image_data) <= 700000),
  width_mm    integer not null check (width_mm between 50 and 10000),
  height_mm   integer not null check (height_mm between 50 and 10000),
  archived_at timestamptz,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
comment on table public.studio_color_images is
  'Modular Studio: fotos de planchas usadas como color. No se borran: se archivan (los diseños viejos las siguen mostrando).';
alter table public.studio_color_images enable row level security;

revoke all on public.studio_color_images from anon, authenticated;
grant select, insert on public.studio_color_images to authenticated;
grant update (name, archived_at) on public.studio_color_images to authenticated;

create policy studio_color_images_read on public.studio_color_images for select to authenticated
  using ((select app_private.is_staff()));
create policy studio_color_images_insert on public.studio_color_images for insert to authenticated
  with check ((select app_private.is_owner()) and created_by = (select auth.uid()));
create policy studio_color_images_update on public.studio_color_images for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));

alter table public.studio_spaces
  add column if not exists surroundings jsonb not null default '{}'::jsonb
  check (jsonb_typeof(surroundings) = 'object' and length(surroundings::text) <= 60000);
comment on column public.studio_spaces.surroundings is
  'Paredes reales del local: color/acabado por pared, muros y partes con otro acabado, y techo (mm).';
