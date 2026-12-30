-- Pruebas de tendencias y artículos: el agente solo deja borradores, el
-- visitante solo ve lo publicado y nunca las notas internas. Datos de PRUEBA.
\set ON_ERROR_STOP on
\set kitim   '''aaaaaaaa-0000-0000-0000-000000000002'''
\set luisao  '''aaaaaaaa-0000-0000-0000-000000000003'''

do $$
declare i uuid; d jsonb := jsonb_build_object('slug', 'prueba-articulo', 'title', 'PRUEBA Tendencias', 'excerpt', 'Resumen de prueba del artículo.',
  'body', repeat('Texto de prueba. ', 20), 'status', 'publicado', 'agent_note', 'nota interna',
  'sources', '[{"title":"Fuente","url":"https://example.com"}]'::jsonb);
begin
  i := app_private.save_article_draft(d);
  if (select status || origin from public.articles where id = i) <> 'borradoragente' then raise exception 'FALLÓ: el agente publicó'; end if;
  if not exists (select 1 from public.notifications where title like 'Artículo por revisar%') then raise exception 'FALLÓ: sin aviso'; end if;
  update public.articles set feedback = 'más corto' where id = i;
  perform app_private.save_article_draft(d || jsonb_build_object('id', i, 'title', 'PRUEBA Corregido'));
  if (select title || coalesce(feedback, '') from public.articles where id = i) <> 'PRUEBA Corregido' then raise exception 'FALLÓ: corrección'; end if;
  begin
    perform app_private.save_article_draft(d || '{"slug":"sin-fuentes","sources":[]}');
    raise exception 'FALLÓ: aceptó un borrador sin fuentes';
  exception when raise_exception then if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  begin
    perform app_private.save_article_draft(d || '{"slug":"mala-fuente","sources":[{"title":"x","url":"javascript:alert(1)"}]}');
    raise exception 'FALLÓ: aceptó una fuente no https';
  exception when raise_exception then if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
end $$;

set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$
begin
  if exists (select id from public.articles) then raise exception 'FALLÓ: anon ve un borrador'; end if;
end $$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', :luisao, false);
do $$
begin
  if exists (select 1 from public.articles) then raise exception 'FALLÓ: un no dueño ve borradores'; end if;
  begin
    perform app_private.save_article_draft('{}');
    raise exception 'FALLÓ: un usuario usó la entrada del agente';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', :kitim, false);
update public.articles set status = 'publicado' where slug = 'prueba-articulo';

reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$
begin
  if not exists (select id from public.articles where slug = 'prueba-articulo' and published_at is not null) then raise exception 'FALLÓ: anon no ve lo publicado'; end if;
  begin
    perform agent_note from public.articles;
    raise exception 'FALLÓ: anon lee notas internas';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
do $$
begin
  begin
    perform app_private.save_article_draft(jsonb_build_object('id', (select id from public.articles where slug = 'prueba-articulo'),
      'title', 'PRUEBA Otro', 'excerpt', 'Resumen de prueba del artículo.', 'body', repeat('Texto. ', 40),
      'sources', '[{"title":"Fuente","url":"https://example.com"}]'::jsonb));
    raise exception 'FALLÓ: el agente cambió un artículo publicado';
  exception when raise_exception then if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  raise notice 'OK: artículos, borradores del agente y permisos';
end $$;
