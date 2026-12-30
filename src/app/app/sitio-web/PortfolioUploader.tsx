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
  const [enhance, setEnhance] = useState(true);

  async function upload(files: FileList) {
    setError(null);
    const supabase = createSupabaseBrowserClient();
    let ok = 0;
    for (const [i, file] of [...files].entries()) {
      setStatus(`Subiendo foto ${i + 1} de ${files.length}…`);
      try {
        const blob = await compressPhoto(file, { maxSide: 2160, targetBytes: 700_000, enhance });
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
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={enhance} onChange={(e) => setEnhance(e.target.checked)} className="h-5 w-5" />
        Mejorar luz y contraste automáticamente (suave, no cambia los colores)
      </label>
      <p className="text-xs text-ink-muted">Se guardan en buena calidad y livianas. Usa fotos del mueble terminado, con buena luz y sin personas.</p>
      {status ? <p className="text-sm text-success">{status}</p> : null}
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p> : null}
    </div>
  );
}
