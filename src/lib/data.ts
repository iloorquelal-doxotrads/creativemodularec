import "server-only";

import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type TeamMember = { id: string; full_name: string; role: string | null; is_active: boolean; email: string | null; phone: string | null };

/** Personas del equipo con rol (para asignar tareas y mostrar nombres). */
export const getTeam = cache(async (): Promise<TeamMember[]> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active, email, phone")
    .order("full_name");
  return (data ?? []) as TeamMember[];
});

export async function getAssignableTeam(): Promise<TeamMember[]> {
  return (await getTeam()).filter((m) => m.role && m.is_active);
}

export function nameMap(team: TeamMember[]): Map<string, string> {
  return new Map(team.map((m) => [m.id, m.full_name]));
}

export type ClientOption = { id: string; full_name: string; number: number };

export async function getClientOptions(): Promise<ClientOption[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("clients")
    .select("id, full_name, number")
    .is("archived_at", null)
    .order("full_name")
    .limit(1000);
  return (data ?? []) as ClientOption[];
}

export type ProjectOption = { id: string; code: string; name: string; status: string };

export async function getOpenProjectOptions(): Promise<ProjectOption[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("projects")
    .select("id, code, name, status")
    .is("archived_at", null)
    .not("status", "in", "(cerrado,cancelado)")
    .order("code", { ascending: false })
    .limit(500);
  return (data ?? []) as ProjectOption[];
}
