import { displayCode, eventKinds, taskKinds } from "@/config/domain";
import { addDays, isoDateInEcuador } from "@/lib/dates";

export type CalendarItem = {
  key: string;
  type: "tarea" | "evento" | "entrega" | "limite";
  day: string;
  start: string | null;
  title: string;
  subtitle: string;
  people: string[];
  href: string;
  done?: boolean;
};

type TaskIn = { id: string; number: number; title: string; kind: string; status: string; starts_at: string | null; ends_at: string | null; due_date: string | null; task_assignees: { profile_id: string }[]; projects: { code: string } | null };
type EventIn = { id: string; title: string; kind: string; starts_at: string; ends_at: string; location: string | null; calendar_event_attendees: { profile_id: string }[]; projects: { code: string } | null };
type ProjectIn = { id: string; code: string; name: string; planned_delivery: string; delivery_confirmed: boolean };

/** Días (AAAA-MM-DD) que toca un rango; un trabajo de varios días aparece en cada uno. */
export function daysCovered(start: string, end: string): string[] {
  const first = isoDateInEcuador(start);
  // Si termina justo a medianoche, no cuenta el día siguiente.
  const last = isoDateInEcuador(new Date(Date.parse(end) - 1));
  const out: string[] = [];
  for (let d = first; d <= last && out.length < 62; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Arma los elementos del calendario (puro, se prueba en tests/calendar.test.ts). */
export function buildCalendarItems({ scheduled, dueOnly, events, projects, person }: {
  scheduled: TaskIn[]; dueOnly: TaskIn[]; events: EventIn[]; projects: ProjectIn[]; person?: string;
}): CalendarItem[] {
  const items: CalendarItem[] = [];
  const hasPerson = (ids: string[]) => !person || ids.includes(person);

  for (const t of scheduled) {
    const people = t.task_assignees.map((a) => a.profile_id);
    if (!hasPerson(people) || !t.starts_at || !t.ends_at) continue;
    for (const day of daysCovered(t.starts_at, t.ends_at)) {
      items.push({
        key: `t-${t.id}-${day}`, type: "tarea", day, start: t.starts_at, title: t.title,
        subtitle: [displayCode.task(t.number), taskKinds.label(t.kind), t.projects?.code].filter(Boolean).join(" · "),
        people, href: `/app/tareas/${t.id}`, done: t.status === "completada",
      });
    }
  }
  for (const t of dueOnly) {
    const people = t.task_assignees.map((a) => a.profile_id);
    if (!hasPerson(people) || !t.due_date) continue;
    items.push({
      key: `l-${t.id}`, type: "limite", day: t.due_date, start: null, title: t.title,
      subtitle: [displayCode.task(t.number), t.projects?.code].filter(Boolean).join(" · "),
      people, href: `/app/tareas/${t.id}`, done: t.status === "completada",
    });
  }
  for (const e of events) {
    const people = e.calendar_event_attendees.map((a) => a.profile_id);
    if (!hasPerson(people)) continue;
    for (const day of daysCovered(e.starts_at, e.ends_at)) {
      items.push({
        key: `e-${e.id}-${day}`, type: "evento", day, start: e.starts_at, title: e.title,
        subtitle: [eventKinds.label(e.kind), e.projects?.code, e.location].filter(Boolean).join(" · "),
        people, href: `/app/calendario/eventos/${e.id}`,
      });
    }
  }
  if (!person) {
    for (const p of projects) {
      items.push({
        key: `p-${p.id}`, type: "entrega", day: p.planned_delivery, start: null, title: `Entrega ${p.code}`,
        subtitle: `${p.name}${p.delivery_confirmed ? " · confirmada al cliente" : " · fecha interna"}`,
        people: [], href: `/app/proyectos/${p.id}`,
      });
    }
  }
  const order = { entrega: 0, limite: 1, tarea: 2, evento: 2 } as const;
  return items.sort((a, b) => a.day.localeCompare(b.day) || order[a.type] - order[b.type] || (a.start ?? "").localeCompare(b.start ?? ""));
}
