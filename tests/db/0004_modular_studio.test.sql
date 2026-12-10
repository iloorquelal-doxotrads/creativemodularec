-- Pruebas de Modular Studio: guardar un diseño completo, permisos por rol
-- y validación de paredes. Usa los usuarios de PRUEBA de 0002.
\set ON_ERROR_STOP on

\set duena   '''aaaaaaaa-0000-0000-0000-000000000001'''
\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

do $$
begin
  if has_table_privilege('anon', 'public.studio_spaces', 'select')
     or has_table_privilege('anon', 'public.studio_modules', 'select')
     or has_table_privilege('anon', 'public.studio_notes', 'select')
     or has_function_privilege('anon', 'public.save_studio_layout(uuid, jsonb)', 'execute') then
    raise exception 'FALLÓ: anon puede usar Modular Studio';
  end if;
  raise notice 'OK: anon sin acceso a Modular Studio';
end $$;

set role authenticated;

-- 1. Kitim (co-dueño) crea y guarda un diseño --------------------------
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare s uuid; c uuid;
begin
  select id into c from public.clients limit 1;
  insert into public.studio_spaces (name, room_type, client_id)
  values ('PRUEBA Cocina', 'cocina', c) returning id into s;

  perform public.save_studio_layout(s, jsonb_build_object(
    'walls', jsonb_build_array(
      jsonb_build_object('id', 'bbbbbbbb-0000-0000-0000-000000000001', 'label', 'Pared A',
        'width_mm', 3000, 'height_mm', 2400, 'depth_mm', 650),
      jsonb_build_object('id', 'bbbbbbbb-0000-0000-0000-000000000002', 'label', 'Pared B',
        'width_mm', 2000, 'width_top_mm', 1990, 'height_mm', 2400)),
    'obstacles', jsonb_build_array(
      jsonb_build_object('id', 'cccccccc-0000-0000-0000-000000000001', 'wall_id', 'bbbbbbbb-0000-0000-0000-000000000001',
        'kind', 'ventana', 'x_mm', 1000, 'y_mm', 1100, 'width_mm', 1000, 'height_mm', 1000)),
    'modules', jsonb_build_array(
      jsonb_build_object('id', 'dddddddd-0000-0000-0000-000000000001', 'wall_id', 'bbbbbbbb-0000-0000-0000-000000000001',
        'template', 'cocina_bajo', 'label', 'Bajo de cocina', 'x_mm', 0, 'y_mm', 100, 'width_mm', 600,
        'height_mm', 720, 'depth_mm', 560, 'board_mm', 18, 'back_mm', 4, 'doors', 2, 'drawers', 0,
        'shelves', 1, 'divisions', 0, 'material', 'Melamina blanca'))));

  if (select count(*) from public.studio_walls where space_id = s) <> 2 then
    raise exception 'FALLÓ: no se guardaron las 2 paredes';
  end if;
  if (select sort from public.studio_walls where label = 'Pared B' and space_id = s) <> 1 then
    raise exception 'FALLÓ: no se respetó el orden de las paredes';
  end if;
  if (select count(*) from public.studio_modules m join public.studio_walls w on w.id = m.wall_id where w.space_id = s) <> 1 then
    raise exception 'FALLÓ: no se guardó el módulo';
  end if;

  -- Guardar otra vez reemplaza todo (quitar la pared B)
  perform public.save_studio_layout(s, jsonb_build_object(
    'walls', jsonb_build_array(
      jsonb_build_object('id', 'bbbbbbbb-0000-0000-0000-000000000001', 'label', 'Pared A',
        'width_mm', 3100, 'height_mm', 2400)),
    'obstacles', '[]'::jsonb, 'modules', '[]'::jsonb));
  if (select count(*) from public.studio_walls where space_id = s) <> 1
     or (select width_mm from public.studio_walls where space_id = s) <> 3100
     or exists (select 1 from public.studio_obstacles where id = 'cccccccc-0000-0000-0000-000000000001') then
    raise exception 'FALLÓ: guardar de nuevo no reemplazó el diseño';
  end if;

  -- Un módulo en una pared que no es de este diseño: se rechaza todo
  begin
    perform public.save_studio_layout(s, jsonb_build_object(
      'walls', jsonb_build_array(jsonb_build_object('id', 'bbbbbbbb-0000-0000-0000-000000000001', 'label', 'Pared A', 'width_mm', 3000, 'height_mm', 2400)),
      'modules', jsonb_build_array(jsonb_build_object('id', 'dddddddd-0000-0000-0000-000000000009', 'wall_id', 'bbbbbbbb-0000-0000-0000-000000000099',
        'template', 'cocina_bajo', 'label', 'X', 'x_mm', 0, 'y_mm', 0, 'width_mm', 600, 'height_mm', 720, 'depth_mm', 560,
        'board_mm', 18, 'back_mm', 4, 'doors', 0, 'drawers', 0, 'shelves', 0, 'divisions', 0))));
    raise exception 'FALLÓ: se aceptó un módulo sin pared válida';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  if (select width_mm from public.studio_walls where space_id = s) <> 3100 then
    raise exception 'FALLÓ: un guardado fallido dejó cambios a medias';
  end if;

  -- Medidas imposibles se rechazan
  begin
    perform public.save_studio_layout(s, jsonb_build_object(
      'walls', jsonb_build_array(jsonb_build_object('id', 'bbbbbbbb-0000-0000-0000-000000000001', 'label', 'Pared A', 'width_mm', 0, 'height_mm', 2400))));
    raise exception 'FALLÓ: se aceptó una pared de ancho 0';
  exception when check_violation then null;
  end;

  -- Sin paredes no se guarda
  begin
    perform public.save_studio_layout(s, '{"walls": []}'::jsonb);
    raise exception 'FALLÓ: se guardó un diseño sin paredes';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  raise notice 'OK: Kitim guarda diseños completos; todo o nada; medidas validadas';
end $$;

-- 2. Luisao no ve diseños de proyectos donde no está, y no puede editar
select set_config('request.jwt.claim.sub', :luisao, false);
do $$
begin
  if exists (select 1 from public.studio_spaces where name = 'PRUEBA Cocina') then
    raise exception 'FALLÓ: Luisao ve un diseño sin proyecto';
  end if;
  begin
    insert into public.studio_spaces (name) values ('PRUEBA Luisao');
    raise exception 'FALLÓ: Luisao pudo crear un diseño';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_studio_layout('bbbbbbbb-0000-0000-0000-000000000001', '{"walls": []}'::jsonb);
    raise exception 'FALLÓ: Luisao pudo guardar un diseño';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: Luisao no crea ni edita diseños';
end $$;

-- 3. Si el diseño es de un proyecto de Luisao, lo puede ver (solo leer)
select set_config('request.jwt.claim.sub', :duena, false);
insert into public.project_members (project_id, profile_id)
  select id, 'aaaaaaaa-0000-0000-0000-000000000003' from public.projects order by created_at limit 1
  on conflict do nothing;
update public.studio_spaces
  set project_id = (select id from public.projects order by created_at limit 1)
  where name = 'PRUEBA Cocina';

select set_config('request.jwt.claim.sub', :luisao, false);
do $$
begin
  if not exists (select 1 from public.studio_spaces where name = 'PRUEBA Cocina') then
    raise exception 'FALLÓ: Luisao no ve el diseño de su proyecto';
  end if;
  if not exists (select 1 from public.studio_walls w join public.studio_spaces s on s.id = w.space_id where s.name = 'PRUEBA Cocina') then
    raise exception 'FALLÓ: Luisao no ve las paredes del diseño de su proyecto';
  end if;
  update public.studio_spaces set name = 'Cambiado' where name = 'PRUEBA Cocina';
  if exists (select 1 from public.studio_spaces where name = 'Cambiado') then
    raise exception 'FALLÓ: Luisao pudo cambiar un diseño';
  end if;
  raise notice 'OK: Luisao ve (sin editar) los diseños de sus proyectos';
end $$;

-- 4. Pedidos y fotos del diseño: dueños escriben, Luisao solo lee
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare s uuid;
begin
  select id into s from public.studio_spaces where name = 'PRUEBA Cocina';
  insert into public.studio_notes (space_id, body) values (s, 'PRUEBA cambiar la tira dorada');
  insert into public.studio_notes (space_id, image_data) values (s, 'data:image/png;base64,iVBORw0KGgo=');
  begin
    insert into public.studio_notes (space_id, body) values (s, '   ');
    raise exception 'FALLÓ: se guardó un pedido vacío';
  exception when check_violation then null;
  end;
  begin
    insert into public.studio_notes (space_id, image_data) values (s, 'javascript:alert(1)');
    raise exception 'FALLÓ: se guardó una imagen no válida';
  exception when check_violation then null;
  end;
  update public.studio_notes set done_at = now() where body = 'PRUEBA cambiar la tira dorada';
  raise notice 'OK: Kitim escribe pedidos y sube fotos';
end $$;

select set_config('request.jwt.claim.sub', :luisao, false);
do $$
declare s uuid;
begin
  select id into s from public.studio_spaces where name = 'PRUEBA Cocina';
  if (select count(*) from public.studio_notes where space_id = s) <> 2 then
    raise exception 'FALLÓ: Luisao no ve los pedidos del diseño de su proyecto';
  end if;
  begin
    insert into public.studio_notes (space_id, body) values (s, 'PRUEBA Luisao');
    raise exception 'FALLÓ: Luisao pudo escribir un pedido';
  exception when insufficient_privilege then null;
  end;
  delete from public.studio_notes where space_id = s;
  if (select count(*) from public.studio_notes where space_id = s) <> 2 then
    raise exception 'FALLÓ: Luisao pudo borrar pedidos';
  end if;
  raise notice 'OK: Luisao ve los pedidos sin cambiarlos';
end $$;

reset role;
