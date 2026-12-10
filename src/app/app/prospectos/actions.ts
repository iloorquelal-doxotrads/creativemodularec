"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { leadActivityKinds, leadSources, leadStages } from "@/config/domain";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fromDateTimeInput, parseDateInput } from "@/lib/dates";
import {
  dbErrorMessage, FormError, isUuid, numberOrNull, oneOf, requiredText, text, toFormState, uuidOrNull, type FormState,
} from "@/lib/forms";
import { insertClient } from "../clientes/actions";

function readNextAction(form: FormData, required: boolean) {
  const next_action = text(form, "next_action", 300);
  const next_action_at = fromDateTimeInput(text(form, "next_action_at", 20));
  if (required && (!next_action || !next_action_at)) {
    throw new FormError("Todo prospecto activo necesita una próxima acción y su fecha (por ejemplo: “Llamar para agendar medición”).");
  }
  return { next_action, next_action_at };
}

export async function createLead(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    let clientId = uuidOrNull(form, "client_id");
    const values = {
      title: requiredText(form, "title", "Qué necesita el cliente", 200),
      service_category: text(form, "service_category", 100),
      source: oneOf(form, "lead_source", leadSources.values, "otro"),
      estimated_value: numberOrNull(form, "estimated_value", "Valor estimado", { max: 10_000_000 }),
      notes: text(form, "lead_notes", 5000),
      ...readNextAction(form, true),
    };
    if (!clientId) {
      if (!text(form, "full_name")) throw new FormError("Elige un cliente existente o escribe los datos del cliente nuevo.");
      clientId = await insertClient(form);
    }
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("leads").insert({ ...values, client_id: clientId }).select("id").single();
    if (error) throw new FormError(dbErrorMessage(error));
    id = data.id;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/prospectos/${id}`);
}

export async function updateLeadStage(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Prospecto no válido.");
    const stage = oneOf(form, "stage", leadStages.values);
    const closed = stage === "ganado" || stage === "perdido";
    const values: Record<string, unknown> = { stage, ...readNextAction(form, !closed) };
    if (stage === "perdido") values.lost_reason = requiredText(form, "lost_reason", "Motivo por el que se perdió", 1000);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("leads").update(values).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Seguimiento actualizado." };
}

export async function updateLeadDetails(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Prospecto no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("leads").update({
      title: requiredText(form, "title", "Título", 200),
      service_category: text(form, "service_category", 100),
      source: oneOf(form, "lead_source", leadSources.values, "otro"),
      estimated_value: numberOrNull(form, "estimated_value", "Valor estimado", { max: 10_000_000 }),
      notes: text(form, "lead_notes", 5000),
    }).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function addLeadActivity(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    const user = await requireOwner();
    if (!isUuid(id)) throw new FormError("Prospecto no válido.");
    const kind = oneOf(form, "kind", leadActivityKinds.values.filter((k) => k !== "etapa" && k !== "sistema"), "nota");
    const body = requiredText(form, "body", "Detalle", 5000);
    const occurred_at = fromDateTimeInput(text(form, "occurred_at", 20)) ?? new Date().toISOString();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("lead_activities").insert({ lead_id: id, kind, body, occurred_at, created_by: user.id });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Registrado." };
}

export async function convertLead(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  let projectId: string;
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Prospecto no válido.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("convert_lead_to_project", {
      p_lead_id: id,
      p_name: requiredText(form, "name", "Nombre del proyecto", 200),
      p_planned_delivery: parseDateInput(text(form, "planned_delivery", 10)),
    });
    if (error) throw new FormError(dbErrorMessage(error));
    projectId = data as string;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/proyectos/${projectId}`);
}
