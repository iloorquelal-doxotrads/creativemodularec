"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { roomTypes } from "@/lib/studio/types";
import { layoutToPayload, LayoutError } from "@/lib/studio/serialize";
import { requireOwner } from "@/lib/auth";
import { fromDateTimeInput } from "@/lib/dates";
import { dbErrorMessage, FormError, isUuid, requiredText, toFormState, uuidOrNull, type FormState } from "@/lib/forms";
import { transcribe } from "@/lib/reports/transcribe";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isVisitAudioPath, readVisitData, visitLayout, visitSummary, type VisitData } from "@/lib/visits/data";
import { insertClient } from "../clientes/actions";

/** Abre la visita pendiente del prospecto o crea una nueva. */
async function openVisit(leadId: string): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const find = async () => (await supabase.from("visits").select("id").eq("lead_id", leadId).eq("status", "abierta").maybeSingle()).data?.id as string | undefined;
  const open = await find();
  if (open) return open;
  const { data, error } = await supabase.from("visits").insert({ lead_id: leadId }).select("id").single();
  if (!error) return data.id as string;
  // Doble toque: la otra llamada la creó primero.
  const other = error.code === "23505" ? await find() : undefined;
  if (other) return other;
  throw new FormError(dbErrorMessage(error));
}

export async function startVisit(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    let leadId = uuidOrNull(form, "lead_id");
    if (!leadId) {
      const title = requiredText(form, "title", "Qué quiere hacer", 200);
      if (title.length < 2) throw new FormError("Escribe qué quiere hacer el cliente.");
      requiredText(form, "full_name", "Nombre del cliente", 200);
      const client_id = await insertClient(form);
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.from("leads").insert({
        client_id, title, stage: "cita_medicion", next_action: "Terminar la visita", next_action_at: new Date().toISOString(),
      }).select("id").single();
      if (error) throw new FormError(dbErrorMessage(error));
      leadId = data.id as string;
    }
    id = await openVisit(leadId);
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/visitas/${id}`);
}

export type SaveVisitResult =
  | { ok: true; version: number }
  | { ok: false; reason: "changed"; version: number; data: VisitData }
  | { ok: false; reason: "closed" | "error" };

/** Guarda la visita. `version` evita pisar lo que se guardó desde otro teléfono. */
export async function saveVisit(id: string, version: number, input: unknown): Promise<SaveVisitResult> {
  await requireOwner();
  if (!isUuid(id) || !Number.isInteger(version)) return { ok: false, reason: "error" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("visits")
    .update({ data: readVisitData(input, id), version: version + 1 })
    .eq("id", id).eq("version", version).eq("status", "abierta").select("version");
  if (error) return { ok: false, reason: "error" };
  if (data.length) return { ok: true, version: data[0].version as number };
  const { data: now } = await supabase.from("visits").select("version, status, data").eq("id", id).maybeSingle();
  if (!now) return { ok: false, reason: "error" };
  if (now.status !== "abierta") return { ok: false, reason: "closed" };
  return { ok: false, reason: "changed", version: now.version as number, data: readVisitData(now.data, id) };
}

/** Pasa a texto un audio de la visita. null = no se pudo (el audio sigue guardado). */
export async function transcribeVisitAudio(path: string): Promise<string | null> {
  await requireOwner();
  if (!isVisitAudioPath(path)) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage.from("audios").download(path);
  return data ? transcribe(await data.arrayBuffer()) : null;
}

export async function finishVisit(id: string, version: number, input: { nextAction: string; nextAt: string }): Promise<{ error?: string }> {
  await requireOwner();
  const nextAction = typeof input?.nextAction === "string" ? input.nextAction.trim().slice(0, 300) : "";
  const nextAt = fromDateTimeInput(typeof input?.nextAt === "string" ? input.nextAt : null);
  if (!isUuid(id)) return { error: "Visita no válida." };
  if (!nextAction || !nextAt) return { error: "Escribe qué sigue y para cuándo." };
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase.from("visits").select("data, leads(title)").eq("id", id).maybeSingle();
  if (!row) return { error: "No se encontró la visita." };
  const visit = readVisitData(row.data, id);
  const title = (row.leads as unknown as { title: string } | null)?.title;
  try {
    const layout = visitLayout(visit);
    const { error } = await supabase.rpc("finish_visit", {
      p_visit: id, p_version: version,
      p_summary: visitSummary(visit).slice(0, 4900) || "Visita sin notas escritas.",
      p_next_action: nextAction, p_next_action_at: nextAt,
      p_name: title ?? "Visita", p_room_type: roomTypes.find((r) => r.value === visit.roomType)?.value ?? null,
      p_layout: layout.walls.length ? layoutToPayload(layout) : { walls: [] },
    });
    if (error) return { error: dbErrorMessage(error) };
  } catch (e) {
    if (e instanceof LayoutError) return { error: e.message };
    throw e;
  }
  refresh();
  return {};
}
