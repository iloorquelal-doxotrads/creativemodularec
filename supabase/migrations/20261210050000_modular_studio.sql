-- =====================================================================
-- CreativeModularEC · Migración 0004 · Modular Studio (primera versión)
-- ---------------------------------------------------------------------
-- Crea: espacios (diseños), paredes con sus medidas, obstáculos
-- (puertas, ventanas, columnas, enchufes, puntos de agua…) y módulos
-- colocados en cada pared.
--
-- Medidas en milímetros (enteros). Sin precios: los costos vendrán del
-- catálogo de Materiales (Fase 2).
--
-- Seguridad:
--   * Los dueños (Dueña y Kitim) crean, ven y editan todos los diseños.
--   * Luisao solo ve los diseños de proyectos donde participa.
--   * anon no tiene acceso.
--
-- Solo crea objetos nuevos (no borra ni cambia tablas existentes).
-- =====================================================================

create table if not exists public.studio_spaces (
  id          uuid primary key default gen_random_uuid(),
  number      bigint generated always as identity unique,
  name        text not null check (length(trim(name)) between 2 and 200),
  room_type   text not null default 'otro' check (room_type in
                ('cocina', 'closet', 'dormitorio', 'oficina', 'bano', 'sala', 'comercial', 'otro')),
  client_id   uuid references public.clients (id) on delete restrict,
  project_id  uuid references public.projects (id) on delete restrict,
  lead_id     uuid references public.leads (id) on delete restrict,
  wall_color  text not null default '#f1f5f9' check (wall_color ~ '^#[0-9a-fA-F]{6}$'),
  floor_color text not null default '#d9dee5' check (floor_color ~ '^#[0-9a-fA-F]{6}$'),
  notes       text check (notes is null or length(notes) <= 5000),
  archived_at timestamptz,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.studio_spaces is
  'Modular Studio: un espacio medido (cocina, closet…) con sus paredes y módulos. No se borran: se archivan.';
alter table public.studio_spaces enable row level security;
create index if not exists studio_spaces_client_idx on public.studio_spaces (client_id);
create index if not exists studio_spaces_project_idx on public.studio_spaces (project_id);
create index if not exists studio_spaces_lead_idx on public.studio_spaces (lead_id);

create or replace trigger studio_spaces_updated_at before update on public.studio_spaces
  for each row execute function app_private.set_updated_at();

create table if not exists public.studio_walls (
  id                uuid primary key default gen_random_uuid(),
  space_id          uuid not null references public.studio_spaces (id) on delete cascade,
  sort              smallint not null default 0,
  label             text not null check (length(trim(label)) between 1 and 60),
  side              text not null default 'fondo' check (side in ('fondo', 'izquierda', 'derecha', 'frente')),
  width_mm          integer not null check (width_mm between 100 and 30000),
  width_top_mm      integer check (width_top_mm is null or width_top_mm between 100 and 30000),
  width_bottom_mm   integer check (width_bottom_mm is null or width_bottom_mm between 100 and 30000),
  height_mm         integer not null check (height_mm between 100 and 10000),
  height_right_mm   integer check (height_right_mm is null or height_right_mm between 100 and 10000),
  depth_mm          integer check (depth_mm is null or depth_mm between 50 and 10000),
  floor_unevenness_mm integer check (floor_unevenness_mm is null or floor_unevenness_mm between 0 and 500),
  notes             text check (notes is null or length(notes) <= 2000)
);
comment on table public.studio_walls is 'Paredes medidas de un espacio de Modular Studio (mm).';
alter table public.studio_walls enable row level security;
create index if not exists studio_walls_space_idx on public.studio_walls (space_id, sort);

create table if not exists public.studio_obstacles (
  id        uuid primary key default gen_random_uuid(),
  wall_id   uuid not null references public.studio_walls (id) on delete cascade,
  kind      text not null check (kind in
              ('puerta', 'ventana', 'columna', 'viga', 'enchufe', 'interruptor',
               'punto_agua', 'desague', 'gas', 'otro')),
  x_mm      integer not null check (x_mm between -1000 and 30000),
  y_mm      integer not null check (y_mm between -1000 and 10000),
  width_mm  integer not null check (width_mm between 10 and 30000),
  height_mm integer not null check (height_mm between 10 and 10000),
  depth_mm  integer check (depth_mm is null or depth_mm between 10 and 10000),
  notes     text check (notes is null or length(notes) <= 500)
);
comment on table public.studio_obstacles is 'Puertas, ventanas, columnas, enchufes y puntos de agua de una pared (mm).';
alter table public.studio_obstacles enable row level security;
create index if not exists studio_obstacles_wall_idx on public.studio_obstacles (wall_id);

create table if not exists public.studio_modules (
  id             uuid primary key default gen_random_uuid(),
  wall_id        uuid not null references public.studio_walls (id) on delete cascade,
  template       text not null check (template ~ '^[a-z_]{2,60}$'),
  label          text not null check (length(trim(label)) between 1 and 100),
  x_mm           integer not null check (x_mm between -1000 and 30000),
  y_mm           integer not null check (y_mm between -1000 and 10000),
  width_mm       integer not null check (width_mm between 50 and 10000),
  height_mm      integer not null check (height_mm between 10 and 10000),
  depth_mm       integer not null check (depth_mm between 10 and 5000),
  offset_mm      integer not null default 0 check (offset_mm between 0 and 20000),
  color          text not null default '#ffffff' check (color ~ '^#[0-9a-fA-F]{6}$'),
  front_color    text not null default '#ffffff' check (front_color ~ '^#[0-9a-fA-F]{6}$'),
  top_color      text check (top_color is null or top_color ~ '^#[0-9a-fA-F]{6}$'),
  board_mm       smallint not null default 18 check (board_mm between 3 and 60),
  back_mm        smallint not null default 4 check (back_mm between 0 and 40),
  doors          smallint not null default 0 check (doors between 0 and 12),
  drawers        smallint not null default 0 check (drawers between 0 and 12),
  shelves        smallint not null default 0 check (shelves between 0 and 20),
  divisions      smallint not null default 0 check (divisions between 0 and 12),
  led            boolean not null default false,
  slats          boolean not null default false,
  handleless     boolean not null default false,
  material       text check (material is null or length(material) <= 120),
  finish         text check (finish is null or length(finish) <= 120),
  hardware_notes text check (hardware_notes is null or length(hardware_notes) <= 500),
  notes          text check (notes is null or length(notes) <= 1000)
);
comment on table public.studio_modules is 'Módulos de mueble colocados en una pared (mm). Sin precios.';
alter table public.studio_modules enable row level security;
create index if not exists studio_modules_wall_idx on public.studio_modules (wall_id);

-- ---------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------
create or replace function app_private.can_see_space(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_owner()
    or exists (select 1 from public.studio_spaces s
               where s.id = p_space and s.project_id is not null
                 and app_private.can_see_project(s.project_id))
$$;

create or replace function app_private.can_see_wall(p_wall uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.studio_walls w
                 where w.id = p_wall and app_private.can_see_space(w.space_id))
$$;

revoke all on public.studio_spaces, public.studio_walls, public.studio_obstacles, public.studio_modules
  from anon, authenticated;
grant select, insert, update on public.studio_spaces to authenticated;
grant select, insert, update, delete on public.studio_walls, public.studio_obstacles, public.studio_modules
  to authenticated;
revoke all on function app_private.can_see_space(uuid), app_private.can_see_wall(uuid) from public;
grant execute on function app_private.can_see_space(uuid), app_private.can_see_wall(uuid) to authenticated;

create policy studio_spaces_read on public.studio_spaces for select to authenticated
  using ((select app_private.can_see_space(id)));
create policy studio_spaces_insert on public.studio_spaces for insert to authenticated
  with check ((select app_private.is_owner()));
create policy studio_spaces_update on public.studio_spaces for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));

create policy studio_walls_read on public.studio_walls for select to authenticated
  using ((select app_private.can_see_space(space_id)));
create policy studio_walls_write on public.studio_walls for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));

create policy studio_obstacles_read on public.studio_obstacles for select to authenticated
  using ((select app_private.can_see_wall(wall_id)));
create policy studio_obstacles_write on public.studio_obstacles for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));

create policy studio_modules_read on public.studio_modules for select to authenticated
  using ((select app_private.can_see_wall(wall_id)));
create policy studio_modules_write on public.studio_modules for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));

-- ---------------------------------------------------------------------
-- Guardar un diseño completo de una sola vez (todo o nada).
-- Reemplaza paredes, obstáculos y módulos del espacio por los enviados.
-- Corre con los permisos de quien llama (RLS aplica).
-- ---------------------------------------------------------------------
create or replace function public.save_studio_layout(p_space uuid, p_layout jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_walls jsonb := coalesce(p_layout -> 'walls', '[]'::jsonb);
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden guardar diseños.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.studio_spaces where id = p_space) then
    raise exception 'El diseño no existe.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(v_walls) = 0 then
    raise exception 'El diseño necesita al menos una pared.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(v_walls) > 12
     or jsonb_array_length(coalesce(p_layout -> 'modules', '[]'::jsonb)) > 200
     or jsonb_array_length(coalesce(p_layout -> 'obstacles', '[]'::jsonb)) > 200 then
    raise exception 'El diseño es demasiado grande.' using errcode = 'P0001';
  end if;

  -- Obstáculos y módulos deben ir en una pared de ESTE diseño.
  if exists (
    select 1
    from jsonb_array_elements(coalesce(p_layout -> 'obstacles', '[]'::jsonb) || coalesce(p_layout -> 'modules', '[]'::jsonb)) x
    where (x ->> 'wall_id') is null
       or (x ->> 'wall_id')::uuid not in (select (w ->> 'id')::uuid from jsonb_array_elements(v_walls) w)
  ) then
    raise exception 'Hay módulos u obstáculos sin pared válida.' using errcode = 'P0001';
  end if;

  delete from public.studio_walls where space_id = p_space;

  insert into public.studio_walls (id, space_id, sort, label, side, width_mm, width_top_mm, width_bottom_mm,
    height_mm, height_right_mm, depth_mm, floor_unevenness_mm, notes)
  select w.id, p_space, (e.ord - 1)::smallint, w.label, coalesce(w.side, 'fondo'), w.width_mm, w.width_top_mm, w.width_bottom_mm,
    w.height_mm, w.height_right_mm, w.depth_mm, w.floor_unevenness_mm, w.notes
  from jsonb_array_elements(v_walls) with ordinality as e(j, ord)
  cross join lateral jsonb_to_record(e.j) as w(
    id uuid, label text, side text, width_mm integer, width_top_mm integer, width_bottom_mm integer,
    height_mm integer, height_right_mm integer, depth_mm integer, floor_unevenness_mm integer, notes text);

  insert into public.studio_obstacles (id, wall_id, kind, x_mm, y_mm, width_mm, height_mm, depth_mm, notes)
  select o.id, o.wall_id, o.kind, o.x_mm, o.y_mm, o.width_mm, o.height_mm, o.depth_mm, o.notes
  from jsonb_to_recordset(coalesce(p_layout -> 'obstacles', '[]'::jsonb)) as o(
    id uuid, wall_id uuid, kind text, x_mm integer, y_mm integer, width_mm integer, height_mm integer, depth_mm integer, notes text);

  insert into public.studio_modules (id, wall_id, template, label, x_mm, y_mm, width_mm, height_mm, depth_mm,
    offset_mm, color, front_color, top_color, board_mm, back_mm, doors, drawers, shelves, divisions, led, slats, handleless, material, finish, hardware_notes, notes)
  select m.id, m.wall_id, m.template, m.label, m.x_mm, m.y_mm, m.width_mm, m.height_mm, m.depth_mm,
    coalesce(m.offset_mm, 0), coalesce(m.color, '#ffffff'), coalesce(m.front_color, '#ffffff'), m.top_color, m.board_mm, m.back_mm, m.doors, m.drawers, m.shelves, m.divisions, coalesce(m.led, false), coalesce(m.slats, false), coalesce(m.handleless, false), m.material, m.finish, m.hardware_notes, m.notes
  from jsonb_to_recordset(coalesce(p_layout -> 'modules', '[]'::jsonb)) as m(
    id uuid, wall_id uuid, template text, label text, x_mm integer, y_mm integer, width_mm integer, height_mm integer,
    depth_mm integer, offset_mm integer, color text, front_color text, top_color text, board_mm smallint, back_mm smallint, doors smallint, drawers smallint, shelves smallint,
    divisions smallint, led boolean, slats boolean, handleless boolean, material text, finish text, hardware_notes text, notes text);

  update public.studio_spaces set updated_at = now() where id = p_space;
end;
$$;
comment on function public.save_studio_layout(uuid, jsonb) is
  'Guarda paredes, obstáculos y módulos de un espacio de Modular Studio de una sola vez.';
revoke all on function public.save_studio_layout(uuid, jsonb) from public, anon;
grant execute on function public.save_studio_layout(uuid, jsonb) to authenticated;

-- Auditoría de los diseños (quién los crea o cambia)
create or replace trigger studio_spaces_audit after insert or update or delete on public.studio_spaces
  for each row execute function app_private.audit_row();
