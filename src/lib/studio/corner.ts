import { templateOf } from "./library";
import type { StudioModule } from "./types";

/**
 * Muebles en L para una esquina: un tramo contra la pared y otro que sale
 * por el costado. Se arman como dos cajas normales, así las piezas, el 3D y
 * el manual usan lo mismo que cualquier mueble.
 */
export const CORNER_LEG_MM = 300;
/** Fondo de cada tramo. */
export const cornerLeg = (m: Pick<StudioModule, "width" | "depth">) => Math.round(Math.min(CORNER_LEG_MM, m.width / 2, m.depth / 2));

export function cornerRuns(m: StudioModule): { back: StudioModule; arm: StudioModule; leg: number; side: "izquierda" | "derecha"; low: boolean } {
  const tpl = templateOf(m.template), leg = cornerLeg(m), low = tpl.top === true;
  const base = { ...m, template: low ? "bajo_salon" : "repisas_salon", drawers: 0, depth: leg };
  return {
    leg, low, side: tpl.corner ?? "derecha",
    // Abajo la esquina queda cerrada (no se alcanza); arriba las repisas llegan hasta el fondo
    back: { ...base, width: low ? m.width - leg : m.width, doors: Math.ceil(m.doors / 2) },
    arm: { ...base, width: m.depth - leg, doors: Math.floor(m.doors / 2) },
  };
}

/** Lo que ocupa de verdad un mueble: uno en L deja libre el espacio de adentro. */
export function footprint(m: StudioModule): StudioModule[] {
  const tpl = templateOf(m.template);
  if (tpl.construction !== "esquinero") return [m];
  const leg = cornerLeg(m);
  return [
    { ...m, depth: leg },
    { ...m, x: tpl.corner === "izquierda" ? m.x : m.x + m.width - leg, width: leg, offset: m.offset + leg, depth: m.depth - leg },
  ];
}
