/**
 * Cálculo de cotizaciones (sección 14 del documento maestro).
 *
 *   costo  = costos directos + desperdicio (sobre material y canto) + indirectos
 *   precio = costo / (1 − margen)
 *
 * La base de datos hace el mismo cálculo en las vistas quotation_item_totals
 * y quotation_version_totals (esa es la cifra oficial). Esta copia sirve para
 * mostrar ejemplos y para las pruebas. No hay márgenes ni precios fijos aquí.
 */

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Precio de venta para un costo y un margen bruto objetivo (en %). */
export function priceFromCost(cost: number, marginPct: number): number {
  if (!Number.isFinite(cost) || cost < 0) throw new Error("Costo no válido");
  if (!Number.isFinite(marginPct) || marginPct < 0 || marginPct >= 90) throw new Error("Margen no válido");
  return round2(cost / (1 - marginPct / 100));
}

/** Margen bruto real (%) de un precio y un costo. */
export function marginOf(price: number, cost: number): number | null {
  if (!(price > 0)) return null;
  return Math.round(((price - cost) / price) * 1000) / 10;
}

export type CostLine = { kind: string; qty: number; unitCost: number };

export function itemUnitCost(lines: CostLine[], wastePct: number, indirectPct: number) {
  const total = (l: CostLine) => round2(l.qty * l.unitCost);
  const direct = round2(lines.reduce((s, l) => s + total(l), 0));
  const wasteable = round2(lines.filter((l) => l.kind === "material" || l.kind === "canto").reduce((s, l) => s + total(l), 0));
  const waste = round2((wasteable * wastePct) / 100);
  const indirect = round2(((direct + waste) * indirectPct) / 100);
  return { direct, waste, indirect, unitCost: round2(direct + waste + indirect) };
}

const money = new Intl.NumberFormat("es-EC", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "1.127,00 $" (como en las cotizaciones de la empresa). */
export function formatMoney(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === "") return "—";
  const v = typeof n === "string" ? Number(n) : n;
  if (!Number.isFinite(v)) return "—";
  return `${money.format(v)} $`;
}

/** Número con hasta 3 decimales, sin ceros de sobra ("2,5"). */
export function formatQty(n: number | string): string {
  const v = typeof n === "string" ? Number(n) : n;
  return new Intl.NumberFormat("es-EC", { maximumFractionDigits: 3 }).format(v);
}

/** Lee "12,50" o "12.50" o "1.127,50". */
export function parseDecimal(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  let t = String(raw).trim().replace(/\s|\$/g, "");
  if (!t) return null;
  if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else t = t.replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
