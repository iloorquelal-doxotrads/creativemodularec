import { LOGO_MAX_CHARS } from "@/lib/studio/pvc";

/** Tamaño máximo de una foto de pedido (base64). Coincide con el límite del envío. */
export const NOTE_IMAGE_MAX_CHARS = 700_000;

async function openImage(src: File | string): Promise<{ img: HTMLImageElement; done: () => void }> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  const done = () => { if (typeof src !== "string") URL.revokeObjectURL(url); };
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("No se pudo abrir la imagen."));
      i.src = url;
    });
    return { img, done };
  } catch (e) {
    done();
    throw e;
  }
}

function draw(img: HTMLImageElement, max: number, background?: string) {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(img.width * k));
  cv.height = Math.max(1, Math.round(img.height * k));
  const ctx = cv.getContext("2d")!;
  if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, cv.width, cv.height); }
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  return cv;
}

/** Logo: PNG pequeño (respeta el fondo transparente). */
export async function toSmallPng(src: File | string): Promise<string> {
  const { img, done } = await openImage(src);
  try {
    for (const max of [900, 700, 500, 350]) {
      const data = draw(img, max).toDataURL("image/png");
      if (data.length <= LOGO_MAX_CHARS) return data;
    }
    throw new Error("La imagen es muy pesada. Prueba con un PNG más simple.");
  } finally {
    done();
  }
}

/** Foto de un pedido: PNG si es liviano (logos con transparencia), si no JPEG reducido. */
export async function toNoteImage(file: File): Promise<string> {
  const { img, done } = await openImage(file);
  try {
    if (file.type === "image/png") {
      for (const max of [1400, 1000]) {
        const data = draw(img, max).toDataURL("image/png");
        if (data.length <= NOTE_IMAGE_MAX_CHARS) return data;
      }
    }
    for (const [max, q] of [[1600, 0.82], [1280, 0.78], [1000, 0.72], [800, 0.65]] as const) {
      const data = draw(img, max, "#ffffff").toDataURL("image/jpeg", q);
      if (data.length <= NOTE_IMAGE_MAX_CHARS) return data;
    }
    throw new Error("La imagen es muy pesada. Prueba con otra o con una captura.");
  } finally {
    done();
  }
}
