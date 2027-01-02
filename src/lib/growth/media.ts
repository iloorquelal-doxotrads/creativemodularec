/** Archivos de una publicación. Viven en la carpeta privada "marketing": <publicación>/<orden>-<id>.<ext> */
export const MEDIA_BUCKET = "marketing";
/** Límite del plan gratuito de Supabase por archivo. */
export const MEDIA_MAX_BYTES = 50 * 1024 * 1024;
export const MEDIA_MAX_FILES = 20;

const types: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/quicktime": "mov",
};
export const mediaTypes = Object.keys(types);

export type PostMedia = { path: string; name: string; kind: "video" | "foto"; url: string };

/** Extensión para guardar, o null si no se acepta tal cual (p. ej. HEIC, que se convierte antes). */
export const mediaExtension = (mime: string): string | null => types[mime] ?? null;

export function mediaPath(postId: string, stamp: number, index: number, id: string, ext: string): string {
  return `${postId}/${stamp}-${String(index).padStart(2, "0")}-${id.slice(0, 8)}.${ext}`;
}

export function mediaKind(name: string): "video" | "foto" | null {
  if (/^[\w-]+\.(mp4|mov)$/.test(name)) return "video";
  if (/^[\w-]+\.(jpg|png|webp)$/.test(name)) return "foto";
  return null;
}

/** Parte un texto en trozos normales y enlaces https, para que se puedan tocar. */
export function splitLinks(text: string): { text: string; href?: string }[] {
  return text.split(/(https:\/\/[^\s]+)/g).filter(Boolean).map((t) => (/^https:\/\//.test(t) ? { text: t, href: t } : { text: t }));
}
