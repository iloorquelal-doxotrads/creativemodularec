-- Pruebas de proveedores, compras e inventario. Cifras de PRUEBA.
\set ON_ERROR_STOP on

\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

reset role;
do $$
begin
  if has_table_privilege('anon', 'public.suppliers', 'select')
     or has_table_privilege('anon', 'public.purchases', 'select')
     or has_table_privilege('anon', 'public.inventory_movements', 'select')
     or has_table_privilege('anon', 'public.inventory_stock', 'select') then
    raise exception 'FALLÓ: anon ve compras o bodega';
  end if;
  if not exists (select 1 from public.suppliers where name = 'Novocentro Zurita') then
    raise exception 'FALLÓ: falta el proveedor Novocentro Zurita';
  end if;
  raise notice 'OK: anon sin acceso; Novocentro creado';
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare
  s uuid; mat uuid; p uuid; a uuid; c1 uuid; c2 uuid; tx uuid; st numeric; v_before numeric;
begin
  select id into s from public.suppliers where name = 'Novocentro Zurita';
  insert into public.materials (name, category, unit, supplier_id, min_stock)
    values ('PRUEBA Bisagra cierre lento', 'herraje', 'unidad', s, 10) returning id into mat;
  select x.project_id into p from public.quotations x where x.title = 'PRUEBA Cocina en L';
  select id into a from public.accounts where kind = 'efectivo' limit 1;
  select coalesce(sum(amount), 0) into v_before from public.transactions where project_id = p and kind = 'gasto';

  -- Compra 1: para bodega, con gasto
  insert into public.purchases (supplier_id, notes) values (s, 'PRUEBA reposición') returning id into c1;
  insert into public.purchase_items (purchase_id, material_id, description, quantity, unit)
    values (c1, mat, 'Bisagra cierre lento', 20, 'unidad'),
           (c1, null, 'Lija 120', 2, 'unidad');
  update public.purchases set status = 'aprobada' where id = c1;
  if (select approved_by from public.purchases where id = c1) is null then raise exception 'FALLÓ: no guardó quién aprobó'; end if;

  begin
    perform public.receive_purchase(c1, '2026-12-11', true, 30, null, 'efectivo', null);
    raise exception 'FALLÓ: gasto sin cuenta';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  perform public.receive_purchase(c1, '2026-12-11', true, 30, a, 'efectivo', '008-001-99');
  select stock into st from public.inventory_stock where material_id = mat;
  if st <> 20 then raise exception 'FALLÓ: bodega después de la compra (%)', st; end if;
  select transaction_id into tx from public.purchases where id = c1;
  if (select kind || category || amount from public.transactions where id = tx) <> 'gastomateriales30.00' then
    raise exception 'FALLÓ: no registró el gasto';
  end if;

  -- Cerrada: no cambia
  begin
    update public.purchases set supplier_id = null where id = c1;
    raise exception 'FALLÓ: se cambió una compra recibida';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  begin
    insert into public.purchase_items (purchase_id, description, quantity) values (c1, 'otra', 1);
    raise exception 'FALLÓ: se agregó a una compra recibida';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  begin
    perform public.receive_purchase(c1, null, true, null, null, null, null);
    raise exception 'FALLÓ: se recibió dos veces';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;

  -- Compra 2: para un proyecto, directo al proyecto (no entra a bodega)
  insert into public.purchases (supplier_id, project_id) values (s, p) returning id into c2;
  insert into public.purchase_items (purchase_id, material_id, description, quantity) values (c2, mat, 'Bisagra', 8);
  perform public.receive_purchase(c2, null, false, 12.5, a, 'transferencia', null);
  if (select stock from public.inventory_stock where material_id = mat) <> 20 then
    raise exception 'FALLÓ: la compra del proyecto entró a bodega';
  end if;
  if (select coalesce(sum(amount), 0) from public.transactions where project_id = p and kind = 'gasto') <> v_before + 12.5 then
    raise exception 'FALLÓ: el gasto no quedó en el proyecto';
  end if;

  -- Salidas, sobrantes y ajustes
  insert into public.inventory_movements (material_id, kind, quantity, project_id) values (mat, 'salida', -15, p);
  if (select below_min from public.inventory_stock where material_id = mat) is not true then
    raise exception 'FALLÓ: no avisa que está bajo el mínimo';
  end if;
  begin
    insert into public.inventory_movements (material_id, kind, quantity, project_id) values (mat, 'salida', -6, p);
    raise exception 'FALLÓ: sacó más de lo que hay';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  begin
    insert into public.inventory_movements (material_id, kind, quantity) values (mat, 'salida', 3);
    raise exception 'FALLÓ: salida con signo +';
  exception when check_violation then null;
  end;
  begin
    insert into public.inventory_movements (material_id, kind, quantity) values (mat, 'ajuste', -1);
    raise exception 'FALLÓ: ajuste sin motivo';
  exception when check_violation then null;
  end;
  insert into public.inventory_movements (material_id, kind, quantity, project_id) values (mat, 'sobrante', 2, p);
  insert into public.inventory_movements (material_id, kind, quantity, notes) values (mat, 'ajuste', -1, 'PRUEBA conteo');
  if (select stock from public.inventory_stock where material_id = mat) <> 6 then
    raise exception 'FALLÓ: bodega final (%)', (select stock from public.inventory_stock where material_id = mat);
  end if;
  begin
    update public.inventory_movements set quantity = 100 where material_id = mat;
    raise exception 'FALLÓ: se editó la bodega';
  exception when insufficient_privilege then null;
  end;

  -- Rechazo con motivo
  begin
    insert into public.purchases (status) values ('rechazada');
    raise exception 'FALLÓ: rechazo sin motivo';
  exception when check_violation then null;
  end;
  raise notice 'OK: compras, gasto al recibir, bodega, mínimo, salidas y ajustes';
end $$;

select set_config('request.jwt.claim.sub', :luisao, false);
do $$
begin
  if exists (select 1 from public.suppliers) or exists (select 1 from public.purchases)
     or exists (select 1 from public.inventory_movements) then
    raise exception 'FALLÓ: Luisao ve compras o bodega';
  end if;
  begin
    insert into public.purchases (notes) values ('x');
    raise exception 'FALLÓ: Luisao creó una compra';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: Luisao no ve compras ni bodega';
end $$;

reset role;
