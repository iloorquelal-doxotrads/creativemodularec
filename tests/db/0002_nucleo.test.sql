-- Pruebas del núcleo de CreativeOS (Fase 1): perfiles, permisos por rol,
-- CRM, proyectos, tareas, calendario, choques y notificaciones.
-- Usuarios de PRUEBA (no existen en producción).
\set ON_ERROR_STOP on

\set duena   '''aaaaaaaa-0000-0000-0000-000000000001'''
\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''
\set nuevo   '''aaaaaaaa-0000-0000-0000-000000000004'''

-- 1. Crear la primera cuenta y convertirla en dueña de forma segura ------
insert into auth.users (id, email, raw_user_meta_data)
values (:duena, 'duena@prueba.test', '{"full_name":"PRUEBA Dueña"}');

do $$
begin
  if (select full_name from public.profiles where email = 'duena@prueba.test') <> 'PRUEBA Dueña' then
    raise exception 'FALLÓ: el perfil no se creó automáticamente';
  end if;
  if (select role from public.profiles where email = 'duena@prueba.test') is not null then
    raise exception 'FALLÓ: un usuario nuevo no debe tener rol';
  end if;
  perform app_private.bootstrap_owner();
  if (select role from public.profiles where email = 'duena@prueba.test') <> 'owner' then
    raise exception 'FALLÓ: bootstrap_owner no asignó la dueña';
  end if;
  begin
    perform app_private.bootstrap_owner();
    raise exception 'FALLÓ: bootstrap_owner se pudo usar dos veces';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  raise notice 'OK: primera dueña por procedimiento seguro (una sola vez)';
end $$;

do $$
begin
  if has_function_privilege('authenticated', 'app_private.bootstrap_owner()', 'execute')
     or has_function_privilege('anon', 'app_private.bootstrap_owner()', 'execute') then
    raise exception 'FALLÓ: la app puede llamar a bootstrap_owner';
  end if;
  if has_table_privilege('anon', 'public.clients', 'select')
     or has_table_privilege('anon', 'public.projects', 'select')
     or has_table_privilege('anon', 'public.tasks', 'select') then
    raise exception 'FALLÓ: anon puede leer tablas de negocio';
  end if;
  raise notice 'OK: anon sin acceso; bootstrap no expuesto';
end $$;

insert into auth.users (id, email, raw_user_meta_data) values
  (:kitim, 'kitim@prueba.test', '{"full_name":"PRUEBA Kitim"}'),
  (:luisao, 'luisao@prueba.test', '{"full_name":"PRUEBA Luisao"}'),
  (:nuevo, 'nuevo@prueba.test', '{}');

-- 2. La dueña asigna roles; nadie más puede ---------------------------
set role authenticated;
select set_config('request.jwt.claim.sub', :duena, false);
update public.profiles set role = 'kitim' where email = 'kitim@prueba.test';
update public.profiles set role = 'luisao' where email = 'luisao@prueba.test';

do $$
begin
  begin
    update public.profiles set role = 'kitim' where role = 'owner';
    raise exception 'FALLÓ: se pudo dejar el sistema sin dueña';
  exception when check_violation then null;
  end;
  raise notice 'OK: siempre queda una dueña activa';
end $$;

select set_config('request.jwt.claim.sub', :kitim, false);
do $$
begin
  begin
    update public.profiles set role = 'owner' where id = auth.uid();
    raise exception 'FALLÓ: Kitim pudo cambiar su propio rol';
  exception when insufficient_privilege then null;
  end;
  update public.profiles set phone = '0990000000' where id = auth.uid();
  raise notice 'OK: el equipo no cambia roles, pero sí sus datos';
end $$;

-- Usuario sin rol: no ve nada
select set_config('request.jwt.claim.sub', :nuevo, false);
do $$
begin
  if (select count(*) from public.profiles) <> 1 then
    raise exception 'FALLÓ: un usuario sin rol ve otros perfiles';
  end if;
  begin
    insert into public.clients (full_name, whatsapp) values ('PRUEBA X', '0991111111');
    raise exception 'FALLÓ: usuario sin rol pudo crear cliente';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: cuenta pendiente sin acceso';
end $$;

-- 3. CRM ----------------------------------------------------------------
select set_config('request.jwt.claim.sub', :duena, false);
do $$
declare c uuid; l uuid; p uuid;
begin
  insert into public.clients (full_name, whatsapp, city, category, source)
  values ('PRUEBA Cliente Uno', '099 123 4567', 'Manta', 'residencial', 'instagram') returning id into c;

  begin
    insert into public.clients (full_name, whatsapp) values ('PRUEBA Duplicado', '+593 99 123 4567');
    raise exception 'FALLÓ: se permitió un cliente duplicado por WhatsApp';
  exception when unique_violation then null;
  end;
  begin
    insert into public.clients (full_name) values ('PRUEBA Sin contacto');
    raise exception 'FALLÓ: cliente sin ningún contacto';
  exception when check_violation then null;
  end;

  begin
    insert into public.leads (client_id, title) values (c, 'PRUEBA sin próxima acción');
    raise exception 'FALLÓ: prospecto activo sin próxima acción';
  exception when check_violation then null;
  end;

  insert into public.leads (client_id, title, next_action, next_action_at, service_category)
  values (c, 'PRUEBA Cocina', 'Llamar para agendar medición', now() + interval '1 day', 'Cocinas modulares')
  returning id into l;
  update public.leads set stage = 'contactado' where id = l;
  if not exists (select 1 from public.lead_activities where lead_id = l and kind = 'etapa') then
    raise exception 'FALLÓ: el cambio de etapa no quedó en el historial';
  end if;

  p := public.convert_lead_to_project(l, 'PRUEBA Cocina Casa Uno', (current_date + 30));
  if (select stage from public.leads where id = l) <> 'ganado' then
    raise exception 'FALLÓ: el prospecto no quedó ganado';
  end if;
  if (select closed_at from public.leads where id = l) is null then
    raise exception 'FALLÓ: falta fecha de cierre';
  end if;
  if (select code from public.projects where id = p) !~ '^CM-\d{4}-0001$' then
    raise exception 'FALLÓ: código de proyecto inesperado: %', (select code from public.projects where id = p);
  end if;
  begin
    perform public.convert_lead_to_project(l, 'otra vez');
    raise exception 'FALLÓ: se convirtió dos veces el mismo prospecto';
  exception when unique_violation then null;
  end;
  raise notice 'OK: clientes sin duplicados, prospectos con próxima acción, conversión a proyecto';
end $$;

-- 4. Proyectos: código consecutivo, inmutable, historial de estados -----
do $$
declare c uuid; p2 uuid;
begin
  select id into c from public.clients limit 1;
  insert into public.projects (client_id, name) values (c, 'PRUEBA Closet') returning id into p2;
  if (select code from public.projects where id = p2) !~ '-0002$' then
    raise exception 'FALLÓ: el segundo proyecto no es 0002';
  end if;
  begin
    update public.projects set code = 'CM-2000-0001' where id = p2;
    raise exception 'FALLÓ: se pudo cambiar el código';
  exception when check_violation then null;
  end;
  update public.projects set status = 'fabricacion' where id = p2;
  if (select count(*) from public.project_stages where project_id = p2) <> 2 then
    raise exception 'FALLÓ: historial de estados incompleto';
  end if;
  begin
    update public.projects set delivery_confirmed = true where id = p2;
    raise exception 'FALLÓ: se confirmó una entrega sin fecha';
  exception when check_violation then null;
  end;
  raise notice 'OK: proyectos CM-AAAA-NNNN, código fijo, línea de tiempo';
end $$;

-- 5. Tareas compartidas, choques y notificaciones ----------------------
do $$
declare p uuid; t1 uuid; t2 uuid; t3 uuid;
  k uuid := 'aaaaaaaa-0000-0000-0000-000000000002';
  lu uuid := 'aaaaaaaa-0000-0000-0000-000000000003';
  d timestamptz := date_trunc('day', now()) + interval '3 days 9 hours';
begin
  select id into p from public.projects where name = 'PRUEBA Cocina Casa Uno';
  -- Instalación con los dos
  insert into public.tasks (project_id, title, kind, starts_at, ends_at)
  values (p, 'PRUEBA Instalación cocina', 'instalacion', d, d + interval '6 hours') returning id into t1;
  insert into public.task_assignees (task_id, profile_id) values (t1, k), (t1, lu);
  -- Otra tarea que necesita a Kitim a la misma hora
  insert into public.tasks (title, kind, starts_at, ends_at)
  values ('PRUEBA Compra de tableros', 'compra', d + interval '2 hours', d + interval '3 hours') returning id into t2;
  insert into public.task_assignees (task_id, profile_id) values (t2, k);
  -- Tarea solo de Luisao, sin proyecto, otro día
  insert into public.tasks (title, kind, starts_at, ends_at, recurrence)
  values ('PRUEBA Mantenimiento sierra', 'mantenimiento', d + interval '1 day', d + interval '1 day 1 hour', 'semanal')
  returning id into t3;
  insert into public.task_assignees (task_id, profile_id) values (t3, lu);

  if (select count(*) from public.schedule_conflicts(d - interval '1 day', d + interval '2 days')) <> 1 then
    raise exception 'FALLÓ: se esperaba 1 choque (Kitim), hay %',
      (select count(*) from public.schedule_conflicts(d - interval '1 day', d + interval '2 days'));
  end if;
  if (select profile_id from public.schedule_conflicts(d - interval '1 day', d + interval '2 days')) <> k then
    raise exception 'FALLÓ: el choque debería ser de Kitim';
  end if;

  begin
    insert into public.task_dependencies (task_id, depends_on_id) values (t1, t2), (t2, t1);
    raise exception 'FALLÓ: se permitió una dependencia circular';
  exception when check_violation then null;
  end;
  insert into public.task_dependencies (task_id, depends_on_id) values (t1, t2);
  raise notice 'OK: tareas con varias personas, choque detectado, sin ciclos';
end $$;

reset role;
do $$
begin
  if (select count(*) from public.notifications where recipient_id = 'aaaaaaaa-0000-0000-0000-000000000002'
      and kind = 'tarea_asignada') <> 2 then
    raise exception 'FALLÓ: Kitim debería tener 2 avisos de tarea asignada';
  end if;
  if not exists (select 1 from public.notifications where recipient_id = 'aaaaaaaa-0000-0000-0000-000000000001'
                 and kind = 'choque_horario') then
    raise exception 'FALLÓ: la dueña no recibió aviso de choque';
  end if;
  raise notice 'OK: notificaciones de asignación y choque';
end $$;
set role authenticated;

-- 6. Kitim es co-dueño: ve el negocio, pero no cambia roles ----------
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
begin
  if not exists (select 1 from public.leads) then
    raise exception 'FALLÓ: Kitim (co-dueño) no ve prospectos';
  end if;
  if (select count(*) from public.projects) <> 2 then
    raise exception 'FALLÓ: Kitim debería ver todos los proyectos, ve %', (select count(*) from public.projects);
  end if;
  if not exists (select 1 from public.tasks where title = 'PRUEBA Mantenimiento sierra') then
    raise exception 'FALLÓ: Kitim no ve las tareas del equipo';
  end if;
  insert into public.clients (full_name, whatsapp) values ('PRUEBA K', '0992222222');
  begin
    update public.profiles set role = 'owner' where id = auth.uid();
    raise exception 'FALLÓ: Kitim se dio rol de dueña';
  exception when insufficient_privilege then null;
  end;
  update public.profiles set role = null where email = 'luisao@prueba.test';
  if (select role from public.profiles where email = 'luisao@prueba.test') is null then
    raise exception 'FALLÓ: Kitim quitó el rol a Luisao';
  end if;
  begin
    update public.roles set name = 'x' where code = 'kitim';
    raise exception 'FALLÓ: Kitim cambió la tabla de roles';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: Kitim co-dueño ve todo el negocio, pero no cambia roles ni cuentas';
end $$;

-- 6b. Lo que ve y puede hacer Luisao (equipo) ---------------------------
select set_config('request.jwt.claim.sub', :luisao, false);
do $$
declare t uuid;
begin
  if exists (select 1 from public.leads) or exists (select 1 from public.lead_activities) then
    raise exception 'FALLÓ: Luisao ve prospectos';
  end if;
  if (select count(*) from public.projects) <> 1 then
    raise exception 'FALLÓ: Luisao debería ver solo 1 proyecto (donde tiene tareas), ve %', (select count(*) from public.projects);
  end if;
  if (select count(*) from public.clients) <> 1 then
    raise exception 'FALLÓ: Luisao debería ver solo el cliente de su proyecto';
  end if;
  if exists (select 1 from public.tasks where title = 'PRUEBA Compra de tableros') then
    raise exception 'FALLÓ: Luisao ve una tarea que no es suya';
  end if;
  if exists (select 1 from public.activity_logs) then
    raise exception 'FALLÓ: Luisao ve la bitácora de auditoría';
  end if;
  if exists (select 1 from public.notifications where recipient_id <> auth.uid()) then
    raise exception 'FALLÓ: Luisao ve avisos de otros';
  end if;

  select id into t from public.tasks where title = 'PRUEBA Instalación cocina';
  update public.tasks set status = 'en_progreso', progress = 40 where id = t;
  begin
    update public.tasks set title = 'cambiado' where id = t;
    raise exception 'FALLÓ: Luisao cambió el título';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.tasks set status = 'cancelada' where id = t;
    raise exception 'FALLÓ: Luisao canceló una tarea';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.tasks set status = 'bloqueada' where id = t;
    raise exception 'FALLÓ: bloqueo sin motivo';
  exception when check_violation then null;
  end;
  update public.tasks set status = 'bloqueada', blocked_reason = 'Falta tablero blanco 18 mm' where id = t;
  insert into public.task_comments (task_id, kind, body) values (t, 'material_necesario', 'PRUEBA 2 tableros');
  begin
    insert into public.clients (full_name, whatsapp) values ('PRUEBA L', '0993333333');
    raise exception 'FALLÓ: Luisao creó un cliente';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.tasks (title) values ('PRUEBA L');
    raise exception 'FALLÓ: Luisao creó una tarea';
  exception when insufficient_privilege then null;
  end;
  -- Actualizar una tarea ajena no afecta filas (RLS la oculta)
  update public.tasks set progress = 99 where title = 'PRUEBA Compra de tableros';
  raise notice 'OK: Luisao solo ve lo suyo y solo cambia estado/avance';
end $$;

-- 7. Luisao completa una tarea recurrente → se crea la siguiente -------
select set_config('request.jwt.claim.sub', :luisao, false);
do $$
declare t uuid; n int;
begin
  select id into t from public.tasks where title = 'PRUEBA Mantenimiento sierra';
  update public.tasks set status = 'completada', actual_hours = 1 where id = t;
  select count(*) into n from public.tasks where title = 'PRUEBA Mantenimiento sierra';
  if n <> 2 then raise exception 'FALLÓ: no se creó la siguiente tarea recurrente (hay %)', n; end if;
  if (select completed_at from public.tasks where id = t) is null
     or (select progress from public.tasks where id = t) <> 100 then
    raise exception 'FALLÓ: completar no fijó fecha y 100 %%';
  end if;
  raise notice 'OK: tarea recurrente';
end $$;

-- 8. La dueña ve todo, incluida la auditoría y los avisos del equipo ----
select set_config('request.jwt.claim.sub', :duena, false);
do $$
begin
  if (select progress from public.tasks where title = 'PRUEBA Compra de tableros') = 99 then
    raise exception 'FALLÓ: Luisao modificó una tarea ajena';
  end if;
  if not exists (select 1 from public.activity_logs where table_name = 'clients') then
    raise exception 'FALLÓ: la dueña no ve la auditoría de clientes';
  end if;
  if not exists (select 1 from public.notifications where kind = 'tarea_estado' and title like 'Bloqueada%') then
    raise exception 'FALLÓ: la dueña no recibió aviso de tarea bloqueada';
  end if;
  if not exists (select 1 from public.notifications where kind = 'tarea_problema') then
    raise exception 'FALLÓ: la dueña no recibió aviso de material necesario';
  end if;
  update public.notifications set read_at = now() where kind = 'tarea_problema';
  begin
    update public.notifications set title = 'x';
    raise exception 'FALLÓ: se pudo editar el texto de un aviso';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.clients;
    raise exception 'FALLÓ: se pudo borrar un cliente';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: la dueña ve todo; avisos solo se marcan como leídos; clientes no se borran';
end $$;

reset role;

do $$
begin
  if not exists (select 1 from public.notifications where recipient_id = 'aaaaaaaa-0000-0000-0000-000000000002'
                 and kind = 'tarea_problema') then
    raise exception 'FALLÓ: Kitim (co-dueño) no recibió aviso de material necesario';
  end if;
  raise notice 'OK: Kitim (co-dueño) recibe los avisos de dueños';
end $$;
