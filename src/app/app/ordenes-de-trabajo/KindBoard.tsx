import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { getTeam, nameMap } from "@/lib/data";
import { todayInEcuador } from "@/lib/dates";
import { isTaskOverdue } from "@/lib/metrics";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TaskList, type TaskRow } from "../tareas/TaskList";

/** Tablero de un tipo de tarea (transporte, instalación, calidad): pendientes y últimas hechas. */
export async function KindBoard({ kind, emptyBody }: { kind: string; emptyBody: string }) {
  const supabase = await createSupabaseServerClient();
  const cols = "id, number, title, kind, status, priority, progress, starts_at, ends_at, due_date, completed_at, project_id, blocked_reason, projects(code), task_assignees(profile_id)";
  const [{ data: open }, { data: done }, team] = await Promise.all([
    supabase.from("tasks").select(cols).eq("kind", kind).in("status", ["pendiente", "lista", "en_progreso", "bloqueada", "en_revision"])
      .order("starts_at", { ascending: true, nullsFirst: false }).order("due_date", { ascending: true, nullsFirst: false }).limit(100),
    supabase.from("tasks").select(cols).eq("kind", kind).eq("status", "completada").order("completed_at", { ascending: false }).limit(15),
    getTeam(),
  ]);
  const names = nameMap(team);
  const today = todayInEcuador();
  const openRows = (open ?? []) as unknown as TaskRow[];
  const overdue = new Set(openRows.filter((t) => isTaskOverdue(t, today)).map((t) => t.id));
  if (!openRows.length && !done?.length) return <EmptyState title="Nada por ahora" body={emptyBody} />;
  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>Próximos ({openRows.length})</CardTitle>
        {openRows.length ? <TaskList tasks={openRows} names={names} overdue={overdue} /> : <p className="text-sm text-ink-muted">Nada pendiente.</p>}
      </Card>
      {done?.length ? (
        <Card>
          <CardTitle>Últimos terminados</CardTitle>
          <TaskList tasks={done as unknown as TaskRow[]} names={names} />
        </Card>
      ) : null}
    </div>
  );
}

