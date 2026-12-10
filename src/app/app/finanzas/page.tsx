import { Suspense } from "react";
import Link from "next/link";
import { accountKinds } from "@/config/finance";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Card, CardTitle, PageHeader, PageLoading, Stat } from "@/components/ui/Card";
import { Field, FormGrid, Select } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { getTeam, nameMap } from "@/lib/data";
import { todayInEcuador } from "@/lib/dates";
import { getAccountBalances, getMonths, getMovements, getProjectFinance } from "@/lib/finance/load";
import { formatMoney } from "@/lib/quotes/calc";
import { createAccount, setAccountArchived } from "./actions";
import { MovementList } from "./MovementList";

export const metadata = { title: "Finanzas" };

export default function Page({ searchParams }: PageProps<"/app/finanzas">) {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Finanzas" subtitle="Calculado solo con los cobros y gastos registrados. Nada se borra: los errores se corrigen con un movimiento contrario." />
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const monthName = (iso: string) =>
  new Intl.DateTimeFormat("es-EC", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

async function Content({ searchParams }: { searchParams: PageProps<"/app/finanzas">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const today = todayInEcuador();
  const monthStart = `${today.slice(0, 7)}-01`;
  const [accounts, allAccounts, projects, months, recent, team] = await Promise.all([
    getAccountBalances(), getAccountBalances(true), getProjectFinance(), getMonths(), getMovements({ limit: 8 }), getTeam(),
  ]);
  const m = months.find((x) => x.month === monthStart) ?? { collected: 0, other_income: 0, expenses: 0, withdrawals: 0, contributions: 0 };
  const receivable = projects.filter((p) => p.receivable > 0 && !["cancelado"].includes(p.status)).sort((a, b) => b.receivable - a.receivable);
  const withMoney = projects.filter((p) => p.has_contract || p.actual_cost > 0).sort((a, b) => b.code.localeCompare(a.code));
  const totalReceivable = receivable.reduce((s, p) => s + p.receivable, 0);
  const cash = accounts.reduce((s, a) => s + a.balance, 0);

  return (
    <div className="space-y-4">
      {sp.guardado ? <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-success">Guardado.</p> : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link href="/app/finanzas/nuevo?tipo=cobro" className={buttonClasses("primary", "min-h-14 text-base")}>+ Registrar cobro</Link>
        <Link href="/app/finanzas/nuevo?tipo=gasto" className={buttonClasses("secondary", "min-h-14 text-base")}>− Registrar gasto</Link>
        <Link href="/app/finanzas/nuevo?tipo=retiro" className={buttonClasses("secondary", "min-h-14 text-base")}>Retiro de dueños</Link>
      </div>

      <section>
        <h2 className="mb-2 font-heading text-lg font-bold capitalize">{monthName(monthStart)}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Cobrado" value={formatMoney(m.collected + m.other_income)} />
          <Stat label="Gastos del negocio" value={formatMoney(m.expenses)} />
          <Stat label="Cobrado − gastos" value={formatMoney(m.collected + m.other_income - m.expenses)} tone={m.collected + m.other_income - m.expenses < 0 ? "red" : "neutral"} hint="Dinero, no ganancia por proyecto" />
          <Stat label="Retiros de dueños" value={formatMoney(m.withdrawals)} hint="Aparte de los gastos" />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Por cobrar · {formatMoney(totalReceivable)}</CardTitle>
          {receivable.length ? (
            <ul className="divide-y divide-line text-sm">
              {receivable.map((p) => (
                <li key={p.project_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <Link href={`/app/proyectos/${p.project_id}`} className="min-w-0 text-brand-blue hover:underline">{p.code} · {p.name}</Link>
                  <span className="flex items-center gap-3">
                    <span className="text-xs text-ink-muted">de {formatMoney(p.contract_value)}</span>
                    <strong>{formatMoney(p.receivable)}</strong>
                    <Link href={`/app/finanzas/nuevo?tipo=cobro&proyecto=${p.project_id}`} className="text-xs font-semibold text-brand-blue hover:underline">Cobrar</Link>
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-muted">Nada pendiente. Los saldos salen de las cotizaciones aprobadas menos lo cobrado.</p>}
        </Card>

        <Card>
          <CardTitle>Dinero en cuentas · {formatMoney(cash)}</CardTitle>
          <ul className="divide-y divide-line text-sm">
            {accounts.map((a) => (
              <li key={a.account_id} className="flex items-center justify-between gap-2 py-2">
                <span>{a.name} <span className="text-xs text-ink-muted">({accountKinds.label(a.kind)})</span></span>
                <span className="flex items-center gap-3">
                  <strong className={a.balance < 0 ? "text-danger" : ""}>{formatMoney(a.balance)}</strong>
                  {a.movements === 0 ? <Link href="/app/finanzas/nuevo?tipo=saldo_inicial" className="text-xs text-brand-blue hover:underline">Poner saldo inicial</Link> : null}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">Para que el saldo sea real, registra primero cuánto hay hoy en cada cuenta (“saldo inicial”).</p>
          <details className="mt-3 border-t border-line pt-3">
            <summary className="cursor-pointer text-sm text-brand-blue">Cuentas</summary>
            <div className="mt-3 space-y-3">
              <ActionForm action={createAccount} submitLabel="Agregar cuenta" variant="secondary" resetOnSuccess>
                <FormGrid>
                  <Field label="Nombre" name="name" required maxLength={100} placeholder="Banco Pichincha" />
                  <Select label="Tipo" name="kind" options={accountKinds.list} defaultValue="banco" />
                </FormGrid>
              </ActionForm>
              <ul className="space-y-1 text-sm">
                {allAccounts.map((a) => (
                  <li key={a.account_id} className="flex items-center justify-between">
                    <span className={a.archived_at ? "text-ink-muted line-through" : ""}>{a.name}</span>
                    <form action={setAccountArchived.bind(null, a.account_id, !a.archived_at)}>
                      <button className="text-xs text-brand-blue hover:underline">{a.archived_at ? "Volver a usar" : "Archivar"}</button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        </Card>
      </div>

      <Card>
        <CardTitle>Ganancia por proyecto</CardTitle>
        {withMoney.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs text-ink-muted">
                <tr>
                  <th className="py-1 pr-2">Proyecto</th><th className="pr-2 text-right">Contrato</th><th className="pr-2 text-right">Costo estimado</th>
                  <th className="pr-2 text-right">Gastado real</th><th className="pr-2 text-right">Ganancia real</th><th className="text-right">Margen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {withMoney.map((p) => (
                  <tr key={p.project_id}>
                    <td className="py-2 pr-2"><Link href={`/app/proyectos/${p.project_id}`} className="text-brand-blue hover:underline">{p.code}</Link> {p.name}</td>
                    <td className="pr-2 text-right">{p.has_contract ? formatMoney(p.contract_value) : "—"}</td>
                    <td className="pr-2 text-right">{p.has_contract ? formatMoney(p.estimated_cost) : "—"}</td>
                    <td className={`pr-2 text-right ${p.has_contract && p.actual_cost > p.estimated_cost ? "font-semibold text-danger" : ""}`}>{formatMoney(p.actual_cost)}</td>
                    <td className={`pr-2 text-right font-semibold ${p.actual_profit < 0 ? "text-danger" : ""}`}>{p.has_contract ? formatMoney(p.actual_profit) : "—"}</td>
                    <td className="text-right">{p.actual_margin_pct === null ? "—" : `${p.actual_margin_pct} %`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-ink-muted">Ganancia real = contrato − gastos registrados en el proyecto. Es real cuando todos los gastos del trabajo están registrados. En rojo: gastado más de lo estimado.</p>
          </div>
        ) : <p className="text-sm text-ink-muted">Aparece cuando un proyecto tiene una cotización aprobada o gastos registrados.</p>}
      </Card>

      <Card>
        <CardTitle action={<Link href="/app/finanzas/movimientos" className="text-sm font-semibold text-brand-blue hover:underline">Ver todos</Link>}>Últimos movimientos</CardTitle>
        <MovementList rows={recent} accounts={new Map(allAccounts.map((a) => [a.account_id, a.name]))}
          projects={new Map(projects.map((p) => [p.project_id, p.code]))} names={nameMap(team)} />
      </Card>

      {months.length > 1 ? (
        <Card>
          <CardTitle>Meses anteriores</CardTitle>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs text-ink-muted">
                <tr><th className="py-1 pr-2">Mes</th><th className="pr-2 text-right">Cobrado</th><th className="pr-2 text-right">Gastos</th><th className="pr-2 text-right">Diferencia</th><th className="text-right">Retiros</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {months.map((x) => (
                  <tr key={x.month}>
                    <td className="py-2 pr-2 capitalize"><Link className="text-brand-blue hover:underline" href={`/app/finanzas/movimientos?mes=${x.month.slice(0, 7)}`}>{monthName(x.month)}</Link></td>
                    <td className="pr-2 text-right">{formatMoney(x.collected + x.other_income)}</td>
                    <td className="pr-2 text-right">{formatMoney(x.expenses)}</td>
                    <td className="pr-2 text-right font-semibold">{formatMoney(x.collected + x.other_income - x.expenses)}</td>
                    <td className="text-right">{formatMoney(x.withdrawals)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
