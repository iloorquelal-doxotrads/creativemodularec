import Link from "next/link";
import { displayCode, taskKinds, taskStatuses } from "@/config/domain";
import { Badge } from "@/components/ui/Card";
import { priorityTone, taskStatusTone } from "@/components/ui/tones";
import { formatDate, formatRange } from "@/lib/dates";

export type TaskRow = {
  id: string; number: number; title: string; kind: string; status: string; priority: string; progress: number;
  starts_at: string | null; ends_at: string | null; due_date: string | null; completed_at: string | null; project_id: string | null;
  blocked_reason: string | null; projects: { code: string } | null; task_assignees: { profile_id: string }[];
};

export function TaskList({ tasks, names, overdue }: { tasks: TaskRow[]; names: Map<string, string>; overdue?: Set<string> }) {
  return (
    <ul className="space-y-2">
      {tasks.map((t) => (
        <li key={t.id}>
          <Link href={`/app/tareas/${t.id}`} className="block rounded-[var(--radius-card)] border border-line bg-white p-3 shadow-sm hover:border-brand-blue">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-brand-deep">{t.title}</p>
              <span className="flex shrink-0 flex-wrap justify-end gap-1">
                {overdue?.has(t.id) ? <Badge tone="red">Atrasada</Badge> : null}
                <Badge tone={taskStatusTone(t.status)}>{taskStatuses.label(t.status)}</Badge>
              </span>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              {displayCode.task(t.number)}{t.projects ? ` · ${t.projects.code}` : ""} · {taskKinds.label(t.kind)} ·{" "}
              {t.task_assignees.map((a) => names.get(a.profile_id)).filter(Boolean).join(", ") || "Sin asignar"}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              {t.starts_at && t.ends_at ? <span>🕒 {formatRange(t.starts_at, t.ends_at)}</span> : null}
              {t.due_date ? <span>Límite: {formatDate(t.due_date)}</span> : null}
              {t.priority === "alta" || t.priority === "urgente" ? <Badge tone={priorityTone(t.priority)}>{t.priority === "urgente" ? "Urgente" : "Alta"}</Badge> : null}
              {t.status === "en_progreso" ? <span className="text-ink-muted">{t.progress} %</span> : null}
            </div>
            {t.blocked_reason ? <p className="mt-1 text-xs text-danger">Bloqueada: {t.blocked_reason}</p> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
