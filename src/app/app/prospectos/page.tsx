import { Suspense } from "react";
import Link from "next/link";
import { displayCode, leadSources, leadStages } from "@/config/domain";
import { ButtonLink } from "@/components/ui/Button";
import { Badge, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, nowMs } from "@/lib/dates";

export const metadata = { title: "Prospectos" };

type Row = {
  id: string; number: number; title: string; stage: string; source: string; next_action: string | null;
  next_action_at: string | null; closed_at: string | null; clients: { full_name: string } | null;
};

export default function Page() {
  return (
    <div>
      <PageHeader
        title="Prospectos"
        subtitle="Embudo de ventas. Cada prospecto activo tiene una próxima acción con fecha."
        actions={<ButtonLink href="/app/prospectos/nuevo">+ Nuevo prospecto</ButtonLink>}
      />
      <Suspense fallback={<PageLoading />}>
        <Board />
      </Suspense>
    </div>
  );
}

async function Board() {
  await requireOwner();
  const supabase = await createSupabaseServerClient();
  const since = new Date(nowMs() - 60 * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("leads")
    .select("id, number, title, stage, source, next_action, next_action_at, closed_at, clients(full_name)")
    .is("archived_at", null)
    .or(`stage.not.in.(ganado,perdido),closed_at.gte.${since}`)
    .order("next_action_at", { ascending: true, nullsFirst: false })
    .limit(500);
  const rows = (data ?? []) as unknown as Row[];
  const now = nowMs();

  if (error) return <p className="text-sm text-danger">No se pudo cargar el embudo. Intenta de nuevo.</p>;
  if (!rows.length) {
    return <EmptyState title="Aún no hay prospectos" body="Cuando alguien pregunte por un trabajo, regístralo aquí con su próxima acción." />;
  }

  const overdue = rows.filter((r) => r.next_action_at && Date.parse(r.next_action_at) < now && !["ganado", "perdido"].includes(r.stage));

  return (
    <div className="space-y-4">
      {overdue.length ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
          {overdue.length === 1 ? "1 prospecto tiene" : `${overdue.length} prospectos tienen`} la próxima acción vencida.
        </p>
      ) : null}
      <p className="text-xs text-ink-muted lg:hidden">Desliza hacia los lados para ver todas las etapas.</p>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8">
        {leadStages.list.map((stage) => {
          const items = rows.filter((r) => r.stage === stage.value);
          return (
            <section key={stage.value} className="w-72 shrink-0 snap-start rounded-[var(--radius-card)] bg-blue-50/60 p-2">
              <h2 className="flex items-center justify-between px-1 py-1 text-sm font-bold">
                {stage.label}
                <span className="rounded-full bg-white px-2 text-xs text-ink-muted">{items.length}</span>
              </h2>
              {stage.value === "ganado" || stage.value === "perdido" ? (
                <p className="px-1 text-[11px] text-ink-muted">Últimos 60 días</p>
              ) : null}
              <ul className="mt-1 space-y-2">
                {items.map((r) => {
                  const late = r.next_action_at && Date.parse(r.next_action_at) < now && !r.closed_at;
                  return (
                    <li key={r.id}>
                      <Link href={`/app/prospectos/${r.id}`} className="block rounded-lg border border-line bg-white p-3 text-sm shadow-sm hover:border-brand-blue">
                        <p className="font-semibold text-brand-deep">{r.title}</p>
                        <p className="text-xs text-ink-muted">{r.clients?.full_name} · {displayCode.lead(r.number)} · {leadSources.label(r.source)}</p>
                        {r.closed_at ? (
                          <p className="mt-2 text-xs text-ink-muted">Cerrado {formatDate(r.closed_at)}</p>
                        ) : (
                          <p className={`mt-2 text-xs ${late ? "font-semibold text-danger" : "text-ink"}`}>
                            {late ? <Badge tone="red">Vencida</Badge> : null} {r.next_action} · {formatDateTime(r.next_action_at)}
                          </p>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
