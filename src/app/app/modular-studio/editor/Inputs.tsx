"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { basePalette, builtInImages, findImage } from "@/lib/studio/colorImages";
import type { ColorImage } from "@/lib/studio/types";
import { ColorPhotoForm } from "./ColorPhotoForm";
import { cm, parseCm } from "@/lib/studio/units";

/** Campo de medida en centímetros (guarda en mm). Acepta coma o punto. */
export function CmField({
  label, value, onChange, optional = false, hint, min = 0,
}: { label: string; value: number | null; onChange: (mm: number | null) => void; optional?: boolean; hint?: ReactNode; min?: number }) {
  const shown = value === null ? "" : cm(value).replace(/\./g, "");
  const [draft, setDraft] = useState(shown);
  const [bad, setBad] = useState(false);
  const [prev, setPrev] = useState(shown);
  if (prev !== shown) { setPrev(shown); setDraft(shown); setBad(false); }

  const commit = () => {
    if (!draft.trim()) {
      if (optional) { onChange(null); setBad(false); } else { setDraft(shown); }
      return;
    }
    const mm = parseCm(draft.replace(/\s/g, ""));
    if (mm === null || mm < min) { setBad(true); return; }
    setBad(false);
    if (mm !== value) onChange(mm);
  };

  return (
    <label className="block text-sm font-medium text-ink">
      {label}
      <div className="relative mt-1">
        <input
          value={draft}
          inputMode="decimal"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") { e.currentTarget.blur(); } }}
          placeholder={optional ? "—" : ""}
          className={`block w-full rounded-[var(--radius-control)] border bg-white py-2.5 pl-3 pr-10 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-200 ${bad ? "border-danger" : "border-line focus:border-brand-blue"}`}
        />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-muted">cm</span>
      </div>
      {bad ? <span className="mt-1 block text-xs text-danger">Escribe un número, por ejemplo 60 o 60,5.</span> : null}
      {hint && !bad ? <span className="mt-1 block text-xs font-normal text-ink-muted">{hint}</span> : null}
    </label>
  );
}

/** Contador con botones grandes de − y +. */
export function Stepper({ label, value, onChange, min = 0, max = 12 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="text-sm font-medium text-ink">
      {label}
      <div className="mt-1 flex items-center gap-2">
        <button type="button" aria-label={`Menos ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}
          className="h-11 w-11 rounded-xl border border-line bg-white text-xl font-bold text-brand-deep hover:bg-blue-50 disabled:opacity-40">−</button>
        <span className="w-8 text-center font-heading text-xl font-bold" aria-live="polite">{value}</span>
        <button type="button" aria-label={`Más ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}
          className="h-11 w-11 rounded-xl border border-line bg-white text-xl font-bold text-brand-deep hover:bg-blue-50 disabled:opacity-40">+</button>
      </div>
    </div>
  );
}

/** Texto que se guarda al salir del campo. */
export function TextInput({ label, value, onChange, placeholder, multiline = false, maxLength = 200 }: { label: string; value: string | null; onChange: (v: string | null) => void; placeholder?: string; multiline?: boolean; maxLength?: number }) {
  const [draft, setDraft] = useState(value ?? "");
  const [prev, setPrev] = useState(value);
  if (prev !== value) { setPrev(value); setDraft(value ?? ""); }
  const commit = () => { const v = draft.trim() || null; if (v !== value) onChange(v); };
  const cls = "mt-1 block w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2.5 text-base shadow-sm focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-blue-200 sm:text-sm";
  return (
    <label className="block text-sm font-medium text-ink">
      {label}
      {multiline ? (
        <textarea rows={3} value={draft} maxLength={maxLength} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} onBlur={commit} className={cls} />
      ) : (
        <input value={draft} maxLength={maxLength} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={cls} />
      )}
    </label>
  );
}

/** Fotos de planchas disponibles en todos los selectores de color. */
export type ColorPhotos = { images: ColorImage[]; onAdd: (i: ColorImage) => void; onArchive: (i: ColorImage) => void };
export const ColorPhotosContext = createContext<ColorPhotos>({ images: [], onAdd: () => {}, onArchive: () => {} });

const photoStyle = (i: ColorImage) => ({ backgroundColor: i.color, backgroundImage: `url(${i.url})`, backgroundSize: "cover" });

/**
 * Selector de color con muestras rápidas (incluye los colores ya usados en el
 * diseño) y con fotos de planchas. `local` agrega ladrillo, porcelanato y techo.
 */
export function ColorPicker({ label, value, onChange, used = [], local = false }: {
  label: string; value: string; onChange: (v: string) => void; used?: string[]; local?: boolean;
}) {
  const { images, onAdd, onArchive } = useContext(ColorPhotosContext);
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const current = findImage(images, value);
  const swatches = [...new Set([...used, ...basePalette])].filter((c) => !findImage(images, c)).slice(0, 18);
  const photos = [...(local ? builtInImages : []), ...images.filter((i) => !i.archived || i.color === value)];
  const pick = (c: string) => { setConfirm(false); onChange(c); };
  return (
    <div className="text-sm font-medium text-ink">
      {label}{current ? <span className="font-normal text-ink-muted">: {current.name}</span> : null}
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {swatches.map((c) => (
          <button
            key={c} type="button" onClick={() => pick(c)} aria-label={`Color ${c}`} aria-pressed={c === value}
            className={`h-8 w-8 rounded-lg border shadow-sm ${c === value ? "ring-2 ring-brand-blue ring-offset-1" : "border-line"}`}
            style={{ background: c }}
          />
        ))}
        <label className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-line px-2 text-xs text-ink-muted hover:border-brand-blue">
          Otro
          <input type="color" value={value} onChange={(e) => pick(e.target.value)} className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0" />
        </label>
      </div>
      <div className="mt-2 flex flex-wrap items-start gap-1.5">
        {photos.map((i) => (
          <button key={i.color} type="button" onClick={() => pick(i.color)} title={i.name} aria-label={i.name} aria-pressed={i.color === value}
            className={`w-16 overflow-hidden rounded-lg border bg-white text-left shadow-sm ${i.color === value ? "ring-2 ring-brand-blue ring-offset-1" : "border-line"}`}>
            <span className="block h-10" style={photoStyle(i)} />
            <span className="block truncate px-1 py-0.5 text-[11px] font-normal">{i.name}</span>
          </button>
        ))}
        <button type="button" onClick={() => setAdding(true)}
          className="flex h-[3.75rem] w-20 items-center justify-center rounded-lg border border-dashed border-brand-blue px-1 text-center text-xs font-semibold text-brand-blue hover:bg-blue-50">
          📷 Subir foto de plancha
        </button>
      </div>
      {current?.id && !current.archived ? (
        confirm ? (
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-normal">
            ¿Quitar “{current.name}” de la lista? Los diseños que ya la usan no cambian.
            <button type="button" className="font-semibold text-danger" onClick={() => { setConfirm(false); onArchive(current); }}>Sí, quitar</button>
            <button type="button" className="font-semibold text-brand-deep" onClick={() => setConfirm(false)}>No</button>
          </p>
        ) : <button type="button" onClick={() => setConfirm(true)} className="mt-1.5 text-xs font-normal text-ink-muted hover:text-danger">Quitar “{current.name}” de la lista</button>
      ) : null}
      {adding ? <ColorPhotoForm onClose={() => setAdding(false)} onSaved={(i) => { setAdding(false); onAdd(i); pick(i.color); }} /> : null}
    </div>
  );
}
