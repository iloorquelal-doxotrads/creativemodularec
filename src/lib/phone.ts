/**
 * Misma regla que app_private.normalize_phone en la base de datos:
 * "099 123 4567" y "+593 99 123 4567" → "593991234567".
 */
export function normalizePhone(value: string | null | undefined): string | null {
  const d = (value ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("0") && d.length === 10) return `593${d.slice(1)}`;
  return d;
}

/** Enlace gratuito de WhatsApp (wa.me), sin API paga. `text` deja el mensaje escrito; la persona lo revisa y lo envía. */
export function whatsappLink(value: string | null | undefined, text?: string): string | null {
  const n = normalizePhone(value);
  return n && n.length >= 8 ? `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}` : null;
}
