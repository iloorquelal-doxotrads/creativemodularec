"use client";

import { useEffect, useRef, useState } from "react";
import { askAssistant } from "@/app/app/asistente/actions";
import type { ChatTurn } from "@/lib/assistant/agenda";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { PlanCard } from "./PlanCard";
import { clock, useRecorder, type Recording } from "./useRecorder";

type Message = ChatTurn & { id: string; reportId?: string };
type Pending = { text?: string; recording?: Recording; uploaded?: boolean };

const ideas = ["¿Qué tengo hoy?", "¿Qué tengo mañana?", "Organízame la semana", "¿A qué clientes tengo que atender?"];

export function AssistantChat({ userId, name }: { userId: string; name: string }) {
  const key = `asistente:${userId}`;
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState<Pending | null>(null);
  const end = useRef<HTMLDivElement>(null);

  // La conversación dura mientras la app esté abierta (para ir a una tarea y volver).
  useEffect(() => {
    const saved = sessionStorage.getItem(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) try { setMessages(JSON.parse(saved)); } catch { /* conversación dañada: se empieza de nuevo */ }
  }, [key]);
  useEffect(() => {
    if (messages.length) sessionStorage.setItem(key, JSON.stringify(messages.slice(-30)));
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, key]);

  async function send(p: Pending) {
    if (busy) return;
    setFailed(p);
    setBusy(true);
    setError(null);
    try {
      if (p.recording && !p.uploaded) {
        const { error: e } = await createSupabaseBrowserClient().storage.from("audios").upload(p.recording.path, p.recording.blob, { contentType: p.recording.type, upsert: false });
        if (e && !/exists|duplicate/i.test(e.message)) throw new Error("upload");
        p.uploaded = true;
      }
      const res = await askAssistant({ text: p.text, audioPath: p.recording?.path, history: messages.map(({ from, text: t }) => ({ from, text: t })) });
      if (res.error) { setError(res.error); return; }
      const id = crypto.randomUUID();
      setMessages((m) => [...m,
        { id: `${id}-yo`, from: "yo", text: res.question ?? p.text ?? "" },
        { id, from: "asistente", text: res.reply ?? "Lo anoté como registro. Mira dónde va y toca “Sí, guardar”.", reportId: res.reportId },
      ]);
      setFailed(null);
      setText("");
    } catch {
      setError("No se pudo mandar. Revisa la señal y toca “Intentar otra vez”.");
    } finally {
      setBusy(false);
    }
  }

  const mic = useRecorder({ userId, onRecorded: (recording) => void send({ recording }), onError: setError });

  function speak(t: string) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "es-EC";
    speechSynthesis.speak(u);
  }

  return (
    <section className="space-y-4">
      <div className="space-y-3" aria-live="polite">
        <p className="max-w-[90%] rounded-2xl rounded-bl-sm border border-line bg-white px-4 py-3 text-base">Hola, {name}. ¿En qué te ayudo?</p>
        {messages.map((m) => m.from === "yo" ? (
          <p key={m.id} className="ml-auto w-fit max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-br-sm bg-brand-blue px-4 py-3 text-base text-white">{m.text}</p>
        ) : (
          <div key={m.id} className="max-w-[95%] space-y-2">
            <div className="rounded-2xl rounded-bl-sm border border-line bg-white px-4 py-3">
              <p className="whitespace-pre-line break-words text-base">{m.text}</p>
              {m.reportId ? null : <button type="button" onClick={() => speak(m.text)} className="mt-1 min-h-11 text-sm font-semibold text-brand-blue">🔊 Escuchar</button>}
            </div>
            {m.reportId ? <PlanCard reportId={m.reportId} auto /> : null}
          </div>
        ))}
        {busy ? <p className="w-fit animate-pulse rounded-2xl rounded-bl-sm border border-line bg-white px-4 py-3 text-base font-semibold text-brand-deep">Pensando…</p> : null}
      </div>

      {error ? (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-base text-danger">
          <p>{error}</p>
          {failed && !busy ? <button type="button" onClick={() => void send(failed)} className="mt-2 min-h-11 font-bold underline">Intentar otra vez</button> : null}
        </div>
      ) : null}

      <div className="space-y-3 rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)]">
        {mic.recording ? (
          <div className="space-y-3 text-center">
            <p className="text-lg font-bold text-danger">Te escucho… {clock(mic.seconds)}</p>
            <button type="button" onClick={mic.stop} className="min-h-16 w-full rounded-2xl bg-success text-xl font-bold text-white">✓ Terminar y mandar</button>
            <button type="button" onClick={mic.cancel} className="min-h-11 w-full text-base text-ink-muted">Borrar y no mandar</button>
          </div>
        ) : (
          <>
            {messages.length ? null : (
              <div className="flex flex-wrap gap-2">
                {ideas.map((i) => <button key={i} type="button" disabled={busy} onClick={() => void send({ text: i })} className="min-h-11 rounded-full border border-brand-blue bg-blue-50 px-4 text-base font-semibold text-brand-deep disabled:opacity-50">{i}</button>)}
              </div>
            )}
            <button type="button" disabled={busy} onClick={() => { setError(null); setFailed(null); void mic.start(); }} className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-brand-blue text-xl font-bold text-white disabled:opacity-50"><span aria-hidden>🎤</span> Háblame</button>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void send({ text: text.trim() }); }}>
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={3000} aria-label="Escríbele a tu asistente" placeholder="O escríbeme aquí" className="min-h-12 min-w-0 flex-1 rounded-xl border border-line px-3 text-base" />
              <button disabled={busy || !text.trim()} className="min-h-12 rounded-xl bg-success px-4 text-base font-bold text-white disabled:opacity-50">Mandar</button>
            </form>
          </>
        )}
      </div>
      <div ref={end} />
    </section>
  );
}
