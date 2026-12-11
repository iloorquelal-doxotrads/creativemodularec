"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { workOrderSteps } from "@/config/operations";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDateInput } from "@/lib/dates";
import { dbErrorMessage, FormError, isUuid, requiredText, text, toFormState, uuidOrNull, uuids, type FormState } from "@/lib/forms";

function readSpecs(form: FormData) {
  return {
    title: requiredText(form, "title", "Qué se fabrica", 200),
    specs: text(form, "specs", 5000),
    board: text(form, "board", 200),
    edge: text(form, "edge", 200),
    hardware: text(form, "hardware", 500),
    studio_space_id: uuidOrNull(form, "studio_space_id"),
    due_date: parseDateInput(text(form, "due_date", 10)),
    notes: text(form, "notes", 2000),
  };
}

export async function createWorkOrder(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const project = uuidOrNull(form, "project_id");
    if (!project) throw new FormError("Elige el proyecto.");
    const v = readSpecs(form);
    const steps = workOrderSteps
      .filter((s) => form.get(`step_${s.kind}`) === "1")
      .map((s) => ({
        kind: s.kind,
        title: text(form, `title_${s.kind}`, 120) ?? s.title,
        due_date: parseDateInput(text(form, `date_${s.kind}`, 10)) ?? "",
        assignees: uuids(form, `people_${s.kind}`),
      }));
    if (!steps.length) throw new FormError("Marca al menos un paso.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("create_work_order", {
      p_project: project, p_title: v.title, p_specs: v.specs, p_board: v.board, p_edge: v.edge, p_hardware: v.hardware,
      p_studio_space: v.studio_space_id, p_due: v.due_date, p_notes: v.notes, p_steps: steps,
    });
    if (error) throw new FormError(dbErrorMessage(error));
    id = data as string;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/ordenes-de-trabajo/${id}`);
}

export async function updateWorkOrder(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Orden no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("work_orders").update(readSpecs(form)).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function cancelWorkOrder(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Orden no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("work_orders")
      .update({ status: "cancelada", cancelled_reason: requiredText(form, "reason", "Motivo", 500) }).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Orden cancelada. Sus pasos abiertos también." };
}
