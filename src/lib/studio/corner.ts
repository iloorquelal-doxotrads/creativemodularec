import { templateOf } from "./library";
import type { StudioModule } from "./types";

/**
 * Muebles en L para una esquina: un tramo contra la pared y otro que sale
 * por el costado. En U llevan un tercer tramo, frente al de la pared. Se
 * arman como cajas normales, así las piezas, el 3D y
 * el manual usan lo mismo que cualquier mueble.
 */
export const CORNER_LEG_MM = 300;
/** Fondo de cada tramo. */
export const cornerLeg = (m: Pick<StudioModule, "width" | "depth">) => Math.round(Math.min(CORNER_LEG_MM, m.width / 2, m.depth / 2));

/** Fondo del tramo que sale (más ancho si lleva fregadero). */
export const armLeg = (m: Pick<StudioModule, "width" | "depth" | "template">) => {
  const deep = templateOf(m.template).armDepth;
  return deep ? Math.round(Math.min(deep, m.width * 0.7)) : cornerLeg(m);
};

export function cornerRuns(m: StudioModule): { back: StudioModule; arm: StudioModule; front: StudioModule | null; leg: number; armD: number; side: "izquierda" | "derecha"; low: boolean } {
  const tpl = templateOf(m.template), leg = cornerLeg(m), armD = armLeg(m), low = tpl.top === true;
  const base = { ...m, template: low ? "bajo_salon" : "repisas_salon", drawers: 0, depth: leg };
  const u = tpl.uShape === true, width = low ? m.width - armD : m.width;
  const armDoors = Math.floor(m.doors / 2), rest = m.doors - armDoors;
  return {
    leg, armD, low, side: tpl.corner ?? "derecha",
    // Abajo la esquina queda cerrada (no se alcanza); arriba las repisas llegan hasta el fondo
    back: { ...base, width, doors: u ? Math.ceil(rest / 2) : rest },
    arm: { ...base, depth: armD, width: m.depth - leg * (u ? 2 : 1), doors: armDoors },
    front: u ? { ...base, width, doors: Math.floor(rest / 2) } : null,
  };
}

/** Lo que ocupa de verdad un mueble: uno en L deja libre el espacio de adentro. */
export function footprint(m: StudioModule): StudioModule[] {
  const tpl = templateOf(m.template);
  if (tpl.construction !== "esquinero") return [m];
  const leg = cornerLeg(m), a = armLeg(m);
  return [
    ...(tpl.uShape ? [{ ...m, offset: m.offset + m.depth - leg, depth: leg }] : []),
    { ...m, depth: leg },
    { ...m, x: tpl.corner === "izquierda" ? m.x : m.x + m.width - a, width: a, offset: m.offset + leg, depth: m.depth - leg * (tpl.uShape ? 2 : 1) },
  ];
}
