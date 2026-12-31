-- =====================================================================
-- CreativeModularEC · Ubicar cada registro en su área
-- ---------------------------------------------------------------------
-- Pedido de Ivanna (30 dic 2026): que lo que cuentan por audio quede en
-- su lugar. CreativeOS propone (plan) y un dueño toca "Sí, guardar".
--   * field_reports.plan: lo que se entendió del audio (propuesta).
--   * field_reports.filed: dónde quedó guardado (nombre y enlace).
--   * file_report(): guarda todo junto, o nada. Tocar dos veces no duplica.
-- El dinero nunca se guarda aquí: el gasto se confirma en Finanzas.
-- Solo agrega; no borra ni cambia datos.
-- =====================================================================

alter table public.field_reports add column if not exists plan jsonb;
alter table public.field_reports add column if not exists filed jsonb;
comment on column public.field_reports.plan is 'Propuesta de dónde guardar el registro. Se confirma con file_report().';
comment on column public.field_reports.filed is 'Dónde quedó guardado: lista de {label, href}.';
grant update (plan, filed) on public.field_reports to authenticated;

-- Se ejecuta con los permisos de quien la llama (valen las reglas de cada tabla).
create or replace function public.file_report(p_id uuid, p_project uuid, p_items jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r public.field_reports;
  i jsonb;
  v_client uuid;
  v_lead uuid;
  v_new_lead uuid;
  v_id uuid;
  v_purchase uuid;
  v_start timestamptz;
  v_out jsonb := '[]'::jsonb;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden guardar esto.' using errcode = 'insufficient_privilege';
  end if;
  select * into r from public.field_reports where id = p_id for update;
  if not found then raise exception 'Registro no válido.' using errcode = 'P0001'; end if;
  if r.filed is not null then return r.filed; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'No hay nada que guardar.' using errcode = 'P0001';
  end if;

  -- El prospecto va primero: el historial puede necesitarlo.
  for i in select value from jsonb_array_elements(p_items) with ordinality t(value, n)
           order by (value ->> 'type' <> 'prospecto'), n
  loop
    case i ->> 'type'
      when 'prospecto' then
        if v_new_lead is not null then raise exception 'Solo un prospecto por registro.' using errcode = 'P0001'; end if;
        v_client := (i ->> 'client_id')::uuid;
        if v_client is null then
          insert into public.clients (full_name, whatsapp) values (i ->> 'name', i ->> 'whatsapp') returning id into v_client;
          v_out := v_out || jsonb_build_object('label', 'Cliente: ' || (i ->> 'name'), 'href', '/app/clientes/' || v_client);
        end if;
        insert into public.leads (client_id, title, stage, next_action, next_action_at)
        values (v_client, i ->> 'title',
                case when exists (select 1 from jsonb_array_elements(p_items) h where h ->> 'type' = 'historial') then 'contactado' else 'nuevo' end,
                i ->> 'next_action', ((i ->> 'next_date') || 'T09:00:00-05:00')::timestamptz)
        returning id into v_new_lead;
        v_out := v_out || jsonb_build_object('label', 'Prospecto: ' || (i ->> 'title'), 'href', '/app/prospectos/' || v_new_lead);

      when 'historial' then
        v_lead := coalesce((i ->> 'lead_id')::uuid, v_new_lead);
        if v_lead is null then raise exception 'Falta el cliente de la visita.' using errcode = 'P0001'; end if;
        insert into public.lead_activities (lead_id, kind, body, occurred_at)
        values (v_lead, i ->> 'kind', i ->> 'body', ((i ->> 'date') || 'T12:00:00-05:00')::timestamptz);
        v_out := v_out || jsonb_build_object('label', 'Historial del cliente', 'href', '/app/prospectos/' || v_lead);

      when 'tarea' then
        insert into public.tasks (project_id, title, kind, due_date)
        values (p_project, i ->> 'title', i ->> 'kind', (i ->> 'due_date')::date) returning id into v_id;
        if i ->> 'assignee' is not null then
          insert into public.task_assignees (task_id, profile_id) values (v_id, (i ->> 'assignee')::uuid);
        end if;
        v_out := v_out || jsonb_build_object('label', 'Tarea: ' || (i ->> 'title'), 'href', '/app/tareas/' || v_id);

      when 'cita' then
        v_start := ((i ->> 'date') || 'T' || (i ->> 'time') || ':00-05:00')::timestamptz;
        insert into public.calendar_events (project_id, title, kind, starts_at, ends_at, location)
        values (p_project, i ->> 'title', i ->> 'kind', v_start, v_start + interval '1 hour', i ->> 'location') returning id into v_id;
        v_out := v_out || jsonb_build_object('label', 'Calendario: ' || (i ->> 'title'), 'href', '/app/calendario/eventos/' || v_id);

      when 'material' then
        if v_purchase is null then
          insert into public.purchases (project_id, status, notes) values (p_project, 'pedida', 'Desde un audio del equipo.') returning id into v_purchase;
          v_out := v_out || jsonb_build_object('label', 'Pedido de material', 'href', '/app/compras/' || v_purchase);
        end if;
        insert into public.purchase_items (purchase_id, position, description, quantity, unit)
        values (v_purchase, (select count(*) from public.purchase_items where purchase_id = v_purchase),
                i ->> 'description', (i ->> 'quantity')::numeric, i ->> 'unit');
      else
        raise exception 'Opción no válida.' using errcode = 'P0001';
    end case;
  end loop;

  update public.field_reports set filed = v_out, status = 'revisado', project_id = coalesce(p_project, project_id) where id = p_id;
  return v_out;
end;
$$;
revoke all on function public.file_report(uuid, uuid, jsonb) from public, anon;
grant execute on function public.file_report(uuid, uuid, jsonb) to authenticated;
