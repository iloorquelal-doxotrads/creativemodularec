"use client";

import { useRef, useState, useTransition } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { compressPhoto, photoPath } from "@/lib/photos";
import { registerPhoto } from "../../photo-actions";

/** Botón grande para tomar o elegir fotos (varias a la vez). */
export function PhotoUploader({ taskId, projectId }: { taskId: string; projectId: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function upload(files: FileList) {
    setError(null);
    const supabase = createSupabaseBrowserClient();
    let ok = 0;
    for (const [i, file] of [...files].entries()) {
      setStatus(`Subiendo foto ${i + 1} de ${files.length}…`);
      try {
        const blob = await compressPhoto(file);
        const path = photoPath(projectId, taskId, crypto.randomUUID());
        const { error: upErr } = await supabase.storage.from("fotos").upload(path, blob, { contentType: "image/jpeg", upsert: false });
        if (upErr) throw new Error("No se pudo subir. Revisa tu conexión.");
        const res = await registerPhoto(taskId, path, blob.size, caption);
        if (res.error) throw new Error(res.error);
        ok++;
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo subir la foto.");
      }
    }
    setStatus(ok ? `Listo: ${ok} foto${ok > 1 ? "s" : ""} guardada${ok > 1 ? "s" : ""}.` : null);
    setCaption("");
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-2">
      <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} placeholder="Nota de la foto (opcional)"
        className="block w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2.5 text-base sm:text-sm" />
      <input ref={input} type="file" accept="image/*" multiple className="hidden"
        onChange={(e) => { const f = e.target.files; if (f?.length) start(() => upload(f)); }} />
      <button type="button" disabled={pending} onClick={() => input.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-blue py-4 text-lg font-bold text-white hover:bg-blue-600 disabled:opacity-60">
        📷 {pending ? "Subiendo…" : "Tomar o subir foto"}
      </button>
      {status ? <p className="text-sm text-success" aria-live="polite">{status}</p> : null}
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p> : null}
    </div>
  );
}
