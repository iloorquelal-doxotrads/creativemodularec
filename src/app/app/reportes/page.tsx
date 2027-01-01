import { Suspense } from "react";
import Link from "next/link";
import { leadSources, projectStatuses } from "@/config/domain";
import { expenseCategories } from "@/config/finance";
import { Card, CardTitle, PageHeader, PageLoading, Stat } from "@/components/ui/Card";
import { BarList } from "@/components/ui/BarList";
import { PrintButton } from "@/app/app/modular-studio/views/PrintButton";
import { requireOwner } from "@/lib/auth";
import { formatDate, todayInEcuador } from "@/lib/dates";
import { formatMoney } from "@/lib/quotes/calc";
import { countBy, deliveryStats, periodKeys, periodRange, salesFunnel, summarizeMoney, type Period } from "@/lib/reports/calc";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Reportes" };

const periodLabels: Record<string, string> = { mes: "Este mes", mes_anterior: "Mes pasado", trimestre: "Últimos 3 meses", anio: "Este año" };
const closedStatuses = ["entregado", "posventa", "cerrado", "cancelado"];

export default function Page({ searchParams }: PageProps<"/app/reportes">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/app/reportes">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const period = periodRange(typeof sp.periodo === "string" ? sp.periodo : undefined, todayInEcuador());
  const data = await load(period);
  const money = summarizeMoney(data.transactions);
  const funnel = salesFunnel(data.leads);
  const delivery = deliveryStats(data.delivered);
  const contracts = data.finance.filter((f) => f.has_contract);
  const receivable = data.finance.reduce((s, f) => s + Number(f.receivable), 0);
  const active = data.active;
  const tasksByPerson = countBy(data.completedTasks.flatMap((t) => t.people.length ? t.people : ["Sin asignar"]), (n) => n);

  return (
    <>
      <PageHeader title="Reportes" subtitle={`Números reales del negocio · ${period.label} (${formatDate(period.from)} al ${formatDate(period.to)})`}
        actions={<PrintButton label="Imprimir / PDF" />} />
      <nav className="mb-4 flex flex-wrap gap-2 print:hidden" aria-label="Periodo">
        {periodKeys.map((k) => (
          <Link key={k} href={`/app/reportes?periodo=${k}`}
            className={`rounded-full border px-4 py-2 text-sm font-semibold ${k === period.key ? "border-brand-blue bg-brand-blue text-white" : "border-line bg-white text-brand-deep hover:border-brand-blue"}`}>
            {periodLabels[k]}
          </Link>
        ))}
      </nav>

      <div className="space-y-4">
        <Card>
          <CardTitle action={<Link href="/app/finanzas" className="text-sm font-semibold text-brand-blue print:hidden">Ver Finanzas →</Link>}>💵 Dinero</CardTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Cobrado a clientes" value={formatMoney(money.collected + money.otherIncome)} />
            <Stat label="Gastos" value={formatMoney(money.expenses)} />
            <Stat label="Resultado" value={formatMoney(money.result)} tone={money.result < 0 ? "red" : "neutral"} hint="Cobrado − gastos" />
            <Stat label="Retiros de dueños" value={formatMoney(money.withdrawals)} />
          </div>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <BarList title="Gastos por tipo ($)" emptyText="Sin gastos registrados en este periodo."
              rows={money.byCategory.map((c) => ({ label: expenseCategories.label(c.category), value: Math.round(c.amount) }))} />
            <div>
              <p className="mb-3 font-heading text-base font-bold text-brand-deep sm:text-lg">Por cobrar hoy: {formatMoney(receivable)}</p>
              <ul className="space-y-1 text-sm">
                {data.finance.filter((f) => Number(f.receivable) > 0).sort((a, b) => Number(b.receivable) - Number(a.receivable)).slice(0, 8).map((f) => (
                  <li key={f.project_id} className="flex justify-between gap-2">
                    <Link href={`/app/proyectos/${f.project_id}`} className="truncate text-brand-blue">{f.code} · {f.name}</Link>
                    <span className="shrink-0 tabular-nums">{formatMoney(f.receivable)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>📈 Ganancia por proyecto (con cotización aprobada)</CardTitle>
          {contracts.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-ink-muted">
                  <tr><th className="py-2">Proyecto</th><th className="text-right">Contratado</th><th className="text-right">Cobrado</th><th className="text-right">Gastado</th><th className="text-right">Ganancia</th><th className="text-right">Margen</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {contracts.map((f) => {
                    const over = Number(f.actual_cost) > Number(f.estimated_cost) && Number(f.estimated_cost) > 0;
                    return (
                      <tr key={f.project_id}>
                        <td className="py-2"><Link href={`/app/proyectos/${f.project_id}`} className="text-brand-blue">{f.code}</Link> <span className="text-ink-muted">{f.name}</span></td>
                        <td className="text-right tabular-nums">{formatMoney(f.contract_value)}</td>
                        <td className="text-right tabular-nums">{formatMoney(f.collected)}</td>
                        <td className={`text-right tabular-nums ${over ? "font-semibold text-danger" : ""}`} title={over ? `Se gastó más de lo estimado (${formatMoney(f.estimated_cost)})` : undefined}>
                          {formatMoney(f.actual_cost)}{over ? " ⚠" : ""}
                        </td>
                        <td className="text-right tabular-nums">{formatMoney(f.actual_profit)}</td>
                        <td className="text-right tabular-nums">{f.actual_margin_pct === null ? "—" : `${f.actual_margin_pct} %`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-ink-muted">⚠ = ya se gastó más que el costo estimado en la cotización. Los gastos cuentan solo si se registraron con su proyecto.</p>
            </div>
          ) : <p className="text-sm text-ink-muted">Aún no hay proyectos con cotización aprobada.</p>}
        </Card>

        <Card>
          <CardTitle action={<Link href="/app/prospectos" className="text-sm font-semibold text-brand-blue print:hidden">Ver Prospectos →</Link>}>🤝 Ventas</CardTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Prospectos nuevos" value={funnel.total} />
            <Stat label="Ganados" value={funnel.won} />
            <Stat label="Tasa de cierre" value={funnel.winRate === null ? "—" : `${funnel.winRate} %`} hint="Ganados ÷ cerrados" />
            <Stat label="Cotizaciones aprobadas" value={data.approved.count} hint={formatMoney(data.approved.total)} />
          </div>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <BarList title="De dónde llegan los prospectos" emptyText="Sin prospectos nuevos en este periodo."
              rows={funnel.bySource.map((s) => ({ label: leadSources.label(s.source), value: s.leads }))} />
            <BarList title="Ganados por origen" emptyText="Aún no se gana ninguno de este periodo."
              rows={funnel.bySource.map((s) => ({ label: leadSources.label(s.source), value: s.won }))} />
          </div>
          {data.lostReasons.length ? (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Por qué se perdieron ({data.lostReasons.length})</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{data.lostReasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
            </details>
          ) : null}
        </Card>

        <Card>
          <CardTitle action={<Link href="/app/proyectos" className="text-sm font-semibold text-brand-blue print:hidden">Ver Proyectos →</Link>}>🏭 Producción y entregas</CardTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Proyectos activos" value={active.length} />
            <Stat label="Entregados" value={delivery.delivered} />
            <Stat label="A tiempo" value={delivery.onTime} />
            <Stat label="Atrasados" value={delivery.late} tone={delivery.late ? "amber" : "neutral"} hint={delivery.noPlan ? `${delivery.noPlan} sin fecha prometida` : undefined} />
          </div>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <BarList title="Proyectos activos por etapa" emptyText="No hay proyectos activos."
              rows={countBy(active, (p) => p.status).map((r) => ({ label: projectStatuses.label(r.key), value: r.count }))} />
            <BarList title="Tareas terminadas por persona" emptyText="Sin tareas terminadas en este periodo."
              rows={tasksByPerson.map((r) => ({ label: r.key, value: r.count }))} />
          </div>
        </Card>

        <Card>
          <CardTitle>💬 Clientes después de entregar y redes</CardTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Casos de posventa abiertos" value={data.openCases} href="/app/posventa" tone={data.openCases ? "amber" : "neutral"} />
            <Stat label="Casos nuevos" value={data.newCases} />
            <Stat label="Publicaciones hechas" value={data.published} href="/app/marketing" />
            <Stat label="Gasto en marketing" value={formatMoney(money.byCategory.find((c) => c.category === "marketing")?.amount ?? 0)} />
          </div>
        </Card>
      </div>
    </>
  );
}

type FinanceRow = {
  project_id: string; code: string; name: string; status: string; contract_value: number; collected: number; receivable: number;
  estimated_cost: number; actual_cost: number; actual_profit: number; actual_margin_pct: number | null; has_contract: boolean;
};

async function load(period: Period) {
  const supabase = await createSupabaseServerClient();
  const fromTs = `${period.from}T00:00:00-05:00`;
  const toTs = `${period.to}T23:59:59.999-05:00`;
  const [tx, fin, leads, lost, quotes, active, delivered, tasks, openCases, newCases, published] = await Promise.all([
    supabase.from("transactions").select("kind, category, amount, reverses_id").gte("occurred_on", period.from).lte("occurred_on", period.to).neq("kind", "saldo_inicial"),
    supabase.from("project_finance").select("*").order("code", { ascending: false }),
    supabase.from("leads").select("stage, source, estimated_value").gte("created_at", fromTs).lte("created_at", toTs).is("archived_at", null),
    supabase.from("leads").select("lost_reason").eq("stage", "perdido").gte("closed_at", fromTs).lte("closed_at", toTs).limit(30),
    supabase.from("quotations").select("approved_version_id").eq("status", "aprobada").gte("approved_at", fromTs).lte("approved_at", toTs),
    supabase.from("projects").select("status").is("archived_at", null).not("status", "in", `(${closedStatuses.join(",")})`),
    supabase.from("projects").select("planned_delivery, actual_delivery").gte("actual_delivery", period.from).lte("actual_delivery", period.to),
    supabase.from("tasks").select("id, task_assignees(profiles!task_assignees_profile_id_fkey(full_name))").eq("status", "completada").gte("completed_at", fromTs).lte("completed_at", toTs).limit(1000),
    supabase.from("after_sales_cases").select("id", { count: "exact", head: true }).in("status", ["abierto", "en_proceso"]),
    supabase.from("after_sales_cases").select("id", { count: "exact", head: true }).gte("reported_on", period.from).lte("reported_on", period.to),
    supabase.from("marketing_posts").select("id", { count: "exact", head: true }).eq("status", "publicada").gte("published_on", period.from).lte("published_on", period.to),
  ]);
  const versionIds = (quotes.data ?? []).map((q) => q.approved_version_id as string).filter(Boolean);
  const { data: totals } = versionIds.length
    ? await supabase.from("quotation_version_totals").select("total").in("version_id", versionIds)
    : { data: [] as { total: number }[] };
  return {
    transactions: (tx.data ?? []) as { kind: string; category: string | null; amount: number; reverses_id: string | null }[],
    finance: (fin.data ?? []) as FinanceRow[],
    leads: (leads.data ?? []) as { stage: string; source: string; estimated_value: number | null }[],
    lostReasons: (lost.data ?? []).map((l) => l.lost_reason as string).filter(Boolean),
    approved: { count: versionIds.length, total: (totals ?? []).reduce((s, t) => s + Number(t.total), 0) },
    active: (active.data ?? []) as { status: string }[],
    delivered: (delivered.data ?? []) as { planned_delivery: string | null; actual_delivery: string | null }[],
    completedTasks: (tasks.data ?? []).map((t) => ({
      people: ((t.task_assignees ?? []) as unknown as { profiles: { full_name: string } | null }[])
        .map((a) => a.profiles?.full_name).filter((n): n is string => !!n),
    })),
    openCases: openCases.count ?? 0,
    newCases: newCases.count ?? 0,
    published: published.count ?? 0,
  };
}
