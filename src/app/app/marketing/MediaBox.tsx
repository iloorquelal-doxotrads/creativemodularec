"use client";

import { useRef, useState, useTransition } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { MEDIA_BUCKET, MEDIA_MAX_BYTES, MEDIA_MAX_FILES, mediaExtension, mediaPath, type PostMedia } from "@/lib/growth/media";
import { compressPhoto } from "@/lib/photos";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { deleteMedia, mediaUploaded } from "./actions";

async function readFiles(media: PostMedia[]): Promise<File[]> {
  return Promise.all(media.map(async (m) => {
    const res = await fetch(m.url);
    if (!res.ok) throw new Error("No se pudo leer un archivo. Revisa tu conexión.");
    const blob = await res.blob();
    return new File([blob], m.name, { type: blob.type });
  }));
}

function download(files: File[]) {
  for (const f of files) {
    const url = URL.createObjectURL(f);
    const a = document.createElement("a");
    a.href = url;
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

/** Fotos y videos de la publicación: verlos, guardarlos en el teléfono y agregar más. */
export function MediaBox({ postId, media }: { postId: string; media: PostMedia[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState<{ key: string; files: File[] } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const key = media.map((m) => m.path).join("|");

  async function upload(files: File[]) {
    setError(null);
    const room = MEDIA_MAX_FILES - media.length;
    if (files.length > room) { setError(`Caben hasta ${MEDIA_MAX_FILES} archivos por publicación. Puedes agregar ${Math.max(0, room)} más.`); return; }
    const supabase = createSupabaseBrowserClient();
    const stamp = Date.now();
    let ok = 0;
    for (const [i, file] of files.entries()) {
      setStatus(`Subiendo ${i + 1} de ${files.length}…`);
      try {
        let body: Blob = file;
        let ext = mediaExtension(file.type);
        if (!ext) {
          if (file.type.startsWith("video/")) throw new Error("Ese video no se puede guardar. Usa MP4 o MOV.");
          body = await compressPhoto(file, { maxSide: 2160, targetBytes: 1_500_000 });
          ext = "jpg";
        }
        if (body.size > MEDIA_MAX_BYTES) throw new Error(`"${file.name}" pesa más de 50 MB. Recórtalo o bájale la calidad.`);
        const { error: e } = await supabase.storage.from(MEDIA_BUCKET)
          .upload(mediaPath(postId, stamp, i, crypto.randomUUID(), ext), body, { contentType: body.type });
        if (e) throw new Error("No se pudo subir. Revisa tu conexión e intenta otra vez.");
        ok++;
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo subir el archivo.");
      }
    }
    setStatus(ok ? `Listo: ${ok} archivo${ok > 1 ? "s" : ""}.` : null);
    if (input.current) input.current.value = "";
    if (ok) await mediaUploaded();
  }

  // El teléfono solo deja compartir justo después de un toque. Si la descarga
  // demora, el archivo queda listo y se pide un segundo toque.
  async function save() {
    setError(null);
    try {
      let files = ready?.key === key ? ready.files : null;
      if (!files) {
        setStatus("Preparando…");
        files = await readFiles(media);
        setReady({ key, files });
      }
      setStatus(null);
      const phone = window.matchMedia("(pointer: coarse)").matches;
      if (!phone || !navigator.canShare?.({ files })) { download(files); return; }
      await navigator.share({ files });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      if (e instanceof DOMException && e.name === "NotAllowedError") { setStatus("Ya está listo. Toca el botón otra vez."); return; }
      setStatus(null);
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    }
  }

  return (
    <div className="space-y-3">
      {media.length ? (
        <>
          <ul className={`grid gap-2 ${media.length > 1 ? "grid-cols-3" : "max-w-56 grid-cols-1"}`}>
            {media.map((m, i) => (
              <li key={m.path} className="relative">
                {m.kind === "video"
                  ? <video src={`${m.url}#t=0.1`} controls playsInline preload="metadata" className="max-h-96 w-full rounded-lg bg-black" />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <a href={m.url} target="_blank" rel="noreferrer"><img src={m.url} alt={`Foto ${i + 1}`} className="w-full rounded-lg" /></a>}
                <button type="button" disabled={pending} aria-label={`Quitar archivo ${i + 1}`}
                  onClick={() => { if (confirm("¿Quitar este archivo?")) start(async () => { const r = await deleteMedia(postId, m.path); setError(r.error ?? null); }); }}
                  className="absolute right-1 top-1 h-8 w-8 rounded-full bg-black/60 text-sm text-white">✕</button>
              </li>
            ))}
          </ul>
          <button type="button" disabled={pending} onClick={() => start(save)} className={buttonClasses("primary", "w-full sm:w-auto")}>
            📲 Guardar o compartir {media.length > 1 ? `los ${media.length} archivos` : media[0].kind === "video" ? "el video" : "la foto"}
          </button>
        </>
      ) : <p className="rounded-lg bg-surface-muted p-3 text-sm text-ink-muted">Todavía no tiene foto ni video.</p>}
      <input ref={input} type="file" accept="image/*,video/mp4,video/quicktime" multiple className="hidden"
        onChange={(e) => { const f = [...(e.target.files ?? [])]; if (f.length) start(() => upload(f)); }} />
      <button type="button" disabled={pending} onClick={() => input.current?.click()} className={buttonClasses("secondary", "w-full sm:w-auto")}>
        {pending ? "Un momento…" : media.length ? "+ Agregar otro archivo" : "+ Agregar foto o video"}
      </button>
      {status ? <p role="status" className="text-sm text-success">{status}</p> : null}
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p> : null}
    </div>
  );
}
