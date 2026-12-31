"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_VISIT_AUDIO_SECONDS } from "@/lib/visits/data";

const formats = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"];
const extension: Record<string, string> = { "audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/aac": "aac" };
type WakeLock = { release: () => Promise<void> };

/**
 * Graba la conversación. Sigue grabando al pasar de un paso a otro y pide que
 * la pantalla no se apague (en el teléfono, si se bloquea, deja de grabar).
 */
export function useVisitRecorder(onAudio: (blob: Blob, type: string, ext: string, seconds: number) => void) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const starting = useRef(false);
  const lock = useRef<WakeLock | null>(null);

  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    const id = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      setSeconds(s);
      if (s >= MAX_VISIT_AUDIO_SECONDS && recorder.current?.state === "recording") recorder.current.stop();
    }, 500);
    return () => clearInterval(id);
  }, [recording]);

  // Al salir de la pantalla se guarda lo grabado y se apaga el micrófono.
  useEffect(() => () => { if (recorder.current?.state === "recording") recorder.current.stop(); }, []);

  async function start() {
    if (starting.current || recording) return;
    setError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Este teléfono no deja grabar aquí. Escribe lo que pidan.");
      return;
    }
    starting.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = formats.find((f) => MediaRecorder.isTypeSupported(f));
      const rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
      const chunks: Blob[] = [];
      const began = Date.now();
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        void lock.current?.release().catch(() => {});
        lock.current = null;
        setRecording(false);
        const type = (rec.mimeType || mimeType || "audio/webm").split(";")[0];
        const blob = new Blob(chunks, { type });
        if (blob.size < 1000) { setError("No se escuchó nada. Inténtalo otra vez."); return; }
        onAudio(blob, type, extension[type] ?? "webm", Math.round((Date.now() - began) / 1000));
      };
      recorder.current = rec;
      rec.start(1000);
      setSeconds(0);
      setRecording(true);
      const wake = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<WakeLock> } }).wakeLock;
      lock.current = (await wake?.request("screen").catch(() => null)) ?? null;
    } catch {
      setError("Falta el permiso del micrófono. Cuando el teléfono pregunte, toca “Permitir”. Si no pregunta, actívalo en los ajustes del teléfono.");
    } finally {
      starting.current = false;
    }
  }

  return { recording, seconds, error, start, stop: () => { if (recorder.current?.state === "recording") recorder.current.stop(); } };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
