"use server";

import { refresh } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/forms";

/** Guarda la foto ya subida a Storage en la lista de fotos de la tarea. */
export async function registerPhoto(taskId: string, path: string, size: number, caption: string | null): Promise<{ error?: string }> {
  await requireStaff();
  if (!isUuid(taskId) || !path.includes(`/${taskId}/`) || path.includes("..")) return { error: "Foto no válida." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("photos").insert({
    task_id: taskId, path, size_bytes: Math.round(size), caption: caption?.trim().slice(0, 300) || null,
  });
  if (error) {
    await supabase.storage.from("fotos").remove([path]);
    return { error: "No se pudo guardar la foto. Revisa tu conexión e inténtalo otra vez." };
  }
  refresh();
  return {};
}

export async function deletePhoto(id: string) {
  await requireStaff();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("photos").delete().eq("id", id).select("path").maybeSingle();
  if (data?.path) await supabase.storage.from("fotos").remove([data.path as string]);
  refresh();
}
