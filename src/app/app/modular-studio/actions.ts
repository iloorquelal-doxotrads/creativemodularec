"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";
import { layoutToPayload, LayoutError, sanitizeStyle } from "@/lib/studio/serialize";
import { remapSurroundings, toSurroundings } from "@/lib/studio/surroundings";
import { basePalette, builtInImages, COLOR_IMAGE_MAX_CHARS, freeColor } from "@/lib/studio/colorImages";
import { roomTypes, wallSides, type ColorImage, type Layout, type SpaceStyle, type WallSide } from "@/lib/studio/types";
import { parseCm } from "@/lib/studio/units";

function cmField(form: FormData, name: string, label: string, required: boolean, min = 10, max = 3000): number | null {
  const raw = text(form, name, 20);
  if (!raw) {
    if (required) throw new FormError(`Falta la medida: ${label}.`);
    return null;
  }
  const mm = parseCm(raw);
  if (mm === null || mm < min * 10 || mm > max * 10) throw new FormError(`${label}: escribe la medida en centímetros (por ejemplo 257,5).`);
  return mm;
}

/** Crea un diseño con las paredes elegidas y abre el editor. */
export async function createSpace(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const supabase = await createSupabaseServerClient();
    const name = requiredText(form, "name", "Nombre del diseño", 200);
    const room_type = oneOf(form, "room_type", roomTypes.map((r) => r.value), "otro");
    const lead_id = uuidOrNull(form, "lead_id");
    const project_id = uuidOrNull(form, "project_id");
    let client_id: string | null = null;
    if (project_id) {
      const { data } = await supabase.from("projects").select("client_id").eq("id", project_id).maybeSingle();
      if (!data) throw new FormError("No se encontró el proyecto.");
      client_id = data.client_id as string;
    }
    if (lead_id) {
      const { data } = await supabase.from("leads").select("client_id").eq("id", lead_id).maybeSingle();
      if (!data) throw new FormError("No se encontró el prospecto.");
      if (client_id && client_id !== data.client_id) throw new FormError("El prospecto y el proyecto son de clientes distintos.");
      client_id = data.client_id as string;
    }

    const width = cmField(form, "width", "Ancho", true)!;
    const depth = cmField(form, "depth", "Profundidad del espacio", false);
    const height = cmField(form, "height", "Alto (piso a techo)", true, 50, 1000)!;
    const sides = form.getAll("sides").filter((v): v is WallSide => wallSides.some((s) => s.value === v));
    if (!sides.length) throw new FormError("Elige al menos una pared donde irán muebles.");
    if (!depth && sides.some((s) => s === "izquierda" || s === "derecha")) {
      throw new FormError("Para usar las paredes de los lados, escribe la profundidad del espacio.");
    }

    const { data, error } = await supabase
      .from("studio_spaces")
      .insert({ name, room_type, lead_id, project_id, client_id, notes: text(form, "notes", 5000) })
      .select("id")
      .single();
    if (error) throw new FormError(dbErrorMessage(error));
    id = data.id as string;

    const order: WallSide[] = ["fondo", "izquierda", "derecha", "frente"];
    const walls = order.filter((s) => sides.includes(s)).map((side) => ({
      id: crypto.randomUUID(),
      label: wallSides.find((s) => s.value === side)!.label,
      side,
      width: side === "fondo" || side === "frente" ? width : depth!,
      widthTop: null, widthBottom: null, height, heightRight: null, depth: null, floorUnevenness: null, notes: null,
    }));
    const payload = layoutToPayload({ walls, obstacles: [], modules: [] });
    const { error: e2 } = await supabase.rpc("save_studio_layout", { p_space: id, p_layout: payload });
    if (e2) throw new FormError(dbErrorMessage(e2));
  } catch (e) {
    if (e instanceof LayoutError) return { error: e.message };
    return toFormState(e);
  }
  redirect(`/app/modular-studio/${id}`);
}

export type SaveResult = { ok: boolean; error?: string; savedAt?: string };

/** Guarda todo el diseño (paredes, obstáculos, módulos, colores y nombre). */
export async function saveSpace(id: string, input: { name: string; layout: Layout; style: SpaceStyle; notes: string | null }): Promise<SaveResult> {
  try {
    await requireOwner();
    if (!isUuid(id)) return { ok: false, error: "Diseño no válido." };
    const name = (input.name ?? "").trim().slice(0, 200);
    if (name.length < 2) return { ok: false, error: "Ponle un nombre al diseño." };
    const payload = layoutToPayload(input.layout);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("save_studio_layout", { p_space: id, p_layout: payload });
    if (error) return { ok: false, error: dbErrorMessage(error) };
    const notes = typeof input.notes === "string" ? input.notes.trim().slice(0, 5000) || null : null;
    const { error: e2 } = await supabase.from("studio_spaces").update({
      name, notes, ...sanitizeStyle(input.style), surroundings: toSurroundings(input.layout, input.style?.ceilingColor),
    }).eq("id", id);
    if (e2) return { ok: false, error: dbErrorMessage(e2) };
    return { ok: true, savedAt: new Date().toISOString() };
  } catch (e) {
    if (e instanceof LayoutError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Copia un diseño (para probar otra opción sin perder la primera). */
export async function duplicateSpace(id: string) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  const { data: s } = await supabase.from("studio_spaces").select("*").eq("id", id).maybeSingle();
  if (!s) return;
  const [{ data: walls }, { data: obstacles }, { data: modules }] = await Promise.all([
    supabase.from("studio_walls").select("*").eq("space_id", id).order("sort"),
    supabase.from("studio_obstacles").select("*, studio_walls!inner(space_id)").eq("studio_walls.space_id", id),
    supabase.from("studio_modules").select("*, studio_walls!inner(space_id)").eq("studio_walls.space_id", id),
  ]);
  const { data: copy, error } = await supabase
    .from("studio_spaces")
    .insert({
      name: `${String(s.name).slice(0, 180)} (opción 2)`, room_type: s.room_type, client_id: s.client_id, project_id: s.project_id,
      lead_id: s.lead_id, wall_color: s.wall_color, floor_color: s.floor_color, logo_data: s.logo_data ?? null, notes: s.notes,
    })
    .select("id")
    .single();
  if (error || !copy) return;
  const wallMap = new Map((walls ?? []).map((w) => [w.id as string, crypto.randomUUID()]));
  const p_layout = {
    walls: (walls ?? []).map((w) => ({ ...w, id: wallMap.get(w.id) })),
    obstacles: (obstacles ?? []).map((o) => ({ ...o, id: crypto.randomUUID(), wall_id: wallMap.get(o.wall_id) })),
    modules: (modules ?? []).map((m) => ({ ...m, id: crypto.randomUUID(), wall_id: wallMap.get(m.wall_id) })),
  };
  await supabase.rpc("save_studio_layout", { p_space: copy.id, p_layout });
  const surroundings = remapSurroundings(s.surroundings, wallMap, () => crypto.randomUUID());
  await supabase.from("studio_spaces").update({ surroundings }).eq("id", copy.id);
  redirect(`/app/modular-studio/${copy.id}`);
}

export async function setSpaceArchived(id: string, archived: boolean) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("studio_spaces").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  refresh();
  if (archived) redirect("/app/modular-studio");
}

const NOTE_IMAGE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

/** Agrega un pedido (texto y/o foto) al diseño. */
export async function addStudioNote(spaceId: string, input: { body?: string | null; image?: string | null }) {
  await requireOwner();
  if (!isUuid(spaceId)) return { ok: false as const, error: "Diseño no válido." };
  const body = typeof input.body === "string" ? input.body.trim().slice(0, 4000) || null : null;
  const image = typeof input.image === "string" && input.image.length <= 700_000 && NOTE_IMAGE.test(input.image) ? input.image : null;
  if (input.image && !image) return { ok: false as const, error: "La imagen no es válida o es muy pesada." };
  if (!body && !image) return { ok: false as const, error: "Escribe el pedido o adjunta una imagen." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("studio_notes")
    .insert({ space_id: spaceId, body, image_data: image })
    .select("id, created_at")
    .single();
  if (error || !data) return { ok: false as const, error: error ? dbErrorMessage(error) : "No se pudo guardar." };
  return { ok: true as const, id: data.id as string, createdAt: data.created_at as string };
}

/** Marca un pedido como hecho (o lo vuelve a abrir). */
export async function setStudioNoteDone(id: string, done: boolean) {
  await requireOwner();
  if (!isUuid(id)) return { ok: false as const, error: "Pedido no válido." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("studio_notes").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id);
  return error ? { ok: false as const, error: dbErrorMessage(error) } : { ok: true as const };
}

/** Borra un pedido escrito por error. */
export async function deleteStudioNote(id: string) {
  await requireOwner();
  if (!isUuid(id)) return { ok: false as const, error: "Pedido no válido." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("studio_notes").delete().eq("id", id);
  return error ? { ok: false as const, error: dbErrorMessage(error) } : { ok: true as const };
}

const COLOR_IMAGE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

/** Guarda la foto de una plancha para usarla como color en cualquier diseño. */
export async function addColorImage(input: { name: string; image: string; color: string; width: number; height: number }) {
  await requireOwner();
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 100) : "";
  if (name.length < 2) return { ok: false as const, error: "Escribe el nombre del color." };
  if (typeof input.image !== "string" || input.image.length > COLOR_IMAGE_MAX_CHARS || !COLOR_IMAGE.test(input.image)) {
    return { ok: false as const, error: "La imagen no es válida o es muy pesada." };
  }
  const width = Math.round(Number(input.width)), height = Math.round(Number(input.height));
  if (![width, height].every((v) => v >= 50 && v <= 10000)) return { ok: false as const, error: "Revisa la medida: debe estar entre 5 cm y 10 m." };
  if (typeof input.color !== "string" || !/^#[0-9a-f]{6}$/i.test(input.color)) return { ok: false as const, error: "No se pudo leer el color de la foto." };
  const supabase = await createSupabaseServerClient();
  // El color identifica a la foto: no puede ser igual al de otra foto ni a un color ya usado en un mueble.
  const [{ data: imgs }, { data: mods }] = await Promise.all([
    supabase.from("studio_color_images").select("color"),
    supabase.from("studio_modules").select("color, front_color, top_color").limit(5000),
  ]);
  const color = freeColor(input.color, [
    ...basePalette, ...builtInImages.map((i) => i.color), ...(imgs ?? []).map((i) => i.color as string),
    ...(mods ?? []).flatMap((m) => [m.color, m.front_color, m.top_color].filter((c): c is string => Boolean(c))),
  ]);
  const { data, error } = await supabase
    .from("studio_color_images")
    .insert({ name, color, image_data: input.image, width_mm: width, height_mm: height })
    .select("id")
    .single();
  if (error || !data) return { ok: false as const, error: error ? dbErrorMessage(error) : "No se pudo guardar." };
  const image: ColorImage = { id: data.id as string, color, name, url: `/app/modular-studio/colores/${data.id}`, width, height };
  return { ok: true as const, image };
}

/** Quita la foto de la lista (los diseños que ya la usan la siguen mostrando). */
export async function archiveColorImage(id: string) {
  await requireOwner();
  if (!isUuid(id)) return { ok: false as const, error: "Color no válido." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("studio_color_images").update({ archived_at: new Date().toISOString() }).eq("id", id);
  return error ? { ok: false as const, error: dbErrorMessage(error) } : { ok: true as const };
}
