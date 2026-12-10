-- Pruebas de cotizaciones y materiales: permisos, historial de precios,
-- cálculo precio = costo / (1 − margen), versiones congeladas y aprobación.
-- Cifras de PRUEBA (no son precios ni márgenes reales de la empresa).
\set ON_ERROR_STOP on

\set duena   '''aaaaaaaa-0000-0000-0000-000000000001'''
\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

reset role;
do $$
begin
  if has_table_privilege('anon', 'public.quotations', 'select')
     or has_table_privilege('anon', 'public.materials', 'select')
     or has_table_privilege('anon', 'public.quote_settings', 'select')
     or has_table_privilege('anon', 'public.quotation_version_totals', 'select')
     or has_function_privilege('anon', 'public.create_quotation(uuid, text, text, uuid, uuid, uuid)', 'execute') then
    raise exception 'FALLÓ: anon puede usar cotizaciones';
  end if;
  raise notice 'OK: anon sin acceso a cotizaciones ni materiales';
end $$;

set role authenticated;

-- 1. Configuración y márgenes: solo la Dueña los cambia ----------------
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare n int;
begin
  update public.quote_settings set vat_pct = 12 where id;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLÓ: Kitim cambió la configuración'; end if;
  begin
    insert into public.quote_margins (category, margin_pct) values ('General', 10);
    raise exception 'FALLÓ: Kitim puso un margen';
  exception when insufficient_privilege then null;
  end;
  if (select count(*) from public.quote_settings) <> 1 then raise exception 'FALLÓ: Kitim no ve la configuración'; end if;
  raise notice 'OK: Kitim ve la configuración pero no la cambia';
end $$;

select set_config('request.jwt.claim.sub', :duena, false);
update public.quote_settings set next_number = 500, payment_terms = 'PRUEBA 50/50', vat_pct = 0, cost_includes_vat = true where id;
insert into public.quote_margins (category, margin_pct) values ('General', 35), ('Cocinas modulares', 40);

-- 2. Kitim carga materiales y precios; el historial no se edita --------
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare m uuid; p uuid;
begin
  insert into public.materials (name, category, unit, thickness_mm) values ('PRUEBA Tablero 15', 'tablero', 'plancha', 15)
    returning id into m;
  insert into public.material_prices (material_id, price, vat_pct, valid_from) values (m, 100, 15, '2026-01-01') returning id into p;
  if (select price_with_vat from public.material_current_prices where material_id = m) <> 115 then
    raise exception 'FALLÓ: precio con IVA mal calculado';
  end if;
  begin
    update public.material_prices set price = 1 where id = p;
    raise exception 'FALLÓ: se pudo editar un precio del historial';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: precios con historial (no se editan)';
end $$;

-- 3. Luisao no ve montos ------------------------------------------------
select set_config('request.jwt.claim.sub', :luisao, false);
do $$
begin
  if exists (select 1 from public.materials) or exists (select 1 from public.material_prices)
     or exists (select 1 from public.quote_settings) or exists (select 1 from public.quote_margins) then
    raise exception 'FALLÓ: Luisao ve materiales o configuración';
  end if;
  begin
    perform public.create_quotation((select id from public.clients limit 1), 'X');
    raise exception 'FALLÓ: Luisao creó una cotización';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: Luisao no ve precios ni cotiza';
end $$;

-- 4. Cotizar: precio = costo / (1 − margen) -----------------------------
select set_config('request.jwt.claim.sub', :duena, false);
do $$
declare c uuid; l uuid; q uuid; v uuid; i uuid; m uuid; t record; it record;
begin
  insert into public.clients (full_name, whatsapp) values ('PRUEBA Cliente Cotización', '0990000777') returning id into c;
  insert into public.leads (client_id, title, next_action, next_action_at)
    values (c, 'PRUEBA Cocina', 'Llamar', now() + interval '1 day') returning id into l;
  q := public.create_quotation(c, 'PRUEBA Cocina en L', 'Cocinas modulares', l);
  if (select number from public.quotations where id = q) <> 500 then raise exception 'FALLÓ: numeración'; end if;
  if (select next_number from public.quote_settings) <> 501 then raise exception 'FALLÓ: contador no avanzó'; end if;
  select id into v from public.quotation_versions where quotation_id = q;
  if (select margin_pct from public.quotation_versions where id = v) <> 40 then
    raise exception 'FALLÓ: no tomó el margen de la categoría';
  end if;
  if (select payment_terms from public.quotation_versions where id = v) <> 'PRUEBA 50/50' then
    raise exception 'FALLÓ: no copió las condiciones de pago';
  end if;
  if (select stage from public.leads where id = l) <> 'preparando_cotizacion' then
    raise exception 'FALLÓ: el prospecto no pasó a preparando cotización';
  end if;

  update public.quotation_versions set margin_pct = 35, waste_pct = 10, indirect_pct = 0 where id = v;
  insert into public.quotation_items (version_id, name, qty) values (v, 'Mueble', 2) returning id into i;
  select id into m from public.materials where name = 'PRUEBA Tablero 15';
  insert into public.quotation_costs (item_id, kind, material_id, description, qty, unit_cost)
    values (i, 'material', m, 'Tablero', 5, 100),        -- 500, + 10 % desperdicio = 550
           (i, 'mano_obra', null, 'Mano de obra', 1, 50); -- 50 → costo unitario 600
  select * into it from public.quotation_item_totals where item_id = i;
  if it.unit_cost <> 600 or it.unit_price <> 923.08 or it.line_total <> 1846.16 then
    raise exception 'FALLÓ: cálculo (costo %, precio %, total %)', it.unit_cost, it.unit_price, it.line_total;
  end if;
  select * into t from public.quotation_version_totals where version_id = v;
  if t.total_cost <> 1200 or t.subtotal <> 1846.16 or t.total <> 1846.16 or t.vat_amount <> 0 then
    raise exception 'FALLÓ: totales de la versión';
  end if;

  -- Ajuste manual: exige motivo
  begin
    update public.quotation_items set manual_unit_price = 900 where id = i;
    raise exception 'FALLÓ: precio manual sin motivo';
  exception when check_violation then null;
  end;
  update public.quotation_items set manual_unit_price = 900, manual_reason = 'PRUEBA descuento' where id = i;
  if (select line_total from public.quotation_item_totals where item_id = i) <> 1800 then
    raise exception 'FALLÓ: precio manual';
  end if;
  update public.quote_settings set vat_pct = 15 where id; -- no afecta versiones existentes
  if (select total from public.quotation_version_totals where version_id = v) <> 1800 then
    raise exception 'FALLÓ: la configuración cambió una versión existente';
  end if;
  raise notice 'OK: precio = costo / (1 − margen), desperdicio y ajuste manual con motivo';
end $$;

-- 5. Enviar congela la versión; versión nueva y precios del catálogo ----
do $$
declare q uuid; v1 uuid; v2 uuid; m uuid; c2 uuid;
begin
  select id into q from public.quotations where title = 'PRUEBA Cocina en L';
  select id into v1 from public.quotation_versions where quotation_id = q;
  perform public.send_quotation_version(v1);
  if (select stage from public.leads l join public.quotations x on x.lead_id = l.id where x.id = q) <> 'cotizacion_enviada' then
    raise exception 'FALLÓ: el prospecto no pasó a cotización enviada';
  end if;
  begin
    update public.quotation_versions set margin_pct = 10 where id = v1;
    raise exception 'FALLÓ: se cambió una versión enviada';
  exception when check_violation then null;
  end;
  begin
    update public.quotation_costs set qty = 1 where item_id in (select id from public.quotation_items where version_id = v1);
    raise exception 'FALLÓ: se cambió un costo de una versión enviada';
  exception when check_violation then null;
  end;
  begin
    insert into public.quotation_items (version_id, name) values (v1, 'Otro');
    raise exception 'FALLÓ: se agregó un artículo a una versión enviada';
  exception when check_violation then null;
  end;

  -- Sube el precio del tablero: la versión 1 no cambia; la 2 se puede actualizar
  select id into m from public.materials where name = 'PRUEBA Tablero 15';
  insert into public.material_prices (material_id, price, vat_pct, valid_from) values (m, 200, 15, '2026-02-01');
  v2 := public.new_quotation_version(q);
  if (select version from public.quotation_versions where id = v2) <> 2 then raise exception 'FALLÓ: número de versión'; end if;
  begin
    perform public.new_quotation_version(q);
    raise exception 'FALLÓ: dos borradores a la vez';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  select c.id into c2 from public.quotation_costs c join public.quotation_items i on i.id = c.item_id
    where i.version_id = v2 and c.material_id = m;
  if (select unit_cost from public.quotation_costs where id = c2) <> 100 then raise exception 'FALLÓ: la copia no conservó el precio'; end if;
  if public.refresh_quotation_prices(v2) <> 1 then raise exception 'FALLÓ: no actualizó precios'; end if;
  if (select unit_cost from public.quotation_costs where id = c2) <> 230 then raise exception 'FALLÓ: precio con IVA del catálogo'; end if;
  if (select subtotal from public.quotation_version_totals where version_id = v1) <> 1800 then
    raise exception 'FALLÓ: la versión enviada cambió con el precio nuevo';
  end if;
  raise notice 'OK: versión enviada congelada; versión nueva con precios actualizables';

  -- 6. Aprobar la versión 1: crea el proyecto y guarda el valor contratado
  perform public.approve_quotation_version(v1);
  if (select status from public.quotations where id = q) <> 'aprobada'
     or (select project_id from public.quotations where id = q) is null then
    raise exception 'FALLÓ: aprobación';
  end if;
  if (select t.total from public.quotation_version_totals t join public.quotations x on x.approved_version_id = t.version_id where x.id = q) <> 1800 then
    raise exception 'FALLÓ: valor contratado';
  end if;
  if (select p.status from public.projects p join public.quotations x on x.project_id = p.id where x.id = q) <> 'esperando_anticipo' then
    raise exception 'FALLÓ: estado del proyecto';
  end if;
  if exists (select 1 from public.quotation_versions where id = v2) then raise exception 'FALLÓ: quedó el borrador'; end if;
  if (select stage from public.leads l join public.quotations x on x.lead_id = l.id where x.id = q) <> 'ganado' then
    raise exception 'FALLÓ: el prospecto no quedó ganado';
  end if;
  begin
    perform public.close_quotation(q, 'anulada', 'x');
    raise exception 'FALLÓ: se anuló una aprobada';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  raise notice 'OK: aprobar crea el proyecto con su valor contratado';
end $$;

-- 7. Kitim también cotiza (co-dueño) -----------------------------------
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare q uuid;
begin
  q := public.create_quotation((select id from public.clients where full_name = 'PRUEBA Cliente Cotización'), 'PRUEBA Closet', 'Closets a medida');
  if (select margin_pct from public.quotation_versions where quotation_id = q) <> 35 then
    raise exception 'FALLÓ: no usó el margen General';
  end if;
  perform public.close_quotation(q, 'anulada', 'PRUEBA');
  raise notice 'OK: Kitim cotiza; margen General por defecto';
end $$;

reset role;
