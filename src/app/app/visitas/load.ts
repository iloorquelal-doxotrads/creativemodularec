import "server-only";

import { signPaths } from "@/lib/reports/load";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MAX_OWN_PHOTOS, OWN_FOLDER, readOwnPhoto, type OwnPhoto } from "@/lib/visits/own-photos";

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

/** Fotos agregadas desde el celular, las más nuevas primero. El enlace dura 12 horas: una visita puede ser larga. */
export async function getOwnPhotos(): Promise<(OwnPhoto & { url: string })[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage.from("fotos").list(OWN_FOLDER, { limit: MAX_OWN_PHOTOS, sortBy: { column: "created_at", order: "desc" } });
  const photos = (data ?? []).map((f) => readOwnPhoto(f.name)).filter((p) => p !== null);
  const urls = await signPaths("fotos", photos.map((p) => p.path), 12 * 3600);
  return photos.flatMap((p) => { const url = urls.get(p.path); return url ? [{ ...p, url }] : []; });
}
