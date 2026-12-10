import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { readPublicSupabaseEnv } from "@/lib/env";

/**
 * Cliente de Supabase para el servidor (Server Components, Server Actions,
 * Route Handlers). Usa la sesión del usuario; los permisos los aplica
 * Row Level Security en la base de datos.
 */
export async function createSupabaseServerClient() {
  const { url, publishableKey } = readPublicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Llamado desde un Server Component: no se pueden escribir cookies aquí.
          // La sesión se refresca en proxy.ts (Fase 1).
        }
      },
    },
  });
}
