"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { priorities, projectStatuses, projectWorkflows } from "@/config/domain";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDateInput } from "@/lib/dates";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, uuidOrNull, uuids, type FormState } from "@/lib/forms";

function readProject(form: FormData) {
  const start_date = parseDateInput(text(form, "start_date", 10));
  const planned_delivery = parseDateInput(text(form, "planned_delivery", 10));
  const delivery_confirmed = form.get("delivery_confirmed") === "on";
  if (start_date && planned_delivery && planned_delivery < start_date) {
    throw new FormError("La entrega planificada no puede ser antes del inicio.");
  }
  if (delivery_confirmed && !planned_delivery) {
    throw new FormError("Para confirmar la fecha al cliente primero pon la fecha de entrega.");
  }
  return {
    name: requiredText(form, "name", "Nombre del proyecto", 200),
    furniture_type: text(form, "furniture_type", 100),
    location: text(form, "location", 300),
    description: text(form, "description", 5000),
    priority: oneOf(form, "priority", priorities.values, "media"),
    workflow: oneOf(form, "workflow", projectWorkflows.values, "estandar"),
    start_date,
    planned_delivery,
    delivery_confirmed,
    actual_delivery: parseDateInput(text(form, "actual_delivery", 10)),
    notes: text(form, "notes", 5000),
  };
}

async function saveMembers(projectId: string, members: string[]) {
  const supabase = await createSupabaseServerClient();
  const { data: current } = await supabase.from("project_members").select("profile_id").eq("project_id", projectId);
  const have = new Set((current ?? []).map((m) => m.profile_id as string));
  const toAdd = members.filter((m) => !have.has(m));
  const toRemove = [...have].filter((m) => !members.includes(m));
  if (toAdd.length) {
    const { error } = await supabase.from("project_members").insert(toAdd.map((profile_id) => ({ project_id: projectId, profile_id })));
    if (error) throw new FormError(dbErrorMessage(error));
  }
  if (toRemove.length) {
    const { error } = await supabase.from("project_members").delete().eq("project_id", projectId).in("profile_id", toRemove);
    if (error) throw new FormError(dbErrorMessage(error));
  }
}

export async function createProject(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const client_id = uuidOrNull(form, "client_id");
    if (!client_id) throw new FormError("Elige el cliente del proyecto.");
    const values = { ...readProject(form), client_id, status: oneOf(form, "status", projectStatuses.values, "diseno") };
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("projects").insert(values).select("id").single();
    if (error) throw new FormError(dbErrorMessage(error));
    id = data.id;
    await saveMembers(id, uuids(form, "members"));
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/proyectos/${id}`);
}

export async function updateProject(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Proyecto no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("projects").update(readProject(form)).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
    await saveMembers(id, uuids(form, "members"));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function updateProjectStatus(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Proyecto no válido.");
    const status = oneOf(form, "status", projectStatuses.values);
    const values: Record<string, unknown> = { status };
    // Al marcar "Entregado" se guarda la fecha real si aún no existe.
    if (status === "entregado" && form.get("set_actual_delivery") === "on") {
      values.actual_delivery = new Date().toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" });
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("projects").update(values).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Estado actualizado." };
}

export async function setProjectArchived(id: string, archived: boolean) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("projects").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  refresh();
}
