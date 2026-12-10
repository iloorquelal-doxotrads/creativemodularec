"use client";

import { createBrowserClient } from "@supabase/ssr";
import { readPublicSupabaseEnv } from "@/lib/env";

/** Cliente de Supabase para componentes que corren en el navegador. */
export function createSupabaseBrowserClient() {
  const { url, publishableKey } = readPublicSupabaseEnv();
  return createBrowserClient(url, publishableKey);
}
