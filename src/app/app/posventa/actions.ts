"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { caseKinds, caseStatuses } from "@/config/growth";
import { priorities } from "@/config/domain";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, type FormState } from "@/lib/forms";

export async function createCase(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const project = String(form.get("project_id") ?? "");
    if (!isUuid(project)) throw new FormError("Elige el proyecto.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("after_sales_cases").insert({
      project_id: project,
      kind: oneOf(form, "kind", caseKinds.values, "reclamo"),
      title: requiredText(form, "title", "Qué pasó", 200),
      description: text(form, "description", 5000),
      priority: oneOf(form, "priority", priorities.values, "media"),
    }).select("id").single();
    if (error) throw new FormError(dbErrorMessage(error));
    id = data.id as string;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/posventa/${id}`);
}

export async function updateCaseStatus(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Caso no válido.");
    const status = oneOf(form, "status", caseStatuses.values, "abierto");
    const resolution = text(form, "resolution", 3000);
    if ((status === "resuelto" || status === "cerrado") && !resolution) {
      throw new FormError("Escribe qué se hizo para resolverlo.");
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("after_sales_cases").update({ status, resolution }).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Guardado." };
}

/** Crea la tarea de reparación (tipo Posventa) y la liga al caso. */
export async function createRepairTask(id: string) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  const { data: c } = await supabase.from("after_sales_cases").select("project_id, title, description, priority, task_id, number").eq("id", id).maybeSingle();
  if (!c) return;
  if (c.task_id) redirect(`/app/tareas/${c.task_id}`);
  const { data: t, error } = await supabase.from("tasks").insert({
    project_id: c.project_id,
    kind: "posventa",
    title: `Posventa n.º ${c.number}: ${c.title}`.slice(0, 200),
    description: c.description,
    priority: c.priority,
  }).select("id").single();
  if (error || !t) throw new Error(dbErrorMessage(error));
  await supabase.from("after_sales_cases").update({ task_id: t.id, status: "en_proceso" }).eq("id", id);
  redirect(`/app/tareas/${t.id}`);
}

export async function completeFollowup(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Seguimiento no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("after_sales_followups")
      .update({ done_at: new Date().toISOString(), result: text(form, "result", 2000) }).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Hecho." };
}
