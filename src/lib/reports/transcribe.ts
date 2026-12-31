import "server-only";

import { getAi } from "@/lib/ai";

const VOCABULARY =
  "Taller de muebles en Manta, Ecuador: melamina, tablero, canto, bisagras, correderas, jaladeras, tornillos, silicón, " +
  "taco Fischer, Novocentro, Pelikano, Kitim, Luisao, Ivanna.";

/**
 * Pasa un audio a texto con la IA incluida en Cloudflare (Workers AI, cuota
 * diaria gratuita). Si no se puede, devuelve null: el audio queda guardado
 * igual y se escucha en "Audios del equipo".
 */
export async function transcribe(audio: ArrayBuffer): Promise<string | null> {
  try {
    const ai = getAi();
    if (!ai) return null;
    const res = await ai.run("@cf/openai/whisper-large-v3-turbo", {
      audio: Buffer.from(audio).toString("base64"),
      language: "es",
      vad_filter: true,
      initial_prompt: VOCABULARY,
    });
    return (res.text as string | undefined)?.trim().slice(0, 4000) || null;
  } catch (e) {
    console.error("No se pudo pasar el audio a texto:", e instanceof Error ? e.message : e);
    return null;
  }
}
