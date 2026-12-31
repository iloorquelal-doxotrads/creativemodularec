-- Pruebas de "Sí, guardar": ubicar un registro en su área. Datos de PRUEBA.
\set ON_ERROR_STOP on
reset role;
do $$ begin
  if has_function_privilege('anon', 'public.file_report(uuid,uuid,jsonb)', 'execute') then raise exception 'FALLÓ: anon puede ubicar'; end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000003', false);
do $$
declare r uuid;
begin
  insert into public.field_reports (body) values ('PRUEBA ubicar de Luisao') returning id into r;
  begin
    perform public.file_report(r, null, '[{"type":"tarea","title":"x y","kind":"general"}]');
    raise exception 'FALLÓ: Luisao ubicó un registro';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Kitim es codueño: también puede
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', false);
do $$
declare
  r uuid; r2 uuid; f jsonb; v_lead uuid; n int; k int;
  items jsonb := '[
    {"type":"historial","lead_id":null,"kind":"visita","body":"PRUEBA medidas tomadas","date":"2026-12-15"},
    {"type":"prospecto","client_id":null,"name":"PRUEBA Génesis","whatsapp":"0990001117","title":"PRUEBA estética","next_action":"Diseño","next_date":"2027-01-05"},
    {"type":"tarea","title":"PRUEBA hacer diseño","kind":"diseno","due_date":null,"assignee":"aaaaaaaa-0000-0000-0000-000000000002"},
    {"type":"cita","title":"PRUEBA visita","kind":"medicion","date":"2027-01-06","time":"10:00","location":""},
    {"type":"material","description":"PRUEBA bisagra","quantity":4,"unit":"par"},
    {"type":"material","description":"PRUEBA canto","quantity":2.5,"unit":"metro"}]';
begin
  select count(*) into k from public.transactions;
  insert into public.field_reports (body) values ('PRUEBA ubicar') returning id into r;
  f := public.file_report(r, null, items);
  if jsonb_array_length(f) <> 6 then raise exception 'FALLÓ: enlaces %', f; end if;
  select l.id into v_lead from public.leads l join public.clients c on c.id = l.client_id where c.full_name = 'PRUEBA Génesis' and l.stage = 'contactado';
  if v_lead is null or not exists (select 1 from public.lead_activities where lead_id = v_lead and kind = 'visita' and occurred_at = '2026-12-15 12:00-05') then
    raise exception 'FALLÓ: prospecto e historial'; end if;
  if not exists (select 1 from public.tasks t join public.task_assignees a on a.task_id = t.id where t.title = 'PRUEBA hacer diseño') then raise exception 'FALLÓ: tarea'; end if;
  if not exists (select 1 from public.calendar_events where title = 'PRUEBA visita' and starts_at = '2027-01-06 10:00-05') then raise exception 'FALLÓ: cita'; end if;
  select count(*) into n from public.purchase_items i join public.purchases p on p.id = i.purchase_id where i.description like 'PRUEBA %' and p.notes = 'Desde un audio del equipo.' and p.status = 'pedida';
  if n <> 2 then raise exception 'FALLÓ: pedido %', n; end if;
  if (select status from public.field_reports where id = r) <> 'revisado' then raise exception 'FALLÓ: no quedó revisado'; end if;
  -- Tocar dos veces no duplica
  if public.file_report(r, null, items) <> f or (select count(*) from public.tasks where title = 'PRUEBA hacer diseño') <> 1 then raise exception 'FALLÓ: duplicó'; end if;
  -- Todo o nada
  insert into public.field_reports (body) values ('PRUEBA ubicar mal') returning id into r2;
  begin
    perform public.file_report(r2, null, '[{"type":"tarea","title":"PRUEBA a medias","kind":"general"},{"type":"gasto","detail":"x"}]');
    raise exception 'FALLÓ: aceptó un gasto';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  if exists (select 1 from public.tasks where title = 'PRUEBA a medias') then raise exception 'FALLÓ: guardó a medias'; end if;
  if (select count(*) from public.transactions) <> k then raise exception 'FALLÓ: movió dinero'; end if;
  raise notice 'OK: registros ubicados en su área, sin duplicar y sin tocar dinero';
end $$;
reset role;
