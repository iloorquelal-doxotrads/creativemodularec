"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Marca el aviso como leído y abre su enlace (solo rutas internas). */
export async function openNotification(id: number, link: string | null) {
  await requireStaff();
  const supabase = await createSupabaseServerClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
  redirect(link && /^\/app(\/[\w\-/]*)?$/.test(link) ? link : "/app/notificaciones");
}

export async function markAllRead() {
  await requireStaff();
  const supabase = await createSupabaseServerClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  refresh();
}
