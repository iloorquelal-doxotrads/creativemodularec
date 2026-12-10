import { describe, expect, it } from "vitest";
import { isSupabaseConfigured, MissingEnvError, readPublicSupabaseEnv } from "@/lib/env";

describe("variables de entorno de Supabase", () => {
  it("lee una configuración válida", () => {
    const env = readPublicSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123",
    });
    expect(env).toEqual({ url: "https://abc.supabase.co", publishableKey: "sb_publishable_123" });
  });

  it("indica qué variables faltan", () => {
    expect(() => readPublicSupabaseEnv({})).toThrow(MissingEnvError);
    expect(isSupabaseConfigured({})).toBe(false);
  });

  it("rechaza direcciones sin https", () => {
    expect(() =>
      readPublicSupabaseEnv({
        NEXT_PUBLIC_SUPABASE_URL: "http://abc.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123",
      }),
    ).toThrow(/https/);
  });

  it("permite el Supabase local en 127.0.0.1", () => {
    expect(
      isSupabaseConfigured({
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local",
      }),
    ).toBe(true);
  });

  it("bloquea una clave secreta puesta por error en una variable pública", () => {
    expect(() =>
      readPublicSupabaseEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_xyz",
      }),
    ).toThrow(/SECRETA/);
  });
});
