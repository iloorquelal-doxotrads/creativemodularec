"use server";

import { refresh } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dbErrorMessage, FormError, isUuid, oneOf, text, toFormState, type FormState } from "@/lib/forms";

export async function saveQualityCheck(taskId: string, stage: "taller" | "entrega", _prev: FormState, form: FormData): Promise<FormState> {
  let approved = false;
  try {
    await requireStaff();
    if (!isUuid(taskId)) throw new FormError("Tarea no válida.");
    const labels = form.getAll("item_label").map(String).filter(Boolean).slice(0, 60);
    const items = labels.map((label, i) => ({ label: label.slice(0, 200), ok: form.get(`item_${i}`) === "1" }));
    if (!items.length) throw new FormError("La lista está vacía.");
    approved = items.every((i) => i.ok);
    const notes = text(form, "notes", 2000);
    const result = approved ? "aprobado" : oneOf(form, "fail_result", ["con_observaciones", "rechazado"] as const, "con_observaciones");
    if (!approved && !notes) throw new FormError("Hay puntos sin marcar. Escribe qué falta o qué hay que corregir.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("quality_checks").insert({
      task_id: taskId, project_id: "00000000-0000-0000-0000-000000000000", stage, items, result, notes,
      received_by: stage === "entrega" ? text(form, "received_by", 150) : null,
    });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return {
    ok: true,
    message: approved ? "✅ Revisión aprobada. La tarea quedó terminada." : "Guardado. Los dueños recibieron el aviso de lo que hay que corregir.",
  };
}
