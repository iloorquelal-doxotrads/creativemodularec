import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { displayCode, eventKinds, priorities, projectStatuses, projectWorkflows, taskKinds, taskStatuses } from "@/config/domain";
import { ActionForm } from "@/components/ui/ActionForm";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Select } from "@/components/ui/Fields";
import { priorityTone, projectStatusTone, taskStatusTone } from "@/components/ui/tones";
import { requireStaff } from "@/lib/auth";
import { getAssignableTeam, getTeam, nameMap } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatRange, todayInEcuador } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { formatMoney } from "@/lib/quotes/calc";
import { getMovements, getProjectFinance } from "@/lib/finance/load";
import { isTaskOverdue, projectProgress, projectRiskReasons } from "@/lib/metrics";
import { whatsappLink } from "@/lib/phone";
import { getPurchases, getWorkOrders } from "@/lib/operations/load";
import { WorkOrderList } from "../../ordenes-de-trabajo/WorkOrderList";
import { ProjectReports } from "../../registros/ProjectReports";
import { PurchaseList } from "../../compras/PurchaseList";
import { setProjectArchived, updateProject, updateProjectStatus } from "../actions";
import { ProjectFields } from "../ProjectFields";

export const metadata = { title: "Proyecto" };

type Project = {
  id: string; code: string; name: string; status: string; priority: string; workflow: string; furniture_type: string | null;
  location: string | null; description: string | null; notes: string | null; start_date: string | null; planned_delivery: string | null;
  delivery_confirmed: boolean; actual_delivery: string | null; archived_at: string | null; created_at: string; lead_id: string | null;
  clients: { id: string; full_name: string; whatsapp: string | null; phone: string | null; address: string | null; city: string | null } | null;
};
type Task = {
  id: string; number: number; title: string; kind: string; status: string; priority: string; progress: number;
  starts_at: string | null; ends_at: string | null; due_date: string | null; completed_at: string | null; created_at: string;
  project_id: string | null; task_assignees: { profile_id: string }[];
};

export default function Page({ params }: PageProps<"/app/proyectos/[id]">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/proyectos/[id]">["params"] }) {
  const user = await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("projects")
    .select("*, clients(id, full_name, whatsapp, phone, address, city)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const p = data as unknown as Project;
  // Montos: solo los dueños (Luisao ve el proyecto, pero no el valor).
  const { data: quotes } = user.isOwner
    ? await supabase.from("quotations").select("id, number, status, approved_version_id").eq("project_id", id).order("number", { ascending: false })
    : { data: null };
  const approved = quotes?.find((x) => x.status === "aprobada" && x.approved_version_id);
  const [fin, movements, purchases] = user.isOwner
    ? await Promise.all([getProjectFinance(id).then((r) => r[0] ?? null), getMovements({ projectId: id, limit: 200 }), getPurchases({ projectId: id, limit: 50 })])
    : [null, [], []];

  const workOrders = await getWorkOrders({ projectId: id, limit: 50 });
  const [{ data: taskData }, { data: stages }, { data: members }, { data: events }, team, assignable] = await Promise.all([
    supabase.from("tasks").select("id, number, title, kind, status, priority, progress, starts_at, ends_at, due_date, completed_at, created_at, project_id, task_assignees(profile_id)").eq("project_id", id).order("starts_at", { ascending: true, nullsFirst: false }),
    supabase.from("project_stages").select("id, status, changed_at, changed_by").eq("project_id", id).order("changed_at"),
    supabase.from("project_members").select("profile_id").eq("project_id", id),
    supabase.from("calendar_events").select("id, title, kind, starts_at, ends_at").eq("project_id", id).order("starts_at"),
    getTeam(),
    user.isOwner ? getAssignableTeam() : Promise.resolve([]),
  ]);
  const tasks = (taskData ?? []) as unknown as Task[];
  const names = nameMap(team);
  const today = todayInEcuador();
  const progress = projectProgress(tasks);
  const risk = projectRiskReasons(p, tasks, today);
  const memberIds = (members ?? []).map((m) => m.profile_id as string);
  const wa = whatsappLink(p.clients?.whatsapp ?? p.clients?.phone);

  // Línea de tiempo: estados, tareas creadas/completadas y eventos, en orden.
  const timeline = [
    ...(stages ?? []).map((s) => ({ at: s.changed_at as string, text: `Estado: ${projectStatuses.label(s.status)}`, by: s.changed_by as string | null, tone: "blue" as const })),
    ...tasks.filter((t) => t.completed_at).map((t) => ({ at: t.completed_at!, text: `Completada: ${t.title}`, by: null, tone: "green" as const })),
    ...(events ?? []).map((e) => ({ at: e.starts_at as string, text: `${eventKinds.label(e.kind)}: ${e.title}`, by: null, tone: "cyan" as const })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  return (
    <>
      <PageHeader
        back={{ href: "/app/proyectos", label: "Proyectos" }}
        title={<><span className="block text-sm font-semibold text-brand-blue">{p.code}</span>{p.name}</>}
        subtitle={<>
          {p.clients ? <Link href={`/app/clientes/${p.clients.id}`} className="text-brand-blue hover:underline">{p.clients.full_name}</Link> : null}
          {p.furniture_type ? ` · ${p.furniture_type}` : ""}{p.location ? ` · ${p.location}` : ""}
        </>}
        actions={<>
          <Badge tone={projectStatusTone(p.status)}>{projectStatuses.label(p.status)}</Badge>
          <Badge tone={priorityTone(p.priority)}>Prioridad {priorities.label(p.priority).toLowerCase()}</Badge>
          {wa ? <a href={wa} target="_blank" rel="noreferrer" className={buttonClasses("secondary")}>WhatsApp cliente</a> : null}
          {user.isOwner ? (
            approved ? <Link href={`/app/cotizaciones/${approved.id}`} className={buttonClasses("secondary")}>Cotización N.º {approved.number}</Link>
              : <Link href={`/app/cotizaciones/nueva?proyecto=${p.id}`} className={buttonClasses("secondary")}>Cotizar</Link>
          ) : null}
          {user.isOwner ? <Link href={`/app/modular-studio/nuevo?proyecto=${p.id}`} className={buttonClasses("secondary")}>Diseñar en Modular Studio</Link> : null}
          {user.isOwner ? <Link href={`/app/sitio-web?proyecto=${p.id}#nuevo`} className={buttonClasses("secondary")}>📷 Fotos para portafolio e Instagram</Link> : null}
        </>}
      />
      {p.archived_at ? <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-warning">Proyecto archivado.</p> : null}
      {risk.length ? <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-warning">⚠️ En riesgo: {risk.join(" · ")}</p> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="grid gap-3 text-sm sm:grid-cols-4">
              <Info label="Inicio" value={formatDate(p.start_date)} />
              <Info label="Entrega planificada" value={`${formatDate(p.planned_delivery)}${p.planned_delivery ? (p.delivery_confirmed ? " · confirmada" : " · no confirmada al cliente") : ""}`} />
              <Info label="Entrega real" value={formatDate(p.actual_delivery)} />
              <Info label="Avance (según tareas)" value={progress === null ? "Sin tareas" : `${progress} %`} />
            </div>
            {progress !== null ? (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-50" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-brand-blue" style={{ width: `${progress}%` }} />
              </div>
            ) : null}
            <p className="mt-3 text-xs text-ink-muted">Forma de trabajo: {projectWorkflows.label(p.workflow)}</p>
            {p.description ? <p className="mt-3 whitespace-pre-line text-sm">{p.description}</p> : null}
          </Card>

          {user.isOwner && fin ? (
            <Card>
              <CardTitle action={<span className="flex gap-3 text-sm font-semibold">
                <Link href={`/app/finanzas/nuevo?tipo=cobro&proyecto=${p.id}`} className="text-brand-blue hover:underline">+ Cobro</Link>
                <Link href={`/app/finanzas/nuevo?tipo=gasto&proyecto=${p.id}`} className="text-brand-blue hover:underline">− Gasto</Link>
              </span>}>Dinero</CardTitle>
              <div className="grid gap-3 text-sm sm:grid-cols-3">
                <Info label="Contrato" value={fin.has_contract ? formatMoney(fin.contract_value) : "Sin cotización aprobada"} />
                <Info label="Cobrado" value={formatMoney(fin.collected)} />
                <Info label="Por cobrar" value={fin.has_contract ? formatMoney(fin.receivable) : "—"} />
                <Info label="Costo estimado" value={fin.has_contract ? formatMoney(fin.estimated_cost) : "—"} />
                <Info label="Gastado real" value={formatMoney(fin.actual_cost)} />
                <Info label="Ganancia real" value={fin.has_contract ? `${formatMoney(fin.actual_profit)}${fin.actual_margin_pct === null ? "" : ` (${fin.actual_margin_pct} %)`}` : "—"} />
              </div>
              {fin.has_contract && fin.actual_cost > fin.estimated_cost ? (
                <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">Ya se gastó más de lo estimado en la cotización.</p>
              ) : null}
              {movements.length ? (
                <details className="mt-3 border-t border-line pt-3">
                  <summary className="cursor-pointer text-sm text-brand-blue">Movimientos de este proyecto ({movements.length})</summary>
                  <ul className="mt-2 divide-y divide-line text-sm">
                    {movements.map((m) => (
                      <li key={m.id} className={`flex justify-between gap-2 py-1.5 ${m.is_reversed ? "opacity-60" : ""}`}>
                        <span>{formatDate(m.occurred_on)} · {m.kind === "cobro" ? "Cobro" : "Gasto"}{m.is_reversal ? " (corrección)" : ""}{m.description ? ` · ${m.description}` : ""}</span>
                        <span className="whitespace-nowrap">{m.signed_amount >= 0 ? "+" : "−"} {formatMoney(Math.abs(m.signed_amount))}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </Card>
          ) : null}

          {user.isOwner || workOrders.length ? (
            <Card>
              <CardTitle action={user.isOwner ? <ButtonLink href={`/app/ordenes-de-trabajo/nueva?proyecto=${p.id}`} variant="secondary">+ Orden de trabajo</ButtonLink> : null}>
                Órdenes de trabajo ({workOrders.length})
              </CardTitle>
              {workOrders.length ? <WorkOrderList rows={workOrders} /> : <p className="text-sm text-ink-muted">Crea la orden de trabajo cuando el proyecto pase a producción: es la hoja para el taller.</p>}
            </Card>
          ) : null}

          {user.isOwner ? (
            <Card>
              <CardTitle action={<ButtonLink href={`/app/compras/nueva?proyecto=${p.id}`} variant="secondary">+ Pedir material</ButtonLink>}>
                Compras de material ({purchases.length})
              </CardTitle>
              {purchases.length ? <PurchaseList rows={purchases} /> : <p className="text-sm text-ink-muted">Todavía no hay compras para este proyecto.</p>}
            </Card>
          ) : null}

          <Card>
            <CardTitle action={user.isOwner ? <ButtonLink href={`/app/tareas/nueva?proyecto=${p.id}`} variant="secondary">+ Tarea</ButtonLink> : null}>
              Tareas
            </CardTitle>
            {tasks.length ? (
              <ul className="divide-y divide-line">
                {tasks.map((t) => (
                  <li key={t.id} className="py-2.5">
                    <Link href={`/app/tareas/${t.id}`} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="font-medium text-brand-deep">{t.title}</span>
                        <span className="block text-xs text-ink-muted">
                          {displayCode.task(t.number)} · {taskKinds.label(t.kind)} · {t.task_assignees.map((a) => names.get(a.profile_id)).filter(Boolean).join(", ") || "Sin asignar"}
                          {t.starts_at && t.ends_at ? ` · ${formatRange(t.starts_at, t.ends_at)}` : t.due_date ? ` · Vence ${formatDate(t.due_date)}` : ""}
                        </span>
                      </span>
                      <span className="flex gap-1">
                        {isTaskOverdue(t, today) ? <Badge tone="red">Atrasada</Badge> : null}
                        <Badge tone={taskStatusTone(t.status)}>{taskStatuses.label(t.status)}</Badge>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-muted">Sin tareas todavía.</p>}
          </Card>

          <ProjectReports projectId={p.id} names={names} />

          <Card>
            <CardTitle>Línea de tiempo</CardTitle>
            <ol className="space-y-2 border-l-2 border-blue-100 pl-4">
              {timeline.map((e, i) => (
                <li key={i} className="text-sm">
                  <span className="text-xs text-ink-muted">{formatDateTime(e.at)}{e.by ? ` · ${names.get(e.by) ?? ""}` : ""}</span>
                  <p>{e.text}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          {user.isOwner ? (
            <Card>
              <CardTitle>Cambiar estado</CardTitle>
              <ActionForm action={updateProjectStatus.bind(null, p.id)} submitLabel="Guardar estado">
                <Select label="Estado" name="status" options={projectStatuses.list} defaultValue={p.status} />
                {!p.actual_delivery ? (
                  <label className="flex items-center gap-2 text-xs text-ink-muted">
                    <input type="checkbox" name="set_actual_delivery" defaultChecked /> Si es “Entregado”, guardar hoy como entrega real
                  </label>
                ) : null}
              </ActionForm>
            </Card>
          ) : null}

          <Card>
            <CardTitle>Cliente</CardTitle>
            <p className="text-sm font-semibold">{p.clients?.full_name}</p>
            <p className="text-sm text-ink-muted">{p.clients?.whatsapp ?? p.clients?.phone ?? ""}</p>
            <p className="text-sm text-ink-muted">{[p.clients?.address, p.clients?.city].filter(Boolean).join(", ")}</p>
          </Card>

          <Card>
            <CardTitle>Equipo</CardTitle>
            <ul className="text-sm">
              {memberIds.length ? memberIds.map((m) => <li key={m}>{names.get(m)}</li>) : <li className="text-ink-muted">Sin equipo asignado.</li>}
            </ul>
          </Card>

          {user.isOwner ? (
            <Card>
              <details>
                <summary className="cursor-pointer font-heading font-bold text-brand-deep">Editar proyecto</summary>
                <div className="mt-4">
                  <ActionForm action={updateProject.bind(null, p.id)} submitLabel="Guardar cambios">
                    <ProjectFields
                      v={p}
                      showActual
                      members={memberIds}
                      team={assignable.filter((m) => m.role !== "owner").map((m) => ({ value: m.id, label: m.full_name }))}
                    />
                  </ActionForm>
                </div>
              </details>
              <form action={setProjectArchived.bind(null, p.id, !p.archived_at)} className="mt-4 border-t border-line pt-4">
                <button className="text-sm text-ink-muted hover:text-danger">
                  {p.archived_at ? "Reactivar proyecto" : "Archivar proyecto (no se borra)"}
                </button>
              </form>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-ink-muted">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
