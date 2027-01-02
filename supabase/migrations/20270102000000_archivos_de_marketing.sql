-- =====================================================================
-- Fotos y videos de cada publicación del calendario de Marketing.
-- Carpeta privada "marketing": <id de la publicación>/<archivo>
-- Solo las dueñas (Ivanna y Kitim) los ven, suben y quitan.
-- Solo agrega objetos nuevos (no borra nada).
-- =====================================================================
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('marketing', 'marketing', false, 52428800,
            array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'])
    on conflict (id) do nothing;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'marketing_owner_read') then
      execute $p$create policy marketing_owner_read on storage.objects for select to authenticated
        using (bucket_id = 'marketing' and (select app_private.is_owner()))$p$;
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'marketing_owner_insert') then
      execute $p$create policy marketing_owner_insert on storage.objects for insert to authenticated
        with check (bucket_id = 'marketing' and (select app_private.is_owner()))$p$;
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'marketing_owner_delete') then
      execute $p$create policy marketing_owner_delete on storage.objects for delete to authenticated
        using (bucket_id = 'marketing' and (select app_private.is_owner()))$p$;
    end if;
  end if;
end $$;
