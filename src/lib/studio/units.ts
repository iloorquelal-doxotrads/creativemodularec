import type { Wall } from "./types";

/** Ancho útil de la pared: la medida más corta (si no es recta). */
export function usableWidth(w: Wall): number {
  return Math.min(w.width, w.widthTop ?? Infinity, w.widthBottom ?? Infinity);
}

/** Alto útil de la pared: la medida más baja (si techo o piso no están a nivel). */
export function usableHeight(w: Wall): number {
  return Math.min(w.height, w.heightRight ?? Infinity);
}

/** Centímetros con hasta 1 decimal, en formato de Ecuador (coma decimal). */
export function cm(mm: number): string {
  const v = Math.round(mm) / 10;
  return v.toLocaleString("es-EC", { maximumFractionDigits: 1 });
}

/** Convierte centímetros escritos por la persona ("60,5") a mm. null si no es válido. */
export function parseCm(v: string): number | null {
  const t = v.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 10);
}
