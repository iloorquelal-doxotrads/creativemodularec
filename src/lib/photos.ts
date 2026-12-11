/**
 * Comprime una foto del teléfono antes de subirla: lado mayor 1600 px y
 * JPEG; baja la calidad hasta quedar en ~250 KB. Así 1 GB alcanza para
 * miles de fotos (plan gratuito de Supabase).
 */
export const PHOTO_TARGET_BYTES = 250_000;

export async function compressPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("No se pudo abrir la foto. Prueba con otra (JPG o PNG)."));
      i.src = url;
    });
    let last: Blob | null = null;
    for (const [max, q] of [[1600, 0.8], [1600, 0.68], [1280, 0.65], [1024, 0.6]] as const) {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(img.width * k));
      cv.height = Math.max(1, Math.round(img.height * k));
      const ctx = cv.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      last = await new Promise<Blob | null>((ok) => cv.toBlob(ok, "image/jpeg", q));
      if (last && last.size <= PHOTO_TARGET_BYTES) return last;
    }
    if (!last) throw new Error("No se pudo preparar la foto.");
    return last;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Ruta en la carpeta "fotos": <proyecto>/<tarea>/<id>.jpg */
export function photoPath(projectId: string | null, taskId: string, id: string): string {
  return `${projectId ?? "sin-proyecto"}/${taskId}/${id}.jpg`;
}
