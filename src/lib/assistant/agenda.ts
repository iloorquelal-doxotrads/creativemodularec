import { leadStages, projectStatuses, taskStatuses } from "@/config/domain";
import { addDays, daysBetween, formatShortDate, formatTime, isoDateInEcuador } from "@/lib/dates";

/**
 * Lo que el asistente sabe: tareas, citas, clientes y proyectos reales,
 * ya ordenados por día. Funciones puras, con pruebas. Sin montos de dinero.
 */
export type AgendaData = {
  tasks: { title: string; status: string; due_date: string | null; starts_at: string | null; people: string[]; mine: boolean; project: string | null; blocked_reason: string | null }[];
  events: { title: string; starts_at: string; location: string | null; project: string | null }[];
  leads: { client: string; title: string; stage: string; next_action: string | null; next_action_at: string | null }[];
  projects: { name: string; client: string | null; status: string; planned_delivery: string | null }[];
};

export function dayName(day: string, today: string): string {
  const n = daysBetween(today, day);
  const rel = n === 0 ? "HOY, " : n === 1 ? "MAÑANA, " : "";
  return `${rel}${formatShortDate(day)} (${day})`;
}

type Line = { day: string | null; time: string; text: string; mine: boolean };

function lines(d: AgendaData): Line[] {
  return [
    ...d.tasks.map((t): Line => ({
      day: t.starts_at ? isoDateInEcuador(t.starts_at) : t.due_date, time: t.starts_at ? formatTime(t.starts_at) : "", mine: t.mine,
      text: `Tarea: ${t.title}${t.project ? ` [${t.project}]` : ""}${t.people.length ? ` — ${t.people.join(" y ")}` : " — sin asignar"}`
        + (t.status === "bloqueada" ? ` (detenida: ${t.blocked_reason ?? "sin motivo"})` : t.status === "pendiente" ? "" : ` (${taskStatuses.label(t.status).toLowerCase()})`),
    })),
    ...d.events.map((e): Line => ({ day: isoDateInEcuador(e.starts_at), time: formatTime(e.starts_at), mine: true, text: `Cita: ${e.title}${e.location ? ` en ${e.location}` : ""}${e.project ? ` [${e.project}]` : ""}` })),
    ...d.leads.filter((l) => l.next_action).map((l): Line => ({
      day: l.next_action_at ? isoDateInEcuador(l.next_action_at) : null, time: l.next_action_at ? formatTime(l.next_action_at) : "", mine: true,
      text: `Cliente ${l.client}: ${l.next_action} (${l.title}, ${leadStages.label(l.stage).toLowerCase()})`,
    })),
    ...d.projects.filter((p) => p.planned_delivery).map((p): Line => ({ day: p.planned_delivery, time: "", mine: true, text: `Entrega prometida: ${p.name}${p.client ? ` de ${p.client}` : ""}` })),
  ].sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999") || (a.time || "99").localeCompare(b.time || "99"));
}

const show = (l: Line) => `- ${l.time ? `${l.time} ` : ""}${l.text}`;

/** Todo lo pendiente, por día, para que la IA responda con datos reales. */
export function agendaContext(d: AgendaData, today: string): string {
  const all = lines(d);
  const out: string[] = [];
  const late = all.filter((l) => l.day && l.day < today);
  if (late.length) out.push("ATRASADO:", ...late.slice(0, 25).map((l) => `${show(l)} (era para ${formatShortDate(l.day!)})`));
  for (let n = 0; n < 14; n++) {
    const day = addDays(today, n);
    const list = all.filter((l) => l.day === day);
    out.push(`${dayName(day, today)}:`, ...(list.length ? list.slice(0, 20).map(show) : ["- nada"]));
  }
  const later = all.filter((l) => l.day && l.day >= addDays(today, 14));
  if (later.length) out.push("MÁS ADELANTE:", ...later.slice(0, 15).map((l) => `${show(l)} (${formatShortDate(l.day!)})`));
  const undated = all.filter((l) => !l.day);
  if (undated.length) out.push("SIN FECHA:", ...undated.slice(0, 25).map(show));
  out.push("PROYECTOS EN CURSO:", ...(d.projects.length ? d.projects.slice(0, 30).map((p) => `- ${p.name}${p.client ? ` de ${p.client}` : ""}: ${projectStatuses.label(p.status).toLowerCase()}`) : ["- ninguno"]));
  return out.join("\n").slice(0, 14_000);
}

/** Lista simple de hoy y mañana, para cuando la IA no está disponible. */
export function plainAgenda(d: AgendaData, today: string): string {
  const mine = lines(d).filter((l) => l.mine && l.day);
  const part = (title: string, list: Line[]) => (list.length ? `${title}:\n${list.slice(0, 12).map(show).join("\n")}` : `${title}: nada pendiente.`);
  const late = mine.filter((l) => l.day! < today);
  return [
    ...(late.length ? [part("Atrasado", late)] : []),
    part("Hoy", mine.filter((l) => l.day === today)),
    part("Mañana", mine.filter((l) => l.day === addDays(today, 1))),
  ].join("\n\n");
}

export type ChatTurn = { from: "yo" | "asistente"; text: string };
export type Answer = { type: "respuesta" | "registrar"; reply: string };

export function parseAnswer(raw: unknown): Answer | null {
  let v = raw;
  if (typeof v === "string") {
    const m = /\{[\s\S]*\}/.exec(v);
    try { v = m ? JSON.parse(m[0]) : null; } catch { return null; }
  }
  if (!v || typeof v !== "object") return null;
  const { type, reply } = v as Record<string, unknown>;
  const text = typeof reply === "string" ? reply.replace(/\*\*|__|^#+\s*/gm, "").trim().slice(0, 3000) : "";
  if (type === "registrar") return { type, reply: text };
  return text ? { type: "respuesta", reply: text } : null;
}

/** Solo los últimos mensajes, y solo con la forma esperada. */
export function cleanHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((t): t is ChatTurn => !!t && (t.from === "yo" || t.from === "asistente") && typeof t.text === "string" && !!t.text.trim())
    .slice(-6).map((t) => ({ from: t.from, text: t.text.slice(0, 1000) }));
}
