-- Pruebas de órdenes de trabajo: pasos como tareas, estado automático,
-- cancelación y permisos. Datos de PRUEBA.
\set ON_ERROR_STOP on

\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

reset role;
do $$
begin
  if has_table_privilege('anon', 'public.work_orders', 'select') then
    raise exception 'FALLÓ: anon ve órdenes de trabajo';
  end if;
  raise notice 'OK: anon sin acceso';
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare p uuid; wo uuid; wo2 uuid; t1 uuid; t2 uuid; s text;
begin
  select x.project_id into p from public.quotations x where x.title = 'PRUEBA Cocina en L';
  begin
    perform public.create_work_order(p, 'PRUEBA vacía', null, null, null, null, null, null, null, '[]'::jsonb);
    raise exception 'FALLÓ: OT sin pasos';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;

  wo := public.create_work_order(p, 'PRUEBA Cocina', 'Alacenas 2,40 m', 'Melamina 15 mm blanco', 'Canto blanco 19 mm',
    'Bisagras cierre lento', null, '2026-12-20', null,
    jsonb_build_array(
      jsonb_build_object('kind', 'fabricacion', 'title', 'Corte', 'due_date', '2026-12-15',
                         'assignees', jsonb_build_array('aaaaaaaa-0000-0000-0000-000000000003')),
      jsonb_build_object('kind', 'armado', 'title', 'Armado', 'due_date', '2026-12-17',
                         'assignees', jsonb_build_array('aaaaaaaa-0000-0000-0000-000000000003'))));
  if (select count(*) from public.tasks where work_order_id = wo) <> 2 then raise exception 'FALLÓ: no creó los pasos'; end if;
  select id into t1 from public.tasks where work_order_id = wo and kind = 'fabricacion';
  select id into t2 from public.tasks where work_order_id = wo and kind = 'armado';
  if not exists (select 1 from public.task_dependencies where task_id = t2 and depends_on_id = t1) then
    raise exception 'FALLÓ: el armado no depende del corte';
  end if;
  if (select status from public.work_orders where id = wo) <> 'pendiente' then raise exception 'FALLÓ: estado inicial'; end if;

  -- Cancelar con motivo cancela los pasos abiertos
  wo2 := public.create_work_order(p, 'PRUEBA cancelar', null, null, null, null, null, null, null,
    jsonb_build_array(jsonb_build_object('kind', 'armado', 'title', 'Armado')));
  begin
    update public.work_orders set status = 'cancelada' where id = wo2;
    raise exception 'FALLÓ: cancelada sin motivo';
  exception when check_violation then null;
  end;
  update public.work_orders set status = 'cancelada', cancelled_reason = 'PRUEBA' where id = wo2;
  if exists (select 1 from public.tasks where work_order_id = wo2 and status <> 'cancelada') then
    raise exception 'FALLÓ: quedaron pasos abiertos de una OT cancelada';
  end if;
  raise notice 'OK: OT con pasos encadenados; cancelación';
end $$;

-- Luisao (asignado) ve la OT y al trabajar cambia su estado
select set_config('request.jwt.claim.sub', :luisao, false);
do $$
declare wo uuid; t1 uuid; t2 uuid;
begin
  select id into wo from public.work_orders where title = 'PRUEBA Cocina';
  if wo is null then raise exception 'FALLÓ: Luisao no ve su OT'; end if;
  select id into t1 from public.tasks where work_order_id = wo and kind = 'fabricacion';
  select id into t2 from public.tasks where work_order_id = wo and kind = 'armado';
  update public.tasks set status = 'en_progreso' where id = t1;
  if (select status from public.work_orders where id = wo) <> 'en_produccion' then raise exception 'FALLÓ: no pasó a producción'; end if;
  update public.tasks set status = 'completada' where id = t1;
  update public.tasks set status = 'completada' where id = t2;
  if (select status from public.work_orders where id = wo) <> 'terminada'
     or (select completed_at from public.work_orders where id = wo) is null then
    raise exception 'FALLÓ: no quedó terminada';
  end if;
  if (select done from public.work_order_progress where work_order_id = wo) <> 2 then raise exception 'FALLÓ: avance'; end if;
  begin
    update public.work_orders set title = 'x' where id = wo;
    if found then raise exception 'FALLÓ: Luisao cambió una OT'; end if;
  end;
  begin
    perform public.create_work_order(null, 'x', null, null, null, null, null, null, null, '[{}]'::jsonb);
    raise exception 'FALLÓ: Luisao creó una OT';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: Luisao ve su OT y el estado se actualiza solo';
end $$;

reset role;
