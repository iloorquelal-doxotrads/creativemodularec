import { formatQty } from "@/lib/quotes/calc";
import { normalizePhone } from "@/lib/phone";

type Item = { description: string; quantity: number; unit: string };

/** Texto del pedido para mandarlo al proveedor por WhatsApp. */
export function purchaseMessage(items: readonly Item[], opts: { business?: string; notes?: string | null } = {}): string {
  const lines = items.map((i) => `• ${formatQty(i.quantity)} ${unitLabel(i.unit, i.quantity)} de ${i.description}`);
  return [
    `Buenos días, le escribe ${opts.business ?? "CreativeModularEC"}. Quisiéramos cotizar/comprar:`,
    ...lines,
    opts.notes ? `Nota: ${opts.notes}` : null,
    "Gracias.",
  ].filter(Boolean).join("\n");
}

const plurals: Record<string, string> = {
  plancha: "planchas", metro: "metros", metro_cuadrado: "m²", unidad: "unidades", par: "pares", juego: "juegos",
  caja: "cajas", rollo: "rollos", litro: "litros", galon: "galones", kilo: "kilos",
};
const singulars: Record<string, string> = { metro_cuadrado: "m²", galon: "galón" };

export function unitLabel(unit: string, quantity: number): string {
  return quantity === 1 ? (singulars[unit] ?? unit) : (plurals[unit] ?? unit);
}

/** Enlace wa.me con el mensaje ya escrito (gratis, sin API). */
export function whatsappWithText(phone: string | null | undefined, message: string): string {
  const n = normalizePhone(phone);
  const base = n && n.length >= 8 ? `https://wa.me/${n}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(message)}`;
}
