-- Pruebas de registros por audio y avisos al teléfono. Datos de PRUEBA.
\set ON_ERROR_STOP on
\set duena   '''aaaaaaaa-0000-0000-0000-000000000001'''
\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

reset role;
do $$
begin
  if has_table_privilege('anon', 'public.field_reports', 'select') or has_table_privilege('anon', 'public.push_subscriptions', 'select')
     or has_function_privilege('anon', 'public.push_claim(text,text,jsonb,timestamptz)', 'execute')
     or has_function_privilege('authenticated', 'public.push_claim(text,text,jsonb,timestamptz)', 'execute')
     or has_function_privilege('authenticated', 'public.push_result(text,uuid[],uuid[])', 'execute')
     or has_function_privilege('anon', 'public.save_push_subscription(text,text,text)', 'execute') then
    raise exception 'FALLÓ: permisos de más';
  end if;
  raise notice 'OK: permisos de registros y avisos';
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :luisao, false);
do $$
declare r uuid;
begin
  insert into public.field_reports (kind, body) values ('avance', 'PRUEBA soldé la base') returning id into r;
  update public.field_reports set kind = 'terminado' where id = r;
  begin
    update public.field_reports set status = 'revisado' where id = r;
    raise exception 'FALLÓ: Luisao revisó un registro';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.field_reports (profile_id, body) values ('aaaaaaaa-0000-0000-0000-000000000002', 'PRUEBA ajeno');
    raise exception 'FALLÓ: registró a nombre de otra persona';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.field_reports (kind) values ('nota');
    raise exception 'FALLÓ: registro vacío';
  exception when check_violation then null;
  end;
  if not app_private.can_use_photo_path('registros/aaaaaaaa-0000-0000-0000-000000000003/a.jpg')
     or app_private.can_use_photo_path('registros/aaaaaaaa-0000-0000-0000-000000000002/a.jpg') then raise exception 'FALLÓ: ruta de fotos'; end if;
  if not app_private.can_use_audio_path('aaaaaaaa-0000-0000-0000-000000000003/a.webm', true)
     or app_private.can_use_audio_path('aaaaaaaa-0000-0000-0000-000000000002/a.webm', false) then raise exception 'FALLÓ: ruta de audios'; end if;
end $$;

select set_config('request.jwt.claim.sub', :kitim, false);
do $$
begin
  begin
    perform public.save_push_subscription('https://malo.example.com/x', repeat('a', 87), repeat('b', 22));
    raise exception 'FALLÓ: aceptó una dirección desconocida';
  exception when check_violation then null;
  end;
  perform public.save_push_subscription('https://fcm.googleapis.com/fcm/send/kitim', repeat('a', 87), repeat('b', 22));
  perform public.save_push_subscription('https://fcm.googleapis.com/fcm/send/kitim', repeat('a', 87), repeat('b', 22));
end $$;
select set_config('request.jwt.claim.sub', :duena, false);
do $$
begin
  perform public.save_push_subscription('https://web.push.apple.com/duena', repeat('a', 87), repeat('b', 22));
  if (select count(*) from public.push_subscriptions) <> 1 then raise exception 'FALLÓ: ve teléfonos ajenos'; end if;
  if not exists (select 1 from public.notifications where link = '/app/registros') then raise exception 'FALLÓ: sin aviso a la dueña'; end if;
  update public.field_reports set status = 'revisado' where body = 'PRUEBA soldé la base';
  if (select reviewed_by from public.field_reports where body = 'PRUEBA soldé la base') is distinct from auth.uid() then
    raise exception 'FALLÓ: no guardó quién revisó';
  end if;
  raise notice 'OK: registros con permisos';
end $$;

reset role;
do $$
declare s text; r jsonb; v_k uuid := 'aaaaaaaa-0000-0000-0000-000000000002';
begin
  perform set_config('request.jwt.claim.sub', '', false);
  select cron_secret into s from app_private.push_config;
  begin
    perform public.push_claim('otra', null, null, now());
    raise exception 'FALLÓ: aceptó otra clave';
  exception when insufficient_privilege then null;
  end;
  if not (public.push_claim(s, null, null, now()) ->> 'needs_keys')::boolean then raise exception 'FALLÓ: no pidió claves'; end if;
  -- Lunes 4 ene 2027, hora de Ecuador (UTC−5)
  r := public.push_claim(s, 'pub', '{"d":"x"}', '2027-01-04 06:59-05');
  if jsonb_array_length(r -> 'messages') <> 0 then raise exception 'FALLÓ: aviso antes de hora'; end if;
  r := public.push_claim(s, 'otra', '{"d":"y"}', '2027-01-04 07:02-05');
  if r ->> 'vapid_public' <> 'pub' then raise exception 'FALLÓ: cambió las claves'; end if;
  if jsonb_array_length(r -> 'messages') <> 2 or r #>> '{messages,0,tag}' <> 'manana' then raise exception 'FALLÓ: mañana %', r; end if;
  if jsonb_array_length(public.push_claim(s, null, null, '2027-01-04 07:07-05') -> 'messages') <> 0 then raise exception 'FALLÓ: repitió'; end if;
  r := public.push_claim(s, null, null, '2027-01-04 17:31-05');
  if r #>> '{messages,0,tag}' <> 'tarde' then raise exception 'FALLÓ: tarde %', r; end if;
  -- Sin registros en la tarde: recordatorio, y la dueña ve que no registró nada
  r := public.push_claim(s, null, null, '2027-01-04 19:01-05');
  if r #>> '{messages,0,tag}' <> 'recordatorio' then raise exception 'FALLÓ: recordatorio %', r; end if;
  r := public.push_claim(s, null, null, '2027-01-04 19:31-05');
  if jsonb_array_length(r -> 'messages') <> 1 or r #>> '{messages,0,body}' not like '%no registró nada hoy%' then raise exception 'FALLÓ: resumen %', r; end if;
  -- Martes: ya contó su día, no hay recordatorio
  insert into public.field_reports (profile_id, body, created_at) values (v_k, 'PRUEBA compré bisagras', '2027-01-05 16:00-05'),
    ('aaaaaaaa-0000-0000-0000-000000000001', 'PRUEBA llamé a un cliente', '2027-01-05 15:00-05');
  if jsonb_array_length(public.push_claim(s, null, null, '2027-01-05 19:01-05') -> 'messages') <> 0 then raise exception 'FALLÓ: recordó de más'; end if;
  r := public.push_claim(s, null, null, '2027-01-05 19:31-05');
  if r #>> '{messages,0,body}' not like '%registros 1,%' then raise exception 'FALLÓ: resumen con registros %', r; end if;
  -- Domingo: descanso
  if jsonb_array_length(public.push_claim(s, null, null, '2027-01-10 07:02-05') -> 'messages') <> 0 then raise exception 'FALLÓ: aviso en domingo'; end if;
  perform public.push_result(s, '{}', (select array_agg(id) from public.push_subscriptions where endpoint like '%apple%'));
  if (select count(*) from public.push_subscriptions) <> 1 then raise exception 'FALLÓ: no quitó el teléfono viejo'; end if;
  -- Cliente con próxima acción vencida: sale en el aviso de la mañana de los dos
  if not exists (select 1 from public.leads where stage not in ('ganado', 'perdido') and archived_at is null) then
    insert into public.leads (client_id, title, next_action, next_action_at)
      select id, 'PRUEBA llamada', 'Llamar', '2027-01-06 10:00-05' from public.clients limit 1;
  end if;
  update public.leads set next_action_at = '2027-01-06 10:00-05' where stage not in ('ganado', 'perdido') and archived_at is null;
  if not exists (select 1 from app_private.push_pending('2027-01-06 07:01-05') where slot = 'manana' and body like '%Clientes por atender: %') then
    raise exception 'FALLÓ: no avisó de clientes por atender';
  end if;
  raise notice 'OK: avisos en su hora, sin repetir y con descanso el domingo';
end $$;
