import { isCounter, templateOf } from "./library";
import { handleColors, type HandleColor, type StudioModule } from "./types";

export const handleColorLabel = (c: HandleColor) => handleColors.find((h) => h.value === c)?.label ?? c;
import { hasGoldTrim, hasHorizontalTrim, isLogoPanel, isPvcPanel } from "./pvc";
import { cm } from "./units";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Descripción corta de un módulo para el cliente: "2 puertas · 3 repisas · luz LED". */
export function describeModule(m: StudioModule): string {
  const tpl = templateOf(m.template);
  const parts: string[] = [];
  if (tpl.construction === "caja" || tpl.construction === "caja_baja") {
    if (m.doors) parts.push(plural(m.doors, tpl.glass ? "puerta de vidrio" : "puerta", tpl.glass ? "puertas de vidrio" : "puertas"));
    if (m.drawers) parts.push(plural(m.drawers, "cajón", "cajones"));
    if (m.shelves) parts.push(plural(m.shelves, "repisa", "repisas") + (m.divisions ? " por espacio" : ""));
    if (m.divisions) parts.push(plural(m.divisions, "división", "divisiones"));
    if (tpl.rod) parts.push("barra de colgar");
    if (!m.doors && !m.drawers) parts.push("abierto");
  }
  if (tpl.construction === "esquinero") {
    parts.push(tpl.uShape ? "en U" : "en L");
    if (tpl.sink) parts.push("fregadero pequeño");
    if (m.doors) parts.push(plural(m.doors, "puerta", "puertas"));
    if (m.shelves) parts.push(plural(m.shelves, "repisa", "repisas") + " por tramo");
  }
  if (tpl.construction === "decoracion") return "decoración o equipo de referencia";
  if (isCounter(tpl.construction) || tpl.construction === "tocador") {
    if (tpl.construction === "counter_recto") parts.push("repisa alta", "base dorada");
    if (tpl.construction === "counter_l") parts.push("en L" + (m.slats ? ` con listones de color ${handleColorLabel(m.handleColor).toLowerCase()}` : ""));
    if (tpl.construction === "tocador") parts.push("espejo");
    if (isCounter(tpl.construction)) parts.push("escritorio interior");
    if (m.drawers) parts.push(plural(m.drawers, "cajón", "cajones"));
  }
  if (m.led) parts.push(tpl.ledUnder ? "luz LED debajo" : "luz LED");
  if (isLogoPanel(m)) parts.push("logo del cliente en letras corpóreas");
  else if (isPvcPanel(m)) parts.push("lámina PVC efecto mármol" + (hasGoldTrim(m) ? (hasHorizontalTrim(m) ? " con apliques dorados en las uniones" : " con apliques dorados en las uniones verticales") : ""));
  else if (m.slats && tpl.construction !== "counter_l") parts.push("frente ranurado");
  if (m.handleless) parts.push("sin jaladeras (push)");
  else if ((tpl.construction === "caja" || tpl.construction === "caja_baja") && m.doors + m.drawers > 0 && !m.slats) {
    parts.push(`jaladeras ${handleColorLabel(m.handleColor).toLowerCase()}`);
  }
  if (m.offset > 0) parts.push(`separado ${cm(m.offset)} cm de la pared`);
  return parts.join(" · ");
}

/** "120 × 95 × 60 cm" (ancho × alto × fondo). */
export function moduleSize(m: StudioModule): string {
  return `${cm(m.width)} × ${cm(m.height)} × ${cm(m.depth)} cm`;
}
