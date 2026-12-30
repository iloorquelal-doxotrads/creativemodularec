import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CaseRow = {
  id: string; number: number; project_id: string; client_id: string | null; kind: string; title: string;
  description: string | null; status: string; priority: string; reported_on: string; task_id: string | null;
  resolution: string | null; resolved_at: string | null; created_at: string;
  projects: { code: string; name: string } | null;
  clients: { full_name: string; whatsapp: string | null; phone: string | null } | null;
};

export type FollowupRow = {
  id: string; project_id: string; kind: string; title: string; due_on: string; done_at: string | null; result: string | null;
  projects: { code: string; name: string; clients: { full_name: string; whatsapp: string | null; phone: string | null } | null } | null;
};

export type ProjectPick = { id: string; code: string; name: string; status: string; client: string | null };

const caseSelect = "*, projects(code, name), clients(full_name, whatsapp, phone)";

export async function getCases(): Promise<CaseRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("after_sales_cases").select(caseSelect).order("created_at", { ascending: false }).limit(300);
  return (data ?? []) as CaseRow[];
}

export async function getCase(id: string): Promise<CaseRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("after_sales_cases").select(caseSelect).eq("id", id).maybeSingle();
  return (data as CaseRow | null) ?? null;
}

export async function getOpenFollowups(untilIso: string): Promise<FollowupRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("after_sales_followups")
    .select("*, projects(code, name, clients(full_name, whatsapp, phone))")
    .is("done_at", null).lte("due_on", untilIso).order("due_on").limit(200);
  return (data ?? []) as FollowupRow[];
}

/** Proyectos para elegir (los entregados primero). */
export async function getProjectPicks(): Promise<ProjectPick[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("projects").select("id, code, name, status, clients(full_name)")
    .is("archived_at", null).neq("status", "cancelado").order("code", { ascending: false }).limit(500);
  const rows = (data ?? []).map((p) => ({
    id: p.id as string, code: p.code as string, name: p.name as string, status: p.status as string,
    client: ((p.clients as unknown as { full_name: string } | null)?.full_name) ?? null,
  }));
  const done = new Set(["entregado", "posventa", "cerrado"]);
  return [...rows.filter((r) => done.has(r.status)), ...rows.filter((r) => !done.has(r.status))];
}
