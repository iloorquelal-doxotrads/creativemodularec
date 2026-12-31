"use server";

import { MAX_AUDIO_BYTES } from "@/config/reports";
import { cleanHistory, plainAgenda } from "@/lib/assistant/agenda";
import { answer } from "@/lib/assistant/answer";
import { loadAgenda } from "@/lib/assistant/load";
import { requireOwner } from "@/lib/auth";
import { formatTime, todayInEcuador } from "@/lib/dates";
import { classifyReport, guessProject } from "@/lib/reports/classify";
import { getProjectHints } from "@/lib/reports/load";
import { transcribe } from "@/lib/reports/transcribe";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AskResult = { question?: string; reply?: string; reportId?: string; error?: string };

/** Pregunta al asistente. Si la persona contó algo, lo deja como registro para confirmar con "Sí, guardar". */
export async function askAssistant(input: { text?: string; audioPath?: string; history?: unknown }): Promise<AskResult> {
  const user = await requireOwner();
  const supabase = await createSupabaseServerClient();
  const audio = input.audioPath ?? null;
  let question = typeof input.text === "string" ? input.text.trim().slice(0, 3000) : "";

  if (audio) {
    if (!new RegExp(`^${user.id}/[0-9a-f-]{36}\\.[a-z0-9]{3,4}$`).test(audio)) return { error: "Audio no válido." };
    const { data: blob } = await supabase.storage.from("audios").download(audio);
    if (!blob) return { error: "No llegó el audio. Inténtalo otra vez." };
    question = (blob.size <= MAX_AUDIO_BYTES ? await transcribe(await blob.arrayBuffer()) : null) ?? "";
    if (!question) return { error: "No pude entender el audio. Inténtalo otra vez o escríbeme." };
  }
  if (!question) return { error: "Escribe o graba tu pregunta." };

  const today = todayInEcuador();
  const data = await loadAgenda(user.id, today).catch(() => null);
  if (!data) return { question, error: "No pude ver tus datos. Revisa la señal e inténtalo otra vez." };
  const res = await answer({
    name: user.fullName.split(" ")[0], today, now: formatTime(new Date().toISOString()), data, history: cleanHistory(input.history), question,
  });
  if (!res) return { question, reply: `Ahora no puedo conversar, pero esto es lo que tienes:\n\n${plainAgenda(data, today)}` };
  if (res.type === "respuesta") return { question, reply: res.reply };

  if (audio) {
    // Si se cortó la señal y se repite el envío, es el mismo registro.
    const { data: same } = await supabase.from("field_reports").select("id").contains("audio_paths", [audio]).limit(1).maybeSingle();
    if (same) return { question, reportId: same.id as string };
  }
  const { data: saved, error } = await supabase.from("field_reports").insert({
    kind: classifyReport(question), body: question, project_id: guessProject(question, await getProjectHints()), audio_paths: audio ? [audio] : [], photo_paths: [],
  }).select("id").single();
  if (error) return { question, error: "No se pudo anotar. Inténtalo otra vez." };
  return { question, reportId: saved.id as string };
}
