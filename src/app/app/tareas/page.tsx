import { Suspense } from "react";
import Link from "next/link";
import { openTaskStatuses, taskCommentKinds } from "@/config/domain";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireStaff } from "@/lib/auth";
import { getAssignableTeam, getTeam, nameMap } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { addDays, formatDate, formatTime, isoDateInEcuador, parseDateInput, startOfEcuadorDay, todayInEcuador } from "@/lib/dates";
import { isTaskOverdue } from "@/lib/metrics";
import { TaskList, type TaskRow } from "./TaskList";

export const metadata = { title: "Tareas" };

const SELECT = "id, number, title, kind, status, priority, progress, starts_at, ends_at, due_date, completed_at, project_id, blocked_reason, projects(code), task_assignees(profile_id)";

/** Ids de las tareas de una persona (para mostrar también a sus compañeros en la tarea). */
async function taskIdsFor(person: string): Promise<string[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("task_assignees").select("task_id").eq("profile_id", person).limit(2000);
  return (data ?? []).map((r) => r.task_id as string);
}

export default function Page({ searchParams }: PageProps<"/app/tareas">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function taskDay(t: TaskRow): string | null {
  return t.starts_at ? isoDateInEcuador(t.starts_at) : t.due_date;
}

async function Content({ searchParams }: { searchParams: PageProps<"/app/tareas">["searchParams"] }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const view = sp.vista === "reporte" ? "reporte" : "lista";
  const team = await getAssignableTeam();
  // La dueña puede filtrar por persona; el equipo ve siempre lo suyo.
  const person = user.isOwner ? (typeof sp.persona === "string" && team.some((m) => m.id === sp.persona) ? sp.persona : "") : user.id;

  const tabs = (
    <nav className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Vistas de tareas">
      {[{ v: "lista", label: user.isOwner ? "Tareas abiertas" : "Mis tareas" }, { v: "reporte", label: "Reporte del día" }].map((tab) => (
        <Link
          key={tab.v}
          href={`/app/tareas?vista=${tab.v}${person && user.isOwner ? `&persona=${person}` : ""}`}
          className={`rounded-full px-4 py-2 font-semibold ${view === tab.v ? "bg-brand-deep text-white" : "bg-white text-brand-deep ring-1 ring-line"}`}
        >
          {tab.label}
        </Link>
      ))}
      {user.isOwner ? (
        <form className="ml-auto flex gap-2">
          <input type="hidden" name="vista" value={view} />
          <select name="persona" defaultValue={person} className="rounded-full border border-line bg-white px-3 py-2 text-sm">
            <option value="">Todas las personas</option>
            {team.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </select>
          <button className="rounded-full bg-brand-blue px-4 py-2 text-sm font-semibold text-white">Filtrar</button>
        </form>
      ) : null}
    </nav>
  );

  return (
    <>
      <PageHeader
        title="Tareas"
        subtitle={user.isOwner ? "Trabajo del equipo. Una tarea puede tener varias personas." : "Actualiza tus tareas desde el teléfono."}
        actions={user.isOwner ? <ButtonLink href="/app/tareas/nueva">+ Nueva tarea</ButtonLink> : null}
      />
      {tabs}
      {view === "reporte" ? <DailyReport person={person} day={parseDateInput(typeof sp.dia === "string" ? sp.dia : null) ?? todayInEcuador()} /> : <OpenTasks person={person} />}
    </>
  );
}

async function fetchTasks(person: string, statuses: readonly string[]) {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("tasks").select(SELECT).in("status", statuses as string[]).order("starts_at", { ascending: true, nullsFirst: false }).limit(500);
  if (person) q = q.in("id", await taskIdsFor(person));
  const { data, error } = await q;
  return { tasks: (data ?? []) as unknown as TaskRow[], error };
}

async function OpenTasks({ person }: { person: string }) {
  const [{ tasks, error }, names] = await Promise.all([fetchTasks(person, openTaskStatuses), getTeam().then(nameMap)]);
  if (error) return <p className="text-sm text-danger">No se pudieron cargar las tareas.</p>;
  if (!tasks.length) return <EmptyState title="No hay tareas abiertas" body="Cuando haya trabajo asignado aparecerá aquí." />;

  const today = todayInEcuador();
  const in7 = addDays(today, 7);
  const overdueSet = new Set(tasks.filter((t) => isTaskOverdue(t, today)).map((t) => t.id));
  const groups = [
    { title: "Atrasadas", items: tasks.filter((t) => overdueSet.has(t.id)) },
    { title: "Hoy", items: tasks.filter((t) => !overdueSet.has(t.id) && taskDay(t) === today) },
    { title: "Próximos 7 días", items: tasks.filter((t) => !overdueSet.has(t.id) && (taskDay(t) ?? "") > today && (taskDay(t) ?? "") <= in7) },
    { title: "Más adelante o sin fecha", items: tasks.filter((t) => !overdueSet.has(t.id) && (!taskDay(t) || taskDay(t)! > in7 || taskDay(t)! < today)) },
  ];

  return (
    <div className="space-y-6">
      {groups.filter((g) => g.items.length).map((g) => (
        <section key={g.title}>
          <h2 className={`mb-2 text-base font-bold ${g.title === "Atrasadas" ? "text-danger" : ""}`}>{g.title} ({g.items.length})</h2>
          <TaskList tasks={g.items} names={names} overdue={overdueSet} />
        </section>
      ))}
    </div>
  );
}

async function DailyReport({ person, day }: { person: string; day: string }) {
  const supabase = await createSupabaseServerClient();
  const from = startOfEcuadorDay(day).toISOString();
  const to = startOfEcuadorDay(addDays(day, 1)).toISOString();
  const today = todayInEcuador();

  let completedQ = supabase.from("tasks").select(SELECT).gte("completed_at", from).lt("completed_at", to).limit(200);
  if (person) completedQ = completedQ.in("id", await taskIdsFor(person));
  const [{ data: completedData }, open, names, { data: commentData }] = await Promise.all([
    completedQ,
    fetchTasks(person, openTaskStatuses),
    getTeam().then(nameMap),
    supabase.from("task_comments").select("id, task_id, kind, body, created_by, created_at, tasks(number, title)").gte("created_at", from).lt("created_at", to).order("created_at"),
  ]);
  const completed = (completedData ?? []) as unknown as TaskRow[];
  const remaining = open.tasks.filter((t) => t.status !== "bloqueada" && (taskDay(t) === day || (day === today && isTaskOverdue(t, today))));
  const blocked = open.tasks.filter((t) => t.status === "bloqueada");
  const comments = ((commentData ?? []) as unknown as { id: number; kind: string; body: string; created_by: string; created_at: string; tasks: { number: number; title: string } | null }[])
    .filter((c) => !person || c.created_by === person);

  const byKind = (k: string) => comments.filter((c) => c.kind === k);

  return (
    <div className="space-y-4">
      <form className="flex items-end gap-2 text-sm">
        <input type="hidden" name="vista" value="reporte" />
        {person ? <input type="hidden" name="persona" value={person} /> : null}
        <label className="font-medium">Día
          <input type="date" name="dia" defaultValue={day} className="mt-1 block rounded-[var(--radius-control)] border border-line bg-white px-3 py-2" />
        </label>
        <button className="rounded-[var(--radius-control)] bg-brand-blue px-4 py-2 font-semibold text-white">Ver</button>
      </form>
      <p className="text-sm text-ink-muted">Reporte del {formatDate(day)}{person ? ` · ${names.get(person)}` : " · todo el equipo"}.</p>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardTitle>✅ Completadas ({completed.length})</CardTitle>
          {completed.length ? <TaskList tasks={completed} names={names} /> : <p className="text-sm text-ink-muted">Nada completado este día.</p>}
        </Card>
        <Card>
          <CardTitle>⏳ Pendientes del día ({remaining.length})</CardTitle>
          {remaining.length ? <TaskList tasks={remaining} names={names} /> : <p className="text-sm text-ink-muted">Nada pendiente para este día.</p>}
        </Card>
        <Card>
          <CardTitle>⛔ Bloqueadas ({blocked.length})</CardTitle>
          {blocked.length ? <TaskList tasks={blocked} names={names} /> : <p className="text-sm text-ink-muted">Ninguna bloqueada.</p>}
        </Card>
        {(["material_necesario", "problema", "avance"] as const).map((k) => (
          <Card key={k}>
            <CardTitle>{k === "material_necesario" ? "🧰" : k === "problema" ? "⚠️" : "📈"} {taskCommentKinds.label(k)} ({byKind(k).length})</CardTitle>
            {byKind(k).length ? (
              <ul className="space-y-2 text-sm">
                {byKind(k).map((c) => (
                  <li key={c.id}>
                    <span className="text-xs text-ink-muted">{formatTime(c.created_at)} · {names.get(c.created_by)} · {c.tasks ? `T-${String(c.tasks.number).padStart(4, "0")} ${c.tasks.title}` : ""}</span>
                    <p className="whitespace-pre-line">{c.body}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-muted">Sin registros.</p>}
          </Card>
        ))}
      </div>
      <p className="text-xs text-ink-muted">Fotos de avance: llegan en una próxima versión.</p>
    </div>
  );
}
