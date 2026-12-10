import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { roles, type Role } from "@/config/domain";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
  fullName: string;
  /** null = cuenta pendiente: aún sin rol asignado por la dueña. */
  role: Role | null;
  /** Dueños del negocio: la Dueña y Kitim (co-dueño). Ven clientes, prospectos, montos. */
  isOwner: boolean;
  /** Solo la Dueña: configuración del sistema, cuentas y roles. */
  isAdmin: boolean;
};

/**
 * Capa de acceso a datos: lee y verifica la sesión en el servidor.
 * `cache` evita repetir la consulta dentro de la misma solicitud.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub as string | undefined;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, role, is_active")
    .eq("id", userId)
    .maybeSingle();

  const role = profile?.is_active && roles.is(profile.role) ? profile.role : null;
  return {
    id: userId,
    email: (profile?.email as string | null) ?? (data?.claims?.email as string | undefined) ?? null,
    fullName: (profile?.full_name as string | undefined) ?? "Usuario",
    role,
    isOwner: role === "owner" || role === "kitim",
    isAdmin: role === "owner",
  };
});

/** Exige sesión iniciada; si no, lleva a /login. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Exige un usuario con rol asignado (dueña, Kitim o Luisao). */
export async function requireStaff(): Promise<CurrentUser & { role: Role }> {
  const user = await requireUser();
  if (!user.role) redirect("/app/cuenta-pendiente");
  return user as CurrentUser & { role: Role };
}

/** Exige uno de los dueños del negocio (Dueña o Kitim). */
export async function requireOwner(): Promise<CurrentUser & { role: Role }> {
  const user = await requireStaff();
  if (!user.isOwner) redirect("/app?sin-permiso=1");
  return user;
}

/** Exige la Dueña (administra cuentas, roles y configuración). */
export async function requireAdmin(): Promise<CurrentUser & { role: Role }> {
  const user = await requireStaff();
  if (!user.isAdmin) redirect("/app?sin-permiso=1");
  return user;
}
