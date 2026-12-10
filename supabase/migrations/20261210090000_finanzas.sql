-- =====================================================================
-- CreativeModularEC · Migración 0008 · Finanzas (Fase 2)
-- ---------------------------------------------------------------------
-- Crea:
--   * accounts: dónde está el dinero (efectivo, banco…).
--   * transactions: LIBRO de movimientos. Nunca se edita ni se borra.
--     Una corrección es un movimiento de reverso que apunta al original
--     (reverses_id) con su motivo; los dos quedan en el historial.
--     Tipos: cobro (anticipo, abono, saldo), gasto (por categoría),
--     retiro de dueños (aparte de los gastos del negocio), aporte de
--     dueños, otro ingreso y saldo inicial de una cuenta.
--   * Vistas (siempre calculadas de los movimientos reales):
--       account_balances  · saldo de cada cuenta
--       project_finance   · por proyecto: valor contratado (cotización
--                           aprobada), cobrado, por cobrar, costo estimado,
--                           gastado real y ganancia
--       monthly_finance   · por mes: cobrado, otros ingresos, gastos y retiros
--
-- No es facturación electrónica del SRI: solo registra cobros y gastos
-- con su comprobante.
--
-- Permisos: Dueña y Kitim (dueños) ven y registran. Luisao no ve nada.
-- Solo crea objetos nuevos (no borra ni cambia tablas existentes).
-- =====================================================================

create table if not exists public.accounts (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 2 and 100),
  kind        text not null default 'efectivo' check (kind in ('efectivo', 'banco', 'otro')),
  notes       text check (notes is null or length(notes) <= 500),
  archived_at timestamptz,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
comment on table public.accounts is 'Cuentas de dinero (efectivo, banco). No se borran: se archivan.';
alter table public.accounts enable row level security;
create unique index if not exists accounts_name_unique on public.accounts (lower(name)) where archived_at is null;

create table if not exists public.transactions (
  id             uuid primary key default gen_random_uuid(),
  number         bigint generated always as identity unique,
  occurred_on    date not null default ((now() at time zone 'America/Guayaquil')::date),
  account_id     uuid not null references public.accounts (id) on delete restrict,
  kind           text not null check (kind in
                   ('cobro', 'gasto', 'retiro', 'aporte', 'otro_ingreso', 'saldo_inicial')),
  -- Cobros: anticipo, abono o saldo final.
  payment_stage  text check (payment_stage is null or payment_stage in ('anticipo', 'abono', 'saldo')),
  -- Gastos: categoría (sección 13).
  category       text check (category is null or category in
                   ('materiales', 'herrajes', 'mano_obra', 'servicios_externos', 'transporte', 'instalacion',
                    'equipos', 'mantenimiento', 'marketing', 'administrativos', 'otros')),
  amount         numeric(12,2) not null check (amount > 0 and amount <= 10000000),
  project_id     uuid references public.projects (id) on delete restrict,
  client_id      uuid references public.clients (id) on delete restrict,
  method         text not null default 'efectivo' check (method in ('efectivo', 'transferencia', 'tarjeta', 'cheque', 'otro')),
  description    text check (description is null or length(description) <= 500),
  supplier_name  text check (supplier_name is null or length(supplier_name) <= 150),
  document_ref   text check (document_ref is null or length(document_ref) <= 100),
  reverses_id    uuid unique references public.transactions (id) on delete restrict,
  reason         text check (reason is null or length(reason) <= 500),
  created_by     uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  constraint transactions_cobro_needs_project check (kind <> 'cobro' or project_id is not null),
  constraint transactions_gasto_needs_category check (kind <> 'gasto' or category is not null),
  constraint transactions_category_only_gasto check (kind = 'gasto' or category is null),
  constraint transactions_stage_only_cobro check (kind = 'cobro' or payment_stage is null),
  constraint transactions_reversal_reason check (
    reverses_id is null or (reason is not null and length(trim(reason)) > 0))
);
comment on table public.transactions is
  'Libro de movimientos de dinero. Solo se agregan filas: una corrección es un reverso (reverses_id) con motivo.';
alter table public.transactions enable row level security;
create index if not exists transactions_date_idx on public.transactions (occurred_on desc, number desc);
create index if not exists transactions_project_idx on public.transactions (project_id);
create index if not exists transactions_account_idx on public.transactions (account_id);

create or replace trigger transactions_no_update before update or delete on public.transactions
  for each row execute function app_private.prevent_mutation();
create or replace trigger transactions_no_truncate before truncate on public.transactions
  for each statement execute function app_private.prevent_mutation();

-- El cliente del cobro es el del proyecto; un reverso copia el original.
create or replace function app_private.transactions_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.transactions;
begin
  if new.reverses_id is not null then
    select * into o from public.transactions where id = new.reverses_id;
    if not found then raise exception 'El movimiento a corregir no existe.' using errcode = 'P0001'; end if;
    if o.reverses_id is not null then
      raise exception 'Un reverso no se puede volver a reversar: registra el movimiento correcto.' using errcode = 'P0001';
    end if;
    new.kind := o.kind; new.payment_stage := o.payment_stage; new.category := o.category; new.amount := o.amount;
    new.account_id := o.account_id; new.project_id := o.project_id; new.client_id := o.client_id; new.method := o.method;
    new.description := left('Anula el movimiento N.º ' || o.number || coalesce(': ' || o.description, ''), 500);
  end if;
  if new.project_id is not null and new.client_id is null then
    select client_id into new.client_id from public.projects where id = new.project_id;
  end if;
  return new;
end;
$$;
create or replace trigger transactions_before_insert before insert on public.transactions
  for each row execute function app_private.transactions_before_insert();

-- Signo de cada movimiento: ingreso +, egreso −; un reverso invierte el signo.
create or replace function public.transaction_sign(p_kind text, p_is_reversal boolean)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (case when p_kind in ('gasto', 'retiro') then -1 else 1 end) * (case when p_is_reversal then -1 else 1 end)
$$;

-- Corregir un movimiento: crea el reverso con su motivo.
create or replace function public.reverse_transaction(p_id uuid, p_reason text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_account uuid;
begin
  if not app_private.is_owner() then
    raise exception 'Solo los dueños pueden corregir movimientos.' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'Escribe el motivo de la corrección.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.transactions where reverses_id = p_id) then
    raise exception 'Este movimiento ya fue corregido.' using errcode = 'P0001';
  end if;
  select account_id into v_account from public.transactions where id = p_id;
  if v_account is null then raise exception 'Movimiento no encontrado.' using errcode = 'P0001'; end if;
  insert into public.transactions (account_id, kind, amount, reverses_id, reason)
  values (v_account, 'otro_ingreso', 1, p_id, trim(p_reason))
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Vistas
-- ---------------------------------------------------------------------
create or replace view public.transaction_lines with (security_invoker = true) as
select t.*,
       (t.reverses_id is not null) as is_reversal,
       exists (select 1 from public.transactions r where r.reverses_id = t.id) as is_reversed,
       t.amount * public.transaction_sign(t.kind, t.reverses_id is not null) as signed_amount
from public.transactions t;
comment on view public.transaction_lines is 'Movimientos con su signo (+ ingreso, − egreso; el reverso invierte) y si fueron corregidos.';

create or replace view public.account_balances with (security_invoker = true) as
select a.id as account_id, a.name, a.kind, a.archived_at,
       coalesce(sum(t.amount * public.transaction_sign(t.kind, t.reverses_id is not null)), 0)::numeric(12,2) as balance,
       count(t.id) as movements
from public.accounts a
left join public.transactions t on t.account_id = a.id
group by a.id;
comment on view public.account_balances is 'Saldo de cada cuenta según el libro.';

create or replace view public.project_finance with (security_invoker = true) as
with approved as (
  select q.project_id, sum(vt.total) as contract_value, sum(vt.total_cost) as estimated_cost
  from public.quotations q
  join public.quotation_version_totals vt on vt.version_id = q.approved_version_id
  where q.status = 'aprobada' and q.project_id is not null
  group by q.project_id
), money as (
  select t.project_id,
         sum(t.amount * case when t.reverses_id is null then 1 else -1 end) filter (where t.kind = 'cobro') as collected,
         sum(t.amount * case when t.reverses_id is null then 1 else -1 end) filter (where t.kind = 'gasto') as actual_cost
  from public.transactions t
  where t.project_id is not null
  group by t.project_id
)
select p.id as project_id, p.code, p.name, p.status, p.client_id,
       coalesce(a.contract_value, 0)::numeric(12,2) as contract_value,
       coalesce(m.collected, 0)::numeric(12,2) as collected,
       greatest(coalesce(a.contract_value, 0) - coalesce(m.collected, 0), 0)::numeric(12,2) as receivable,
       coalesce(a.estimated_cost, 0)::numeric(12,2) as estimated_cost,
       coalesce(m.actual_cost, 0)::numeric(12,2) as actual_cost,
       (coalesce(a.contract_value, 0) - coalesce(a.estimated_cost, 0))::numeric(12,2) as estimated_profit,
       (coalesce(a.contract_value, 0) - coalesce(m.actual_cost, 0))::numeric(12,2) as actual_profit,
       case when coalesce(a.contract_value, 0) > 0
            then round((a.contract_value - coalesce(m.actual_cost, 0)) / a.contract_value * 100, 1) end as actual_margin_pct,
       (a.project_id is not null) as has_contract
from public.projects p
left join approved a on a.project_id = p.id
left join money m on m.project_id = p.id
where p.archived_at is null;
comment on view public.project_finance is
  'Por proyecto: contratado (cotización aprobada), cobrado, por cobrar, costo estimado vs. gastado real y ganancia.';

create or replace view public.monthly_finance with (security_invoker = true) as
select date_trunc('month', t.occurred_on)::date as month,
       coalesce(sum(t.amount * case when t.reverses_id is null then 1 else -1 end) filter (where t.kind = 'cobro'), 0)::numeric(12,2) as collected,
       coalesce(sum(t.amount * case when t.reverses_id is null then 1 else -1 end) filter (where t.kind = 'otro_ingreso'), 0)::numeric(12,2) as other_income,
       coalesce(sum(t.amount * case when t.reverses_id is null then 1 else -1 end) filter (where t.kind = 'gasto'), 0)::numeric(12,2) as expenses,
       coalesce(sum(t.amount * case when t.reverses_id is null then 1 else -1 end) filter (where t.kind = 'retiro'), 0)::numeric(12,2) as withdrawals,
       coalesce(sum(t.amount * case when t.reverses_id is null then 1 else -1 end) filter (where t.kind = 'aporte'), 0)::numeric(12,2) as contributions
from public.transactions t
where t.kind <> 'saldo_inicial'
group by 1;
comment on view public.monthly_finance is 'Por mes: cobrado, otros ingresos, gastos del negocio, retiros y aportes de los dueños.';

-- Cuentas iniciales (genéricas; se pueden renombrar o archivar).
insert into public.accounts (name, kind)
select v.name, v.kind from (values ('Efectivo (caja)', 'efectivo'), ('Banco (transferencias)', 'banco')) as v(name, kind)
where not exists (select 1 from public.accounts);

-- ---------------------------------------------------------------------
-- Auditoría y permisos
-- ---------------------------------------------------------------------
create or replace trigger accounts_audit after insert or update or delete on public.accounts
  for each row execute function app_private.audit_row();
create or replace trigger transactions_audit after insert on public.transactions
  for each row execute function app_private.audit_row();

revoke all on public.accounts, public.transactions, public.transaction_lines, public.account_balances,
  public.project_finance, public.monthly_finance from anon, authenticated;
grant select, insert, update on public.accounts to authenticated;
grant select, insert on public.transactions to authenticated;
grant select on public.transaction_lines, public.account_balances, public.project_finance, public.monthly_finance to authenticated;
revoke all on function public.reverse_transaction(uuid, text) from public, anon;
grant execute on function public.reverse_transaction(uuid, text) to authenticated;
revoke all on function app_private.transactions_before_insert() from public;

create policy accounts_owner on public.accounts for all to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy transactions_read on public.transactions for select to authenticated
  using ((select app_private.is_owner()));
create policy transactions_insert on public.transactions for insert to authenticated
  with check ((select app_private.is_owner()) and created_by = (select auth.uid()));
