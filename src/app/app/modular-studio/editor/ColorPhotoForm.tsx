"use client";

import { useState } from "react";
import { SHEET_W_MM } from "@/lib/studio/colorImages";
import type { ColorImage } from "@/lib/studio/types";
import { cm, parseCm } from "@/lib/studio/units";
import { addColorImage } from "../actions";
import { toColorPhoto, type ColorPhoto } from "./images";

/** Subir la foto de una plancha y guardarla como color. */
export function ColorPhotoForm({ onClose, onSaved }: { onClose: () => void; onSaved: (i: ColorImage) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [turns, setTurns] = useState(0);
  const [photo, setPhoto] = useState<ColorPhoto | null>(null);
  const [name, setName] = useState("");
  const [width, setWidth] = useState(cm(SHEET_W_MM).replace(/\./g, ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (f: File, t: number) => {
    setError(null);
    try { setPhoto(await toColorPhoto(f, t)); setFile(f); setTurns(t); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo abrir la foto."); }
  };
  const mm = parseCm(width.replace(/\s/g, ""));
  const heightMm = photo && mm ? Math.round((mm * photo.height) / photo.width) : null;

  const save = async () => {
    if (!photo) return;
    if (name.trim().length < 2) { setError("Escribe el nombre del color, por ejemplo “Roble claro Pelíkano”."); return; }
    if (!mm || !heightMm || mm < 50 || mm > 10000) { setError("Escribe cuánto mide de ancho lo que se ve en la foto."); return; }
    setBusy(true);
    setError(null);
    try {
      const r = await addColorImage({ name, image: photo.data, color: photo.color, width: mm, height: heightMm });
      if (r.ok) onSaved(r.image); else setError(r.error);
    } catch {
      setError("No se pudo guardar. Revisa el internet y prueba otra vez.");
    } finally {
      setBusy(false);
    }
  };

  const field = "mt-1 block w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2.5 text-base focus:border-brand-blue focus:outline-none";
  return (
    <div className="mt-2 space-y-3 rounded-xl border border-brand-blue bg-blue-50/40 p-3">
      <p className="font-semibold text-brand-deep">Color con foto de la plancha</p>
      {photo ? (
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.data} alt="Foto de la plancha" className="max-h-40 max-w-[55%] rounded-lg border border-line object-contain" />
          <button type="button" onClick={() => file && void load(file, (turns + 1) % 4)} className="min-h-11 rounded-xl border border-brand-deep bg-white px-3 text-sm font-semibold text-brand-deep">↻ Girar</button>
        </div>
      ) : null}
      <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-dashed border-brand-blue bg-white px-4 text-sm font-semibold text-brand-blue">
        {photo ? "Cambiar foto" : "Elegir foto"}
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void load(f, 0); }} />
      </label>
      {photo ? (
        <>
          <label className="block">Nombre del color
            <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Roble claro Pelíkano" className={field} />
          </label>
          <label className="block">Ancho real de lo que se ve (cm)
            <input value={width} inputMode="decimal" onChange={(e) => setWidth(e.target.value)} className={field} />
            <span className="mt-1 block text-xs font-normal text-ink-muted">Plancha completa: {cm(SHEET_W_MM)} cm. Si es solo un pedazo o una muestra, escribe cuánto mide.{heightMm ? ` Alto: ${cm(heightMm)} cm.` : ""}</span>
          </label>
        </>
      ) : <p className="text-xs font-normal text-ink-muted">Mejor de frente, con buena luz y sin sombras. Si la madera tiene veta, gírala para que quede como irá en el mueble.</p>}
      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        {photo ? <button type="button" disabled={busy} onClick={() => void save()} className="min-h-11 rounded-xl bg-brand-blue px-4 text-sm font-semibold text-white disabled:opacity-40">{busy ? "Guardando…" : "Guardar y usar"}</button> : null}
        <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-line bg-white px-4 text-sm font-semibold">Cancelar</button>
      </div>
    </div>
  );
}
