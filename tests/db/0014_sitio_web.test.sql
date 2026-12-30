-- Pruebas del sitio web: portafolio y reseñas publicados, formulario de
-- cotización que crea cliente + prospecto, límites. Datos de PRUEBA.
\set ON_ERROR_STOP on

\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''

set role authenticated;
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare i uuid;
begin
  insert into public.portfolio_items (slug, title, published) values ('prueba-publicado', 'PRUEBA Cocina', true) returning id into i;
  insert into public.portfolio_photos (item_id, path) values (i, 'prueba/foto1.jpg');
  insert into public.portfolio_items (slug, title) values ('prueba-borrador', 'PRUEBA Borrador');
  begin
    insert into public.reviews (client_name, body, published) values ('PRUEBA Ana', 'Muy buen trabajo', true);
    raise exception 'FALLÓ: reseña publicada sin permiso';
  exception when check_violation then null;
  end;
  insert into public.reviews (client_name, body, consent, published) values ('PRUEBA Ana', 'Muy buen trabajo', true, true);
  raise notice 'OK: portafolio y reseñas';
end $$;

reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$
declare n int; c uuid; l uuid;
begin
  if exists (select 1 from public.portfolio_items where slug = 'prueba-borrador') then raise exception 'FALLÓ: anon ve un borrador'; end if;
  if not exists (select 1 from public.portfolio_items where slug = 'prueba-publicado') then raise exception 'FALLÓ: anon no ve lo publicado'; end if;
  if (select count(*) from public.portfolio_photos) <> 1 then raise exception 'FALLÓ: fotos públicas'; end if;
  if (select count(*) from public.reviews) <> 1 then raise exception 'FALLÓ: reseñas públicas'; end if;
  begin
    perform 1 from public.clients limit 1;
    raise exception 'FALLÓ: anon lee clientes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.submit_quote_request('PRUEBA Web', '12', null, null, null, null);
    raise exception 'FALLÓ: teléfono inválido aceptado';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  perform public.submit_quote_request('PRUEBA Web', '0991112233', 'web@prueba.ec', 'Manta', 'Cocinas modulares', 'Cocina en L de 3 m');
  perform public.submit_quote_request('PRUEBA Web', '+593 99 111 2233', null, null, 'Closets a medida', null);
  perform public.submit_quote_request('PRUEBA Web', '099 111 2233', null, null, null, null);
  begin
    perform public.submit_quote_request('PRUEBA Web', '0991112233', null, null, null, null);
    raise exception 'FALLÓ: sin límite por teléfono';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
end $$;

reset role;
do $$
begin
  if (select count(*) from public.clients where whatsapp_normalized = '593991112233') <> 1 then
    raise exception 'FALLÓ: duplicó el cliente';
  end if;
  if (select count(*) from public.leads l join public.clients c on c.id = l.client_id
      where c.whatsapp_normalized = '593991112233' and l.source = 'sitio_web' and l.stage = 'nuevo' and l.next_action_at is not null) <> 3 then
    raise exception 'FALLÓ: prospectos de la web';
  end if;
  if not exists (select 1 from public.notifications where title like 'Nueva solicitud web%') then
    raise exception 'FALLÓ: no avisó a los dueños';
  end if;
  raise notice 'OK: formulario crea cliente sin duplicar, prospectos, aviso y límite';
end $$;
