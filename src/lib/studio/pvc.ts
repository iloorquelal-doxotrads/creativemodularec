import type { StudioModule } from "./types";

/**
 * Paneles de lámina de PVC (por ejemplo, efecto mármol) con apliques dorados
 * en las uniones. Se guardan en el material y el acabado del panel (texto),
 * así no hace falta cambiar la base de datos.
 */
export const PVC_SHEET_W = 1200;
export const PVC_SHEET_H = 2400;
export const PVC_MATERIAL = "Lámina PVC mármol blanco con vetas grises (1,20 × 2,40 m)";
export const PVC_COLOR = "#f2f0ec";
export const GOLD_TRIM_FINISH = "Apliques dorados en las uniones";
/** Apliques solo en las uniones verticales (sin la tira horizontal). */
export const GOLD_TRIM_VERTICAL_FINISH = "Apliques dorados solo en las uniones verticales";
export const GOLD_TRIM_MM = 15;
export const GOLD_HEX = "#c9a24a";

export const isPvcPanel = (m: Pick<StudioModule, "material">) => /\bpvc\b/i.test(m.material ?? "");
export const hasGoldTrim = (m: Pick<StudioModule, "finish">) => /dorad/i.test(m.finish ?? "");
/** ¿Lleva aplique también en las uniones horizontales? */
export const hasHorizontalTrim = (m: Pick<StudioModule, "finish">) => hasGoldTrim(m) && !/solo en las uniones verticales/i.test(m.finish ?? "");

/** Cómo se reparten las láminas: columnas, filas y dónde quedan las uniones (mm desde la esquina). */
export function pvcGrid(width: number, height: number) {
  const cols = Math.max(1, Math.ceil(width / PVC_SHEET_W));
  const rows = Math.max(1, Math.ceil(height / PVC_SHEET_H));
  const xJoints = Array.from({ length: cols - 1 }, (_, i) => Math.round(((i + 1) * width) / cols));
  const yJoints = Array.from({ length: rows - 1 }, (_, i) => Math.round(((i + 1) * height) / rows));
  return { cols, rows, sheets: cols * rows, pieceW: width / cols, pieceH: height / rows, xJoints, yJoints };
}

/** Metros de aplique dorado para cubrir las uniones (sin bordes). */
export function goldTrimMeters(width: number, height: number, horizontal = true): number {
  const g = pvcGrid(width, height);
  return Math.ceil((g.xJoints.length * height + (horizontal ? g.yJoints.length * width : 0)) / 100) / 10;
}

/** Paneles que muestran el logo del cliente (letras corpóreas). Se guarda en el acabado. */
export const LOGO_FINISH = "Logo del cliente en letras corpóreas";
export const isLogoPanel = (m: Pick<StudioModule, "finish">) => /logo del cliente/i.test(m.finish ?? "");
/** Tamaño máximo del logo guardado (base64). */
export const LOGO_MAX_CHARS = 400_000;
export const isLogoData = (v: unknown): v is string =>
  typeof v === "string" && v.startsWith("data:image/png;base64,") && v.length <= LOGO_MAX_CHARS;
