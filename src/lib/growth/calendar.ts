/** Calendario de publicaciones: cálculos puros (sin base de datos). */
import { addDays, mondayOf, parseDateInput } from "@/lib/dates";

export type CalendarPost = { status: string; planned_on: string | null; published_on: string | null };

/** Día en que se ve una publicación: la fecha real si ya salió; si no, la planeada. Las descartadas no se ven. */
export function postDay(p: CalendarPost): string | null {
  if (p.status === "descartada") return null;
  return p.status === "publicada" ? p.published_on ?? p.planned_on : p.planned_on;
}

export function groupByDay<T extends CalendarPost>(posts: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const p of posts) {
    const day = postDay(p);
    if (day) map.set(day, [...(map.get(day) ?? []), p]);
  }
  return map;
}

export function parseMonth(value: string | undefined): string | null {
  return value && /^\d{4}-\d{2}$/.test(value) && parseDateInput(`${value}-01`) ? value : null;
}

/** Mueve un mes "AAAA-MM" hacia adelante o atrás. */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const n = y * 12 + (m - 1) + by;
  return `${String(Math.floor(n / 12)).padStart(4, "0")}-${String((n % 12) + 1).padStart(2, "0")}`;
}

/** Semanas de lunes a domingo que cubren el mes completo. */
export function monthWeeks(month: string): string[][] {
  const weeks: string[][] = [];
  const end = `${shiftMonth(month, 1)}-01`;
  for (let day = mondayOf(`${month}-01`); day < end; day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  }
  return weeks;
}

/** Qué mes y qué día mostrar según la dirección; sin día elegido: hoy, o el primer día del mes con algo planeado. */
export function pickDay(params: { mes?: string; dia?: string }, today: string, days: Iterable<string>): { month: string; day: string } {
  const asked = params.dia && parseDateInput(params.dia) ? params.dia : null;
  if (asked) return { month: asked.slice(0, 7), day: asked };
  const month = parseMonth(params.mes) ?? today.slice(0, 7);
  if (month === today.slice(0, 7)) return { month, day: today };
  return { month, day: [...days].filter((d) => d.startsWith(month)).sort()[0] ?? `${month}-01` };
}
