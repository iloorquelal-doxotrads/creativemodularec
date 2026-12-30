/**
 * Fotos fijas del sitio público (public/sitio).
 * Regla: `works` son SOLO trabajos terminados de verdad. Los diseños o imágenes
 * de propuesta van aparte, con `isProposal`, y siempre se rotulan como propuesta.
 */
export type SitePhoto = { base: string; alt: string; width: number; height: number; isProposal?: true };

export const sitePhotos = {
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
} as const satisfies Record<string, SitePhoto>;

/** Trabajos terminados que acompañan al portafolio (fotos y video que mandó Ivanna, dic 2026). */
export const works: readonly { photo: SitePhoto; title: string; category: string }[] = [
  { photo: sitePhotos.desk, title: "Escritorio con panel LED", category: "Home office y escritorios" },
  { photo: sitePhotos.closet, title: "Closet con cajones y maletero", category: "Closets y walk-in closets" },
  { photo: sitePhotos.tvLiving, title: "Mueble de TV flotante para sala", category: "Muebles de TV y sala" },
  { photo: sitePhotos.bathroom, title: "Baño con espejo iluminado", category: "Muebles de baño" },
  { photo: sitePhotos.slats, title: "Mueble flotante con torre de listones", category: "Repisas y almacenamiento" },
  { photo: sitePhotos.bar, title: "Barra para local comercial", category: "Mobiliario comercial" },
  { photo: sitePhotos.kitchen, title: "Cocina a medida", category: "Cocinas modulares" },
  { photo: sitePhotos.headboard, title: "Cabecera y velador", category: "Dormitorios" },
  { photo: sitePhotos.tv, title: "Mueble de TV flotante con escritorio", category: "Muebles de TV y sala" },
];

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
