-- Pruebas de visitas a clientes. Datos de PRUEBA.
\set ON_ERROR_STOP on
\set duena   '''aaaaaaaa-0000-0000-0000-000000000001'''
\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

reset role;
do $$
begin
  if has_table_privilege('anon', 'public.visits', 'select')
     or has_function_privilege('anon', 'public.finish_visit(uuid,integer,text,text,timestamptz,text,text,jsonb)', 'execute')
     or has_column_privilege('authenticated', 'public.visits', 'status', 'update') then
    raise exception 'FALLÓ: permisos de más en visitas';
  end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare c uuid; l uuid; l2 uuid; v uuid; v2 uuid; s uuid; n int;
  layout jsonb := '{"walls":[{"id":"bbbbbbbb-0000-0000-0000-000000000171","label":"Pared del fondo","side":"fondo","width_mm":3225,"height_mm":2575}],
    "obstacles":[{"id":"cccccccc-0000-0000-0000-000000000171","wall_id":"bbbbbbbb-0000-0000-0000-000000000171","kind":"enchufe","x_mm":400,"y_mm":300,"width_mm":100,"height_mm":100}],"modules":[]}';
begin
  select id into c from public.clients limit 1;
  insert into public.leads (client_id, title, next_action, next_action_at) values (c, 'PRUEBA visita', 'Visitar', now()) returning id into l;
  insert into public.leads (client_id, title, next_action, next_action_at) values (c, 'PRUEBA visita sin medidas', 'Visitar', now()) returning id into l2;
  insert into public.visits (lead_id) values (l) returning id into v;
  begin
    insert into public.visits (lead_id) values (l);
    raise exception 'FALLÓ: dos visitas abiertas';
  exception when unique_violation then null;
  end;
  update public.visits set data = '{"roomType":"cocina"}', version = 1 where id = v;

  begin
    perform public.finish_visit(v, 0, 'x', 'Enviar propuesta', now(), 'PRUEBA', 'cocina', layout);
    raise exception 'FALLÓ: terminó con una versión vieja';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;

  s := public.finish_visit(v, 1, 'Resumen PRUEBA', 'Enviar propuesta', now() + interval '3 days', 'PRUEBA diseño', 'cocina', layout);
  if s is null or public.finish_visit(v, 1, 'Resumen PRUEBA', 'Enviar propuesta', now(), 'PRUEBA diseño', 'cocina', layout) is distinct from s then
    raise exception 'FALLÓ: repetir no devolvió el mismo diseño';
  end if;
  if (select count(*) from public.studio_spaces where lead_id = l and client_id = c) <> 1
     or (select count(*) from public.studio_obstacles o join public.studio_walls w on w.id = o.wall_id where w.space_id = s) <> 1 then
    raise exception 'FALLÓ: diseño incompleto o duplicado';
  end if;
  if (select count(*) from public.lead_activities where lead_id = l and kind = 'visita' and created_by = auth.uid()) <> 1 then
    raise exception 'FALLÓ: historial';
  end if;
  if (select stage || next_action from public.leads where id = l) <> 'disenoEnviar propuesta' then raise exception 'FALLÓ: próxima acción'; end if;

  -- Terminada ya no se cambia
  update public.visits set data = '{}', version = 9 where id = v;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLÓ: cambió una visita terminada'; end if;

  -- Sin medidas: no crea diseño
  insert into public.visits (lead_id) values (l2) returning id into v2;
  if public.finish_visit(v2, 0, 'Solo conversación', 'Medir', now(), 'PRUEBA', null, '{"walls":[]}') is not null then
    raise exception 'FALLÓ: creó un diseño vacío';
  end if;
end $$;

select set_config('request.jwt.claim.sub', :luisao, false);
do $$
begin
  if exists (select 1 from public.visits) then raise exception 'FALLÓ: Luisao ve visitas'; end if;
  begin
    perform public.finish_visit(gen_random_uuid(), 0, 'x', 'x', now(), 'x', null, '{}');
    raise exception 'FALLÓ: Luisao terminó una visita';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: visitas con permisos, sin duplicar y con diseño';
end $$;
reset role;
