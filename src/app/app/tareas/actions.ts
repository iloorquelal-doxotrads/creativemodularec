"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { priorities, taskCommentKinds, taskKinds, taskRecurrences, taskStatuses } from "@/config/domain";
import { requireOwner, requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fromDateTimeInput, parseDateInput } from "@/lib/dates";
import {
  dbErrorMessage, FormError, isUuid, numberOrNull, oneOf, requiredText, text, toFormState, uuidOrNull, uuids, type FormState,
} from "@/lib/forms";

function readTask(form: FormData) {
  const starts_at = fromDateTimeInput(text(form, "starts_at", 20));
  const ends_at = fromDateTimeInput(text(form, "ends_at", 20));
  if (!!starts_at !== !!ends_at) throw new FormError("Para ponerla en el calendario escribe el inicio y el fin (o deja los dos vacíos).");
  if (starts_at && ends_at && Date.parse(ends_at) <= Date.parse(starts_at)) throw new FormError("El fin debe ser después del inicio.");
  return {
    project_id: uuidOrNull(form, "project_id"),
    title: requiredText(form, "title", "Qué hay que hacer", 200),
    description: text(form, "description", 5000),
    kind: oneOf(form, "kind", taskKinds.values, "general"),
    priority: oneOf(form, "priority", priorities.values, "media"),
    starts_at,
    ends_at,
    due_date: parseDateInput(text(form, "due_date", 10)),
    estimated_hours: numberOrNull(form, "estimated_hours", "Horas estimadas", { max: 1000 }),
    recurrence: oneOf(form, "recurrence", taskRecurrences.values, "ninguna"),
  };
}

async function syncLinks(taskId: string, assignees: string[], dependsOn: string[]) {
  const supabase = await createSupabaseServerClient();
  const [{ data: curA }, { data: curD }] = await Promise.all([
    supabase.from("task_assignees").select("profile_id").eq("task_id", taskId),
    supabase.from("task_dependencies").select("depends_on_id").eq("task_id", taskId),
  ]);
  const haveA = new Set((curA ?? []).map((r) => r.profile_id as string));
  const haveD = new Set((curD ?? []).map((r) => r.depends_on_id as string));
  const deps = dependsOn.filter((d) => d !== taskId);

  const addA = assignees.filter((a) => !haveA.has(a));
  const delA = [...haveA].filter((a) => !assignees.includes(a));
  const addD = deps.filter((d) => !haveD.has(d));
  const delD = [...haveD].filter((d) => !deps.includes(d));

  if (delA.length) {
    const { error } = await supabase.from("task_assignees").delete().eq("task_id", taskId).in("profile_id", delA);
    if (error) throw new FormError(dbErrorMessage(error));
  }
  if (addA.length) {
    const { error } = await supabase.from("task_assignees").insert(addA.map((profile_id) => ({ task_id: taskId, profile_id })));
    if (error) throw new FormError(dbErrorMessage(error));
  }
  if (delD.length) {
    const { error } = await supabase.from("task_dependencies").delete().eq("task_id", taskId).in("depends_on_id", delD);
    if (error) throw new FormError(dbErrorMessage(error));
  }
  if (addD.length) {
    const { error } = await supabase.from("task_dependencies").insert(addD.map((depends_on_id) => ({ task_id: taskId, depends_on_id })));
    if (error) throw new FormError(dbErrorMessage(error));
  }
}

export async function createTask(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("tasks").insert(readTask(form)).select("id").single();
    if (error) throw new FormError(dbErrorMessage(error));
    id = data.id;
    await syncLinks(id, uuids(form, "assignees"), uuids(form, "depends_on"));
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/tareas/${id}?nueva=1`);
}

export async function updateTask(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Tarea no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("tasks").update(readTask(form)).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
    await syncLinks(id, uuids(form, "assignees"), uuids(form, "depends_on"));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

/** Actualización rápida desde el teléfono (dueña o persona asignada). */
export async function updateTaskProgress(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    const user = await requireStaff();
    if (!isUuid(id)) throw new FormError("Tarea no válida.");
    const allowed = user.isOwner ? taskStatuses.values : taskStatuses.values.filter((s) => s !== "cancelada");
    const status = oneOf(form, "status", allowed);
    const blocked_reason = text(form, "blocked_reason", 1000);
    if (status === "bloqueada" && !blocked_reason) throw new FormError("Escribe por qué está bloqueada (por ejemplo: falta material).");
    const progressRaw = numberOrNull(form, "progress", "Avance", { max: 100 });
    const values = {
      status,
      blocked_reason: status === "bloqueada" ? blocked_reason : null,
      progress: Math.round(progressRaw ?? 0),
      actual_hours: numberOrNull(form, "actual_hours", "Horas reales", { max: 1000 }),
    };
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("tasks").update(values).eq("id", id).select("id");
    if (error) throw new FormError(dbErrorMessage(error));
    if (!data?.length) throw new FormError("Solo las personas asignadas pueden actualizar esta tarea.");
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Tarea actualizada." };
}

export async function addTaskComment(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    const user = await requireStaff();
    if (!isUuid(id)) throw new FormError("Tarea no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("task_comments").insert({
      task_id: id,
      kind: oneOf(form, "kind", taskCommentKinds.values, "comentario"),
      body: requiredText(form, "body", "Comentario", 3000),
      created_by: user.id,
    });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Enviado." };
}

export async function deleteTask(id: string) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("tasks").select("project_id").eq("id", id).maybeSingle();
  await supabase.from("tasks").delete().eq("id", id);
  redirect(data?.project_id ? `/app/proyectos/${data.project_id}` : "/app/tareas");
}

/** Botones grandes del teléfono: "Empecé" y "Terminé". */
export async function quickTaskStatus(id: string, status: "en_progreso" | "completada"): Promise<FormState> {
  try {
    await requireStaff();
    if (!isUuid(id)) throw new FormError("Tarea no válida.");
    if (status !== "en_progreso" && status !== "completada") throw new FormError("Estado no válido.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("tasks")
      .update({ status, blocked_reason: null })
      .eq("id", id)
      .select("id");
    if (error) throw new FormError(dbErrorMessage(error));
    if (!data?.length) throw new FormError("Solo las personas asignadas pueden actualizar esta tarea.");
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: status === "completada" ? "¡Listo! Tarea terminada." : "Anotado: empezaste la tarea." };
}

/** "Tengo un problema" / "Falta material": bloquea la tarea y avisa a los dueños. */
export async function reportTaskProblem(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    const user = await requireStaff();
    if (!isUuid(id)) throw new FormError("Tarea no válida.");
    const kind = oneOf(form, "kind", ["problema", "material_necesario"] as const, "problema");
    const body = requiredText(form, "body", "Qué pasó", 1000);
    const supabase = await createSupabaseServerClient();
    const { error: cErr } = await supabase.from("task_comments").insert({ task_id: id, kind, body, created_by: user.id });
    if (cErr) throw new FormError(dbErrorMessage(cErr));
    const { error } = await supabase.from("tasks").update({ status: "bloqueada", blocked_reason: body }).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Enviado. Los dueños ya recibieron el aviso." };
}
