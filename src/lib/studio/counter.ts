import type { StudioModule } from "./types";

/**
 * Medidas de los counters de recepción (mm). Solo líneas rectas: el taller
 * todavía no hace muebles curvos (Ivanna, 31 dic 2026). El público ve el
 * frente (hacia el local); quien atiende queda del lado de la pared.
 */
export const DESK_HEIGHT_MM = 750;
/** Repisa alta donde se apoya la clienta. */
export const COUNTER_LEDGE_MM = 300;
export const COUNTER_TOP_MM = 30;
export const COUNTER_DRAWERS_W_MM = 420;
/** Base dorada metida hacia adentro. */
export const COUNTER_BASE_MM = 80;

/** Parte ranurada del frente; el resto queda liso para el logo. */
export const slattedWidth = (m: Pick<StudioModule, "width">) => Math.round(m.width * 0.6);
/** Ancho de cada brazo del counter en L. */
export const counterLeg = (m: Pick<StudioModule, "width" | "depth">) => Math.round(Math.min(450, m.depth / 2, m.width / 2));
