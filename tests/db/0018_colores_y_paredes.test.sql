-- Pruebas de colores con foto y paredes reales. Usa los usuarios de PRUEBA de 0002.
\set ON_ERROR_STOP on
\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

do $$
begin
  if has_table_privilege('anon', 'public.studio_color_images', 'select')
     or has_table_privilege('authenticated', 'public.studio_color_images', 'delete') then
    raise exception 'FALLÓ: permisos de colores con foto';
  end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare s uuid;
begin
  insert into public.studio_color_images (color, name, image_data, width_mm, height_mm)
  values ('#aabbcc', 'PRUEBA Roble', 'data:image/jpeg;base64,AAAA', 2140, 2440);
  begin
    insert into public.studio_color_images (color, name, image_data, width_mm, height_mm)
    values ('#aabbcc', 'PRUEBA repetido', 'data:image/jpeg;base64,AAAA', 2140, 2440);
    raise exception 'FALLÓ: dos fotos con el mismo color';
  exception when unique_violation then null; end;
  insert into public.studio_spaces (name, room_type) values ('PRUEBA paredes', 'comercial') returning id into s;
  if (select surroundings from public.studio_spaces where id = s) <> '{}'::jsonb then
    raise exception 'FALLÓ: paredes vacías por defecto';
  end if;
  update public.studio_spaces set surroundings = '{"ceiling":"#1e1e1f","walls":{},"parts":[]}' where id = s;
  begin
    update public.studio_spaces set surroundings = '[]' where id = s;
    raise exception 'FALLÓ: se aceptó una lista';
  exception when check_violation then null; end;
end $$;

select set_config('request.jwt.claim.sub', :luisao, false);
do $$
begin
  if (select count(*) from public.studio_color_images where color = '#aabbcc') <> 1 then
    raise exception 'FALLÓ: Luisao no ve los colores';
  end if;
  begin
    insert into public.studio_color_images (color, name, image_data, width_mm, height_mm)
    values ('#aabbcd', 'PRUEBA no', 'data:image/jpeg;base64,AAAA', 2140, 2440);
    raise exception 'FALLÓ: Luisao pudo agregar un color';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin raise notice 'OK: colores con foto y paredes reales'; end $$;
