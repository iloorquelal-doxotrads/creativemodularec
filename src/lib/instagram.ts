/**
 * Medidas y textos para publicar en Instagram (sin llamadas a internet).
 * Feed: 1080×1350 (vertical 4:5, lo que más espacio ocupa en el celular).
 * Historias: 1080×1920.
 */
import { site, formatLocalPhone } from "@/config/site";

export const FEED = { w: 1080, h: 1350 } as const;
export const STORY = { w: 1080, h: 1920 } as const;

export type Rect = { x: number; y: number; w: number; h: number };

/** Recorte centrado que llena el marco (cover). */
export function coverCrop(srcW: number, srcH: number, outW: number, outH: number): Rect {
  const target = outW / outH;
  if (srcW / srcH > target) {
    const w = Math.round(srcH * target);
    return { x: Math.round((srcW - w) / 2), y: 0, w, h: srcH };
  }
  const h = Math.round(srcW / target);
  return { x: 0, y: Math.round((srcH - h) / 2), w: srcW, h };
}

/** Parte de la foto que se perdería al recortar (0 a 1). */
export function cropLoss(srcW: number, srcH: number, outW: number, outH: number): number {
  const r = coverCrop(srcW, srcH, outW, outH);
  return 1 - (r.w * r.h) / (srcW * srcH);
}

/**
 * ¿Recortar o encajar? Si al recortar se pierde más de 1/4 de la foto
 * (por ejemplo, una foto horizontal de un mueble largo), mejor se encaja
 * completa sobre un fondo difuminado de la misma foto, para no cortar el mueble.
 */
export function shouldFit(srcW: number, srcH: number, outW: number, outH: number): boolean {
  return cropLoss(srcW, srcH, outW, outH) > 0.25;
}

/** Dónde dibujar la foto completa dentro del marco (contain), centrada. */
export function containRect(srcW: number, srcH: number, outW: number, outH: number): Rect {
  const k = Math.min(outW / srcW, outH / srcH);
  const w = Math.round(srcW * k);
  const h = Math.round(srcH * k);
  return { x: Math.round((outW - w) / 2), y: Math.round((outH - h) / 2), w, h };
}

const tagsByCategory: Record<string, string[]> = {
  "Cocinas modulares": ["cocinasmodulares", "cocinasamedida", "diseñodecocinas"],
  "Closets y walk-in closets": ["closets", "walkincloset", "closetsamedida"],
  "Dormitorios": ["dormitorios", "camasflotantes", "decoraciondeinteriores"],
  "Muebles de TV y sala": ["muebledetv", "centrodeentretenimiento", "salas"],
  "Home office y escritorios": ["homeoffice", "escritorios", "oficinaencasa"],
  "Muebles de baño": ["mueblesdebaño", "baños", "diseñodebaños"],
  "Repisas y almacenamiento": ["repisas", "organizacion", "almacenamiento"],
  "Mobiliario comercial": ["mobiliariocomercial", "locales", "diseñocomercial"],
  "Estructuras metálicas": ["estructurasmetalicas", "soldadura", "diseñoindustrial"],
};

export type CaptionInput = { title: string; description?: string | null; category?: string | null; city?: string | null };

/** Texto sugerido para la publicación. Solo usa datos reales del trabajo y del negocio. */
export function instagramCaption(i: CaptionInput): string {
  const city = (i.city ?? site.city).trim() || site.city;
  const cityTag = city.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
  const tags = [
    "CreativeModularEC", "mueblesamedida", "melamina", "diseñodeinteriores",
    ...(i.category ? tagsByCategory[i.category] ?? [] : []),
    cityTag, "manabi", "ecuador",
  ];
  const lines = [
    `✨ ${i.title.trim()}`,
    "",
    ...(i.description?.trim() ? [i.description.trim(), ""] : []),
    `📍 ${city}, ${site.country}`,
    "📐 Diseño a medida, con las medidas reales de tu espacio.",
    ...(site.whatsapp ? [`📲 Cotiza por WhatsApp: ${formatLocalPhone(site.whatsapp)}`] : []),
    "🌐 www.creativemodularec.com",
    "",
    [...new Set(tags.filter(Boolean))].map((t) => `#${t}`).join(" "),
  ];
  return lines.join("\n");
}
