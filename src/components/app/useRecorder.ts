"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_AUDIO_SECONDS } from "@/config/reports";

const formats = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"];
const extension: Record<string, string> = { "audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/aac": "aac" };

export type Recording = { blob: Blob; type: string; path: string };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Graba un audio con el micrófono del teléfono. */
export function useRecorder({ userId, onRecorded, onError }: { userId: string; onRecorded: (r: Recording) => void; onError: (message: string) => void }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    const id = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      setSeconds(s);
      if (s >= MAX_AUDIO_SECONDS && recorder.current?.state === "recording") recorder.current.stop();
    }, 250);
    return () => clearInterval(id);
  }, [recording]);

  // Si sale de la pantalla, se apaga el micrófono.
  useEffect(() => () => {
    cancelled.current = true;
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  async function start() {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return onError("Este teléfono no deja grabar aquí. Escribe tu mensaje.");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return onError("Falta el permiso del micrófono. Cuando el teléfono pregunte, toca “Permitir”. Si no pregunta, actívalo en los ajustes del teléfono.");
    }
    const mimeType = formats.find((f) => MediaRecorder.isTypeSupported(f));
    const rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];
    cancelled.current = false;
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      setRecording(false);
      if (cancelled.current) return;
      const type = (rec.mimeType || mimeType || "audio/webm").split(";")[0];
      const blob = new Blob(chunks, { type });
      if (blob.size < 1000) return onError("No se escuchó nada. Inténtalo otra vez.");
      onRecorded({ blob, type, path: `${userId}/${crypto.randomUUID()}.${extension[type] ?? "webm"}` });
    };
    recorder.current = rec;
    rec.start(1000);
    setSeconds(0);
    setRecording(true);
  }

  return {
    recording, seconds, start,
    stop: () => recorder.current?.stop(),
    cancel: () => { cancelled.current = true; recorder.current?.stop(); },
  };
}
