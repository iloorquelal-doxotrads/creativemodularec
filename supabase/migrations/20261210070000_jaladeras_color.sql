-- =====================================================================
-- Modular Studio · color de jaladeras (negro, plateado, dorado, blanco)
-- Pedido por Ivanna (10 dic 2026).
-- Agrega una columna nueva y actualiza la función de guardar para que
-- también guarde ese color. No borra ni cambia datos existentes.
-- =====================================================================

alter table public.studio_modules
  add column if not exists handle_color text not null default 'negro'
  check (handle_color in ('negro', 'plateado', 'dorado', 'blanco'));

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
    offset_mm, color, front_color, top_color, board_mm, back_mm, doors, drawers, shelves, divisions, led, slats, handleless, handle_color, material, finish, hardware_notes, notes)
  select m.id, m.wall_id, m.template, m.label, m.x_mm, m.y_mm, m.width_mm, m.height_mm, m.depth_mm,
    coalesce(m.offset_mm, 0), coalesce(m.color, '#ffffff'), coalesce(m.front_color, '#ffffff'), m.top_color, m.board_mm, m.back_mm, m.doors, m.drawers, m.shelves, m.divisions, coalesce(m.led, false), coalesce(m.slats, false), coalesce(m.handleless, false), coalesce(m.handle_color, 'negro'), m.material, m.finish, m.hardware_notes, m.notes
  from jsonb_to_recordset(coalesce(p_layout -> 'modules', '[]'::jsonb)) as m(
    id uuid, wall_id uuid, template text, label text, x_mm integer, y_mm integer, width_mm integer, height_mm integer,
    depth_mm integer, offset_mm integer, color text, front_color text, top_color text, board_mm smallint, back_mm smallint, doors smallint, drawers smallint, shelves smallint,
    divisions smallint, led boolean, slats boolean, handleless boolean, handle_color text, material text, finish text, hardware_notes text, notes text);

  update public.studio_spaces set updated_at = now() where id = p_space;
end;
$$;
comment on function public.save_studio_layout(uuid, jsonb) is
  'Guarda paredes, obstáculos y módulos de un espacio de Modular Studio de una sola vez.';
revoke all on function public.save_studio_layout(uuid, jsonb) from public, anon;
grant execute on function public.save_studio_layout(uuid, jsonb) to authenticated;
