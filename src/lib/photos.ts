/**
 * Comprime una foto del teléfono antes de subirla: lado mayor 1600 px y
 * JPEG; baja la calidad hasta quedar en ~250 KB. Así 1 GB alcanza para
 * miles de fotos (plan gratuito de Supabase).
 */
export const PHOTO_TARGET_BYTES = 250_000;

export type CompressOptions = {
  /** Lado mayor máximo (px). */
  maxSide?: number;
  /** Peso buscado (bytes). */
  targetBytes?: number;
  /** Mejorar luz y contraste automáticamente. */
  enhance?: boolean;
};

/**
 * Calcula un ajuste suave de luz y contraste a partir del histograma de
 * brillo (256 valores). Devuelve la tabla para cada valor 0–255.
 * - Estira el contraste entre el 0,5 % más oscuro y el 0,5 % más claro,
 *   sin pasar de 1,35× (para no exagerar ni cambiar los colores).
 * - Si la foto quedó oscura (promedio < 115), la aclara un poco.
 */
export function enhanceCurve(hist: ArrayLike<number>): Uint8Array {
  let total = 0;
  for (let i = 0; i < 256; i++) total += hist[i];
  const lut = new Uint8Array(256);
  if (!total) { for (let i = 0; i < 256; i++) lut[i] = i; return lut; }
  const cut = total * 0.005;
  let lo = 0, hi = 255, acc = 0;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > cut) { lo = i; break; } }
  acc = 0;
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > cut) { hi = i; break; } }
  if (hi - lo < 10) { for (let i = 0; i < 256; i++) lut[i] = i; return lut; }
  const gain = Math.min(1.35, 255 / (hi - lo));
  const mid = (lo + hi) / 2;
  let mean = 0;
  for (let i = 0; i < 256; i++) mean += i * hist[i];
  mean /= total;
  const stretchedMean = Math.min(255, Math.max(0, (mean - mid) * gain + 127.5));
  const gamma = stretchedMean < 115 ? Math.max(0.75, Math.log(118 / 255) / Math.log(Math.max(1, stretchedMean) / 255)) : 1;
  for (let i = 0; i < 256; i++) {
    const v = Math.min(255, Math.max(0, (i - mid) * gain + 127.5));
    lut[i] = Math.round(255 * Math.pow(v / 255, gamma));
  }
  return lut;
}

/** Aplica enhanceCurve al lienzo (mismo ajuste a los 3 colores: no cambia el tono). */
export function enhanceCanvas(cv: HTMLCanvasElement): void {
  const ctx = cv.getContext("2d")!;
  const img = ctx.getImageData(0, 0, cv.width, cv.height);
  const d = img.data;
  const hist = new Uint32Array(256);
  const step = Math.max(4, Math.floor(d.length / 4 / 200_000) * 4);
  for (let i = 0; i < d.length; i += step) hist[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++;
  const lut = enhanceCurve(hist);
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  ctx.putImageData(img, 0, 0);
}

export async function compressPhoto(file: File, opts: CompressOptions = {}): Promise<Blob> {
  const maxSide = opts.maxSide ?? 1600;
  const target = opts.targetBytes ?? PHOTO_TARGET_BYTES;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("No se pudo abrir la foto. Prueba con otra (JPG o PNG)."));
      i.src = url;
    });
    let last: Blob | null = null;
    const small = Math.round(maxSide * 0.8);
    for (const [max, q] of [[maxSide, 0.86], [maxSide, 0.78], [maxSide, 0.68], [small, 0.65], [Math.min(small, 1024), 0.6]] as const) {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(img.width * k));
      cv.height = Math.max(1, Math.round(img.height * k));
      const ctx = cv.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      if (opts.enhance) enhanceCanvas(cv);
      last = await new Promise<Blob | null>((ok) => cv.toBlob(ok, "image/jpeg", q));
      if (last && last.size <= target) return last;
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
