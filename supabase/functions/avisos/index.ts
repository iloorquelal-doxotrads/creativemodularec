/**
 * Función "avisos" de Supabase: envía los avisos al teléfono del equipo.
 * La llama la base de datos (app_private.push_tick, cada 5 minutos) con una
 * clave propia; se publica con verify_jwt = false porque valida esa clave.
 * Qué avisar, a quién y a qué hora lo decide la base de datos (push_pending).
 */
import { createVapidKeys, sendPush, type Keys } from "./webpush.ts";

declare const Deno: { env: { get(name: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void };

const SUBJECT = "https://www.creativemodularec.com";

type Message = {
  title: string; body: string; url: string; tag: string;
  subscription_id: string; endpoint: string; p256dh: string; auth: string;
};
type Claim = { needs_keys?: true; vapid_public: string; vapid_private: JsonWebKey; messages: Message[] };

function serverKey(): string {
  const named = Deno.env.get("SUPABASE_SECRET_KEYS");
  const key = named ? (JSON.parse(named) as Record<string, string>).default : undefined;
  const found = key ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!found) throw new Error("Falta la clave de servidor de Supabase.");
  return found;
}

async function rpc(name: string, args: unknown): Promise<Response> {
  const key = serverKey();
  return fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      // Las claves antiguas son un JWT y también van en Authorization.
      ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify(args),
  });
}

Deno.serve(async (req) => {
  const secret = req.headers.get("x-avisos-clave");
  if (req.method !== "POST" || !secret) return new Response("No autorizado", { status: 401 });

  let res = await rpc("push_claim", { p_secret: secret });
  if (!res.ok) {
    console.error("push_claim", res.status, await res.text());
    return new Response("No autorizado", { status: 401 });
  }
  let claim = await res.json() as Claim;
  if (claim.needs_keys) {
    const k = await createVapidKeys();
    res = await rpc("push_claim", { p_secret: secret, p_vapid_public: k.publicKey, p_vapid_private: k.privateJwk });
    if (!res.ok) return new Response("No se pudieron guardar las claves", { status: 500 });
    claim = await res.json() as Claim;
  }

  const keys: Keys = { publicKey: claim.vapid_public, privateJwk: claim.vapid_private };
  const ok: string[] = [];
  const gone: string[] = [];
  await Promise.all(claim.messages.map(async (m) => {
    try {
      const status = await sendPush(m, { title: m.title, body: m.body, url: m.url, tag: m.tag }, SUBJECT, keys);
      if (status === 404 || status === 410) gone.push(m.subscription_id);
      else if (status >= 200 && status < 300) ok.push(m.subscription_id);
      else console.error("aviso no entregado", new URL(m.endpoint).host, status);
    } catch (e) {
      console.error("aviso no entregado", new URL(m.endpoint).host, e instanceof Error ? e.message : e);
    }
  }));
  if (ok.length || gone.length) await rpc("push_result", { p_secret: secret, p_ok: ok, p_gone: gone });
  return Response.json({ enviados: ok.length, quitados: gone.length, total: claim.messages.length });
});
