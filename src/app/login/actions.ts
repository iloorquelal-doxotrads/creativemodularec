"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { FormState } from "@/lib/forms";

function safeNext(value: FormDataEntryValue | null): string {
  const v = typeof value === "string" ? value : "";
  // Solo rutas internas de CreativeOS (evita redirecciones a otros sitios).
  return /^\/app(\/[\w\-/]*)?$/.test(v) ? v : "/app";
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) {
    return { error: "El sistema aún no está conectado a la base de datos. Avísale a la persona encargada." };
  }
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Escribe tu correo y tu contraseña." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429) return { error: "Demasiados intentos. Espera unos minutos y vuelve a intentarlo." };
    if (error.code === "email_not_confirmed") return { error: "Tu correo aún no está confirmado. Revisa tu bandeja de entrada." };
    return { error: "Correo o contraseña incorrectos." };
  }
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
