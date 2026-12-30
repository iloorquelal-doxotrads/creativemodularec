-- Corrige push_claim: Supabase no permite un UPDATE sin WHERE cuando la
-- llamada llega por la API, y la función "avisos" no podía guardar sus claves.
create or replace function public.push_claim(p_secret text, p_vapid_public text default null,
                                             p_vapid_private jsonb default null, p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c app_private.push_config;
  v_messages jsonb;
begin
  select * into c from app_private.push_config where id for update;
  if p_secret is null or p_secret is distinct from c.cron_secret then
    raise exception 'Clave no válida.' using errcode = 'insufficient_privilege';
  end if;
  if c.vapid_public is null and p_vapid_public is not null and p_vapid_private is not null then
    update app_private.push_config set vapid_public = p_vapid_public, vapid_private = p_vapid_private
    where id returning * into c;
  end if;
  if c.vapid_public is null then
    return jsonb_build_object('needs_keys', true);
  end if;
  with pending as materialized (select * from app_private.push_pending(p_now)),
  claimed as (
    insert into app_private.push_sent (profile_id, day, slot)
    select p.profile_id, p.day, p.slot from pending p
    on conflict do nothing returning profile_id, day, slot
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'title', p.title, 'body', p.body, 'url', p.url, 'tag', p.slot,
           'subscription_id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
  into v_messages
  from claimed x
  join pending p using (profile_id, day, slot)
  join public.push_subscriptions s on s.profile_id = p.profile_id;
  return jsonb_build_object('vapid_public', c.vapid_public, 'vapid_private', c.vapid_private, 'messages', v_messages);
end;
$$;
