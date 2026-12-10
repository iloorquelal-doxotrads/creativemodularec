"use server";

import { refresh } from "next/cache";
import { roles } from "@/config/domain";
import { requireOwner, requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { passwordProblem } from "@/lib/password";
import { dbErrorMessage, FormError, isUuid, requiredText, text, toFormState, type FormState } from "@/lib/forms";

export async function updateMember(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Persona no válida.");
    const roleRaw = String(form.get("role") ?? "");
    const role = roleRaw === "" ? null : roles.is(roleRaw) ? roleRaw : null;
    if (roleRaw && !role) throw new FormError("Rol no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("profiles").update({
      full_name: requiredText(form, "full_name", "Nombre", 120),
      role,
      is_active: form.get("is_active") === "on",
    }).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Guardado." };
}

export async function updateMyProfile(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    const user = await requireUser();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("profiles").update({
      full_name: requiredText(form, "full_name", "Nombre", 120),
      phone: text(form, "phone", 40),
    }).eq("id", user.id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Datos guardados." };
}

export async function changePassword(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    const user = await requireUser();
    const current = String(form.get("current") ?? "");
    const next = String(form.get("next") ?? "");
    const repeat = String(form.get("repeat") ?? "");
    if (!current) throw new FormError("Escribe tu contraseña actual.");
    if (next !== repeat) throw new FormError("La nueva contraseña no coincide en los dos campos.");
    const problem = passwordProblem(next);
    if (problem) throw new FormError(problem);
    if (!user.email) throw new FormError("Tu cuenta no tiene correo.");
    const supabase = await createSupabaseServerClient();
    // Confirmar la contraseña actual antes de cambiarla.
    const { error: authError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
    if (authError) throw new FormError("La contraseña actual no es correcta.");
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) throw new FormError(error.message.includes("different") ? "La nueva contraseña debe ser distinta a la actual." : "No se pudo cambiar la contraseña. Prueba con otra más segura.");
  } catch (e) {
    return toFormState(e);
  }
  return { ok: true, message: "Contraseña cambiada." };
}
