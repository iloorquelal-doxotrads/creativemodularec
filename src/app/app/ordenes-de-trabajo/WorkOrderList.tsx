import Link from "next/link";
import { workOrderStatuses, workOrderStatusTone } from "@/config/operations";
import { Badge } from "@/components/ui/Card";
import { formatDate, todayInEcuador } from "@/lib/dates";
import type { WorkOrderRow } from "@/lib/operations/load";

export function WorkOrderList({ rows }: { rows: WorkOrderRow[] }) {
  const today = todayInEcuador();
  return (
    <ul className="divide-y divide-line">
      {rows.map((w) => {
        const pct = w.progress.steps ? Math.round((w.progress.done / w.progress.steps) * 100) : 0;
        const late = w.due_date && w.due_date < today && !["terminada", "cancelada"].includes(w.status);
        return (
          <li key={w.id}>
            <Link href={`/app/ordenes-de-trabajo/${w.id}`} className="block py-3 hover:bg-blue-50/50">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-semibold text-brand-deep">OT-{w.number} · {w.title}</span>
                <span className="flex gap-1">
                  {w.progress.blocked ? <Badge tone="red">Detenida</Badge> : null}
                  <Badge tone={workOrderStatusTone[w.status]}>{workOrderStatuses.label(w.status)}</Badge>
                </span>
              </span>
              <span className="block text-sm text-ink-muted">
                {w.projects ? `${w.projects.code} · ${w.projects.clients?.full_name ?? w.projects.name}` : ""}
                {w.due_date ? <> · <span className={late ? "font-semibold text-danger" : ""}>lista para el {formatDate(w.due_date)}</span></> : null}
              </span>
              {w.status !== "cancelada" ? (
                <span className="mt-1.5 flex items-center gap-2">
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span className="block h-full rounded-full bg-brand-blue" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="text-xs text-ink-muted">{w.progress.done}/{w.progress.steps} pasos</span>
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
