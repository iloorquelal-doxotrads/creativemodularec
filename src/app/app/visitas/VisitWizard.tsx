"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { roomTypes, wallSides, type RoomType, type WallSide } from "@/lib/studio/types";
import { compressPhoto } from "@/lib/photos";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  MAX_GROUP_PHOTOS, MAX_VISIT_AUDIOS, sideLabel, toWall, visitMissing, visitPhotoPath, visitSummary, wantFields,
  type PhotoGroup, type VisitData, type VisitWall,
} from "@/lib/visits/data";
import type { ShowContent } from "@/lib/visits/ideas";
import { VisitStore, type Upload } from "@/lib/visits/store";
import { finishVisit, saveVisit, transcribeVisitAudio } from "./actions";
import { card, Chip, input, Photos } from "./parts";
import { clock, useVisitRecorder } from "./useVisitRecorder";
import { ShowCase } from "./ShowCase";
import { WallEditor } from "./WallEditor";

type Props = { visit: { id: string; version: number; data: VisitData }; userId: string; urls: Record<string, string>; nextAt: string; content: ShowContent };

const steps = ["Pedido", "Medidas", "Ideas", "Revisar"] as const;
const icons: Record<RoomType, string> = { cocina: "🍳", closet: "👔", dormitorio: "🛏️", oficina: "💻", bano: "🚿", sala: "📺", comercial: "🏪", otro: "✏️" };
const primary = "min-h-14 rounded-xl bg-brand-blue px-4 text-lg font-bold text-white disabled:opacity-50";
const secondary = "min-h-14 rounded-xl border border-brand-deep bg-white px-4 text-base font-bold text-brand-deep disabled:opacity-50";

function deviceId() {
  try {
    const saved = localStorage.getItem("visita:telefono");
    if (saved) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem("visita:telefono", id);
    return id;
  } catch { return crypto.randomUUID(); }
}
function phoneStorage() { try { return window.localStorage; } catch { return null; } }

async function uploadFile(u: Upload) {
  const { error } = await createSupabaseBrowserClient().storage.from(u.bucket).upload(u.path, u.blob, { contentType: u.type, upsert: false });
  // "Ya existe" = subió en el intento anterior y se cortó la respuesta.
  return !error || /exists|duplicate/i.test(error.message);
}

export function VisitWizard({ visit, userId, urls, nextAt, content }: Props) {
  const [store] = useState(() => new VisitStore({
    id: visit.id, version: visit.version, data: visit.data, device: deviceId(), save: saveVisit, upload: uploadFile, storage: phoneStorage(),
  }));
  const { data: d, save, conflict, uploads, uploading } = useSyncExternalStore(store.subscribe, store.get);
  const [step, setStep] = useState(0);
  const [images, setImages] = useState(() => new Map(Object.entries(urls)));
  const [problem, setProblem] = useState<string | null>(null);
  const [reading, setReading] = useState<string[]>([]);
  const { update } = store;

  const readAudio = async (path: string) => {
    setReading((r) => [...r, path]);
    const text = await transcribeVisitAudio(path).catch(() => null);
    if (text) update((x) => ({ ...x, audios: x.audios.map((a) => (a.path === path ? { ...a, text } : a)) }));
    setReading((r) => r.filter((p) => p !== path));
  };
  const recorder = useVisitRecorder((blob, type, ext, seconds) => {
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    store.addUpload({
      key: path, bucket: "audios", path, blob, type, preview: null, done: (p) => void readAudio(p),
      attach: (x) => ({ ...x, audios: [...x.audios, { path, seconds, text: null }] }),
    });
  });

  const busy = uploads.length > 0 || recorder.recording;
  useEffect(() => {
    const online = () => store.retryNow();
    const leave = (e: BeforeUnloadEvent) => { if (busy) e.preventDefault(); };
    const hide = () => { if (document.visibilityState === "hidden") void store.flush(); };
    window.addEventListener("online", online);
    window.addEventListener("beforeunload", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [store, busy]);

  const go = (n: number) => { setStep(n); window.scrollTo({ top: 0 }); };

  async function addPhotos(files: File[], group: string, attach: (path: string) => (x: VisitData) => VisitData) {
    setProblem(null);
    for (const f of files) {
      try {
        const blob = await compressPhoto(f);
        const path = visitPhotoPath(visit.id, crypto.randomUUID());
        const preview = URL.createObjectURL(blob);
        setImages((m) => new Map(m).set(path, preview));
        store.addUpload({ key: `${group}:${path}`, bucket: "fotos", path, blob, type: "image/jpeg", preview, attach: attach(path) });
      } catch {
        setProblem("No se pudo abrir una de las fotos. Prueba con otra.");
      }
    }
  }
  const photos = (group: string, label: string, paths: string[], set: (x: VisitData, fn: (p: string[]) => string[]) => VisitData) => (
    <Photos label={label} paths={paths} pending={uploads.filter((u) => u.key.startsWith(`${group}:`))} uploading={uploading} urls={images} max={MAX_GROUP_PHOTOS}
      onFiles={(files) => void addPhotos(files, group, (path) => (x) => set(x, (p) => [...p, path]))}
      onRemove={(path) => update((x) => set(x, (p) => p.filter((q) => q !== path)))}
      onDrop={store.dropUpload} />
  );
  const groupPhotos = (group: PhotoGroup, label: string) => photos(group, label, d[group], (x, fn) => ({ ...x, [group]: fn(x[group]) }));

  const setWall = (id: string, part: Partial<VisitWall>) => update((x) => ({ ...x, walls: x.walls.map((w) => (w.id === id ? { ...w, ...part } : w)) }));
  const toggleWall = (side: WallSide) => {
    const w = d.walls.find((x) => x.side === side);
    if (w) {
      const used = w.width || w.height || w.photos.length || w.obstacles.length || w.notes || uploads.some((u) => u.key.startsWith(`${w.id}:`));
      if (used && !window.confirm(`¿Quitar la ${sideLabel(side).toLowerCase()} con sus medidas y fotos?`)) return;
      uploads.filter((u) => u.key.startsWith(`${w.id}:`)).forEach((u) => store.dropUpload(u.key));
      update((x) => ({ ...x, walls: x.walls.filter((y) => y.id !== w.id) }));
      return;
    }
    // El alto suele ser el mismo en todo el cuarto: se propone el de la primera pared.
    const height = d.walls.find((x) => x.height.trim())?.height ?? "";
    update((x) => ({ ...x, walls: [...x.walls, { id: crypto.randomUUID(), side, width: "", widthTop: "", widthBottom: "", height, heightRight: "", notes: "", photos: [], obstacles: [], clear: false }] }));
  };

  const status = save === "guardado" ? "✓ Guardado" : save === "sin_senal" ? "Sin señal: guardado en este teléfono" : save === "cerrada" ? "Visita terminada" : "Guardando…";

  return (
    <div className="pb-28">
      <div className="sticky top-[3.25rem] z-10 -mx-4 mb-4 space-y-2 border-b border-line bg-surface-muted px-4 py-2 lg:top-0">
        <ol className="grid grid-cols-4 gap-1.5">
          {steps.map((s, i) => (
            <li key={s}>
              <button type="button" onClick={() => go(i)} aria-current={step === i ? "step" : undefined}
                className={`min-h-11 w-full rounded-xl text-[0.8125rem] font-bold sm:text-sm ${step === i ? "bg-brand-deep text-white" : "border border-line bg-white text-brand-deep"}`}>{s}</button>
            </li>
          ))}
        </ol>
        <p className={`text-center text-xs ${save === "sin_senal" ? "font-semibold text-warning" : "text-ink-muted"}`} aria-live="polite">{status}</p>
        {recorder.recording ? (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-danger px-3 py-1.5 text-white">
            <span className="font-semibold tabular-nums"><span aria-hidden className="mr-2 inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-white" />Grabando {clock(recorder.seconds)}</span>
            <button type="button" onClick={recorder.stop} className="min-h-10 rounded-lg bg-white px-3 text-sm font-bold text-danger">Terminar audio</button>
          </div>
        ) : null}
        {uploads.length && !uploading ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 px-3 py-1.5 text-sm font-semibold text-warning">
            <span>{uploads.length === 1 ? "1 archivo sin subir." : `${uploads.length} archivos sin subir.`} No cierres esta pantalla.</span>
            <button type="button" onClick={store.retryNow} className="min-h-10 shrink-0 rounded-lg border border-warning bg-white px-3">Reintentar</button>
          </div>
        ) : null}
      </div>

      {conflict ? (
        <section role="alert" className="mb-4 space-y-3 rounded-[var(--radius-card)] border-2 border-warning bg-amber-50 p-4">
          <p className="text-base font-bold text-warning">Esta visita también se cambió en otro teléfono.</p>
          <p className="text-base">¿Con cuál te quedas? La otra versión se reemplaza.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => store.resolve("mine")} className={primary}>La de este teléfono</button>
            <button type="button" onClick={() => store.resolve("theirs")} className={secondary}>La del otro teléfono</button>
          </div>
        </section>
      ) : null}
      {problem ? <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-base text-danger">{problem}</p> : null}

      {step === 0 ? (
        <div className="space-y-4">
          <section className={card}>
            <h2 className="text-xl font-bold">¿Qué quieren hacer?</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {roomTypes.map((r) => (
                <Chip key={r.value} on={d.roomType === r.value} onClick={() => update((x) => ({ ...x, roomType: x.roomType === r.value ? null : r.value }))}><span aria-hidden>{icons[r.value]}</span> {r.label}</Chip>
              ))}
            </div>
          </section>

          <section className={card}>
            <h2 className="text-xl font-bold">Grabar la conversación</h2>
            <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-3 py-2 text-base has-[:checked]:border-success has-[:checked]:bg-emerald-50">
              <input type="checkbox" checked={d.audioConsent} disabled={recorder.recording} onChange={(e) => update((x) => ({ ...x, audioConsent: e.target.checked }))} className="h-5 w-5 shrink-0 accent-[var(--color-success)]" />
              Le pregunté al cliente y acepta que grabe
            </label>
            {d.audios.map((a, i) => (
              <div key={a.path} className="rounded-xl bg-slate-50 p-3 text-base">
                <p className="font-semibold">Audio {i + 1} · {clock(a.seconds)}</p>
                {a.text ? <p className="mt-1 whitespace-pre-line">“{a.text}”</p>
                  : reading.includes(a.path) ? <p className="mt-1 animate-pulse text-ink-muted">Pasando a texto…</p>
                    : <button type="button" onClick={() => void readAudio(a.path)} className="min-h-11 text-base font-semibold text-brand-blue">Guardado. Pasar a texto</button>}
              </div>
            ))}
            {recorder.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-base text-danger">{recorder.error}</p> : null}
            {!recorder.recording && d.audios.length < MAX_VISIT_AUDIOS ? (
              <button type="button" onClick={recorder.start} disabled={!d.audioConsent} className={`${primary} w-full`}><span aria-hidden>🎤</span> {d.audios.length ? "Grabar otro audio" : "Empezar a grabar"}</button>
            ) : null}
            <p className="text-sm text-ink-muted">{recorder.recording ? "Puedes seguir con las preguntas y las medidas mientras graba. No bloquees el teléfono." : "Hasta 10 minutos por audio. También puedes solo escribir."}</p>
          </section>

          <section className={card}>
            <h2 className="text-xl font-bold">Preguntas</h2>
            {wantFields.map((f) => (
              <label key={f.key} className="block text-base font-semibold">
                {f.label}
                <textarea rows={f.max > 500 ? 2 : 1} maxLength={f.max} value={d.wants[f.key]} placeholder={f.placeholder}
                  onChange={(e) => { const v = e.target.value; update((x) => ({ ...x, wants: { ...x.wants, [f.key]: v } })); }}
                  className={`${input} border-line font-normal`} />
              </label>
            ))}
          </section>

          <section className={card}>
            <h2 className="text-xl font-bold">Fotos de ideas</h2>
            <p className="text-sm text-ink-muted">Las que te muestren o te manden de lo que les gusta.</p>
            {groupPhotos("ideaPhotos", "Agregar fotos de ideas")}
          </section>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="space-y-4">
          <section className={card}>
            <h2 className="text-xl font-bold">Foto general del lugar</h2>
            <p className="text-sm text-ink-muted">Desde la entrada, que se vea todo el espacio donde va el mueble.</p>
            {groupPhotos("generalPhotos", "Tomar foto general")}
          </section>
          <section className={card}>
            <h2 className="text-xl font-bold">¿Qué paredes vas a medir?</h2>
            <p className="text-sm text-ink-muted">Párate en la entrada mirando hacia adentro. Las medidas van en centímetros.</p>
            <div className="grid grid-cols-2 gap-2">
              {wallSides.map((s) => <Chip key={s.value} on={d.walls.some((w) => w.side === s.value)} onClick={() => toggleWall(s.value)}>{s.label}</Chip>)}
            </div>
          </section>
          {wallSides.flatMap((s) => d.walls.filter((w) => w.side === s.value)).map((w) => (
            <WallEditor key={w.id} wall={w} onChange={(part) => setWall(w.id, part)} onRemove={() => toggleWall(w.side)}
              photos={photos(w.id, "Tomar foto de esta pared", w.photos, (x, fn) => ({ ...x, walls: x.walls.map((y) => (y.id === w.id ? { ...y, photos: fn(y.photos) } : y)) }))} />
          ))}
          <section className={card}>
            <h2 className="text-xl font-bold">Fotos de detalles</h2>
            <p className="text-sm text-ink-muted">Tomacorrientes, tuberías, columnas o algo que afecte al mueble.</p>
            {groupPhotos("detailPhotos", "Tomar foto de un detalle")}
          </section>
        </div>
      ) : null}

      {step === 2 ? <ShowCase room={d.roomType} likes={d} onLikes={(fn) => update((x) => ({ ...x, ...fn(x) }))} content={content} /> : null}
      {step === 3 ? <Review key={nextAt} store={store} d={d} busy={busy || Boolean(conflict)} nextAt={nextAt} go={go} visitId={visit.id} /> : null}

      <nav aria-label="Pasos de la visita" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white px-4 pt-3 lg:left-64" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex max-w-3xl gap-3">
          {step > 0 ? <button type="button" onClick={() => go(step - 1)} className={`${secondary} flex-1`}>Atrás</button> : null}
          {step < 3 ? <button type="button" onClick={() => go(step + 1)} className={`${primary} flex-[2]`}>{["Seguir a medidas", "Mostrar ideas", "Revisar"][step]}</button> : null}
        </div>
      </nav>
    </div>
  );
}

function Review({ store, d, busy, nextAt, go, visitId }: { store: VisitStore; d: VisitData; busy: boolean; nextAt: string; go: (n: number) => void; visitId: string }) {
  const [action, setAction] = useState("Enviar la propuesta de diseño");
  const [at, setAt] = useState(nextAt);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = visitMissing(d);
  const ready = d.walls.filter((w) => toWall(w));
  const left = d.walls.filter((w) => !toWall(w));

  async function finish() {
    if (missing.length && !window.confirm("Todavía faltan datos. ¿Terminar la visita así?")) return;
    setSending(true);
    setError(null);
    try {
      if (!(await store.flush())) { setError("No hay señal para terminar. Todo sigue guardado en este teléfono: inténtalo cuando vuelva."); return; }
      const r = await finishVisit(visitId, store.version, { nextAction: action, nextAt: at });
      if (r.error) setError(r.error);
    } catch {
      setError("No se pudo terminar. Revisa la señal e inténtalo otra vez.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      {missing.length ? (
        <section className="space-y-2 rounded-[var(--radius-card)] border border-amber-300 bg-amber-50 p-4">
          <h2 className="text-xl font-bold">Antes de irte, falta esto</h2>
          <ul>
            {missing.map((m) => (
              <li key={m.text} className="border-t border-amber-200 first:border-0">
                <button type="button" onClick={() => go(m.step - 1)} className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-base">
                  <span>{m.text}</span><span aria-hidden className="text-warning">→</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : <p className="rounded-[var(--radius-card)] border border-emerald-200 bg-emerald-50 p-4 text-lg font-bold text-success">✓ Todo completo. No falta nada.</p>}

      <section className={card}>
        <h2 className="text-xl font-bold">Resumen</h2>
        <p className="whitespace-pre-line text-base">{visitSummary(d) || "Todavía no hay nada anotado."}</p>
      </section>

      <section className={card}>
        <h2 className="text-xl font-bold">¿Qué sigue?</h2>
        <label className="block text-base font-semibold">Próximo paso con este cliente
          <input value={action} maxLength={300} onChange={(e) => setAction(e.target.value)} className={`${input} border-line font-normal`} />
        </label>
        <label className="block text-base font-semibold">¿Para cuándo?
          <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className={`${input} border-line font-normal`} />
        </label>
        <p className="text-base text-ink-muted">
          {ready.length ? `Al terminar se crea el diseño en Modular Studio con ${ready.length === 1 ? "1 pared medida" : `${ready.length} paredes medidas`}.` : "Sin paredes medidas no se crea el diseño en Modular Studio."}
          {left.length && ready.length ? ` No pasa la ${left.map((w) => sideLabel(w.side).toLowerCase()).join(" ni la ")}, porque le falta el ancho o el alto.` : ""}
        </p>
        {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-base text-danger">{error}</p> : null}
        {busy ? <p className="text-base font-semibold text-warning">Espera a que terminen de subir las fotos y el audio.</p> : null}
        <button type="button" onClick={finish} disabled={sending || busy || !action.trim() || !at} className="min-h-16 w-full rounded-xl bg-success px-4 text-xl font-bold text-white disabled:opacity-50">{sending ? "Terminando…" : "✓ Terminar visita"}</button>
      </section>
    </div>
  );
}
