import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { defaultStyle, rowsToLayout } from "@/lib/studio/serialize";
import { cleanSurroundings } from "@/lib/studio/surroundings";
import type { ColorImage, Layout, SpaceStyle } from "@/lib/studio/types";

export type SpaceData = {
  id: string;
  name: string;
  roomType: string;
  notes: string | null;
  updatedAt: string;
  archivedAt: string | null;
  style: SpaceStyle;
  layout: Layout;
  client: { id: string; full_name: string; city: string | null } | null;
  project: { id: string; code: string; name: string } | null;
  lead: { id: string; title: string } | null;
};

/** Carga un diseño completo (respeta los permisos de la base de datos). */
export async function loadSpace(id: string): Promise<SpaceData | null> {
  const supabase = await createSupabaseServerClient();
  const [{ data: s }, images] = await Promise.all([
    supabase
      .from("studio_spaces")
      .select("id, name, room_type, notes, updated_at, archived_at, wall_color, floor_color, logo_data, surroundings, clients(id, full_name, city), projects(id, code, name), leads(id, title)")
      .eq("id", id)
      .maybeSingle(),
    loadColorImages(),
  ]);
  if (!s) return null;
  const { data: walls } = await supabase.from("studio_walls").select("*").eq("space_id", id).order("sort");
  const wallIds = (walls ?? []).map((w) => w.id as string);
  const [{ data: obstacles }, { data: modules }] = wallIds.length
    ? await Promise.all([
        supabase.from("studio_obstacles").select("*").in("wall_id", wallIds),
        supabase.from("studio_modules").select("*").in("wall_id", wallIds),
      ])
    : [{ data: [] }, { data: [] }];
  const row = s as unknown as {
    id: string; name: string; room_type: string; notes: string | null; updated_at: string; archived_at: string | null;
    wall_color: string | null; floor_color: string | null; logo_data: string | null; surroundings: unknown;
    clients: SpaceData["client"]; projects: SpaceData["project"]; leads: SpaceData["lead"];
  };
  return {
    id: row.id,
    name: row.name,
    roomType: row.room_type,
    notes: row.notes,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
    style: { wallColor: row.wall_color ?? defaultStyle.wallColor, floorColor: row.floor_color ?? defaultStyle.floorColor, logo: row.logo_data ?? null, ceilingColor: cleanSurroundings(row.surroundings, []).ceiling, images },
    layout: rowsToLayout(walls ?? [], obstacles ?? [], modules ?? [], row.surroundings),
    client: row.clients,
    project: row.projects,
    lead: row.leads,
  };
}

/** Fotos de planchas (la imagen se descarga aparte, por su dirección). */
export async function loadColorImages(): Promise<ColorImage[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("studio_color_images")
    .select("id, color, name, width_mm, height_mm, archived_at")
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id as string, color: r.color as string, name: r.name as string, url: `/app/modular-studio/colores/${r.id}`,
    width: r.width_mm as number, height: r.height_mm as number, archived: r.archived_at !== null,
  }));
}

export type StudioNote = {
  id: string;
  body: string | null;
  image: string | null;
  doneAt: string | null;
  createdAt: string;
  author: string | null;
};

/** Pedidos y fotos del diseño (los más antiguos primero, como un chat). */
export async function loadNotes(spaceId: string): Promise<StudioNote[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("studio_notes")
    .select("id, body, image_data, done_at, created_at, profiles(full_name)")
    .eq("space_id", spaceId)
    .order("created_at");
  return ((data ?? []) as unknown as {
    id: string; body: string | null; image_data: string | null; done_at: string | null; created_at: string;
    profiles: { full_name: string | null } | null;
  }[]).map((n) => ({
    id: n.id, body: n.body, image: n.image_data, doneAt: n.done_at, createdAt: n.created_at, author: n.profiles?.full_name ?? null,
  }));
}
