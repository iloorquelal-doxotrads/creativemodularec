import { Suspense } from "react";
import Link from "next/link";
import { finishedProjectStatuses, priorities, projectStatuses } from "@/config/domain";
import { ButtonLink } from "@/components/ui/Button";
import { Badge, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { priorityTone } from "@/components/ui/tones";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate, todayInEcuador } from "@/lib/dates";
import { isProjectLate, projectRiskReasons, type TaskLike } from "@/lib/metrics";

export const metadata = { title: "Proyectos" };

type Row = {
  id: string; code: string; name: string; status: string; priority: string; planned_delivery: string | null;
  delivery_confirmed: boolean; clients: { full_name: string } | null;
};

export default function Page({ searchParams }: PageProps<"/app/proyectos">) {
  return (
    <div>
      <Suspense fallback={<PageLoading />}>
        <Board searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Board({ searchParams }: { searchParams: PageProps<"/app/proyectos">["searchParams"] }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const showAll = sp.ver === "todos";
  const supabase = await createSupabaseServerClient();

  let q = supabase
    .from("projects")
    .select("id, code, name, status, priority, planned_delivery, delivery_confirmed, clients(full_name)")
    .is("archived_at", null)
    .order("planned_delivery", { ascending: true, nullsFirst: false })
    .limit(500);
  if (!showAll) q = q.not("status", "in", "(cerrado,cancelado)");
  const [{ data, error }, { data: tasks }] = await Promise.all([
    q,
    supabase.from("tasks").select("project_id, status, due_date, ends_at").not("project_id", "is", null).in("status", ["pendiente", "lista", "en_progreso", "bloqueada", "en_revision"]),
  ]);
  const rows = (data ?? []) as unknown as Row[];
  const today = todayInEcuador();
  const columns = projectStatuses.list.filter((s) => showAll || (s.value !== "cerrado" && s.value !== "cancelado"));

  return (
    <>
      <PageHeader
        title="Proyectos"
        subtitle={user.isOwner ? "Tablero por estado. Abre un proyecto para cambiar su estado." : "Proyectos en los que participas."}
        actions={<>
          <ButtonLink variant="ghost" href={showAll ? "/app/proyectos" : "/app/proyectos?ver=todos"}>
            {showAll ? "Ocultar cerrados" : "Ver cerrados y cancelados"}
          </ButtonLink>
          {user.isOwner ? <ButtonLink href="/app/proyectos/nuevo">+ Nuevo proyecto</ButtonLink> : null}
        </>}
      />
      {error ? <p className="text-sm text-danger">No se pudieron cargar los proyectos.</p> : null}
      {!rows.length && !error ? (
        <EmptyState
          title="Aún no hay proyectos"
          body={user.isOwner ? "Crea un proyecto desde un prospecto ganado o con el botón “Nuevo proyecto”." : "Cuando la dueña te agregue a un proyecto o te asigne una tarea, aparecerá aquí."}
        />
      ) : (
        <>
          <p className="mb-2 text-xs text-ink-muted lg:hidden">Desliza hacia los lados para ver todos los estados.</p>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8">
            {columns.map((col) => {
              const items = rows.filter((r) => r.status === col.value);
              if (!items.length && rows.length > 0 && !["diseno", "fabricacion", "instalacion"].includes(col.value) && !showAll) {
                // Columnas vacías se muestran angostas para no ocupar espacio.
                return (
                  <section key={col.value} className="w-36 shrink-0 snap-start rounded-[var(--radius-card)] bg-slate-50 p-2 text-xs text-ink-muted">
                    <h2 className="text-xs font-bold text-ink-muted">{col.label}</h2>
                    <p className="mt-1">Sin proyectos</p>
                  </section>
                );
              }
              return (
                <section key={col.value} className="w-72 shrink-0 snap-start rounded-[var(--radius-card)] bg-blue-50/60 p-2">
                  <h2 className="flex items-center justify-between px-1 py-1 text-sm font-bold">
                    {col.label}
                    <span className="rounded-full bg-white px-2 text-xs text-ink-muted">{items.length}</span>
                  </h2>
                  <ul className="mt-1 space-y-2">
                    {items.map((p) => {
                      const late = isProjectLate(p, today);
                      const risk = projectRiskReasons(p, (tasks ?? []) as TaskLike[], today);
                      return (
                        <li key={p.id}>
                          <Link href={`/app/proyectos/${p.id}`} className="block rounded-lg border border-line bg-white p-3 text-sm shadow-sm hover:border-brand-blue">
                            <p className="text-xs font-semibold text-brand-blue">{p.code}</p>
                            <p className="font-semibold text-brand-deep">{p.name}</p>
                            <p className="text-xs text-ink-muted">{p.clients?.full_name}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                              <Badge tone={priorityTone(p.priority)}>{priorities.label(p.priority)}</Badge>
                              {p.planned_delivery ? (
                                <span className={late ? "font-semibold text-danger" : "text-ink-muted"}>
                                  Entrega {formatDate(p.planned_delivery)}{p.delivery_confirmed ? " ✓" : ""}
                                </span>
                              ) : <span className="text-ink-muted">Sin fecha de entrega</span>}
                            </div>
                            {risk.length && !finishedProjectStatuses.includes(p.status) ? (
                              <p className="mt-2 text-xs font-medium text-warning">⚠️ {risk.join(" · ")}</p>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-ink-muted">✓ = fecha confirmada al cliente.</p>
        </>
      )}
    </>
  );
}
