import "server-only";

import { openTaskStatuses } from "@/config/domain";
import { getTeam, nameMap } from "@/lib/data";
import { addDays, startOfEcuadorDay } from "@/lib/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AgendaData } from "./agenda";

type P = { name: string } | null;

export async function loadAgenda(userId: string, today: string): Promise<AgendaData> {
  const supabase = await createSupabaseServerClient();
  const [tasks, events, leads, projects, team] = await Promise.all([
    supabase.from("tasks").select("title, status, due_date, starts_at, blocked_reason, projects(name), task_assignees(profile_id)").in("status", [...openTaskStatuses]).limit(300),
    supabase.from("calendar_events").select("title, starts_at, location, projects(name)")
      .gte("starts_at", startOfEcuadorDay(today).toISOString()).lt("starts_at", startOfEcuadorDay(addDays(today, 60)).toISOString()).order("starts_at").limit(100),
    supabase.from("leads").select("title, stage, next_action, next_action_at, clients(full_name)").is("archived_at", null).not("stage", "in", "(ganado,perdido)").limit(200),
    supabase.from("projects").select("name, status, planned_delivery, clients(full_name)").is("archived_at", null).not("status", "in", "(entregado,posventa,cerrado,cancelado)").limit(100),
    getTeam(),
  ]);
  if (tasks.error || events.error || leads.error || projects.error) throw new Error("agenda");
  const names = nameMap(team);
  const first = (id: string) => names.get(id)?.split(" ")[0] ?? "alguien";
  return {
    tasks: ((tasks.data ?? []) as unknown as { title: string; status: string; due_date: string | null; starts_at: string | null; blocked_reason: string | null; projects: P; task_assignees: { profile_id: string }[] }[])
      .map((t) => ({
        title: t.title, status: t.status, due_date: t.due_date, starts_at: t.starts_at, blocked_reason: t.blocked_reason, project: t.projects?.name ?? null,
        people: t.task_assignees.map((a) => first(a.profile_id)), mine: t.task_assignees.some((a) => a.profile_id === userId),
      })),
    events: ((events.data ?? []) as unknown as { title: string; starts_at: string; location: string | null; projects: P }[]).map((e) => ({ title: e.title, starts_at: e.starts_at, location: e.location, project: e.projects?.name ?? null })),
    leads: ((leads.data ?? []) as unknown as { title: string; stage: string; next_action: string | null; next_action_at: string | null; clients: { full_name: string } | null }[])
      .map((l) => ({ client: l.clients?.full_name ?? "sin nombre", title: l.title, stage: l.stage, next_action: l.next_action, next_action_at: l.next_action_at })),
    projects: ((projects.data ?? []) as unknown as { name: string; status: string; planned_delivery: string | null; clients: { full_name: string } | null }[])
      .map((p) => ({ name: p.name, client: p.clients?.full_name ?? null, status: p.status, planned_delivery: p.planned_delivery })),
  };
}
