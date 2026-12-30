/**
 * Fotos fijas del sitio público (public/sitio).
 * Regla: `works` son SOLO trabajos terminados de verdad. Los diseños o imágenes
 * de propuesta van aparte, con `isProposal`, y siempre se rotulan como propuesta.
 */
export type SitePhoto = { base: string; alt: string; width: number; height: number; isProposal?: true; /** Muestras de color dibujadas (scripts/portadas-colores.py), no una foto. */ isSamples?: true; /** También existe en tamaño -2000 (portada). */ fullWidth?: number };

export const sitePhotos = {
  hero: { base: "/sitio/sala-portada", alt: "Sala con mueble de TV flotante a medida y luz LED cálida debajo", width: 1400, height: 1049, fullWidth: 1955 },
  kitchen: { base: "/sitio/cocina-a-medida", alt: "Cocina a medida en tono madera con mesón de granito y luz LED bajo los muebles altos", width: 1400, height: 1050 },
  tv: { base: "/sitio/mueble-tv-flotante", alt: "Mueble de TV flotante con escritorio y luz LED", width: 1380, height: 1035 },
  desk: { base: "/sitio/escritorio-led", alt: "Escritorio a medida con cajones blancos, tablero de madera y panel con luz LED", width: 1400, height: 1400 },
  closet: { base: "/sitio/closet-abierto", alt: "Closet a medida con repisas blancas, cajones de madera y maletero", width: 1110, height: 1110 },
  headboard: { base: "/sitio/cabecera-madera", alt: "Cabecera y velador de madera con líneas blancas", width: 1040, height: 1040 },
  tvLiving: { base: "/sitio/mueble-tv-sala", alt: "Mueble de TV flotante en una sala, con luz LED cálida debajo", width: 1200, height: 1200 },
  slats: { base: "/sitio/mueble-listones", alt: "Mueble flotante con torre de repisas y fondo de listones de madera", width: 1080, height: 1080 },
  bathroom: { base: "/sitio/bano-espejo-led", alt: "Mueble de baño con mesón de granito y espejo con luz LED", width: 1315, height: 1315 },
  bar: { base: "/sitio/barra-local", alt: "Barra para un local comercial con frente de listones iluminado", width: 1100, height: 1100 },
  metal: { base: "/sitio/estructura-led", alt: "Estructura metálica colgante con luz LED y plantas", width: 1400, height: 1400 },
  /** Montecristi Pádel Bar: Ivanna confirmó el permiso para mostrarlo (30 dic 2026). */
  montecristiDesign: { base: "/sitio/montecristi-diseno", alt: "Diseño 3D de la barra de Montecristi Pádel Bar", width: 1280, height: 720, isProposal: true },
  montecristiDone: { base: "/sitio/montecristi-terminado", alt: "Barra de Montecristi Pádel Bar terminada y en funcionamiento", width: 1400, height: 788 },
  tvProposal: { base: "/sitio/propuesta-mueble-tv", alt: "Propuesta de diseño de un mueble de TV con cajones y repisa iluminada", width: 1087, height: 1446, isProposal: true },
  /** Portadas de artículos sobre colores: tonos aproximados, nunca un trabajo. */
  coloresPelikano2026: { base: "/sitio/colores-pelikano-2026", alt: "Muestras aproximadas de ocho colores de melamina: Positano, Cartagena, Avellana, Burdeos, Mamba, Galápagos, Ámbar e Inox", width: 1400, height: 1050, isSamples: true },
  coloresPorAmbiente: { base: "/sitio/colores-por-ambiente", alt: "Muestras aproximadas de doce colores de melamina: Blanco, Capri, Rovere, Agave, Niebla, Duna, Macadamia, Bellota, Tívoli, Cemento, Taupe y Ónix", width: 1400, height: 1050, isSamples: true },
} as const satisfies Record<string, SitePhoto>;

/** Un trabajo terminado. `details` describe solo lo que se ve en la foto: sin medidas ni datos inventados. */
export type Work = { slug: string; photo: SitePhoto; title: string; category: string; summary: string; details: readonly string[] };

/** Trabajos terminados que acompañan al portafolio (fotos y video que mandó Ivanna, dic 2026). `category` = nombre en services.ts. */
export const works: readonly Work[] = [
  { slug: "mueble-flotante-torre-listones", photo: sitePhotos.slats, title: "Mueble flotante con torre de listones", category: "Repisas y almacenamiento",
    summary: "Un mueble bajo que recorre toda la pared y una torre de repisas que sube casi hasta el techo, con el centro libre para la TV.",
    details: ["Torre de repisas con fondo de listones", "Cubierta en tono madera", "Puertas blancas sin jaladeras", "Espacio abierto para equipos"] },
  { slug: "bano-espejo-iluminado", photo: sitePhotos.bathroom, title: "Baño con espejo iluminado", category: "Muebles de baño",
    summary: "Mueble de lavabo en tono madera con mesón de granito y un espejo que ilumina la pared desde atrás.",
    details: ["Mueble bajo con puertas", "Mesón de granito con lavabo sobrepuesto", "Espejo con luz LED alrededor", "Repisas en el mismo tono madera"] },
  { slug: "closet-cajones-maletero", photo: sitePhotos.closet, title: "Closet con cajones y maletero", category: "Closets y walk-in closets",
    summary: "Interior blanco y frentes en tono madera, con un lugar para colgar, doblar y guardar.",
    details: ["Cajones con jaladeras negras", "Repisas abiertas de varios tamaños", "Espacio alto para colgar ropa", "Maletero con puertas en la parte superior"] },
  { slug: "escritorio-panel-led", photo: sitePhotos.desk, title: "Escritorio con panel LED", category: "Home office y escritorios",
    summary: "Escritorio de pared a pared con cajones a un lado, puerta al otro y un panel de madera iluminado detrás.",
    details: ["Tablero en tono madera oscura", "Tres cajones y un gabinete con puerta", "Panel con luz LED y tomacorriente", "Repisas laterales abiertas"] },
  { slug: "mueble-tv-sala", photo: sitePhotos.tvLiving, title: "Mueble de TV flotante para sala", category: "Muebles de TV y sala",
    summary: "Cuatro puertas lisas y una línea de luz cálida que hace que el mueble parezca flotar.",
    details: ["Mueble suspendido en la pared", "Puertas lisas sin jaladeras", "Luz LED cálida debajo", "Cubierta para barra de sonido"] },
  { slug: "barra-local-comercial", photo: sitePhotos.bar, title: "Barra para local comercial", category: "Mobiliario comercial",
    summary: "La barra de Montecristi Pádel Bar durante la instalación, con el frente de listones ya encendido.",
    details: ["Frente de listones con luz LED", "Mostradores a los dos lados", "Estructura metálica superior con luz y plantas", "Diseñada primero en 3D"] },
  { slug: "cocina-a-medida", photo: sitePhotos.kitchen, title: "Cocina a medida", category: "Cocinas modulares",
    summary: "Cocina en tono madera que aprovecha las esquinas y deja un mesón amplio para trabajar.",
    details: ["Muebles altos y bajos en tono madera", "Mesón de granito", "Luz LED debajo de los muebles altos", "Cajones y puertas con jaladeras"] },
  { slug: "cabecera-velador", photo: sitePhotos.headboard, title: "Cabecera y velador", category: "Dormitorios",
    summary: "Cabecera de pared en tono madera con líneas blancas y un velador a juego.",
    details: ["Cabecera con marco y divisiones blancas", "Velador con cajón y jaladera negra", "El mismo tono madera en las dos piezas"] },
  { slug: "mueble-tv-escritorio", photo: sitePhotos.tv, title: "Mueble de TV flotante con escritorio", category: "Muebles de TV y sala",
    summary: "Un gabinete y un escritorio suspendidos que se cruzan en la misma pared, con luz por debajo.",
    details: ["Gabinete flotante con puertas lisas", "Escritorio suspendido en tono oscuro", "Luz LED detrás de la TV y bajo los muebles"] },
  { slug: "estructura-metalica-led", photo: sitePhotos.metal, title: "Estructura metálica con luz", category: "Estructuras metálicas",
    summary: "La estructura colgante de Montecristi Pádel Bar. La hicimos completa: desde el metal hasta la luz.",
    details: ["Estructura de metal soldada y pintada por nosotros", "Luz LED en todo el borde", "Instalación completa en el local", "Borde con plantas"] },
];

/** Trabajo fijo por su dirección (/portafolio/<slug>). */
export function findWork(slug: string): Work | undefined {
  return works.find((w) => w.slug === slug);
}

/** Foto de cada servicio (por su slug en services.ts). */
export const servicePhotos: Readonly<Record<string, SitePhoto>> = {
  cocinas: sitePhotos.kitchen,
  closets: sitePhotos.closet,
  dormitorios: sitePhotos.headboard,
  "sala-tv": sitePhotos.tvLiving,
  "home-office": sitePhotos.desk,
  banos: sitePhotos.bathroom,
  almacenamiento: sitePhotos.slats,
  comercial: sitePhotos.bar,
  metalicas: sitePhotos.metal,
};
