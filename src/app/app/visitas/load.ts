import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type VisitRow = {
  id: string; status: "abierta" | "terminada"; created_at: string; finished_at: string | null; space_id: string | null;
  leads: { id: string; title: string; clients: { full_name: string } | null } | null;
};

export async function getVisits(filter: { leadIds?: string[] } = {}): Promise<VisitRow[]> {
  if (filter.leadIds && !filter.leadIds.length) return [];
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("visits").select("id, status, created_at, finished_at, space_id, leads(id, title, clients(full_name))")
    .order("created_at", { ascending: false }).limit(100);
  if (filter.leadIds) q = q.in("lead_id", filter.leadIds);
  const { data } = await q;
  return (data ?? []) as unknown as VisitRow[];
}
