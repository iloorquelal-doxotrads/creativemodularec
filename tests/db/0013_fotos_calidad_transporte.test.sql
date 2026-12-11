-- Pruebas de revisiones de calidad, fotos y transporte. Datos de PRUEBA.
\set ON_ERROR_STOP on

\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

reset role;
do $$
begin
  if has_table_privilege('anon', 'public.photos', 'select') or has_table_privilege('anon', 'public.quality_checks', 'select')
     or has_table_privilege('anon', 'public.transport_bookings', 'select') then
    raise exception 'FALLÓ: anon ve fotos, calidad o transporte';
  end if;
  raise notice 'OK: anon sin acceso';
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare p uuid; wo uuid; a uuid; tq uuid; tt uuid; s uuid;
begin
  select x.project_id into p from public.quotations x where x.title = 'PRUEBA Cocina en L';
  wo := public.create_work_order(p, 'PRUEBA Calidad', null, null, null, null, null, null, null,
    jsonb_build_array(
      jsonb_build_object('kind', 'control_calidad', 'title', 'Revisión', 'assignees', jsonb_build_array('aaaaaaaa-0000-0000-0000-000000000003')),
      jsonb_build_object('kind', 'transporte', 'title', 'Transporte', 'assignees', jsonb_build_array('aaaaaaaa-0000-0000-0000-000000000003'))));
  select id into tt from public.tasks where work_order_id = wo and kind = 'transporte';

  -- Transporte con Don Gato (proveedor externo) y su pago
  insert into public.suppliers (name, kind) values ('PRUEBA Don Gato', 'transporte') returning id into s;
  begin
    perform public.pay_transport(tt, (select id from public.accounts limit 1), 'efectivo', null);
    raise exception 'FALLÓ: pagó sin costo';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  insert into public.transport_bookings (task_id, supplier_id, pickup, dropoff, cost) values (tt, s, 'Taller', 'PRUEBA casa', 25);
  select id into a from public.accounts limit 1;
  perform public.pay_transport(tt, a, 'efectivo', '2026-12-11');
  if not exists (select 1 from public.transactions where kind = 'gasto' and category = 'transporte' and amount = 25 and project_id = p and supplier_name = 'PRUEBA Don Gato') then
    raise exception 'FALLÓ: no registró el gasto de transporte';
  end if;
  begin
    perform public.pay_transport(tt, a, 'efectivo', null);
    raise exception 'FALLÓ: pagó dos veces';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  raise notice 'OK: transporte y su pago';
end $$;

select set_config('request.jwt.claim.sub', :luisao, false);
do $$
declare tq uuid; qc uuid; n int;
begin
  select t.id into tq from public.tasks t join public.work_orders w on w.id = t.work_order_id
  where w.title = 'PRUEBA Calidad' and t.kind = 'control_calidad';
  if exists (select 1 from public.transport_bookings) then raise exception 'FALLÓ: Luisao ve costos de transporte'; end if;

  begin
    insert into public.quality_checks (task_id, project_id, stage, items, result)
      values (tq, '00000000-0000-0000-0000-000000000000', 'taller', '[{"label":"Medidas","ok":false}]', 'aprobado');
    raise exception 'FALLÓ: aprobó con un punto mal';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  begin
    insert into public.quality_checks (task_id, project_id, stage, items, result)
      values (tq, '00000000-0000-0000-0000-000000000000', 'taller', '[{"label":"Medidas","ok":false}]', 'con_observaciones');
    raise exception 'FALLÓ: observaciones sin nota';
  exception when check_violation then null;
  end;
  select count(*) into n from public.notifications;
  insert into public.quality_checks (task_id, project_id, stage, items, result, notes)
    values (tq, '00000000-0000-0000-0000-000000000000', 'taller', '[{"label":"Medidas","ok":false}]', 'con_observaciones', 'PRUEBA puerta descuadrada');
  if (select status from public.tasks where id = tq) = 'completada' then raise exception 'FALLÓ: completó con observaciones'; end if;

  insert into public.quality_checks (task_id, project_id, stage, items, result)
    values (tq, '00000000-0000-0000-0000-000000000000', 'taller', '[{"label":"Medidas","ok":true}]', 'aprobado') returning id into qc;
  if (select status from public.tasks where id = tq) <> 'completada' then raise exception 'FALLÓ: no completó la tarea al aprobar'; end if;
  if (select project_id from public.quality_checks where id = qc) is null then raise exception 'FALLÓ: no tomó el proyecto'; end if;
  begin
    update public.quality_checks set result = 'rechazado' where id = qc;
    raise exception 'FALLÓ: se editó una revisión';
  exception when insufficient_privilege then null;
  end;

  -- Foto en su tarea
  insert into public.photos (task_id, path, caption) values (tq, 'x/' || tq || '/foto1.jpg', 'PRUEBA avance');
  if (select project_id from public.photos where path = 'x/' || tq || '/foto1.jpg') is null then raise exception 'FALLÓ: foto sin proyecto'; end if;
  if not app_private.can_use_photo_path('x/' || tq || '/foto2.jpg') then raise exception 'FALLÓ: no puede subir a su tarea'; end if;
  if app_private.can_use_photo_path('x/00000000-0000-0000-0000-000000000000/f.jpg') then raise exception 'FALLÓ: puede subir a una tarea ajena'; end if;
  raise notice 'OK: revisión obligatoria, tarea terminada al aprobar, fotos con permisos';
end $$;

reset role;
