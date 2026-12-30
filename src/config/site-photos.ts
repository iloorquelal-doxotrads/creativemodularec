/**
 * Fotos fijas del sitio público (public/sitio).
 * Regla: `works` son SOLO trabajos terminados de verdad. Los diseños o imágenes
 * de propuesta van aparte, con `isProposal`, y siempre se rotulan como propuesta.
 */
export type SitePhoto = { base: string; alt: string; width: number; height: number; isProposal?: true };

export const sitePhotos = {
  kitchen: { base: "/sitio/cocina-a-medida", alt: "Cocina a medida en tono madera con mesón de granito y luz LED bajo los muebles altos", width: 1400, height: 1050 },
  tv: { base: "/sitio/mueble-tv-flotante", alt: "Mueble de TV flotante con escritorio y luz LED", width: 1400, height: 1050 },
  tvProposal: { base: "/sitio/propuesta-mueble-tv", alt: "Propuesta de diseño de un mueble de TV con cajones y repisa iluminada", width: 1087, height: 1446, isProposal: true },
} as const satisfies Record<string, SitePhoto>;

/** Trabajos terminados que se muestran mientras el portafolio esté vacío. */
export const works: readonly { photo: SitePhoto; title: string; category: string }[] = [
  { photo: sitePhotos.kitchen, title: "Cocina a medida", category: "Cocinas modulares" },
  { photo: sitePhotos.tv, title: "Mueble de TV flotante con escritorio", category: "Muebles de TV y sala" },
];
