-- Pruebas de posventa y marketing. Datos de PRUEBA.
\set ON_ERROR_STOP on

\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

reset role;
do $$
begin
  if has_table_privilege('anon', 'public.after_sales_cases', 'select')
     or has_table_privilege('anon', 'public.after_sales_followups', 'select')
     or has_table_privilege('anon', 'public.marketing_posts', 'select') then
    raise exception 'FALLÓ: anon ve posventa o marketing';
  end if;
  raise notice 'OK: anon sin acceso';
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :kitim, false);
do $$
declare p uuid; c uuid; n int; cs uuid; mp uuid;
begin
  select x.project_id into p from public.quotations x where x.title = 'PRUEBA Cocina en L';
  select client_id into c from public.projects where id = p;

  -- Al entregar: 3 seguimientos automáticos, sin repetirse.
  update public.projects set status = 'entregado', actual_delivery = '2026-12-01' where id = p;
  select count(*) into n from public.after_sales_followups where project_id = p;
  if n <> 3 then raise exception 'FALLÓ: se esperaban 3 seguimientos, hay %', n; end if;
  if (select due_on from public.after_sales_followups where project_id = p and kind = 'llamada') <> '2026-12-08' then
    raise exception 'FALLÓ: la llamada no quedó a los 7 días';
  end if;
  update public.projects set status = 'posventa' where id = p;
  update public.projects set status = 'entregado' where id = p;
  if (select count(*) from public.after_sales_followups where project_id = p) <> 3 then raise exception 'FALLÓ: se repitieron'; end if;

  -- Caso: toma el cliente, avisa y exige solución para cerrarlo.
  insert into public.after_sales_cases (project_id, kind, title) values (p, 'garantia', 'PRUEBA bisagra floja') returning id into cs;
  if (select client_id from public.after_sales_cases where id = cs) is distinct from c then raise exception 'FALLÓ: no tomó el cliente'; end if;
  begin
    update public.after_sales_cases set status = 'resuelto' where id = cs;
    raise exception 'FALLÓ: resuelto sin solución';
  exception when check_violation then null;
  end;
  update public.after_sales_cases set status = 'resuelto', resolution = 'PRUEBA se ajustó la bisagra' where id = cs;
  if (select resolved_at from public.after_sales_cases where id = cs) is null then raise exception 'FALLÓ: sin fecha de solución'; end if;
  update public.after_sales_cases set status = 'en_proceso' where id = cs;
  if (select resolved_at from public.after_sales_cases where id = cs) is not null then raise exception 'FALLÓ: reabierto con fecha'; end if;

  -- Publicación: publicada exige fecha; enlace válido.
  insert into public.marketing_posts (title, project_id) values ('PRUEBA cocina terminada', p) returning id into mp;
  begin
    update public.marketing_posts set status = 'publicada' where id = mp;
    raise exception 'FALLÓ: publicada sin fecha';
  exception when check_violation then null;
  end;
  begin
    update public.marketing_posts set link = 'javascript:alert(1)' where id = mp;
    raise exception 'FALLÓ: aceptó enlace no web';
  exception when check_violation then null;
  end;
  update public.marketing_posts set status = 'publicada', published_on = '2026-12-10', link = 'https://instagram.com/p/x' where id = mp;
  raise notice 'OK: seguimientos automáticos, casos con solución obligatoria, publicaciones';
end $$;

reset role;
do $$
begin
  if not exists (select 1 from public.notifications where link like '/app/posventa/%') then
    raise exception 'FALLÓ: no avisó a la dueña';
  end if;
  raise notice 'OK: aviso de posventa';
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :luisao, false);
do $$
begin
  if exists (select 1 from public.after_sales_cases) or exists (select 1 from public.after_sales_followups)
     or exists (select 1 from public.marketing_posts) then
    raise exception 'FALLÓ: Luisao ve posventa o marketing';
  end if;
  begin
    insert into public.marketing_posts (title) values ('PRUEBA Luisao');
    raise exception 'FALLÓ: Luisao creó una publicación';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: Luisao sin acceso';
end $$;

reset role;
