import type { RoomType } from "@/lib/studio/types";

/**
 * Ideas para mostrar al cliente en la visita. Nada de fotos de catálogo:
 * los colores son muestras propias (scripts/portadas-colores.py) y las
 * combinaciones, dibujos de referencia. Sin marcas ni colores comerciales.
 */

export const sampleColors = [
  { key: "blanco", label: "Blanco", hex: "#e6e6e4" },
  { key: "beige-claro", label: "Beige claro", hex: "#d3c8c1" },
  { key: "roble-claro", label: "Roble claro", hex: "#c1ab8d" },
  { key: "verde-suave", label: "Verde suave", hex: "#a3bc9f" },
  { key: "madera-blanca", label: "Madera blanca", hex: "#e0dcd1" },
  { key: "arena", label: "Arena", hex: "#bca687" },
  { key: "roble-tostado", label: "Roble tostado", hex: "#ac957e" },
  { key: "cafe-oscuro", label: "Café oscuro", hex: "#6b5440" },
  { key: "travertino", label: "Travertino", hex: "#cec6bf" },
  { key: "gris-cemento", label: "Gris cemento", hex: "#b8bab5" },
  { key: "gris-topo", label: "Gris topo", hex: "#928c87" },
  { key: "piedra-oscura", label: "Piedra oscura", hex: "#494f53" },
] as const;
export type ColorKey = (typeof sampleColors)[number]["key"];
export const sampleImage = (key: ColorKey) => `/sitio/muestras/${key}.webp`;
export const colorLabel = (key: ColorKey) => sampleColors.find((c) => c.key === key)!.label;

export const handleOptions = [
  { key: "negro", label: "Negras", hex: "#1f2326" },
  { key: "plateado", label: "Plateadas", hex: "#aeb4bb" },
  { key: "dorado", label: "Doradas", hex: "#c9a24a" },
  { key: "blanco", label: "Blancas", hex: "#ffffff" },
  { key: "sin", label: "Sin jaladera", hex: null },
] as const;
export type HandleKey = (typeof handleOptions)[number]["key"];

/** Una combinación: puertas, cuerpo, cubierta, jaladeras y luz. */
export type Mix = { front: ColorKey; body: ColorKey; top: ColorKey; handle: HandleKey; led: boolean };
export const MAX_MIXES = 4;

export const mixParts = [
  { key: "front", label: "Puertas y cajones" },
  { key: "body", label: "Cuerpo y repisas" },
  { key: "top", label: "Cubierta" },
] as const;

export const visitStyles = [
  { name: "Moderno", body: "Líneas rectas, puertas lisas y luz integrada.", mix: { front: "gris-topo", body: "blanco", top: "piedra-oscura", handle: "sin", led: true } },
  { name: "Minimalista", body: "Pocos elementos y un solo tono claro.", mix: { front: "blanco", body: "blanco", top: "blanco", handle: "sin", led: false } },
  { name: "Nórdico", body: "Blanco con madera clara. Se siente amplio y luminoso.", mix: { front: "blanco", body: "roble-claro", top: "roble-claro", handle: "negro", led: false } },
  { name: "Cálido", body: "Tonos madera que hacen acogedor el espacio.", mix: { front: "roble-tostado", body: "beige-claro", top: "travertino", handle: "negro", led: true } },
  { name: "Clásico", body: "Tonos suaves y jaladeras que se notan.", mix: { front: "beige-claro", body: "madera-blanca", top: "cafe-oscuro", handle: "dorado", led: false } },
  { name: "Industrial", body: "Gris cemento, madera oscura y detalles negros.", mix: { front: "gris-cemento", body: "cafe-oscuro", top: "cafe-oscuro", handle: "negro", led: false } },
  { name: "Natural", body: "Verde suave con madera, inspirado en la naturaleza.", mix: { front: "verde-suave", body: "roble-claro", top: "roble-claro", handle: "dorado", led: false } },
  { name: "Elegante", body: "Contrastes oscuros con acentos dorados y luz.", mix: { front: "piedra-oscura", body: "cafe-oscuro", top: "travertino", handle: "dorado", led: true } },
] as const satisfies readonly { name: string; body: string; mix: Mix }[];

/** Pedidos frecuentes, para que el cliente no se olvide de nada. Se confirman en la cotización. */
const common = ["Cierre suave en puertas y cajones", "Luz LED", "Apertura sin jaladera", "Cables escondidos"];
export const extrasByRoom: Record<RoomType, readonly string[]> = {
  cocina: ["Luz LED bajo los muebles altos", "Cierre suave en puertas y cajones", "Cajones para ollas", "Organizador de cubiertos", "Espacio para el horno", "Espacio para el microondas", "Espacio para la refrigeradora", "Despensa alta", "Basurero escondido", "Muebles hasta el techo", "Isla o barra para comer", "Tomacorrientes en el mesón"],
  closet: ["Barra para ropa larga", "Doble barra", "Cajones para ropa interior", "Zapatera", "Maletero arriba", "Espejo", "Luz LED", "Puertas corredizas", "Puertas con bisagra", "Cajón con llave", "Espacio para la plancha", "Cierre suave en puertas y cajones"],
  dormitorio: ["Cabecera", "Veladores", "Cama con cajones", "Tomacorrientes junto a la cama", "Luz LED", "Tocador con espejo", "Escritorio", "Repisas", "Cierre suave en puertas y cajones"],
  oficina: ["Cajones con llave", "Paso para cables", "Tomacorrientes en el escritorio", "Repisas para libros", "Espacio para la impresora", "Luz LED", "Lugar para dos personas", "Cierre suave en puertas y cajones"],
  bano: ["Espejo con luz", "Cajones para toallas", "Mueble flotante", "Repisas abiertas", "Cesto para ropa", "Tomacorriente cerca del espejo", "Tablero resistente a la humedad", "Cierre suave en puertas y cajones"],
  sala: ["Mueble flotante", "Panel detrás de la TV", "Listones de madera", "Luz LED", "Cables escondidos", "Repisas decorativas", "Espacio para consola o equipo de sonido", "Bar o vitrina", "Cierre suave en puertas y cajones"],
  comercial: ["Mostrador con caja", "Vitrinas", "Exhibidores de pared", "Isla central", "Logo iluminado", "Bodega o guardado", "Cerraduras", "Luz LED", "Tomacorrientes en el mostrador", "Espejo", "Probador"],
  otro: [...common, "Cajones con llave", "Repisas abiertas"],
};
export const allExtras: ReadonlySet<string> = new Set(Object.values(extrasByRoom).flat());

/** Servicios (services.ts) que corresponden a cada espacio, para mostrar primero esos trabajos. */
export const categoriesByRoom: Record<RoomType, readonly string[]> = {
  cocina: ["Cocinas modulares"],
  closet: ["Closets y walk-in closets", "Closets a medida", "Roperos", "Walk-in closets"],
  dormitorio: ["Dormitorios", "Camas flotantes"],
  oficina: ["Home office y escritorios", "Home office", "Escritorios"],
  bano: ["Muebles de baño"],
  sala: ["Muebles de TV y sala", "Repisas y almacenamiento", "Repisas y estanterías"],
  comercial: ["Mobiliario comercial", "Recepciones", "Estructuras metálicas"],
  otro: [],
};

/** Trabajo real que se enseña (fijo del sitio o del portafolio publicado). */
export type ShowWork = { slug: string; title: string; category: string | null; summary: string | null; details: readonly string[]; thumb: string; image: string; alt: string; room?: RoomType };
export type ShowContent = { works: ShowWork[]; /** Ideas de otros que agregaron desde el celular. */ ideas: ShowWork[]; reviews: { id: string; name: string; body: string }[]; articles: { slug: string; title: string; excerpt: string }[] };

export function readMix(v: unknown): Mix | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Record<string, unknown>;
  const color = (x: unknown) => sampleColors.find((c) => c.key === x)?.key;
  const front = color(m.front), body = color(m.body), top = color(m.top), handle = handleOptions.find((h) => h.key === m.handle)?.key;
  return front && body && top && handle ? { front, body, top, handle, led: m.led === true } : null;
}
export const sameMix = (a: Mix, b: Mix) => a.front === b.front && a.body === b.body && a.top === b.top && a.handle === b.handle && a.led === b.led;
export const mixText = (m: Mix) =>
  `puertas ${colorLabel(m.front)}, cuerpo ${colorLabel(m.body)}, cubierta ${colorLabel(m.top)}, ${m.handle === "sin" ? "sin jaladeras" : `jaladeras ${handleOptions.find((h) => h.key === m.handle)!.label.toLowerCase()}`}${m.led ? ", con luz LED" : ""}`;
