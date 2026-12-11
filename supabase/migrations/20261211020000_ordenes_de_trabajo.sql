-- =====================================================================
-- CreativeModularEC · Migración 0012 · Órdenes de trabajo y producción
-- (Fase 3, segunda parte)
-- ---------------------------------------------------------------------
-- Una ORDEN DE TRABAJO (OT) es la hoja para el taller: qué se fabrica
-- (medidas, colores, tablero, canto, jaladeras; SIN precios), para qué
-- proyecto, para cuándo, y sus PASOS (corte, armado, calidad, transporte,
-- instalación…). Cada paso es una TAREA normal (aparece en "Mi día", en el
-- calendario y con los botones Empecé / Terminé de Kitim y Luisao).
--
-- El estado de la OT se calcula solo con sus pasos:
--   pendiente → en_produccion (alguien empezó) → terminada (todo listo).
-- cancelada la pone un dueño.
--
-- Crea: work_orders, tasks.work_order_id, función create_work_order
-- (OT + pasos en un solo paso, cada paso depende del anterior) y vista
-- work_order_progress.
-- Permisos: los dueños crean y cambian. Luisao ve las OT de los proyectos
-- en los que trabaja (no hay montos en una OT).
-- Solo agrega objetos y columnas nuevas (no borra nada).
-- =====================================================================

create table if not exists public.work_orders (
  id              uuid primary key default gen_random_uuid(),
  number          bigint generated always as identity unique,
  project_id      uuid not null references public.projects (id) on delete restrict,
  title           text not null check (length(trim(title)) between 2 and 200),
  specs           text check (specs is null or length(specs) <= 5000),
  board           text check (board is null or length(board) <= 200),
  edge            text check (edge is null or length(edge) <= 200),
  hardware        text check (hardware is null or length(hardware) <= 500),
  studio_space_id uuid references public.studio_spaces (id) on delete set null,
  status          text not null default 'pendiente' check (status in
                    ('pendiente', 'en_produccion', 'terminada', 'cancelada')),
  due_date        date,
  notes           text check (notes is null or length(notes) <= 2000),
  completed_at    timestamptz,
  cancelled_reason text check (cancelled_reason is null or length(cancelled_reason) <= 500),
  created_by      uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint work_orders_cancel_reason check (
    status <> 'cancelada' or (cancelled_reason is not null and length(trim(cancelled_reason)) > 0))
);
comment on table public.work_orders is
  'Órdenes de trabajo para el taller (sin precios). Sus pasos son tareas (tasks.work_order_id). No se borran: se cancelan.';
alter table public.work_orders enable row level security;
create index if not exists work_orders_project_idx on public.work_orders (project_id);
create index if not exists work_orders_status_idx on public.work_orders (status, due_date);
create or replace trigger work_orders_updated_at before update on public.work_orders
  for each row execute function app_private.set_updated_at();

alter table public.tasks add column if not exists work_order_id uuid references public.work_orders (id) on delete set null;
create index if not exists tasks_work_order_idx on public.tasks (work_order_id);

-- ---------------------------------------------------------------------
-- Estado automático de la OT según sus pasos
-- ---------------------------------------------------------------------
create or replace function app_private.refresh_work_order_status(p_wo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int; v_done int; v_started int; v_status text;
begin
  select status into v_status from public.work_orders where id = p_wo;
  if v_status is null or v_status = 'cancelada' then return; end if;
  select count(*) filter (where status <> 'cancelada'),
         count(*) filter (where status = 'completada'),
         count(*) filter (where status in ('en_progreso', 'bloqueada', 'en_revision', 'completada'))
    into v_total, v_done, v_started
  from public.tasks where work_order_id = p_wo;
  update public.work_orders
  set status = case when v_total > 0 and v_done = v_total then 'terminada'
                    when v_started > 0 then 'en_produccion' else 'pendiente' end,
      completed_at = case when v_total > 0 and v_done = v_total then coalesce(completed_at, now()) else null end
  where id = p_wo
    and status is distinct from (case when v_total > 0 and v_done = v_total then 'terminada'
                                      when v_started > 0 then 'en_produccion' else 'pendiente' end);
end;
$$;

create or replace function app_private.tasks_work_order_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status or new.work_order_id is distinct from old.work_order_id then
    if new.work_order_id is not null then perform app_private.refresh_work_order_status(new.work_order_id); end if;
    if tg_op = 'UPDATE' and old.work_order_id is not null and old.work_order_id is distinct from new.work_order_id then
      perform app_private.refresh_work_order_status(old.work_order_id);
    end if;
  end if;
  return new;
end;
$$;
create or replace trigger tasks_work_order_sync after insert or update on public.tasks
  for each row execute function app_private.tasks_work_order_sync();

-- Al cancelar la OT se cancelan sus pasos abiertos.
create or replace function app_private.work_orders_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelada' and old.status <> 'cancelada' then
    update public.tasks set status = 'cancelada'
    where work_order_id = new.id and status not in ('completada', 'cancelada');
  end if;
  return new;
end;
$$;
create or replace trigger work_orders_after_update after update of status on public.work_orders
  for each row execute function app_private.work_orders_after_update();

-- ---------------------------------------------------------------------
-- Crear una OT con sus pasos
-- p_steps: [{"kind":"fabricacion","title":"Corte","due_date":"2026-12-15",
--            "assignees":["uuid",…],"estimated_hours":4}, …]  (en orden)
-- ---------------------------------------------------------------------
create or replace function public.create_work_order(
  p_project uuid, p_title text, p_specs text, p_board text, p_edge text, p_hardware text,
  p_studio_space uuid, p_due date, p_notes text, p_steps jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_wo uuid; v_task uuid; v_prev uuid; s jsonb; a text; v_n int := 0;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden crear órdenes de trabajo.' using errcode = '42501';
  end if;
  if p_steps is null or jsonb_typeof(p_steps) <> 'array' or jsonb_array_length(p_steps) = 0 then
    raise exception 'Elige al menos un paso.' using errcode = 'P0001';
  end if;
  insert into public.work_orders (project_id, title, specs, board, edge, hardware, studio_space_id, due_date, notes)
  values (p_project, trim(p_title), nullif(trim(coalesce(p_specs, '')), ''), nullif(trim(coalesce(p_board, '')), ''),
          nullif(trim(coalesce(p_edge, '')), ''), nullif(trim(coalesce(p_hardware, '')), ''), p_studio_space, p_due,
          nullif(trim(coalesce(p_notes, '')), ''))
  returning id into v_wo;

  for s in select * from jsonb_array_elements(p_steps) loop
    v_n := v_n + 1;
    insert into public.tasks (project_id, work_order_id, title, kind, due_date, estimated_hours, description, priority)
    values (p_project, v_wo, left(coalesce(nullif(trim(s ->> 'title'), ''), 'Paso ' || v_n) || ' · ' || trim(p_title), 200),
            coalesce(s ->> 'kind', 'general'), nullif(s ->> 'due_date', '')::date,
            nullif(s ->> 'estimated_hours', '')::numeric,
            'Orden de trabajo: ' || trim(p_title), 'media')
    returning id into v_task;
    for a in select jsonb_array_elements_text(coalesce(s -> 'assignees', '[]'::jsonb)) loop
      insert into public.task_assignees (task_id, profile_id) values (v_task, a::uuid) on conflict do nothing;
    end loop;
    if v_prev is not null then
      insert into public.task_dependencies (task_id, depends_on_id) values (v_task, v_prev);
    end if;
    v_prev := v_task;
  end loop;
  return v_wo;
end;
$$;

-- Avance de cada OT (pasos hechos / total).
create or replace view public.work_order_progress with (security_invoker = true) as
select w.id as work_order_id,
       count(t.id) filter (where t.status <> 'cancelada') as steps,
       count(t.id) filter (where t.status = 'completada') as done,
       count(t.id) filter (where t.status = 'bloqueada') as blocked,
       min(t.due_date) filter (where t.status not in ('completada', 'cancelada')) as next_due
from public.work_orders w
left join public.tasks t on t.work_order_id = w.id
group by w.id;
comment on view public.work_order_progress is 'Pasos hechos, total, bloqueados y próxima fecha de cada orden de trabajo.';

-- ---------------------------------------------------------------------
-- Auditoría y permisos
-- ---------------------------------------------------------------------
create or replace trigger work_orders_audit after insert or update or delete on public.work_orders
  for each row execute function app_private.audit_row();

revoke all on public.work_orders, public.work_order_progress from anon, authenticated;
grant select, insert, update on public.work_orders to authenticated;
grant select on public.work_order_progress to authenticated;
revoke all on function public.create_work_order(uuid, text, text, text, text, text, uuid, date, text, jsonb) from public, anon;
grant execute on function public.create_work_order(uuid, text, text, text, text, text, uuid, date, text, jsonb) to authenticated;
revoke all on function app_private.refresh_work_order_status(uuid), app_private.tasks_work_order_sync(),
  app_private.work_orders_after_update() from public;

create policy work_orders_read on public.work_orders for select to authenticated
  using ((select app_private.can_see_project(project_id)));
create policy work_orders_insert on public.work_orders for insert to authenticated
  with check ((select app_private.is_owner()));
create policy work_orders_update on public.work_orders for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
