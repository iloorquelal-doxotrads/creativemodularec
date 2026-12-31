import { eventKinds, taskKinds } from "@/config/domain";
import { materialUnits } from "@/config/quotes";
import { addDays, parseDateInput } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { normalize } from "./classify";

/**
 * De lo que se contó a dónde se guarda, en dos pasos:
 *  1. Draft: lo que la IA entendió, solo con nombres (se guarda en field_reports.plan).
 *  2. PlanItem[]: con los clientes y prospectos reales, listo para que un dueño confirme.
 * Nada se guarda sin confirmación. Funciones puras, con pruebas.
 */

export type DraftItem = {
  type: "historial" | "tarea" | "cita" | "material" | "gasto";
  title: string; kind: string; date: string | null; time: string | null; who: string; place: string;
  quantity: number | null; unit: string; amount: number | null;
};
export type Draft = { client: { name: string; phone: string; need: string }; items: DraftItem[] };

export const historyKinds = ["visita", "llamada", "whatsapp", "reunion", "correo", "nota"] as const;
export type HistoryKind = (typeof historyKinds)[number];

export type PlanItem =
  | { type: "prospecto"; client_id: string | null; name: string; whatsapp: string; title: string; next_action: string; next_date: string }
  | { type: "historial"; lead_id: string | null; name: string; kind: HistoryKind; body: string; date: string }
  | { type: "tarea"; title: string; kind: string; due_date: string | null; assignee: string | null }
  | { type: "cita"; title: string; kind: string; date: string; time: string; location: string }
  | { type: "material"; description: string; quantity: number; unit: string }
  | { type: "gasto"; detail: string; amount: number | null };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const num = (v: unknown, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n > 0 && n <= max ? Math.round(n * 100) / 100 : null;
};
const clock = (v: unknown) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.trim()) ? v.trim() : null);
/** Fecha real (descarta 2026-02-31). */
const day = (v: unknown) => {
  const d = parseDateInput(typeof v === "string" ? v : null);
  return d && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d ? d : null;
};
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => ((allowed as readonly unknown[]).includes(v) ? (v as T) : fallback);

export const draftTypes = ["historial", "tarea", "cita", "material", "gasto"] as const;

/** Limpia la respuesta de la IA. Null si no sirve. */
export function parseDraft(raw: unknown): Draft | null {
  let v = raw;
  if (typeof v === "string") {
    const m = /\{[\s\S]*\}/.exec(v);
    try { v = m ? JSON.parse(m[0]) : null; } catch { return null; }
  }
  if (!v || typeof v !== "object") return null;
  const o = v as { client?: Record<string, unknown>; items?: unknown };
  if (!Array.isArray(o.items)) return null;
  const items = (o.items as Record<string, unknown>[])
    .filter((i) => i && typeof i === "object" && (draftTypes as readonly unknown[]).includes(i.type) && str(i.title, 200).length >= 2)
    .slice(0, 12)
    .map((i): DraftItem => ({
      type: i.type as DraftItem["type"], title: str(i.title, i.type === "historial" ? 1000 : 180), kind: str(i.kind, 40), date: day(i.date), time: clock(i.time),
      who: str(i.who, 80), place: str(i.place, 300), quantity: num(i.quantity, 1_000_000), unit: str(i.unit, 30), amount: num(i.amount, 1_000_000),
    }));
  return { client: { name: str(o.client?.name, 200), phone: str(o.client?.phone, 40), need: str(o.client?.need, 200) }, items };
}

const tokens = (s: string) => normalize(s).split(" ").filter((w) => w.length >= 3);
const samePerson = (spoken: string, saved: string) => {
  const a = tokens(spoken), b = new Set(tokens(saved));
  return a.length > 0 && a.every((w) => b.has(w));
};

export type PlanContext = {
  today: string; authorId: string;
  clients: { id: string; full_name: string }[];
  /** Prospectos abiertos, del más nuevo al más viejo. */
  leads: { id: string; client_id: string }[];
  /** Clientes con un proyecto en curso: ya no son prospectos. */
  projectClientIds: string[];
  team: { id: string; full_name: string }[];
};

export function resolvePlan(draft: Draft, ctx: PlanContext): PlanItem[] {
  const { client } = draft;
  // Dos personas con el mismo nombre: no se adivina, se propone como si fuera nueva y se corrige.
  const matches = client.name ? ctx.clients.filter((c) => samePerson(client.name, c.full_name)) : [];
  const known = matches.length === 1 ? matches[0] : null;
  const lead = known ? ctx.leads.find((l) => l.client_id === known.id) ?? null : null;
  const hasProject = !!known && ctx.projectClientIds.includes(known.id);
  const name = known?.full_name ?? client.name;
  const history = draft.items.filter((i) => i.type === "historial");
  const out: PlanItem[] = [];

  const newLead = !!name && !lead && !hasProject && (!!client.need || history.length > 0);
  if (newLead) {
    const next = draft.items.find((i) => i.type === "tarea" || i.type === "cita");
    out.push({
      type: "prospecto", client_id: known?.id ?? null, name, whatsapp: known ? "" : client.phone,
      title: client.need.length >= 2 ? client.need : "Por definir",
      next_action: next?.title ?? "Dar seguimiento", next_date: next?.date && next.date >= ctx.today ? next.date : addDays(ctx.today, 1),
    });
  }
  const withName = (title: string) => (name && !tokens(name).some((w) => tokens(title).includes(w)) ? `${title} · ${name}`.slice(0, 200) : title);

  for (const i of draft.items) {
    if (i.type === "historial") {
      if (!lead && !newLead) continue;
      out.push({ type: "historial", lead_id: lead?.id ?? null, name, kind: pick(i.kind, historyKinds, "nota"), body: i.title, date: i.date && i.date <= ctx.today ? i.date : ctx.today });
    } else if (i.type === "tarea" || (i.type === "cita" && (!i.date || i.date < ctx.today))) {
      // Una cita sin fecha queda como tarea, para que no se pierda.
      const person = i.who ? ctx.team.filter((t) => samePerson(i.who, t.full_name)) : [];
      out.push({
        type: "tarea", title: withName(i.title), kind: pick(i.kind, taskKinds.values, "general"),
        due_date: i.date && i.date >= ctx.today ? i.date : null, assignee: person.length === 1 ? person[0].id : ctx.authorId,
      });
    } else if (i.type === "cita") {
      out.push({ type: "cita", title: withName(i.title), kind: pick(i.kind, eventKinds.values, "cita_cliente"), date: i.date!, time: i.time ?? "09:00", location: i.place });
    } else if (i.type === "material") {
      out.push({ type: "material", description: i.title, quantity: i.quantity ?? 1, unit: pick(i.unit, materialUnits.values, "unidad") });
    } else {
      out.push({ type: "gasto", detail: i.title, amount: i.amount });
    }
  }
  return out;
}

/** Revisa lo que la persona confirmó. Devuelve los elementos listos o el error a mostrar. */
export function checkItems(raw: unknown): { items: PlanItem[] } | { error: string } {
  if (!Array.isArray(raw) || !raw.length || raw.length > 20) return { error: "Deja marcada al menos una cosa para guardar." };
  const items: PlanItem[] = [];
  const id = (v: unknown) => (typeof v === "string" && isUuid(v) ? v : null);
  for (const i of raw as Record<string, unknown>[]) {
    if (i?.type === "prospecto") {
      const client_id = id(i.client_id), name = str(i.name, 200), whatsapp = str(i.whatsapp, 40);
      const title = str(i.title, 200), next_action = str(i.next_action, 300), next_date = day(i.next_date);
      if (name.length < 2) return { error: "Escribe el nombre del cliente." };
      if (!client_id && whatsapp.replace(/\D/g, "").length < 7) return { error: `Escribe el WhatsApp de ${name}. Si no lo tienes, quita la marca de “Cliente nuevo”.` };
      if (title.length < 2) return { error: "Escribe qué necesita el cliente." };
      if (!next_action || !next_date) return { error: "Escribe qué sigue con el cliente y la fecha." };
      items.push({ type: "prospecto", client_id, name, whatsapp, title, next_action, next_date });
    } else if (i?.type === "historial") {
      const body = str(i.body, 1000), date = day(i.date);
      if (!body || !date) return { error: "Revisa la fecha y el detalle de lo que pasó con el cliente." };
      items.push({ type: "historial", lead_id: id(i.lead_id), name: str(i.name, 200), kind: pick(i.kind, historyKinds, "nota"), body, date });
    } else if (i?.type === "tarea") {
      const title = str(i.title, 200);
      if (title.length < 2) return { error: "Escribe qué hay que hacer en la tarea." };
      items.push({ type: "tarea", title, kind: pick(i.kind, taskKinds.values, "general"), due_date: day(i.due_date), assignee: id(i.assignee) });
    } else if (i?.type === "cita") {
      const title = str(i.title, 200), date = day(i.date), time = clock(i.time);
      if (title.length < 2 || !date || !time) return { error: "Revisa el título, la fecha y la hora de la cita." };
      items.push({ type: "cita", title, kind: pick(i.kind, eventKinds.values, "otro"), date, time, location: str(i.location, 300) });
    } else if (i?.type === "material") {
      const description = str(i.description, 200), quantity = num(i.quantity, 1_000_000);
      if (!description || !quantity) return { error: "Revisa el material y la cantidad." };
      items.push({ type: "material", description, quantity, unit: pick(i.unit, materialUnits.values, "unidad") });
    } else return { error: "Hay algo que no se puede guardar aquí." };
  }
  const leads = items.filter((i) => i.type === "prospecto").length;
  if (leads > 1) return { error: "Solo un cliente nuevo por registro." };
  if (!leads && items.some((i) => i.type === "historial" && !i.lead_id)) return { error: "Para guardar lo que pasó con el cliente, deja marcado “Cliente nuevo”." };
  return { items };
}
