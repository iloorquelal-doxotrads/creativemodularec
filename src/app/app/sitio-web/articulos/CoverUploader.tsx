"use client";

import { useRef, useState, useTransition } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { compressPhoto } from "@/lib/photos";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { setArticleCover } from "./actions";

export function CoverUploader({ articleId, hasPhoto }: { articleId: string; hasPhoto: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function upload(file: File) {
    setError(null);
    try {
      const blob = await compressPhoto(file, { maxSide: 1600, targetBytes: 400_000 });
      const path = `articulos/${articleId}/${crypto.randomUUID()}.jpg`;
      const { error: e } = await createSupabaseBrowserClient().storage.from("portafolio").upload(path, blob, { contentType: "image/jpeg" });
      if (e) throw new Error("No se pudo subir. Revisa tu conexión.");
      const res = await setArticleCover(articleId, path);
      if (res.error) throw new Error(res.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la foto.");
    }
    if (input.current) input.current.value = "";
  }

  return (
    <div className="mt-3 space-y-2">
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) start(() => upload(f)); }} />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => input.current?.click()} className={buttonClasses("secondary")}>{pending ? "Subiendo…" : "Subir otra portada"}</button>
        {hasPhoto ? <button type="button" disabled={pending} onClick={() => start(async () => { const r = await setArticleCover(articleId, null); setError(r.error ?? null); })} className={buttonClasses("ghost")}>Quitar mi foto</button> : null}
      </div>
      <p className="text-xs text-ink-muted">Usa fotos tuyas o de tus trabajos. No uses fotos de otras páginas o de Pinterest: tienen dueño.</p>
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p> : null}
    </div>
  );
}
