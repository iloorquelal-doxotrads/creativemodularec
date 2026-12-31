-- =====================================================================
-- CreativeModularEC · Visitas a clientes
-- ---------------------------------------------------------------------
-- Pedido de Ivanna (30 dic 2026): una pantalla para usar en el celular
-- durante la visita: qué quiere el cliente, medidas y fotos del lugar.
--   * visits: una visita por prospecto; se guarda sola mientras se llena.
--   * finish_visit(): al terminar, crea el diseño en Modular Studio con
--     las medidas, deja el resumen en el historial del prospecto y pone
--     la próxima acción. Todo o nada.
-- Las fotos van en la carpeta privada "fotos" (visitas/<visita>/...) y los
-- audios en "audios"; ya existen y no cambian.
-- Solo agrega objetos nuevos (no borra nada). Solo la usan los dueños.
-- =====================================================================

create table if not exists public.visits (
  id           uuid primary key default gen_random_uuid(),
  number       bigint generated always as identity unique,
  lead_id      uuid not null references public.leads (id) on delete restrict,
  space_id     uuid references public.studio_spaces (id) on delete set null,
  status       text not null default 'abierta' check (status in ('abierta', 'terminada')),
  data         jsonb not null default '{}'::jsonb
                 check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 400000),
  version      integer not null default 0,
  finished_at  timestamptz,
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.visits is
  'Visitas a clientes: lo que piden, medidas y fotos del lugar. Al terminar pasan a Modular Studio.';
alter table public.visits enable row level security;
-- Un prospecto tiene como máximo una visita sin terminar.
create unique index if not exists visits_one_open on public.visits (lead_id) where status = 'abierta';
create index if not exists visits_lead_idx on public.visits (lead_id, created_at desc);
create index if not exists visits_space_idx on public.visits (space_id);
create or replace trigger visits_updated_at before update on public.visits
  for each row execute function app_private.set_updated_at();
-- Solo al crear y al terminar: se guarda sola a cada rato y llenaría la bitácora.
create or replace trigger visits_audit after insert or update of status on public.visits
  for each row execute function app_private.audit_row();

revoke all on public.visits from anon, authenticated;
grant select on public.visits to authenticated;
grant insert (lead_id) on public.visits to authenticated;
grant update (data, version) on public.visits to authenticated;

create policy visits_read on public.visits for select to authenticated
  using ((select app_private.is_owner()));
create policy visits_insert on public.visits for insert to authenticated
  with check ((select app_private.is_owner()));
create policy visits_update on public.visits for update to authenticated
  using ((select app_private.is_owner()) and status = 'abierta')
  with check ((select app_private.is_owner()) and status = 'abierta');

create or replace function public.finish_visit(
  p_visit uuid, p_version integer, p_summary text, p_next_action text, p_next_action_at timestamptz,
  p_name text, p_room_type text, p_layout jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.visits;
  v_client uuid;
  v_space uuid;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden terminar visitas.' using errcode = '42501';
  end if;
  select * into v from public.visits where id = p_visit for update;
  if not found then
    raise exception 'La visita no existe.' using errcode = 'P0001';
  end if;
  -- Repetir la llamada (por ejemplo, si se cortó la señal) no duplica nada.
  if v.status = 'terminada' then return v.space_id; end if;
  if v.version <> p_version then
    raise exception 'La visita cambió en otro teléfono. Ábrela otra vez antes de terminar.' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p_next_action, ''))) = 0 or p_next_action_at is null then
    raise exception 'Escribe qué sigue y para cuándo.' using errcode = 'P0001';
  end if;

  select client_id into v_client from public.leads where id = v.lead_id;

  if jsonb_array_length(coalesce(p_layout -> 'walls', '[]'::jsonb)) > 0 then
    insert into public.studio_spaces (name, room_type, client_id, lead_id, notes)
    values (left(p_name, 200), coalesce(p_room_type, 'otro'), v_client, v.lead_id, left(p_summary, 5000))
    returning id into v_space;
    perform public.save_studio_layout(v_space, p_layout);
  end if;

  insert into public.lead_activities (lead_id, kind, body, created_by)
  values (v.lead_id, 'visita', left(p_summary, 5000), auth.uid());

  update public.leads
     set next_action = left(trim(p_next_action), 300),
         next_action_at = p_next_action_at,
         stage = case when stage in ('nuevo', 'contactado', 'cita_medicion') then 'diseno' else stage end
   where id = v.lead_id and stage not in ('ganado', 'perdido');

  update public.visits set status = 'terminada', finished_at = now(), space_id = v_space where id = p_visit;
  return v_space;
end;
$$;
comment on function public.finish_visit(uuid, integer, text, text, timestamptz, text, text, jsonb) is
  'Termina una visita: crea el diseño con las medidas, guarda el resumen y la próxima acción.';
revoke all on function public.finish_visit(uuid, integer, text, text, timestamptz, text, text, jsonb) from public, anon;
grant execute on function public.finish_visit(uuid, integer, text, text, timestamptz, text, text, jsonb) to authenticated;
