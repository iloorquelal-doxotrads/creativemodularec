import "server-only";

import { displayCode } from "@/config/domain";
import { getAssignableTeam, getOpenProjectOptions } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Opciones para el formulario de tareas (solo dueña). */
export async function taskFormOptions() {
  const supabase = await createSupabaseServerClient();
  const [projects, team, { data: open }] = await Promise.all([
    getOpenProjectOptions(),
    getAssignableTeam(),
    supabase.from("tasks").select("id, number, title, projects(code)").in("status", ["pendiente", "lista", "en_progreso", "bloqueada", "en_revision"]).order("number", { ascending: false }).limit(150),
  ]);
  return {
    projects: projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
    team: team.map((m) => ({ value: m.id, label: m.full_name })),
    openTasks: ((open ?? []) as unknown as { id: string; number: number; title: string; projects: { code: string } | null }[]).map((t) => ({
      value: t.id,
      label: `${displayCode.task(t.number)} · ${t.title}${t.projects ? ` (${t.projects.code})` : ""}`,
    })),
  };
}
