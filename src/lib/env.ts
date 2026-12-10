/**
 * Lectura y validación de variables de entorno.
 * Nunca escribas claves aquí: se leen de .env.local (en tu computadora)
 * o del panel de variables del proveedor de hosting.
 * Ver docs/VARIABLES-DE-ENTORNO.md.
 */

export type PublicSupabaseEnv = {
  url: string;
  publishableKey: string;
};

export class MissingEnvError extends Error {
  constructor(public readonly missing: string[]) {
    super(
      `Faltan variables de entorno: ${missing.join(", ")}. ` +
        "Revisa docs/VARIABLES-DE-ENTORNO.md.",
    );
    this.name = "MissingEnvError";
  }
}

type EnvSource = Record<string, string | undefined>;

/**
 * Las variables NEXT_PUBLIC_* se deben leer con nombre literal para que
 * Next.js las incluya en el navegador. Por eso se arman aquí y no con un bucle.
 */
function defaultPublicSource(): EnvSource {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

export function readPublicSupabaseEnv(source: EnvSource = defaultPublicSource()): PublicSupabaseEnv {
  const url = source.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  const missing: string[] = [];
  if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!publishableKey) missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (missing.length) throw new MissingEnvError(missing);

  try {
    const parsed = new URL(url!);
    if (parsed.protocol !== "https:" && parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
      throw new Error("insecure");
    }
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL no es una dirección válida (debe empezar con https://).");
  }

  // Protección: la clave secreta jamás debe ir en una variable pública.
  if (publishableKey!.startsWith("sb_secret_")) {
    throw new Error(
      "La clave en NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY es una clave SECRETA. Usa la clave publicable (sb_publishable_...).",
    );
  }

  return { url: url!, publishableKey: publishableKey! };
}

/** Indica si Supabase ya está configurado, sin lanzar errores. */
export function isSupabaseConfigured(source?: EnvSource): boolean {
  try {
    readPublicSupabaseEnv(source);
    return true;
  } catch {
    return false;
  }
}
