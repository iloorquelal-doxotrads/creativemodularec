"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Upload } from "@/lib/visits/store";

export const card = "space-y-4 rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)] sm:p-5";
export const input = "mt-1 block w-full rounded-xl border bg-white px-3 py-2.5 text-base text-ink focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-blue-200";

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-12 rounded-xl border px-3 py-2 text-base ${on ? "border-brand-blue bg-brand-blue font-bold text-white" : "border-line bg-white text-ink"}`}>
      {children}
    </button>
  );
}

/** Medida en centímetros. Se guarda tal como se escribe. */
export function Measure({ label, value, onChange, problem }: { label: string; value: string; onChange: (v: string) => void; problem: string | null }) {
  const [touched, setTouched] = useState(false);
  const show = touched && problem;
  return (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <span className="relative block">
        <input value={value} inputMode="decimal" autoComplete="off" maxLength={20} aria-invalid={Boolean(show)}
          onChange={(e) => { setTouched(false); onChange(e.target.value); }} onBlur={() => setTouched(true)}
          className={`${input} pr-11 text-lg font-semibold tabular-nums ${show ? "border-danger" : "border-line"}`} />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-normal text-ink-muted">cm</span>
      </span>
      {show ? <span role="alert" className="mt-1 block text-sm font-normal text-danger">{problem}</span> : null}
    </label>
  );
}

/** Fotos de un grupo o de una pared: tomar, ver y quitar. */
export function Photos({ label, paths, pending, uploading, urls, max, onFiles, onRemove, onDrop }: {
  label: string; paths: string[]; pending: Upload[]; uploading: boolean; urls: Map<string, string>; max: number;
  onFiles: (files: File[]) => void; onRemove: (path: string) => void; onDrop: (key: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const room = max - paths.length - pending.length;
  const confirmed = (fn: () => void) => { if (window.confirm("¿Quitar esta foto?")) fn(); };
  return (
    <div>
      {paths.length + pending.length ? (
        <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {paths.map((p, i) => (
            <Thumb key={p} src={urls.get(p) ?? null} alt={`${label}, foto ${i + 1}`} onRemove={() => confirmed(() => onRemove(p))} />
          ))}
          {pending.map((u) => (
            <Thumb key={u.key} src={u.preview} alt="Foto sin subir" note={uploading ? "Subiendo…" : "Sin subir"} onRemove={() => confirmed(() => onDrop(u.key))} />
          ))}
        </ul>
      ) : null}
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" aria-label={label}
        onChange={(e) => { const files = [...(e.target.files ?? [])].slice(0, room); e.target.value = ""; if (files.length) onFiles(files); }} />
      {room > 0 ? (
        <button type="button" onClick={() => ref.current?.click()}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-blue bg-blue-50 px-3 text-base font-bold text-brand-deep">
          <span aria-hidden>📷</span> {paths.length + pending.length ? "Agregar otra foto" : label}
        </button>
      ) : <p className="text-sm text-ink-muted">Llegaste al máximo de {max} fotos aquí.</p>}
    </div>
  );
}

function Thumb({ src, alt, note, onRemove }: { src: string | null; alt: string; note?: string; onRemove: () => void }) {
  return (
    <li className="relative">
      {src ? (
        <a href={src} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} className="aspect-square w-full rounded-lg border border-line bg-slate-100 object-cover" />
        </a>
      ) : <span className="flex aspect-square w-full items-center justify-center rounded-lg border border-line bg-slate-100 text-sm text-ink-muted">Foto</span>}
      {note ? <span className="absolute inset-x-1 bottom-1 rounded bg-warning px-1 text-center text-xs font-semibold text-white">{note}</span> : null}
      <button type="button" onClick={onRemove} aria-label={`Quitar: ${alt}`}
        className="absolute right-0 top-0 flex h-10 w-10 items-start justify-end p-1"><span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full bg-ink/75 text-sm text-white">×</span></button>
    </li>
  );
}
