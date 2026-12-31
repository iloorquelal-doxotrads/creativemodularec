"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_AUDIO_SECONDS, reportIcons, reportKinds, type ReportKind } from "@/config/reports";
import { sendReport, setReportKind, type SavedReport, type SendInput } from "@/app/app/registros/actions";
import { PlanCard } from "./PlanCard";
import { compressPhoto } from "@/lib/photos";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Phase = "listo" | "grabando" | "enviando" | "error";
type Upload = { bucket: "audios" | "fotos"; path: string; blob: Blob; type: string; done?: boolean };
type Job = { uploads: Upload[]; input: SendInput };

const big = "flex w-full items-center justify-center gap-3 rounded-2xl px-4 font-bold shadow-sm transition-colors disabled:opacity-50";
const formats = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"];
const extension: Record<string, string> = { "audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/aac": "aac" };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Un botón para contar con la voz qué se hizo. También foto o texto. */
export function VoiceReporter({ userId, canFile = false }: { userId: string; canFile?: boolean }) {
  const [phase, setPhase] = useState<Phase>("listo");
  const [seconds, setSeconds] = useState(0);
  const [report, setReport] = useState<SavedReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filed, setFiled] = useState(false);
  const [writing, setWriting] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const cancelled = useRef(false);
  const job = useRef<Job | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (phase !== "grabando") return;
    const started = Date.now();
    const id = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      setSeconds(s);
      if (s >= MAX_AUDIO_SECONDS && recorder.current?.state === "recording") recorder.current.stop();
    }, 250);
    return () => clearInterval(id);
  }, [phase]);

  // Si sale de la pantalla, se apaga el micrófono.
  useEffect(() => () => {
    cancelled.current = true;
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  async function run(next: Job) {
    job.current = next;
    setPhase("enviando");
    setError(null);
    try {
      const storage = createSupabaseBrowserClient().storage;
      for (const u of next.uploads) {
        if (u.done) continue;
        const { error: e } = await storage.from(u.bucket).upload(u.path, u.blob, { contentType: u.type, upsert: false });
        // "Ya existe" = subió en el intento anterior y se cortó la respuesta.
        if (e && !/exists|duplicate/i.test(e.message)) throw new Error("upload");
        u.done = true;
      }
      const res = await sendReport(next.input);
      if (!res.report) throw new Error(res.error);
      job.current = null;
      if (res.report.id !== report?.id) setFiled(false);
      setReport(res.report);
      setWriting(false);
      setPhase("listo");
    } catch {
      setError("No se pudo mandar. Revisa la señal y toca “Intentar otra vez”. No cierres esta pantalla: lo que mandaste sigue aquí.");
      setPhase("error");
    }
  }

  async function record() {
    setError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Este teléfono no deja grabar aquí. Manda una foto o escribe.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Falta el permiso del micrófono. Cuando el teléfono pregunte, toca “Permitir”. Si no pregunta, actívalo en los ajustes del teléfono.");
      return;
    }
    const mimeType = formats.find((f) => MediaRecorder.isTypeSupported(f));
    const rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];
    cancelled.current = false;
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const type = (rec.mimeType || mimeType || "audio/webm").split(";")[0];
      const blob = new Blob(chunks, { type });
      if (cancelled.current) return;
      if (blob.size < 1000) { setPhase("listo"); setError("No se escuchó nada. Inténtalo otra vez."); return; }
      const path = `${userId}/${crypto.randomUUID()}.${extension[type] ?? "webm"}`;
      void run({ uploads: [{ bucket: "audios", path, blob, type }], input: { reportId: report?.id, audioPath: path } });
    };
    recorder.current = rec;
    rec.start(1000);
    setSeconds(0);
    setPhase("grabando");
  }

  async function sendPhotos(files: FileList) {
    setPhase("enviando");
    try {
      const uploads: Upload[] = [];
      for (const f of [...files].slice(0, 10)) {
        const blob = await compressPhoto(f);
        uploads.push({ bucket: "fotos", path: `registros/${userId}/${crypto.randomUUID()}.jpg`, blob, type: "image/jpeg" });
      }
      await run({ uploads, input: { reportId: report?.id, photoPaths: uploads.map((u) => u.path) } });
    } catch {
      setPhase("listo");
      setError("No se pudo abrir la foto. Prueba con otra.");
    }
    if (photoInput.current) photoInput.current.value = "";
  }

  async function changeKind(kind: ReportKind) {
    if (!report) return;
    const before = report;
    setReport({ ...report, kind });
    const res = await setReportKind(report.id, kind).catch(() => ({ error: "No se pudo cambiar. Inténtalo otra vez." }));
    if (res.error) { setReport(before); setError(res.error); }
  }

  if (phase === "grabando") {
    return (
      <section className="space-y-4 rounded-[var(--radius-card)] border-2 border-danger bg-white p-5 text-center" aria-live="polite">
        <p className="text-lg font-bold text-danger"><span className="mr-2 inline-block h-3 w-3 animate-pulse rounded-full bg-danger" aria-hidden />Te escucho… habla normal</p>
        <p className="font-heading text-4xl font-bold tabular-nums text-brand-deep">{clock(seconds)}</p>
        <button type="button" onClick={() => recorder.current?.stop()} className={`${big} min-h-24 bg-success text-2xl text-white`}>✓ Terminar y mandar</button>
        <button type="button" onClick={() => { cancelled.current = true; recorder.current?.stop(); setPhase("listo"); }} className="min-h-11 w-full text-base text-ink-muted">Borrar y no mandar</button>
      </section>
    );
  }

  if (phase === "enviando") {
    return (
      <section className="rounded-[var(--radius-card)] border border-line bg-white p-8 text-center" aria-live="polite">
        <p className="animate-pulse text-xl font-bold text-brand-deep">Guardando…</p>
        <p className="mt-1 text-base text-ink-muted">Unos segundos. No cierres esta pantalla.</p>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
      {report ? (
        <div className="space-y-3 rounded-2xl bg-emerald-50 p-4" aria-live="polite">
          <p className="text-xl font-bold text-success">✓ Guardado</p>
          <p className="whitespace-pre-line text-base">{report.body ? `“${report.body}”` : report.audios ? "Tu audio quedó guardado." : "Tu foto quedó guardada."}</p>
          {canFile && report.body ? <PlanCard key={`${report.id}:${report.body}`} reportId={report.id} auto onFiled={() => setFiled(true)} /> : null}
          {filed ? null : <>
          <p className="text-sm font-semibold text-ink-muted">¿Qué es? Si está mal, toca el correcto.</p>
          <div className="grid grid-cols-2 gap-2">
            {reportKinds.list.map((k) => (
              <button key={k.value} type="button" aria-pressed={report.kind === k.value} onClick={() => changeKind(k.value)}
                className={`min-h-12 rounded-xl border px-3 text-base ${report.kind === k.value ? "border-success bg-success font-bold text-white" : "border-line bg-white"}`}>
                <span aria-hidden>{reportIcons[k.value]}</span> {k.label}
              </button>
            ))}
          </div>
          </>}
          <button type="button" onClick={() => { setReport(null); setFiled(false); setError(null); }} className="min-h-12 w-full rounded-xl border border-brand-deep bg-white text-base font-bold text-brand-deep">Listo, contar otra cosa</button>
        </div>
      ) : (
        <h2 className="text-center text-xl font-bold">¿Qué hiciste? Cuéntame</h2>
      )}

      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-base text-danger">{error}</p> : null}

      {phase === "error" ? (
        <>
          <button type="button" onClick={() => job.current && run(job.current)} className={`${big} min-h-20 bg-brand-blue text-xl text-white`}>Intentar otra vez</button>
          <button type="button" onClick={() => { job.current = null; setError(null); setPhase("listo"); }} className="min-h-11 w-full text-base text-ink-muted">Borrar y no mandar</button>
        </>
      ) : (
        <>
          <button type="button" onClick={record} className={`${big} ${report ? "min-h-16 text-lg" : "min-h-28 text-2xl"} bg-brand-blue text-white hover:bg-blue-600`}>
            <span aria-hidden className={report ? "text-2xl" : "text-4xl"}>🎤</span> {report ? "Agregar un audio" : "Toca y habla"}
          </button>
          <input ref={photoInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { if (e.target.files?.length) void sendPhotos(e.target.files); }} />
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => photoInput.current?.click()} className={`${big} min-h-14 border border-line bg-white text-base text-brand-deep`}><span aria-hidden>📷</span> {report ? "Agregar foto" : "Mandar foto"}</button>
            <button type="button" onClick={() => setWriting((v) => !v)} aria-expanded={writing} className={`${big} min-h-14 border border-line bg-white text-base text-brand-deep`}><span aria-hidden>✏️</span> Escribir</button>
          </div>
          {writing ? (
            <form className="space-y-2" onSubmit={(e) => {
              e.preventDefault();
              const text = String(new FormData(e.currentTarget).get("text") ?? "").trim();
              if (text) void run({ uploads: [], input: { reportId: report?.id, text } });
            }}>
              <textarea name="text" rows={3} maxLength={3000} aria-label="Escribe qué hiciste" placeholder="Ej.: compré bisagras para Karla" className="block w-full rounded-xl border border-line px-3 py-2.5 text-base" />
              <button className={`${big} min-h-14 bg-success text-lg text-white`}>Mandar</button>
            </form>
          ) : null}
        </>
      )}
    </section>
  );
}
