import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

export type AiMessage = { role: "system" | "user" | "assistant"; content: string };
type AiBinding = { run(model: string, input: Record<string, unknown>): Promise<Record<string, unknown>> };

/** IA incluida en Cloudflare (cuota diaria gratis; si se acaba, falla y no se cobra). */
export function getAi(): AiBinding | null {
  return (getCloudflareContext().env as unknown as { AI?: AiBinding }).AI ?? null;
}

/** Pide una respuesta en JSON. Null si la IA no está disponible. */
export async function askJson(messages: AiMessage[], schema: object, maxTokens: number, temperature = 0.1): Promise<unknown> {
  try {
    const ai = getAi();
    if (!ai) return null;
    const res = await ai.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages, response_format: { type: "json_schema", json_schema: schema }, temperature, max_tokens: maxTokens,
    });
    return res.response ?? null;
  } catch (e) {
    console.error("La IA no respondió:", e instanceof Error ? e.message : e);
    return null;
  }
}
