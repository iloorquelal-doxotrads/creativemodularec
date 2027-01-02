-- Pruebas de finanzas: libro que no se edita, reversos con motivo,
-- por cobrar y ganancia por proyecto, permisos. Cifras de PRUEBA.
\set ON_ERROR_STOP on

\set duena   '''aaaaaaaa-0000-0000-0000-000000000001'''
\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

reset role;
do $$
begin
  if has_table_privilege('anon', 'public.transactions', 'select')
     or has_table_privilege('anon', 'public.accounts', 'select')
     or has_table_privilege('anon', 'public.project_finance', 'select') then
    raise exception 'FALLÓ: anon ve finanzas';
  end if;
  if (select count(*) from public.accounts) < 2 then raise exception 'FALLÓ: faltan las cuentas iniciales'; end if;
  raise notice 'OK: anon sin acceso; cuentas iniciales creadas';
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare p uuid; a uuid; t1 uuid; t2 uuid; r uuid; f record; m record;
  -- El reverso se registra con la fecha de hoy: todo va en el mes actual para que el resumen del mes lo incluya.
  d date := (now() at time zone 'America/Guayaquil')::date;
begin
  -- Proyecto aprobado en 0007: contrato 1800, costo estimado 1200.
  select x.project_id into p from public.quotations x where x.title = 'PRUEBA Cocina en L';
  select id into a from public.accounts where kind = 'efectivo' limit 1;

  insert into public.transactions (account_id, kind, amount, occurred_on) values (a, 'saldo_inicial', 100, d);
  insert into public.transactions (account_id, kind, payment_stage, amount, project_id, method, occurred_on)
    values (a, 'cobro', 'anticipo', 900, p, 'transferencia', d) returning id into t1;
  insert into public.transactions (account_id, kind, category, amount, project_id, supplier_name, document_ref, occurred_on)
    values (a, 'gasto', 'materiales', 400, p, 'PRUEBA Proveedor', '001-001-1', d) returning id into t2;
  insert into public.transactions (account_id, kind, category, amount, project_id, occurred_on)
    values (a, 'gasto', 'transporte', 50, p, d);
  insert into public.transactions (account_id, kind, amount, occurred_on) values (a, 'retiro', 30, d);

  if (select client_id from public.transactions where id = t1) is null then raise exception 'FALLÓ: el cobro no tomó el cliente'; end if;

  -- Reglas
  begin
    insert into public.transactions (account_id, kind, amount) values (a, 'cobro', 10);
    raise exception 'FALLÓ: cobro sin proyecto';
  exception when check_violation then null;
  end;
  begin
    insert into public.transactions (account_id, kind, amount) values (a, 'gasto', 10);
    raise exception 'FALLÓ: gasto sin categoría';
  exception when check_violation then null;
  end;
  begin
    update public.transactions set amount = 1 where id = t1;
    raise exception 'FALLÓ: se editó un movimiento';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.transactions where id = t1;
    raise exception 'FALLÓ: se borró un movimiento';
  exception when insufficient_privilege then null;
  end;

  -- Corrección: el gasto de 400 era de otro proyecto → reverso con motivo
  begin
    perform public.reverse_transaction(t2, '  ');
    raise exception 'FALLÓ: reverso sin motivo';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  r := public.reverse_transaction(t2, 'PRUEBA era de otro proyecto');
  if (select kind || category || amount from public.transactions where id = r) <> 'gastomateriales400.00' then
    raise exception 'FALLÓ: el reverso no copió el original';
  end if;
  begin
    perform public.reverse_transaction(t2, 'otra vez');
    raise exception 'FALLÓ: se corrigió dos veces';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  begin
    perform public.reverse_transaction(r, 'reverso del reverso');
    raise exception 'FALLÓ: se reversó un reverso';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;

  select * into f from public.project_finance where project_id = p;
  if f.contract_value <> 1800 or f.collected <> 900 or f.receivable <> 900 or f.estimated_cost <> 1200
     or f.actual_cost <> 50 or f.actual_profit <> 1750 then
    raise exception 'FALLÓ: finanzas del proyecto (%)', row_to_json(f);
  end if;
  -- 100 + 900 − 400 + 400 − 50 − 30 = 920
  if (select balance from public.account_balances where account_id = a) <> 920 then
    raise exception 'FALLÓ: saldo de la cuenta (%)', (select balance from public.account_balances where account_id = a);
  end if;
  select * into m from public.monthly_finance where month = date_trunc('month', d)::date;
  if m.collected <> 900 or m.expenses <> 50 or m.withdrawals <> 30 then
    raise exception 'FALLÓ: resumen del mes (%)', row_to_json(m);
  end if;
  raise notice 'OK: libro sin ediciones; reverso con motivo; por cobrar, ganancia, saldo y mes correctos';
end $$;

select set_config('request.jwt.claim.sub', :luisao, false);
do $$
begin
  if exists (select 1 from public.transactions) or exists (select 1 from public.accounts)
     or exists (select 1 from public.project_finance where collected <> 0 or contract_value <> 0) then
    raise exception 'FALLÓ: Luisao ve dinero';
  end if;
  begin
    insert into public.transactions (account_id, kind, amount)
      values ('00000000-0000-0000-0000-000000000000', 'retiro', 1);
    raise exception 'FALLÓ: Luisao registró un movimiento';
  exception when insufficient_privilege or foreign_key_violation then null;
  end;
  raise notice 'OK: Luisao no ve ni registra dinero';
end $$;

reset role;
