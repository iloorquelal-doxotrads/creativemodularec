"use client";

import { useState, useTransition } from "react";
import { FEED, STORY, containRect, coverCrop, instagramCaption, shouldFit, type CaptionInput } from "@/lib/instagram";
import { buildZip, type ZipEntry } from "@/lib/zip";

type Photo = { url: string };

async function loadBitmap(url: string): Promise<ImageBitmap> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("No se pudo leer una foto. Revisa tu conexión.");
  return createImageBitmap(await res.blob());
}

/** Fondo difuminado hecho con la misma foto (funciona en todos los celulares). */
function blurredBackground(ctx: CanvasRenderingContext2D, img: ImageBitmap, w: number, h: number) {
  const tiny = document.createElement("canvas");
  tiny.width = Math.max(1, Math.round(w / 40));
  tiny.height = Math.max(1, Math.round(h / 40));
  const t = tiny.getContext("2d")!;
  const c = coverCrop(img.width, img.height, w, h);
  t.drawImage(img, c.x, c.y, c.w, c.h, 0, 0, tiny.width, tiny.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tiny, 0, 0, w, h);
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(0, 0, w, h);
}

async function render(img: ImageBitmap, size: { w: number; h: number }, alwaysFit: boolean): Promise<Uint8Array> {
  const cv = document.createElement("canvas");
  cv.width = size.w;
  cv.height = size.h;
  const ctx = cv.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  if (alwaysFit || shouldFit(img.width, img.height, size.w, size.h)) {
    blurredBackground(ctx, img, size.w, size.h);
    const r = containRect(img.width, img.height, size.w, size.h);
    ctx.drawImage(img, r.x, r.y, r.w, r.h);
  } else {
    const c = coverCrop(img.width, img.height, size.w, size.h);
    ctx.drawImage(img, c.x, c.y, c.w, c.h, 0, 0, size.w, size.h);
  }
  const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, "image/jpeg", 0.92));
  if (!blob) throw new Error("No se pudo preparar una foto.");
  return new Uint8Array(await blob.arrayBuffer());
}

export function InstagramKit({ slug, item, photos }: { slug: string; item: CaptionInput; photos: Photo[] }) {
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const caption = instagramCaption(item);

  async function make() {
    setError(null);
    try {
      const entries: ZipEntry[] = [];
      const enc = new TextEncoder();
      for (const [i, p] of photos.entries()) {
        setStatus(`Preparando foto ${i + 1} de ${photos.length}…`);
        const img = await loadBitmap(p.url);
        const n = String(i + 1).padStart(2, "0");
        entries.push({ name: `${slug}/1-publicacion/${n}.jpg`, data: await render(img, FEED, false) });
        entries.push({ name: `${slug}/2-historias/${n}.jpg`, data: await render(img, STORY, true) });
        img.close();
      }
      entries.push({ name: `${slug}/texto-para-instagram.txt`, data: enc.encode(caption + "\n") });
      entries.push({ name: `${slug}/LEEME.txt`, data: enc.encode([
        "Carpeta lista para Instagram — CreativeModularEC",
        "",
        "1-publicacion: fotos 1080×1350 (vertical). Súbelas juntas como carrusel, en este orden.",
        "2-historias: fotos 1080×1920 para historias.",
        "texto-para-instagram.txt: texto sugerido; revísalo antes de publicar.",
        "",
      ].join("\n")) });
      setStatus("Armando la carpeta…");
      const zip = buildZip(entries);
      const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug}-instagram.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setStatus(`Listo: ${photos.length} foto${photos.length > 1 ? "s" : ""} para publicación y para historias.`);
    } catch (e) {
      setStatus(null);
      setError(e instanceof Error ? e.message : "No se pudo preparar la carpeta.");
    }
  }

  return (
    <div className="space-y-3">
      <button type="button" disabled={pending || !photos.length} onClick={() => start(make)}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 py-4 text-lg font-bold text-white hover:opacity-90 disabled:opacity-60">
        📥 {pending ? "Preparando…" : "Descargar carpeta para Instagram"}
      </button>
      <p className="text-xs text-ink-muted">
        Se descarga un .zip con las fotos ya recortadas para publicación (1080×1350) y para historias (1080×1920), más el texto sugerido.
        Si una foto es muy horizontal, no se corta el mueble: se pone completa sobre un fondo difuminado. No hace falta publicarlo en el sitio.
      </p>
      {status ? <p className="text-sm text-success">{status}</p> : null}
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p> : null}
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Ver y copiar el texto sugerido</summary>
        <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-surface-muted p-3 text-sm">{caption}</pre>
        <button type="button" className="mt-2 text-sm font-semibold text-brand-blue"
          onClick={async () => { await navigator.clipboard.writeText(caption); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
          {copied ? "✓ Copiado" : "Copiar texto"}
        </button>
      </details>
    </div>
  );
}
