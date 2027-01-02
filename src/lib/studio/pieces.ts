import { COUNTER_BASE_MM, COUNTER_DRAWERS_W_MM, COUNTER_LEDGE_MM, COUNTER_TOP_MM, counterLeg, DESK_HEIGHT_MM, slattedWidth } from "./counter";
import { DEFAULT_BACK_MM, templateOf } from "./library";
import { handleColorLabel } from "./describe";
import { cornerRuns } from "./corner";
import { goldTrimMeters, GOLD_TRIM_MM, hasGoldTrim, hasHorizontalTrim, isLogoPanel, isPvcPanel, pvcGrid } from "./pvc";
import type { Layout, StudioModule } from "./types";
import { moduleNumbers } from "./validate";

/**
 * Lista de piezas (ESTIMADA) de cada módulo.
 *
 * Reglas simples de armado de una caja con tablero de espesor "t":
 *   - Laterales completos de alto; piso y techo van entre los laterales.
 *   - Fondo sobrepuesto atrás (espesor "f"); por eso la caja mide f menos de fondo.
 *   - Puertas y frentes de cajón sobrepuestos, con 3 mm de luz.
 *   - Cajones con correderas laterales (12,5 mm por lado).
 * Cada taller arma distinto: estas medidas son un punto de partida y deben
 * revisarse antes de cortar. No incluye optimización de planchas ni canto.
 */

export type Piece = {
  moduleId: string;
  moduleNumber: number;
  name: string;
  qty: number;
  /** Largo y ancho en mm (largo >= ancho). */
  length: number;
  width: number;
  thickness: number;
  material: string;
};

export type HardwareItem = { moduleId: string; moduleNumber: number; name: string; qty: number; detail?: string };

export const GAP_MM = 3;
const SLIDE_CLEARANCE_MM = 26;
const SHELF_SETBACK_MM = 20;
const RAIL_WIDTH_MM = 100;
const DRAWER_FRONT_IN_DOOR_MODULE_MM = 180;
/** Listones del frente ranurado: ancho y separación (melamina). */
export const SLAT_WIDTH_MM = 45;
export const SLAT_GAP_MM = 20;
/** Zócalo (rodapié) metido hacia atrás en muebles de piso. */
export const PLINTH_SETBACK_MM = 50;

/** Cuántos listones caben a lo ancho. */
export function slatCount(width: number): number {
  return Math.max(1, Math.floor((width + SLAT_GAP_MM) / (SLAT_WIDTH_MM + SLAT_GAP_MM)));
}

export const UNDEFINED_MATERIAL = "Material por definir";
export const UNDEFINED_BACK = "Fondo (material por definir)";
export const GLASS_MATERIAL = "Vidrio (espesor por confirmar)";
const GLASS_MM = 6;

function piece(m: StudioModule, n: number, name: string, qty: number, a: number, b: number, thickness: number, material: string): Piece | null {
  const A = Math.round(a), B = Math.round(b);
  if (qty <= 0 || A <= 0 || B <= 0) return null;
  return { moduleId: m.id, moduleNumber: n, name, qty, length: Math.max(A, B), width: Math.min(A, B), thickness, material };
}

/** Bisagras por puerta según su alto (regla común). */
export function hingesPerDoor(doorHeight: number): number {
  if (doorHeight <= 900) return 2;
  if (doorHeight <= 1600) return 3;
  if (doorHeight <= 2000) return 4;
  return 5;
}

/** Largo de corredera: múltiplo de 50 mm que entra en la caja (250 a 600). */
export function slideLength(innerDepth: number): number {
  const l = Math.floor((innerDepth - 20) / 50) * 50;
  return Math.max(250, Math.min(600, l));
}

export function modulePieces(m: StudioModule, n = 1): { pieces: Piece[]; hardware: HardwareItem[] } {
  const tpl = templateOf(m.template);
  const t = m.board;
  const f = m.back;
  const mat = m.material?.trim() || UNDEFINED_MATERIAL;
  const backMat = UNDEFINED_BACK;
  const out: (Piece | null)[] = [];
  const hw: HardwareItem[] = [];
  const addHw = (name: string, qty: number, detail?: string) => {
    if (qty > 0) hw.push({ moduleId: m.id, moduleNumber: n, name, qty, detail });
  };
  const { width: w, height: h, depth: d } = m;

  if (tpl.construction === "metal" || tpl.construction === "decoracion") return { pieces: [], hardware: [] };

  /** Cajonera que va dentro de un counter o tocador. */
  const drawerUnit = (width: number, height: number, depth: number) => {
    if (m.drawers <= 0) return;
    const r = modulePieces({ ...m, template: "closet_cajonera", width, height, depth, y: 0, doors: 0, shelves: 0, divisions: 0, slats: false, led: false, back: DEFAULT_BACK_MM }, n);
    out.push(...r.pieces);
    hw.push(...r.hardware);
  };

  if (tpl.construction === "counter_recto") {
    const bodyH = h - COUNTER_BASE_MM - COUNTER_TOP_MM;
    out.push(piece(m, n, "Frente", 1, w, bodyH, t, mat));
    if (m.slats) out.push(piece(m, n, "Listón de frente (ranurado)", slatCount(slattedWidth(m)), bodyH, SLAT_WIDTH_MM, t, mat));
    out.push(piece(m, n, "Costado", 2, h - COUNTER_TOP_MM, d - 2 * t, t, mat));
    out.push(piece(m, n, "Cubierta de la repisa alta", 2, w + 40, COUNTER_LEDGE_MM + 20, t, mat));
    out.push(piece(m, n, "Forro interior sobre el escritorio", 1, w - 2 * t, h - COUNTER_TOP_MM - DESK_HEIGHT_MM, t, mat));
    out.push(piece(m, n, "Escritorio", 1, w - 2 * t, d - 2 * t, t, mat));
    drawerUnit(COUNTER_DRAWERS_W_MM, DESK_HEIGHT_MM - t, Math.min(500, d - 60));
    addHw("Perfil dorado para la base y la unión del frente (metros)", Math.ceil((w + 2 * d + bodyH) / 100) / 10, `base de ${COUNTER_BASE_MM / 10} cm de alto`);
    if (isLogoPanel(m)) addHw("Logo del cliente para el frente", 1, "en letras corpóreas o vinil, según el archivo del logo");
    if (m.led) addHw("Cinta LED (metros, aprox.)", Math.ceil((2 * w) / 100) / 10, "bajo la repisa y en la base, más fuente y cable");
    return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
  }

  if (tpl.construction === "counter_l") {
    const leg = counterLeg(m), side = d - leg;
    out.push(piece(m, n, "Frente", 1, w, h - 30, t, mat));
    out.push(piece(m, n, "Costado largo", 1, d - t, h - 30, t, mat));
    out.push(piece(m, n, "Cierre de los extremos", 2, leg - t, h - 30, t, mat));
    out.push(piece(m, n, "Cubierta del frente", 2, w + 40, leg + 20, t, mat));
    out.push(piece(m, n, "Cubierta del costado", 2, side, leg + 20, t, mat));
    out.push(piece(m, n, "Escritorio", 1, w - leg, leg - t, t, mat));
    drawerUnit(COUNTER_DRAWERS_W_MM, DESK_HEIGHT_MM - t, leg - t);
    if (m.slats) addHw("Perfil decorativo del frente (metros)", Math.ceil((3 * h) / 100) / 10, `3 tiras, ${handleColorLabel(m.handleColor).toLowerCase()}`);
    if (m.led) addHw("Cinta LED (metros, aprox.)", Math.ceil((w + d) / 100) / 10, "bajo la cubierta, más fuente y cable");
    return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
  }

  if (tpl.construction === "esquinero") {
    const { back, arm, front, leg, armD, low } = cornerRuns(m);
    for (const [run, name] of [[back, "tramo de la pared"], [arm, "tramo que sale"], [front, "tramo de enfrente"]] as const) {
      if (!run) continue;
      const r = modulePieces(run, n);
      out.push(...r.pieces.map((p) => ({ ...p, name: `${p.name} (${name})` })));
      hw.push(...r.hardware);
    }
    if (low) {
      out.push(piece(m, n, "Cubierta (tramo de la pared)", 1, w, leg + 20, t, mat));
      out.push(piece(m, n, "Cubierta (tramo que sale)", 1, arm.width, armD + 20, t, mat));
      if (front) out.push(piece(m, n, "Cubierta (tramo de enfrente)", 1, w, leg + 20, t, mat));
    }
    if (tpl.sink) {
      addHw("Fregadero pequeño (comprar)", 1, "máx. 40 cm de fondo; confirmar modelo antes de cortar la cubierta");
      addHw("Grifería y sifón (comprar)", 1);
    }
    addHw("Tornillos de unión entre muebles", front ? 8 : 4, front ? "para unir los tres tramos" : "para unir los dos tramos");
    return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
  }

  if (tpl.construction === "tocador") {
    out.push(piece(m, n, "Panel de respaldo", 1, w, h, t, mat));
    if (m.drawers > 0) drawerUnit(w, 180 * m.drawers > 360 ? 360 : 200, d - t);
    else out.push(piece(m, n, "Repisa", 1, w, d - t, t, mat));
    addHw("Espejo a medida", 1, `${Math.round(w * 0.07)} × ${Math.round((h - 1000) / 10)} cm aprox.`);
    if (m.led) addHw("Cinta LED (metros, aprox.)", Math.ceil((2 * (w * 0.7 + h - 1000)) / 100) / 10, "contorno del espejo, más fuente y cable");
    addHw("Escuadras ocultas a la pared", 4);
    return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
  }

  if (tpl.construction === "repisa") {
    out.push(piece(m, n, "Repisa", 1, w, d, t, mat));
    addHw("Soportes ocultos de repisa", w > 900 ? 3 : 2);
    return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
  }

  if (tpl.construction === "panel" && isPvcPanel(m)) {
    const g = pvcGrid(w, h);
    out.push(piece(m, n, "Lámina PVC cortada a medida", g.sheets, g.pieceW, g.pieceH, 3, "Lámina PVC mármol blanco vetas grises (espesor por confirmar)"));
    addHw("Láminas PVC 1,20 × 2,40 m (comprar)", g.sheets);
    addHw("Adhesivo para PVC (tubos, aprox.)", Math.max(1, Math.ceil((w * h) / 1_000_000 / 1.5)));
    if (hasGoldTrim(m) && goldTrimMeters(w, h, hasHorizontalTrim(m)) > 0) addHw("Aplique dorado para uniones (metros)", goldTrimMeters(w, h, hasHorizontalTrim(m)), `${GOLD_TRIM_MM} mm de ancho aprox.`);
    if (m.led) addHw("Cinta LED (metros, aprox.)", Math.ceil((2 * (w + h)) / 100) / 10, "contorno, más fuente y cable");
    return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
  }

  if (tpl.construction === "panel" && isLogoPanel(m)) {
    out.push(piece(m, n, "Letras del logo (corte CNC, del tablero)", 1, w, h, t, mat));
    addHw("Separadores para letras (3 cm)", Math.max(4, Math.ceil(w / 150)));
    if (m.led) addHw("Cinta LED detrás de las letras (metros, aprox.)", Math.ceil((2 * (w + h)) / 100) / 10, "luz de halo, más fuente y cable");
    return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
  }

  if (tpl.construction === "panel") {
    out.push(piece(m, n, "Panel", 1, w, h, t, mat));
    if (m.slats) out.push(piece(m, n, "Listón (ranurado)", slatCount(w), h, SLAT_WIDTH_MM, t, mat));
    if (m.led) addHw("Cinta LED (metros, aprox.)", Math.ceil((2 * (w + h)) / 100) / 10, "contorno, más fuente y cable");
    return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
  }

  if (tpl.construction === "escritorio") {
    out.push(piece(m, n, "Tablero de escritorio", 1, w, d, t, mat));
    out.push(piece(m, n, "Costado", 2, h - t, d - SHELF_SETBACK_MM, t, mat));
    out.push(piece(m, n, "Faldón", 1, w - 2 * t, 300, t, mat));
    return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
  }

  // Cajas (caja y caja_baja)
  const boxDepth = f > 0 ? d - f : d;
  const innerW = w - 2 * t;
  const k = m.divisions;
  const compartments = k + 1;
  const compW = (innerW - k * t) / compartments;

  out.push(piece(m, n, "Lateral", 2, h, boxDepth, t, mat));
  out.push(piece(m, n, "Piso", 1, innerW, boxDepth, t, mat));
  if (tpl.construction === "caja_baja") {
    out.push(piece(m, n, "Listón superior", 2, innerW, RAIL_WIDTH_MM, t, mat));
  } else {
    out.push(piece(m, n, "Techo", 1, innerW, boxDepth, t, mat));
  }
  if (f > 0) out.push(piece(m, n, "Fondo", 1, w, h, f, backMat));
  if (k > 0) out.push(piece(m, n, "División", k, h - 2 * t, boxDepth, t, mat));
  if (m.shelves > 0) {
    out.push(piece(m, n, "Repisa interior", m.shelves * compartments, compW, boxDepth - SHELF_SETBACK_MM, t, mat));
    addHw("Soportes de repisa", m.shelves * compartments * 4);
  }

  // Frentes: cajones arriba, puertas abajo
  let drawerZone = 0;
  if (m.drawers > 0) {
    drawerZone = m.doors > 0 ? Math.min(m.drawers * DRAWER_FRONT_IN_DOOR_MODULE_MM, h - 200) : h;
    const frontH = (drawerZone - GAP_MM * m.drawers) / m.drawers;
    out.push(piece(m, n, "Frente de cajón", m.drawers, w - GAP_MM, frontH, t, mat));
    const L = slideLength(boxDepth);
    const boxH = Math.max(80, frontH - 50);
    const boxW = innerW - SLIDE_CLEARANCE_MM;
    out.push(piece(m, n, "Lateral de cajón", 2 * m.drawers, L, boxH, t, mat));
    out.push(piece(m, n, "Frente y trasera interior de cajón", 2 * m.drawers, boxW - 2 * t, boxH, t, mat));
    out.push(piece(m, n, "Fondo de cajón", m.drawers, boxW, L, f > 0 ? f : DEFAULT_BACK_MM, backMat));
    addHw("Correderas (pares)", m.drawers, `${L / 10} cm`);
  }
  if (m.doors > 0) {
    const doorH = h - drawerZone - GAP_MM;
    const doorW = (w - GAP_MM * m.doors) / m.doors;
    if (tpl.glass) {
      out.push(piece(m, n, "Puerta de vidrio", m.doors, doorW, doorH, GLASS_MM, GLASS_MATERIAL));
      addHw("Bisagras para vidrio", m.doors * hingesPerDoor(doorH));
    } else {
      out.push(piece(m, n, "Puerta", m.doors, doorW, doorH, t, mat));
      addHw("Bisagras", m.doors * hingesPerDoor(doorH));
    }
  }
  if (m.slats) {
    // Listones pegados sobre el frente (puertas y cajones, o el frente fijo si no tiene)
    const frontH = m.doors + m.drawers > 0 ? h - GAP_MM : h;
    out.push(piece(m, n, "Listón de frente (ranurado)", slatCount(w), frontH, SLAT_WIDTH_MM, t, mat));
    if (m.doors + m.drawers === 0) out.push(piece(m, n, "Frente fijo", 1, w, h, t, mat));
  }
  if (m.handleless) addHw("Expulsores push (sin jaladeras)", m.doors + m.drawers);
  else addHw("Tiradores / manijas", m.doors + m.drawers, handleColorLabel(m.handleColor).toLowerCase());
  if (tpl.rod) addHw("Tubo de colgar", compartments, `${Math.round(compW) / 10} cm c/u`);
  if (m.led && tpl.ledUnder) {
    addHw("Cinta LED (metros, aprox.)", Math.ceil(w / 100) / 10, "debajo del mueble, para alumbrar el mesón, más fuente y cable");
  } else if (m.led) {
    // Una cinta por repisa y una bajo el techo, a lo ancho de cada espacio
    const runs = (m.shelves + 1) * compartments;
    addHw("Cinta LED (metros, aprox.)", Math.ceil((runs * compW) / 100) / 10, "más fuente y cable");
  }
  if (m.y >= 50 && m.y <= 200) {
    addHw("Patas regulables", w > 1000 ? 6 : 4);
    out.push(piece(m, n, "Zócalo", 1, w, m.y - 5, t, mat));
    addHw("Clips de zócalo", w > 1000 ? 6 : 4);
  }
  if (m.y >= 1000) addHw("Colgadores de mueble alto", 2);

  return { pieces: out.filter(Boolean) as Piece[], hardware: hw };
}

export type MaterialTotal = { material: string; thickness: number; pieces: number; areaM2: number };

export type CutList = {
  pieces: Piece[];
  hardware: HardwareItem[];
  /** Piezas iguales juntas (mismo material, espesor, medidas y nombre). */
  consolidated: { name: string; material: string; thickness: number; length: number; width: number; qty: number; modules: number[] }[];
  materials: MaterialTotal[];
  hardwareTotals: { name: string; qty: number }[];
  metalModules: number[];
};

export function cutList(layout: Layout): CutList {
  const nums = moduleNumbers(layout);
  const sorted = [...layout.modules].sort((a, b) => (nums.get(a.id) ?? 0) - (nums.get(b.id) ?? 0));
  const pieces: Piece[] = [];
  const hardware: HardwareItem[] = [];
  const metalModules: number[] = [];
  for (const m of sorted) {
    const n = nums.get(m.id) ?? 0;
    if (templateOf(m.template).construction === "metal") metalModules.push(n);
    const r = modulePieces(m, n);
    pieces.push(...r.pieces);
    hardware.push(...r.hardware);
  }

  const groups = new Map<string, CutList["consolidated"][number]>();
  for (const p of pieces) {
    const key = [p.material, p.thickness, p.length, p.width, p.name].join("|");
    const g = groups.get(key);
    if (g) {
      g.qty += p.qty;
      if (!g.modules.includes(p.moduleNumber)) g.modules.push(p.moduleNumber);
    } else {
      groups.set(key, { name: p.name, material: p.material, thickness: p.thickness, length: p.length, width: p.width, qty: p.qty, modules: [p.moduleNumber] });
    }
  }
  const consolidated = [...groups.values()].sort(
    (a, b) => a.material.localeCompare(b.material, "es") || b.thickness - a.thickness || b.length - a.length || b.width - a.width,
  );

  const mats = new Map<string, MaterialTotal>();
  for (const p of pieces) {
    const key = `${p.material}|${p.thickness}`;
    const cur = mats.get(key) ?? { material: p.material, thickness: p.thickness, pieces: 0, areaM2: 0 };
    cur.pieces += p.qty;
    cur.areaM2 += (p.qty * p.length * p.width) / 1_000_000;
    mats.set(key, cur);
  }
  const materials = [...mats.values()]
    .map((m) => ({ ...m, areaM2: Math.round(m.areaM2 * 100) / 100 }))
    .sort((a, b) => a.material.localeCompare(b.material, "es") || b.thickness - a.thickness);

  const hw = new Map<string, number>();
  for (const h of hardware) hw.set(h.name, (hw.get(h.name) ?? 0) + h.qty);
  const hardwareTotals = [...hw.entries()].map(([name, qty]) => ({ name, qty: Math.round(qty * 10) / 10 })).sort((a, b) => a.name.localeCompare(b.name, "es"));

  return { pieces, hardware, consolidated, materials, hardwareTotals, metalModules };
}
