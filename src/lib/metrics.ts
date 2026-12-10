/**
 * Reglas de alertas del negocio (funciones puras, probadas en tests/metrics.test.ts).
 * Todas trabajan con fechas "AAAA-MM-DD" de Ecuador.
 */
import { finishedProjectStatuses, openTaskStatuses, projectStatuses } from "@/config/domain";
import { addDays } from "@/lib/dates";

export type ProjectLike = { status: string; planned_delivery: string | null };
export type TaskLike = { status: string; due_date: string | null; ends_at: string | null; project_id?: string | null };

/** Días antes de la entrega en que un proyecto aún no terminado se considera en riesgo. */
export const RISK_WINDOW_DAYS = 7;

const qcIndex = projectStatuses.values.indexOf("control_calidad");

export function isProjectFinished(p: { status: string }): boolean {
  return finishedProjectStatuses.includes(p.status);
}

export function isProjectLate(p: ProjectLike, today: string): boolean {
  return !!p.planned_delivery && p.planned_delivery < today && !isProjectFinished(p);
}

export function isTaskOpen(t: { status: string }): boolean {
  return openTaskStatuses.includes(t.status);
}

export function isTaskOverdue(t: TaskLike, today: string, now: Date = new Date()): boolean {
  if (!isTaskOpen(t)) return false;
  if (t.due_date && t.due_date < today) return true;
  return !!t.ends_at && Date.parse(t.ends_at) < now.getTime();
}

/** Motivos por los que un proyecto activo está en riesgo (vacío = sin riesgo). */
export function projectRiskReasons(
  p: ProjectLike & { id?: string },
  tasks: TaskLike[],
  today: string,
  now: Date = new Date(),
): string[] {
  if (isProjectFinished(p)) return [];
  const reasons: string[] = [];
  if (isProjectLate(p, today)) reasons.push("Entrega vencida");
  else if (p.planned_delivery && p.planned_delivery <= addDays(today, RISK_WINDOW_DAYS)) {
    if (projectStatuses.values.indexOf(p.status as never) < qcIndex) reasons.push("Entrega cercana y aún no pasa control de calidad");
  }
  const own = tasks.filter((t) => !p.id || t.project_id === p.id);
  const blocked = own.filter((t) => t.status === "bloqueada").length;
  const overdue = own.filter((t) => isTaskOverdue(t, today, now)).length;
  if (blocked) reasons.push(blocked === 1 ? "1 tarea bloqueada" : `${blocked} tareas bloqueadas`);
  if (overdue) reasons.push(overdue === 1 ? "1 tarea atrasada" : `${overdue} tareas atrasadas`);
  return reasons;
}

/** Avance del proyecto según sus tareas (sin contar canceladas). */
export function projectProgress(tasks: { status: string; progress?: number }[]): number | null {
  const counted = tasks.filter((t) => t.status !== "cancelada");
  if (!counted.length) return null;
  const sum = counted.reduce((acc, t) => acc + (t.status === "completada" ? 100 : Math.min(100, Math.max(0, t.progress ?? 0))), 0);
  return Math.round(sum / counted.length);
}

/** Horas reservadas por persona dentro de un rango. */
export function hoursByPerson(
  bookings: { profile_id: string; starts_at: string; ends_at: string }[],
  from: Date,
  to: Date,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const b of bookings) {
    const s = Math.max(Date.parse(b.starts_at), from.getTime());
    const e = Math.min(Date.parse(b.ends_at), to.getTime());
    if (e > s) out.set(b.profile_id, (out.get(b.profile_id) ?? 0) + (e - s) / 3_600_000);
  }
  return out;
}
