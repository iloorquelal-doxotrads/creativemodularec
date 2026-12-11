"use client";

import { useRef, useState, useTransition } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { compressPhoto } from "@/lib/photos";
import { registerPortfolioPhoto } from "./actions";

async function sizeOf(blob: Blob): Promise<{ w: number; h: number }> {
  const bmp = await createImageBitmap(blob);
  const r = { w: bmp.width, h: bmp.height };
  bmp.close();
  return r;
}

export function PortfolioUploader({ itemId }: { itemId: string }) {
  const input = useRef<HTMLInputElement>(null);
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
        const { w, h } = await sizeOf(blob);
        const path = `${itemId}/${crypto.randomUUID()}.jpg`;
        const { error: e } = await supabase.storage.from("portafolio").upload(path, blob, { contentType: "image/jpeg" });
        if (e) throw new Error("No se pudo subir. Revisa tu conexión.");
        const res = await registerPortfolioPhoto(itemId, path, w, h);
        if (res.error) throw new Error(res.error);
        ok++;
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo subir la foto.");
      }
    }
    setStatus(ok ? `Listo: ${ok} foto${ok > 1 ? "s" : ""}.` : null);
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-2">
      <input ref={input} type="file" accept="image/*" multiple className="hidden"
        onChange={(e) => { const f = e.target.files; if (f?.length) start(() => upload(f)); }} />
      <button type="button" disabled={pending} onClick={() => input.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-blue py-4 text-lg font-bold text-white hover:bg-blue-600 disabled:opacity-60">
        📷 {pending ? "Subiendo…" : "Subir fotos del trabajo"}
      </button>
      <p className="text-xs text-ink-muted">Se achican solas para que carguen rápido. Usa fotos con buena luz, del mueble terminado.</p>
      {status ? <p className="text-sm text-success">{status}</p> : null}
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p> : null}
    </div>
  );
}
