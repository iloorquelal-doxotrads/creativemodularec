import { Suspense } from "react";
import Link from "next/link";
import { eventKinds } from "@/config/domain";
import { ButtonLink } from "@/components/ui/Button";
import { PageHeader, PageLoading } from "@/components/ui/Card";
import { requireStaff } from "@/lib/auth";
import { getAssignableTeam, getTeam, nameMap } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  addDays, formatDate, formatRange, formatShortDate, formatTime, isoDateInEcuador, mondayOf, parseDateInput, startOfEcuadorDay, todayInEcuador,
} from "@/lib/dates";
import { buildCalendarItems, type CalendarItem } from "./items";

export const metadata = { title: "Calendario" };

type Conflict = { profile_id: string; a_title: string; a_starts: string; a_ends: string; b_title: string; b_starts: string; b_ends: string };

export default function Page({ searchParams }: PageProps<"/app/calendario">) {
  return (
    <div>
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const kindStyle: Record<CalendarItem["type"], string> = {
  tarea: "border-l-brand-blue bg-blue-50",
  evento: "border-l-brand-cyan bg-cyan-50",
  entrega: "border-l-danger bg-red-50",
  limite: "border-l-amber-500 bg-amber-50",
};

async function Content({ searchParams }: { searchParams: PageProps<"/app/calendario">["searchParams"] }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const today = todayInEcuador();
  const monday = mondayOf(parseDateInput(typeof sp.semana === "string" ? sp.semana : null) ?? today);
  const sunday = addDays(monday, 6);
  const from = startOfEcuadorDay(monday).toISOString();
  const to = startOfEcuadorDay(addDays(monday, 7)).toISOString();
  const team = await getAssignableTeam();
  const person = typeof sp.persona === "string" && team.some((m) => m.id === sp.persona) ? sp.persona : "";

  const supabase = await createSupabaseServerClient();
  const [scheduled, dueOnly, events, projects, conflictsRes, names] = await Promise.all([
    supabase.from("tasks").select("id, number, title, kind, status, starts_at, ends_at, due_date, task_assignees(profile_id), projects(code)")
      .lt("starts_at", to).gt("ends_at", from).neq("status", "cancelada").limit(1000),
    supabase.from("tasks").select("id, number, title, kind, status, starts_at, ends_at, due_date, task_assignees(profile_id), projects(code)")
      .is("starts_at", null).gte("due_date", monday).lte("due_date", sunday).neq("status", "cancelada").limit(500),
    supabase.from("calendar_events").select("id, title, kind, starts_at, ends_at, location, calendar_event_attendees(profile_id), projects(code)")
      .lt("starts_at", to).gt("ends_at", from).limit(1000),
    supabase.from("projects").select("id, code, name, planned_delivery, status, delivery_confirmed")
      .gte("planned_delivery", monday).lte("planned_delivery", sunday).not("status", "in", "(entregado,posventa,cerrado,cancelado)").is("archived_at", null),
    supabase.rpc("schedule_conflicts", { p_from: from, p_to: to }),
    getTeam().then(nameMap),
  ]);

  const items = buildCalendarItems({
    scheduled: (scheduled.data ?? []) as never,
    dueOnly: (dueOnly.data ?? []) as never,
    events: (events.data ?? []) as never,
    projects: (projects.data ?? []) as never,
    person,
  });
  const conflicts = ((conflictsRes.data ?? []) as Conflict[]).filter((c) => !person || c.profile_id === person);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const q = (week: string) => `/app/calendario?semana=${week}${person ? `&persona=${person}` : ""}`;

  return (
    <>
      <PageHeader
        title="Calendario"
        subtitle={`Semana del ${formatDate(monday)} al ${formatDate(sunday)}`}
        actions={<>
          {user.isOwner ? <ButtonLink href="/app/calendario/nuevo" variant="secondary">+ Evento</ButtonLink> : null}
          {user.isOwner ? <ButtonLink href="/app/tareas/nueva">+ Tarea</ButtonLink> : null}
        </>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <Link href={q(addDays(monday, -7))} className="rounded-full bg-white px-3 py-2 font-semibold text-brand-deep ring-1 ring-line">← Anterior</Link>
        <Link href={q(mondayOf(today))} className="rounded-full bg-white px-3 py-2 font-semibold text-brand-deep ring-1 ring-line">Esta semana</Link>
        <Link href={q(addDays(monday, 7))} className="rounded-full bg-white px-3 py-2 font-semibold text-brand-deep ring-1 ring-line">Siguiente →</Link>
        <form className="ml-auto flex gap-2">
          <input type="hidden" name="semana" value={monday} />
          <select name="persona" defaultValue={person} className="rounded-full border border-line bg-white px-3 py-2">
            <option value="">Todas las personas</option>
            {team.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </select>
          <button className="rounded-full bg-brand-blue px-4 py-2 font-semibold text-white">Ver</button>
        </form>
      </div>

      {conflicts.length ? (
        <div className="mb-4 rounded-[var(--radius-card)] border border-amber-200 bg-amber-50 p-3 text-sm text-warning">
          <p className="font-bold">⚠️ {conflicts.length === 1 ? "1 choque de horario" : `${conflicts.length} choques de horario`} esta semana</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {conflicts.map((c, i) => (
              <li key={i}>
                <strong>{names.get(c.profile_id)}</strong>: “{c.a_title}” ({formatRange(c.a_starts, c.a_ends)}) y “{c.b_title}” ({formatRange(c.b_starts, c.b_ends)}).
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs">Una persona no puede estar en dos lugares a la vez. Cambia el horario o la persona.</p>
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-7">
        {days.map((d) => {
          const dayItems = items.filter((it) => it.day === d);
          const isToday = d === today;
          return (
            <section key={d} className={`min-h-24 rounded-[var(--radius-card)] border bg-white p-2 ${isToday ? "border-brand-blue ring-1 ring-brand-blue" : "border-line"}`}>
              <h2 className="mb-2 flex items-center justify-between text-sm font-bold capitalize">
                {formatShortDate(d)}
                {user.isOwner ? <Link href={`/app/calendario/nuevo?dia=${d}`} className="text-xs font-normal text-brand-blue" aria-label={`Agregar evento el ${formatShortDate(d)}`}>+</Link> : null}
              </h2>
              {dayItems.length ? (
                <ul className="space-y-1.5">
                  {dayItems.map((it) => (
                    <li key={it.key}>
                      <Link href={it.href} className={`block rounded-md border-l-4 px-2 py-1.5 text-xs hover:opacity-80 ${kindStyle[it.type]}`}>
                        <span className="font-semibold">{it.start && isoDateInEcuador(it.start) === d ? formatTime(it.start) : it.type === "tarea" || it.type === "evento" ? "Continúa" : it.type === "entrega" ? "Entrega" : "Límite"}</span>{" "}
                        <span className={it.done ? "line-through" : ""}>{it.title}</span>
                        <span className="block text-[11px] text-ink-muted">
                          {it.subtitle}{it.people.length ? ` · ${it.people.map((p) => names.get(p)).filter(Boolean).join(", ")}` : ""}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-ink-muted">—</p>}
            </section>
          );
        })}
      </div>

      <p className="mt-4 flex flex-wrap gap-3 text-xs text-ink-muted">
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-brand-blue" />Tareas</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-brand-cyan" />Eventos ({eventKinds.list.slice(0, 3).map((k) => k.label.toLowerCase()).join(", ")}…)</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-danger" />Entregas de proyectos</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />Fechas límite sin horario</span>
      </p>
    </>
  );
}
