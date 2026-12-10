import { Suspense } from "react";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { getTeam, nameMap } from "@/lib/data";
import { todayInEcuador } from "@/lib/dates";
import { getAccountBalances, getMovements, getProjectFinance } from "@/lib/finance/load";
import { formatMoney } from "@/lib/quotes/calc";
import { MovementList } from "../MovementList";

export const metadata = { title: "Movimientos" };

export default function Page({ searchParams }: PageProps<"/app/finanzas/movimientos">) {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Movimientos" back={{ href: "/app/finanzas", label: "Finanzas" }} />
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function nextMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

async function Content({ searchParams }: { searchParams: PageProps<"/app/finanzas/movimientos">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const ym = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : todayInEcuador().slice(0, 7);
  const [rows, accounts, projects, team] = await Promise.all([
    getMovements({ from: `${ym}-01`, to: `${nextMonth(ym)}-01`, limit: 1000 }), getAccountBalances(true), getProjectFinance(), getTeam(),
  ]);
  const net = rows.reduce((s, r) => s + r.signed_amount, 0);
  return (
    <Card>
      <form className="mb-3 flex flex-wrap items-end gap-2">
        <label className="text-sm font-medium">Mes
          <input type="month" name="mes" defaultValue={ym} className="mt-1 block rounded-[var(--radius-control)] border border-line px-3 py-2" />
        </label>
        <button className="rounded-[var(--radius-control)] border border-brand-deep px-4 py-2 text-sm font-semibold text-brand-deep">Ver</button>
        <p className="ml-auto text-sm">Neto del mes: <strong>{formatMoney(net)}</strong></p>
      </form>
      <MovementList rows={rows} accounts={new Map(accounts.map((a) => [a.account_id, a.name]))}
        projects={new Map(projects.map((p) => [p.project_id, p.code]))} names={nameMap(team)} />
    </Card>
  );
}
