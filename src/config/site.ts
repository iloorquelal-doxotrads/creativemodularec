/**
 * Información de la empresa para el sitio público.
 * Regla: aquí solo va información real. Contacto tomado de las cotizaciones
 * que la empresa ya entrega a sus clientes (dic 2026).
 */
export const site = {
  name: "CreativeModularEC",
  slogan: "Diseño a medida, calidad sin límites.",
  city: "Manta",
  province: "Manabí",
  country: "Ecuador",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  /** WhatsApp y teléfono (formato local). */
  whatsapp: "0978680197" as string | null, // WhatsApp Business (Ivanna, 30 dic 2026)
  email: "info@creativemodularec.com" as string | null,
  instagram: "CreativeModularEC" as string | null,
  /** Enlace para dejar una reseña en el Perfil de Empresa de Google (Ivanna, 2 ene 2027). */
  googleReview: "https://g.page/r/CT0EKmELxI37EBI/review" as string | null,
} as const;

/** Enlace de WhatsApp con un mensaje inicial (gratis, wa.me). */
export function siteWhatsappLink(text = "Hola, quiero cotizar un mueble a medida."): string | null {
  if (!site.whatsapp) return null;
  const d = site.whatsapp.replace(/\D/g, "");
  const n = d.startsWith("0") ? `593${d.slice(1)}` : d;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

/** "0963262423" → "096 326 2423" */
export function formatLocalPhone(p: string): string {
  const d = p.replace(/\D/g, "");
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : p;
}
