"use client";

import { useState, useTransition } from "react";
import { formatDateTime } from "@/lib/dates";
import { addStudioNote, deleteStudioNote, setStudioNoteDone } from "../actions";
import type { StudioNote } from "../load";
import { toNoteImage, toSmallPng } from "./images";

/**
 * Pedidos y fotos del diseño: un espacio para escribir los cambios que se
 * quieren hacer y subir imágenes (por ejemplo, el logo que envía el cliente).
 */
export function StudioNotes({ spaceId, initial, canEdit, onUseAsLogo }: {
  spaceId: string;
  initial: StudioNote[];
  canEdit: boolean;
  onUseAsLogo?: (logo: string) => void;
}) {
  const [notes, setNotes] = useState(initial);
  const [body, setBody] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [, startTransition] = useTransition();

  const pending = notes.filter((n) => !n.doneAt);
  const shown = showDone ? notes : pending;

  const send = () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    startTransition(async () => {
      const r = await addStudioNote(spaceId, { body, image });
      setBusy(false);
      if (!r.ok) { setError(r.error); return; }
      setNotes((ns) => [...ns, { id: r.id, body: body.trim() || null, image, doneAt: null, createdAt: r.createdAt, author: "Tú" }]);
      setBody("");
      setImage(null);
    });
  };

  const toggleDone = (n: StudioNote) => {
    const done = !n.doneAt;
    setNotes((ns) => ns.map((x) => (x.id === n.id ? { ...x, doneAt: done ? new Date().toISOString() : null } : x)));
    startTransition(async () => {
      const r = await setStudioNoteDone(n.id, done);
      if (!r.ok) { setError(r.error); setNotes((ns) => ns.map((x) => (x.id === n.id ? n : x))); }
    });
  };

  const remove = (n: StudioNote) => {
    if (!window.confirm("¿Borrar este pedido?")) return;
    setNotes((ns) => ns.filter((x) => x.id !== n.id));
    startTransition(async () => {
      const r = await deleteStudioNote(n.id);
      if (!r.ok) { setError(r.error); setNotes((ns) => [...ns, n].sort((a, b) => a.createdAt.localeCompare(b.createdAt))); }
    });
  };

  const applyLogo = async (src: string) => {
    if (!onUseAsLogo) return;
    try { setError(null); onUseAsLogo(await toSmallPng(src)); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo usar la imagen."); }
  };

  return (
    <div className="mt-3 rounded-[var(--radius-card)] border border-line bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold">
          Pedidos y fotos del diseño{" "}
          <span className="font-normal text-ink-muted">· {pending.length ? `${pending.length} por hacer` : "nada pendiente"}</span>
        </p>
        {notes.length > pending.length ? (
          <button type="button" onClick={() => setShowDone((v) => !v)} className="text-xs font-semibold text-brand-blue">
            {showDone ? "Ocultar los hechos" : `Ver también los hechos (${notes.length - pending.length})`}
          </button>
        ) : null}
      </div>

      {shown.length ? (
        <ul className="mt-2 max-h-[28rem] space-y-2 overflow-y-auto">
          {shown.map((n) => (
            <li key={n.id} className={`rounded-xl border p-2.5 ${n.doneAt ? "border-line bg-slate-50 opacity-70" : "border-blue-100 bg-blue-50/50"}`}>
              <p className="text-xs text-ink-muted">{n.author ?? "Equipo"} · {formatDateTime(n.createdAt)}{n.doneAt ? " · ✓ hecho" : ""}</p>
              {n.body ? <p className={`mt-1 whitespace-pre-wrap text-sm ${n.doneAt ? "line-through" : ""}`}>{n.body}</p> : null}
              {n.image ? (
                <a href={n.image} target="_blank" rel="noopener" className="mt-2 block w-fit">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={n.image} alt="Imagen del pedido" className="max-h-48 max-w-full rounded-lg border border-line bg-white object-contain" />
                </a>
              ) : null}
              {canEdit ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => toggleDone(n)}
                    className="min-h-9 rounded-lg border border-line bg-white px-3 text-xs font-semibold">
                    {n.doneAt ? "Volver a pendiente" : "✓ Marcar hecho"}
                  </button>
                  {n.image && onUseAsLogo ? (
                    <button type="button" onClick={() => applyLogo(n.image!)}
                      className="min-h-9 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-brand-deep">
                      Usar como logo del cliente
                    </button>
                  ) : null}
                  <button type="button" onClick={() => remove(n)} className="min-h-9 rounded-lg px-2 text-xs text-ink-muted hover:text-danger">
                    Borrar
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">Aquí puedes escribir los cambios que quieres en este diseño y subir imágenes, como el logo del cliente.</p>
      )}

      {canEdit ? (
        <div className="mt-3 space-y-2">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={4000}
            placeholder="Escribe el cambio que quieres (por ejemplo: quitar la tira dorada horizontal)"
            className="block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base" />
          {image ? (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-slate-50 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt="Imagen adjunta" className="h-14 max-w-[50%] rounded object-contain" />
              <button type="button" onClick={() => setImage(null)} className="text-sm font-semibold text-danger">Quitar imagen</button>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold">
              📎 Adjuntar imagen
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try { setError(null); setImage(await toNoteImage(f)); } catch (err) { setError(err instanceof Error ? err.message : "No se pudo usar la imagen."); }
              }} />
            </label>
            <button type="button" onClick={send} disabled={busy || (!body.trim() && !image)}
              className="min-h-11 rounded-xl bg-brand-blue px-5 text-sm font-semibold text-white disabled:opacity-50">
              {busy ? "Guardando…" : "Guardar pedido"}
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
    </div>
  );
}
