import "server-only";

import type { ReportKind } from "@/config/reports";
import type { ProjectHint } from "./classify";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ReportRow = {
  id: string; number: number; profile_id: string; kind: ReportKind; body: string | null; audio_paths: string[]; photo_paths: string[];
  project_id: string | null; status: "nuevo" | "revisado" | "descartado"; created_at: string;
  filed: { label: string; href: string }[] | null;
};
const columns = "id, number, profile_id, kind, body, audio_paths, photo_paths, project_id, status, created_at, filed";

export async function getReports(filter: { reviewed: boolean }): Promise<ReportRow[]> {
  const supabase = await createSupabaseServerClient();
  const q = supabase.from("field_reports").select(columns);
  const { data } = await (filter.reviewed
    ? q.neq("status", "nuevo").order("created_at", { ascending: false }).limit(40)
    : q.eq("status", "nuevo").order("created_at").limit(100));
  return (data ?? []) as ReportRow[];
}

export async function getMyReportsSince(profileId: string, since: Date): Promise<ReportRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("field_reports").select(columns).eq("profile_id", profileId)
    .gte("created_at", since.toISOString()).order("created_at", { ascending: false }).limit(20);
  return (data ?? []) as ReportRow[];
}

export async function countNewReports(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase.from("field_reports").select("id", { count: "exact", head: true }).eq("status", "nuevo");
  return count ?? 0;
}

/** Enlaces temporales (1 hora, si no se pide otra cosa) para oír y ver los archivos. */
export async function signPaths(bucket: "audios" | "fotos", paths: string[], seconds = 3600): Promise<Map<string, string>> {
  if (!paths.length) return new Map();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage.from(bucket).createSignedUrls(paths, seconds);
  return new Map((data ?? []).filter((s) => s.path && s.signedUrl).map((s) => [s.path!, s.signedUrl!]));
}

export async function signReportFiles(reports: ReportRow[]) {
  const [audios, photos] = await Promise.all([
    signPaths("audios", reports.flatMap((r) => r.audio_paths)),
    signPaths("fotos", reports.flatMap((r) => r.photo_paths)),
  ]);
  return { audios, photos };
}

/** Registros de un proyecto (sin los descartados). */
export async function getProjectReports(projectId: string): Promise<ReportRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("field_reports").select(columns).eq("project_id", projectId)
    .neq("status", "descartado").order("created_at", { ascending: false }).limit(30);
  return (data ?? []) as ReportRow[];
}

/** Proyectos en curso, para reconocer cuál se menciona. */
export async function getProjectHints(): Promise<ProjectHint[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("projects").select("id, name, clients(full_name)")
    .is("archived_at", null).not("status", "in", "(cerrado,cancelado)").limit(300);
  return ((data ?? []) as unknown as { id: string; name: string; clients: { full_name: string } | null }[])
    .map((p) => ({ id: p.id, name: p.name, client: p.clients?.full_name ?? null }));
}
