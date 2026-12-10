"use client";

import { useState, type ReactNode } from "react";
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

const basePalette = ["#ffffff", "#f5f5f4", "#d6d3d1", "#a8a29e", "#57534e", "#1f2937", "#000000", "#c8a27a", "#8b5a2b", "#0f766e", "#006ebd", "#033d90", "#be123c", "#f59e0b"];

/** Selector de color con muestras rápidas (incluye los colores ya usados en el diseño). */
export function ColorPicker({ label, value, onChange, used = [] }: { label: string; value: string; onChange: (v: string) => void; used?: string[] }) {
  const swatches = [...new Set([...used, ...basePalette])].slice(0, 18);
  return (
    <div className="text-sm font-medium text-ink">
      {label}
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {swatches.map((c) => (
          <button
            key={c} type="button" onClick={() => onChange(c)} aria-label={`Color ${c}`}
            className={`h-8 w-8 rounded-lg border shadow-sm ${c === value ? "ring-2 ring-brand-blue ring-offset-1" : "border-line"}`}
            style={{ background: c }}
          />
        ))}
        <label className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-line px-2 text-xs text-ink-muted hover:border-brand-blue">
          Otro
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0" />
        </label>
      </div>
    </div>
  );
}
