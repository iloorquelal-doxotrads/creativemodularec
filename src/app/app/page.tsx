import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { displayCode, leadStages, projectStatuses, taskKinds, taskStatuses } from "@/config/domain";
import { checklistStageFor } from "@/config/operations";
import { reportIcons, reportKinds } from "@/config/reports";
import { DoneButton } from "@/components/app/DoneButton";
import { PushSetup } from "@/components/app/PushSetup";
import { VoiceReporter } from "@/components/app/VoiceReporter";
import { BarList } from "@/components/ui/BarList";
import { ButtonLink } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading, Stat } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { taskStatusTone } from "@/components/ui/tones";
import { requireStaff, type CurrentUser } from "@/lib/auth";
import { getAssignableTeam, getTeam, nameMap } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { addDays, formatDate, formatDateTime, formatRange, isoDateInEcuador, mondayOf, startOfEcuadorDay, todayInEcuador } from "@/lib/dates";
import { getMonths, getProjectFinance } from "@/lib/finance/load";
import { countNewReports, getMyReportsSince } from "@/lib/reports/load";
import { formatMoney } from "@/lib/quotes/calc";
import { hoursByPerson, isProjectFinished, isProjectLate, isTaskOverdue, projectRiskReasons, type TaskLike } from "@/lib/metrics";

export const metadata = { title: "Dashboard" };

export default function DashboardPage({ searchParams }: PageProps<"/app">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/app">["searchParams"] }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: pushKey } = await supabase.rpc("push_public_key");
  return (
    <>
      {typeof pushKey === "string" ? <PushSetup publicKey={pushKey} /> : null}
      {sp["sin-permiso"] ? <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-warning">No tienes permiso para esa sección.</p> : null}
      {user.isAdmin || (user.isOwner && sp.vista === "panel")
        ? <OwnerDashboard user={user} />
        : <MyDay user={user} extra={user.isOwner ? <OwnerQuickBlocks /> : null} />}
    </>
  );
}

function AssistantLink() {
  return (
    <Link href="/app/asistente" className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-brand-blue bg-blue-50 px-4 text-lg font-bold text-brand-deep hover:bg-blue-100">
      <span><span aria-hidden>💬</span> Pregúntale a tu asistente</span><span aria-hidden>→</span>
    </Link>
  );
}

type ProjectRow = { id: string; code: string; name: string; status: string; planned_delivery: string | null; delivery_confirmed: boolean; clients: { full_name: string } | null };
type TaskRow = TaskLike & { id: string; number: number; title: string; kind: string; starts_at: string | null; project_id: string | null; blocked_reason: string | null; task_assignees: { profile_id: string }[] };
type LeadRow = { id: string; number: number; title: string; stage: string; next_action: string | null; next_action_at: string | null; clients: { full_name: string } | null };

async function OwnerDashboard({ user }: { user: CurrentUser }) {
  const supabase = await createSupabaseServerClient();
  const [newReports, months, fin, { count: pendingQuotes }] = await Promise.all([
    countNewReports(), getMonths(), getProjectFinance(),
    supabase.from("quotations").select("id", { count: "exact", head: true }).eq("status", "enviada"),
  ]);
  const month = months.find((m) => m.month === `${todayInEcuador().slice(0, 7)}-01`);
  const receivable = fin.filter((p) => p.status !== "cancelado").reduce((s, p) => s + p.receivable, 0);
  const today = todayInEcuador();
  const monday = mondayOf(today);
  const weekFrom = startOfEcuadorDay(monday);
  const weekTo = startOfEcuadorDay(addDays(monday, 7));
  const in14 = startOfEcuadorDay(addDays(today, 15)).toISOString();
  const now = new Date();

  const [projRes, taskRes, leadRes, bookingsRes, conflictsRes, installEvents, team] = await Promise.all([
    supabase.from("projects").select("id, code, name, status, planned_delivery, delivery_confirmed, clients(full_name)").is("archived_at", null).limit(1000),
    supabase.from("tasks").select("id, number, title, kind, status, due_date, starts_at, ends_at, project_id, blocked_reason, task_assignees(profile_id)").in("status", ["pendiente", "lista", "en_progreso", "bloqueada", "en_revision"]).limit(2000),
    supabase.from("leads").select("id, number, title, stage, next_action, next_action_at, clients(full_name)").is("archived_at", null).limit(1000),
    supabase.from("resource_bookings").select("profile_id, starts_at, ends_at").lt("starts_at", weekTo.toISOString()).gt("ends_at", weekFrom.toISOString()),
    supabase.rpc("schedule_conflicts", { p_from: now.toISOString(), p_to: in14 }),
    supabase.from("calendar_events").select("id, title, starts_at, ends_at").eq("kind", "instalacion").gte("starts_at", now.toISOString()).lt("starts_at", in14).order("starts_at"),
    getAssignableTeam(),
  ]);
  const projects = (projRes.data ?? []) as unknown as ProjectRow[];
  const tasks = (taskRes.data ?? []) as unknown as TaskRow[];
  const leads = (leadRes.data ?? []) as unknown as LeadRow[];
  const names = nameMap(await getTeam());

  const active = projects.filter((p) => !isProjectFinished(p));
  const late = active.filter((p) => isProjectLate(p, today));
  const atRisk = active.map((p) => ({ p, reasons: projectRiskReasons(p, tasks, today, now) })).filter((r) => r.reasons.length && !isProjectLate(r.p, today));
  const deliveriesThisWeek = active.filter((p) => p.planned_delivery && p.planned_delivery >= monday && p.planned_delivery <= addDays(monday, 6));
  const overdueTasks = tasks.filter((t) => isTaskOverdue(t, today, now));
  const blockedTasks = tasks.filter((t) => t.status === "bloqueada");
  const activeLeads = leads.filter((l) => l.stage !== "ganado" && l.stage !== "perdido");
  const lateLeads = activeLeads.filter((l) => l.next_action_at && Date.parse(l.next_action_at) < now.getTime());
  const conflicts = conflictsRes.data ?? [];
  const installTasks = tasks.filter((t) => t.kind === "instalacion" && t.starts_at && t.starts_at >= now.toISOString() && t.starts_at < in14);
  const installs = [
    ...installTasks.map((t) => ({ key: `t${t.id}`, href: `/app/tareas/${t.id}`, title: t.title, at: t.starts_at!, end: t.ends_at, people: t.task_assignees.map((a) => names.get(a.profile_id)).join(", ") })),
    ...(installEvents.data ?? []).map((e) => ({ key: `e${e.id}`, href: `/app/calendario/eventos/${e.id}`, title: e.title as string, at: e.starts_at as string, end: e.ends_at as string, people: "" })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const hours = hoursByPerson((bookingsRes.data ?? []) as { profile_id: string; starts_at: string; ends_at: string }[], weekFrom, weekTo);
  const empty = !projects.length && !leads.length && !tasks.length;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Hoy, ${formatDate(today)}. Todas las cifras salen de los registros reales.`}
        actions={<>
          <ButtonLink href="/app/prospectos/nuevo" variant="secondary">+ Prospecto</ButtonLink>
          <ButtonLink href="/app/tareas/nueva">+ Tarea</ButtonLink>
        </>}
      />

      <div className="mb-6 max-w-xl space-y-3">
        <VoiceReporter userId={user.id} canFile={user.isOwner} />
        <AssistantLink />
        <ButtonLink href="/app/visitas" variant="secondary" className="min-h-14 w-full bg-white !text-base">📐 Visita a un cliente</ButtonLink>
      </div>

      {newReports ? (
        <Link href="/app/registros" className="mb-6 flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-brand-blue bg-blue-50 p-4 font-semibold text-brand-deep hover:bg-blue-100">
          <span>🎤 {newReports === 1 ? "1 registro del equipo por revisar" : `${newReports} registros del equipo por revisar`}</span><span aria-hidden>→</span>
        </Link>
      ) : null}

      {empty ? (
        <div className="mb-6">
          <EmptyState title="Todavía no hay datos" body="Empieza registrando un cliente o un prospecto. Este panel se llenará solo con la información que registres." />
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Proyectos activos" value={active.length} href="/app/proyectos" />
        <Stat label="Proyectos atrasados" value={late.length} tone={late.length ? "red" : "neutral"} href="/app/proyectos" />
        <Stat label="Proyectos en riesgo" value={atRisk.length} tone={atRisk.length ? "amber" : "neutral"} href="/app/proyectos" />
        <Stat label="Entregas esta semana" value={deliveriesThisWeek.length} href="/app/calendario" />
        <Stat label="Tareas atrasadas" value={overdueTasks.length} tone={overdueTasks.length ? "red" : "neutral"} href="/app/tareas" />
        <Stat label="Prospectos activos" value={activeLeads.length} hint={lateLeads.length ? `${lateLeads.length} con acción vencida` : undefined} tone={lateLeads.length ? "amber" : "neutral"} href="/app/prospectos" />
        <Stat label="Choques (14 días)" value={conflicts.length} tone={conflicts.length ? "amber" : "neutral"} href="/app/calendario" />
        <Stat label="Instalaciones (14 días)" value={installs.length} href="/app/calendario" />
        <Stat label="Cobrado este mes" value={formatMoney(month ? month.collected + month.other_income : 0)} href="/app/finanzas" />
        <Stat label="Gastos este mes" value={formatMoney(month?.expenses ?? 0)} href="/app/finanzas" />
        <Stat label="Por cobrar" value={formatMoney(receivable)} tone={receivable > 0 ? "amber" : "neutral"} href="/app/finanzas" />
        <Stat label="Cotizaciones enviadas" value={pendingQuotes ?? 0} hint="Esperando respuesta" href="/app/cotizaciones" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Requiere tu atención</CardTitle>
          {late.length + atRisk.length + lateLeads.length + blockedTasks.length === 0 ? (
            <p className="text-sm text-ink-muted">Nada urgente por ahora.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {late.map((p) => (
                <li key={p.id}><Badge tone="red">Atrasado</Badge>{" "}
                  <Link className="text-brand-blue hover:underline" href={`/app/proyectos/${p.id}`}>{p.code} {p.name}</Link> · entrega era {formatDate(p.planned_delivery)}</li>
              ))}
              {atRisk.map(({ p, reasons }) => (
                <li key={p.id}><Badge tone="amber">En riesgo</Badge>{" "}
                  <Link className="text-brand-blue hover:underline" href={`/app/proyectos/${p.id}`}>{p.code} {p.name}</Link> · {reasons.join(", ")}</li>
              ))}
              {blockedTasks.map((t) => (
                <li key={t.id}><Badge tone="red">Bloqueada</Badge>{" "}
                  <Link className="text-brand-blue hover:underline" href={`/app/tareas/${t.id}`}>{displayCode.task(t.number)} {t.title}</Link>{t.blocked_reason ? ` · ${t.blocked_reason}` : ""}</li>
              ))}
              {lateLeads.map((l) => (
                <li key={l.id}><Badge tone="amber">Seguimiento</Badge>{" "}
                  <Link className="text-brand-blue hover:underline" href={`/app/prospectos/${l.id}`}>{l.clients?.full_name}: {l.next_action}</Link> · era {formatDateTime(l.next_action_at)}</li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardTitle>Carga del equipo esta semana</CardTitle>
          {team.length ? (
            <ul className="space-y-3 text-sm">
              {team.map((m) => {
                const h = hours.get(m.id) ?? 0;
                const open = tasks.filter((t) => t.task_assignees.some((a) => a.profile_id === m.id)).length;
                return (
                  <li key={m.id} title={`${m.full_name}: ${h.toFixed(1)} h agendadas, ${open} tareas abiertas`}>
                    <div className="flex justify-between"><span className="font-medium">{m.full_name}</span><span className="tabular-nums text-ink-muted">{h.toFixed(1)} h · {open} tareas abiertas</span></div>
                    <div className="mt-1 h-2 rounded-r bg-blue-50"><div className={`h-2 rounded-r-[4px] ${h > 48 ? "bg-danger" : "bg-brand-blue"}`} style={{ width: `${Math.min(100, (h / 48) * 100)}%` }} /></div>
                  </li>
                );
              })}
              <li className="text-xs text-ink-muted">Horas agendadas en tareas y eventos (barra llena = 48 h). Rojo = más de 48 h.</li>
            </ul>
          ) : <p className="text-sm text-ink-muted">Aún no hay personas con rol. Agrégalas en Configuración.</p>}
        </Card>

        <Card>
          <BarList
            title="Proyectos activos por estado"
            emptyText="Sin proyectos activos."
            rows={projectStatuses.list.filter((s) => !isProjectFinished({ status: s.value })).map((s) => ({ label: s.label, value: active.filter((p) => p.status === s.value).length }))}
          />
        </Card>

        <Card>
          <BarList
            title="Prospectos activos por etapa"
            emptyText="Sin prospectos activos."
            rows={leadStages.list.filter((s) => s.value !== "ganado" && s.value !== "perdido").map((s) => ({ label: s.label, value: activeLeads.filter((l) => l.stage === s.value).length }))}
          />
        </Card>

        <Card>
          <CardTitle>Próximas instalaciones y entregas</CardTitle>
          {installs.length || deliveriesThisWeek.length ? (
            <ul className="space-y-2 text-sm">
              {installs.map((i) => (
                <li key={i.key}>🛠️ <Link className="text-brand-blue hover:underline" href={i.href}>{i.title}</Link> · {i.end ? formatRange(i.at, i.end) : formatDateTime(i.at)}{i.people ? ` · ${i.people}` : ""}</li>
              ))}
              {deliveriesThisWeek.map((p) => (
                <li key={p.id}>📦 <Link className="text-brand-blue hover:underline" href={`/app/proyectos/${p.id}`}>Entrega {p.code} {p.name}</Link> · {formatDate(p.planned_delivery)}{p.delivery_confirmed ? " · confirmada" : " · interna"}</li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-muted">Nada agendado en los próximos días.</p>}
        </Card>

        <Card>
          <CardTitle>Finanzas</CardTitle>
          <EmptyState
            title="Se activa en la Fase 2"
            body="Ventas del mes, cobros, saldos por cobrar, gastos y utilidad por proyecto se calcularán desde pagos y gastos reales. No se muestran cifras de ejemplo."
          />
        </Card>
      </div>
    </>
  );
}

/**
 * Inicio simple para Kitim (co-dueño): accesos grandes y solo lo que pide
 * acción hoy. El panel completo sigue disponible con un toque.
 */
async function OwnerQuickBlocks() {
  const supabase = await createSupabaseServerClient();
  const endOfToday = startOfEcuadorDay(addDays(todayInEcuador(), 1)).toISOString();
  const [{ data: leads }, { data: blocked }] = await Promise.all([
    supabase.from("leads").select("id, title, next_action, next_action_at, clients(full_name)")
      .is("archived_at", null).not("stage", "in", "(ganado,perdido)").lt("next_action_at", endOfToday)
      .order("next_action_at").limit(20),
    supabase.from("tasks").select("id, title, blocked_reason").eq("status", "bloqueada").limit(20),
  ]);
  const calls = (leads ?? []) as unknown as { id: string; title: string; next_action: string | null; next_action_at: string | null; clients: { full_name: string } | null }[];
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        {[
          { href: "/app/clientes", icon: "👥", label: "Clientes" },
          { href: "/app/visitas", icon: "📐", label: "Visitas" },
          { href: "/app/proyectos", icon: "📁", label: "Proyectos" },
          { href: "/app/calendario", icon: "📅", label: "Calendario" },
          { href: "/app/finanzas/nuevo?tipo=cobro", icon: "💵", label: "Registrar cobro" },
          { href: "/app/finanzas/nuevo?tipo=gasto", icon: "🧾", label: "Registrar gasto" },
          { href: "/app/cotizaciones", icon: "📄", label: "Cotizaciones" },
          { href: "/app/compras/nueva", icon: "🛒", label: "Pedir material" },
          { href: "/app/compras", icon: "🧺", label: "Compras" },
          { href: "/app/inventario", icon: "📦", label: "Bodega" },
        ].map((b) => (
          <Link key={b.href} href={b.href} className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border border-line bg-white text-base font-bold text-brand-deep shadow-sm hover:bg-blue-50">
            <span aria-hidden className="text-3xl">{b.icon}</span>{b.label}
          </Link>
        ))}
      </div>
      <Card>
        <CardTitle>Clientes por atender hoy ({calls.length})</CardTitle>
        {calls.length ? (
          <ul className="divide-y divide-line">
            {calls.map((l) => (
              <li key={l.id}>
                <Link href={`/app/prospectos/${l.id}`} className="block py-3">
                  <span className="block text-base font-semibold text-brand-deep">{l.clients?.full_name ?? l.title}</span>
                  <span className="block text-sm text-ink-muted">{l.next_action} · {formatDateTime(l.next_action_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-base text-ink-muted">Nadie pendiente hoy. 👍</p>}
      </Card>
      {blocked?.length ? (
        <Card>
          <CardTitle>Trabajos detenidos ({blocked.length})</CardTitle>
          <ul className="divide-y divide-line">
            {blocked.map((t) => (
              <li key={t.id}>
                <Link href={`/app/tareas/${t.id}`} className="block py-3">
                  <span className="block text-base font-semibold text-danger">{t.title}</span>
                  {t.blocked_reason ? <span className="block text-sm text-ink-muted">{t.blocked_reason}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}

async function MyDay({ user, extra }: { user: CurrentUser; extra?: ReactNode }) {
  const supabase = await createSupabaseServerClient();
  const today = todayInEcuador();
  const in7 = addDays(today, 7);
  const [{ data: mine }, sent] = await Promise.all([
    supabase.from("task_assignees").select("task_id").eq("profile_id", user.id).limit(2000),
    getMyReportsSince(user.id, startOfEcuadorDay(today)),
  ]);
  const ids = (mine ?? []).map((r) => r.task_id as string);
  const { data } = ids.length
    ? await supabase.from("tasks").select("id, number, title, kind, status, due_date, starts_at, ends_at, project_id, blocked_reason, projects(code, name), task_assignees(profile_id)")
        .in("id", ids).in("status", ["pendiente", "lista", "en_progreso", "bloqueada", "en_revision"]).order("starts_at", { ascending: true, nullsFirst: false })
    : { data: [] };
  const tasks = (data ?? []) as unknown as (TaskRow & { projects: { code: string; name: string } | null })[];
  const names = nameMap(await getTeam());
  const day = (t: TaskRow) => (t.starts_at ? isoDateInEcuador(t.starts_at) : t.due_date);
  const overdue = tasks.filter((t) => isTaskOverdue(t, today));
  const todayTasks = tasks.filter((t) => !overdue.includes(t) && day(t) === today);
  const week = tasks.filter((t) => !overdue.includes(t) && (day(t) ?? "") > today && (day(t) ?? "") <= in7);

  const section = (title: string, list: typeof tasks, tone?: "red", canFinish = false) => (
    <Card>
      <CardTitle>{title} ({list.length})</CardTitle>
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.map((t) => (
            <li key={t.id} className="py-3.5">
              <Link href={`/app/tareas/${t.id}`} className="block">
                <span className="flex items-start justify-between gap-2">
                  <span className={`text-base font-semibold ${tone === "red" ? "text-danger" : "text-brand-deep"}`}>{t.title}</span>
                  <Badge tone={taskStatusTone(t.status)}>{taskStatuses.label(t.status)}</Badge>
                </span>
                <span className="block text-sm text-ink-muted">
                  {taskKinds.label(t.kind)}{t.projects ? ` · ${t.projects.code} ${t.projects.name}` : ""}
                  {t.starts_at && t.ends_at ? ` · ${formatRange(t.starts_at, t.ends_at)}` : t.due_date ? ` · Límite ${formatDate(t.due_date)}` : ""}
                  {t.task_assignees.length > 1 ? ` · con ${t.task_assignees.filter((a) => a.profile_id !== user.id).map((a) => names.get(a.profile_id)).join(", ")}` : ""}
                </span>
              </Link>
              {canFinish && !checklistStageFor(t.kind) ? <DoneButton taskId={t.id} title={t.title} /> : null}
            </li>
          ))}
        </ul>
      ) : <p className="text-base text-ink-muted">Nada aquí.</p>}
    </Card>
  );

  return (
    <>
      <PageHeader title={`Hola, ${user.fullName}`} subtitle={`Hoy es ${formatDate(today)}. Toca el botón azul y cuéntame qué hiciste.`} />
      <div className="space-y-4">
        <VoiceReporter userId={user.id} canFile={user.isOwner} />
        {user.isOwner ? <AssistantLink /> : null}
        {sent.length ? (
          <Card>
            <CardTitle>Lo que contaste hoy ({sent.length})</CardTitle>
            <ul className="divide-y divide-line">
              {sent.map((r) => (
                <li key={r.id} className="py-2.5 text-base">
                  <span className="font-semibold">{reportIcons[r.kind]} {reportKinds.label(r.kind)}</span>
                  <span className="line-clamp-2 text-sm text-ink-muted">{r.body ?? (r.audio_paths.length ? "Audio guardado" : "Foto guardada")}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        {overdue.length ? section("Atrasadas", overdue, "red", true) : null}
        {section(user.isOwner ? "Mis tareas de hoy" : "Hoy", todayTasks, undefined, true)}
        {extra}
        {section("Próximos 7 días", week)}
        <div className="grid gap-3 sm:grid-cols-2">
          <ButtonLink href="/app/tareas" variant="secondary" className="min-h-14 text-base">Ver todas mis tareas</ButtonLink>
          {user.isOwner
            ? <ButtonLink href="/app?vista=panel" variant="secondary" className="min-h-14 text-base">Ver panel completo</ButtonLink>
            : <ButtonLink href="/app/tareas?vista=reporte" variant="secondary" className="min-h-14 text-base">Reporte del día</ButtonLink>}
        </div>
      </div>
    </>
  );
}
