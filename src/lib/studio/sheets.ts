import type { Piece } from "./pieces";

/**
 * Acomodo de piezas en planchas (ESTIMADO) para saber cuántas planchas comprar.
 *
 * Cortes "de guillotina" (de lado a lado), como los hace una seccionadora o una
 * sierra de mesa: cada corte parte un rectángulo en dos. Se descuenta el ancho
 * del disco (corte de sierra) entre piezas y un refilado en el borde de la plancha.
 * Se prueban varias formas de ordenar y partir, y se queda la que usa menos planchas.
 * Es un punto de partida: el taller o el servicio de corte puede mejorarlo un poco.
 */

export const DEFAULT_SHEET = { length: 2440, width: 2140 } as const;
/** Ancho del corte del disco de sierra (mm). */
export const DEFAULT_KERF_MM = 4;
/**
 * Refilado: lo que se recorta en cada borde porque viene astillado o golpeado (mm).
 * El taller cuenta la plancha de 244 × 214 cm como 240 × 210 cm útiles (Ivanna, 1 ene 2027).
 */
export const DEFAULT_TRIM_MM = 20;

export type SheetOptions = {
  /** Largo de la plancha (mm): la veta corre a lo largo. */
  sheetLength: number;
  sheetWidth: number;
  kerf: number;
  trim: number;
  /** Respetar la veta: el largo de cada pieza va a lo largo de la plancha (no se gira). */
  grain: boolean;
};

export const defaultSheetOptions: SheetOptions = {
  sheetLength: DEFAULT_SHEET.length, sheetWidth: DEFAULT_SHEET.width, kerf: DEFAULT_KERF_MM, trim: DEFAULT_TRIM_MM, grain: false,
};

/** Una pieza ya ubicada en la plancha (x a lo largo, y a lo ancho; mm desde la esquina útil). */
export type PlacedPiece = {
  /** Número de la pieza en la lista de esa plancha (para el dibujo). */
  label: number;
  name: string;
  moduleNumber: number;
  /** Medidas reales de la pieza. */
  length: number;
  width: number;
  x: number;
  y: number;
  /** Medida que ocupa a lo largo y a lo ancho de la plancha. */
  w: number;
  h: number;
  rotated: boolean;
};

export type SheetLayout = { pieces: PlacedPiece[]; usedM2: number; usePct: number };

export type SheetGroup = {
  material: string;
  thickness: number;
  options: SheetOptions;
  sheets: SheetLayout[];
  /** Piezas más grandes que la plancha: no entran, hay que unir o usar otro tablero. */
  tooBig: { name: string; moduleNumber: number; length: number; width: number; qty: number }[];
  piecesCount: number;
  piecesM2: number;
  /** Aprovechamiento de todas las planchas (piezas / planchas). */
  usePct: number;
};

type Item = { name: string; moduleNumber: number; length: number; width: number };
type Rect = { x: number; y: number; w: number; h: number };

/** Materiales que no se cortan de plancha de tablero (vidrio, espejo; el PVC se cuenta aparte). */
const NOT_BOARD = /vidrio|pvc|espejo/i;

export function isBoardPiece(p: Pick<Piece, "material">): boolean {
  return !NOT_BOARD.test(p.material);
}

function fitsIn(r: Rect, w: number, h: number) {
  return w <= r.w && h <= r.h;
}

type Strategy = { sort: (a: Item, b: Item) => number; split: "short" | "long" | "horizontal" | "vertical"; score: "area" | "short" | "long" };

const sorts: Strategy["sort"][] = [
  (a, b) => b.length * b.width - a.length * a.width || b.length - a.length,
  (a, b) => b.length - a.length || b.width - a.width,
  (a, b) => b.width - a.width || b.length - a.length,
  (a, b) => b.length + b.width - (a.length + a.width),
];
const strategies: Strategy[] = sorts.flatMap((sort) =>
  (["short", "long", "horizontal", "vertical"] as const).flatMap((split) => (["area", "short", "long"] as const).map((score) => ({ sort, split, score }))),
);

/** Acomoda una lista de piezas con una estrategia. Devuelve las planchas. */
function pack(items: Item[], o: SheetOptions, s: Strategy): { placed: Omit<PlacedPiece, "label">[][] } {
  const W = o.sheetLength - 2 * o.trim;
  const H = o.sheetWidth - 2 * o.trim;
  const k = o.kerf;
  const sheets: { free: Rect[]; placed: Omit<PlacedPiece, "label">[] }[] = [];
  const sorted = [...items].sort(s.sort);

  for (const it of sorted) {
    // Orientaciones posibles: largo a lo largo (sigue la veta) y, sin veta, girada.
    const orients: { w: number; h: number; rotated: boolean }[] = [{ w: it.length, h: it.width, rotated: false }];
    if (!o.grain && it.length !== it.width) orients.push({ w: it.width, h: it.length, rotated: true });

    let best: { sheet: number; rect: number; w: number; h: number; rotated: boolean; score: number } | null = null;
    for (let si = 0; si < sheets.length && !best; si++) {
      // Primera plancha donde entra (llenar antes de abrir otra); dentro de ella, el mejor hueco.
      const free = sheets[si].free;
      for (let ri = 0; ri < free.length; ri++) {
        const r = free[ri];
        for (const or of orients) {
          if (!fitsIn(r, or.w, or.h)) continue;
          const dw = r.w - or.w, dh = r.h - or.h;
          const score = s.score === "area" ? r.w * r.h - or.w * or.h : s.score === "short" ? Math.min(dw, dh) : Math.max(dw, dh);
          if (!best || score < best.score) best = { sheet: si, rect: ri, ...or, score };
        }
      }
    }
    if (!best) {
      sheets.push({ free: [{ x: 0, y: 0, w: W, h: H }], placed: [] });
      const r = sheets[sheets.length - 1].free[0];
      const or = orients.find((x) => fitsIn(r, x.w, x.h));
      if (!or) continue; // no entra (se reporta aparte)
      best = { sheet: sheets.length - 1, rect: 0, ...or, score: 0 };
    }
    const b: { sheet: number; rect: number; w: number; h: number; rotated: boolean } = best;
    const sh = sheets[b.sheet];
    const r = sh.free[b.rect];
    sh.placed.push({ name: it.name, moduleNumber: it.moduleNumber, length: it.length, width: it.width, x: r.x, y: r.y, w: b.w, h: b.h, rotated: b.rotated });

    // Partir el hueco en dos (corte de guillotina), descontando el corte de sierra.
    const rightW = r.w - b.w - k;
    const topH = r.h - b.h - k;
    const dw = r.w - b.w, dh = r.h - b.h;
    let horizontal: boolean; // true: el corte largo va a lo largo de la plancha
    if (s.split === "horizontal") horizontal = true;
    else if (s.split === "vertical") horizontal = false;
    else if (s.split === "short") horizontal = dw < dh;
    else horizontal = dw >= dh;
    const next: Rect[] = [];
    if (horizontal) {
      // Franja de arriba a todo el largo; a la derecha solo al alto de la pieza.
      if (topH > 0) next.push({ x: r.x, y: r.y + b.h + k, w: r.w, h: topH });
      if (rightW > 0) next.push({ x: r.x + b.w + k, y: r.y, w: rightW, h: b.h });
    } else {
      if (rightW > 0) next.push({ x: r.x + b.w + k, y: r.y, w: rightW, h: r.h });
      if (topH > 0) next.push({ x: r.x, y: r.y + b.h + k, w: b.w, h: topH });
    }
    sh.free.splice(b.rect, 1, ...next);
  }
  return { placed: sheets.map((x) => x.placed) };
}

/** Lo que pesa una solución: menos planchas, y la última lo más vacía posible (sobrante útil). */
function cost(placed: Omit<PlacedPiece, "label">[][]): number {
  if (!placed.length) return 0;
  const last = placed[placed.length - 1].reduce((a, p) => a + p.w * p.h, 0);
  return placed.length * 1e12 + last;
}

/** Acomoda las piezas de un material y espesor en planchas. */
export function nestGroup(material: string, thickness: number, pieces: Piece[], o: SheetOptions = defaultSheetOptions): SheetGroup {
  const W = o.sheetLength - 2 * o.trim;
  const H = o.sheetWidth - 2 * o.trim;
  const items: Item[] = [];
  const tooBig = new Map<string, SheetGroup["tooBig"][number]>();
  let piecesCount = 0, piecesM2 = 0;
  for (const p of pieces) {
    piecesCount += p.qty;
    piecesM2 += (p.qty * p.length * p.width) / 1_000_000;
    const fits = (p.length <= W && p.width <= H) || (!o.grain && p.length <= H && p.width <= W);
    if (!fits) {
      const key = `${p.name}|${p.moduleNumber}|${p.length}|${p.width}`;
      const t = tooBig.get(key);
      if (t) t.qty += p.qty;
      else tooBig.set(key, { name: p.name, moduleNumber: p.moduleNumber, length: p.length, width: p.width, qty: p.qty });
      continue;
    }
    for (let i = 0; i < p.qty; i++) items.push({ name: p.name, moduleNumber: p.moduleNumber, length: p.length, width: p.width });
  }

  let best: Omit<PlacedPiece, "label">[][] = [];
  let bestCost = Infinity;
  if (items.length) {
    for (const s of strategies) {
      const { placed } = pack(items, o, s);
      const c = cost(placed);
      if (c < bestCost) { bestCost = c; best = placed; }
    }
  }

  const sheetM2 = (o.sheetLength * o.sheetWidth) / 1_000_000;
  const sheets: SheetLayout[] = best.map((ps) => {
    const ordered = [...ps].sort((a, b) => a.y - b.y || a.x - b.x);
    const usedM2 = ordered.reduce((a, p) => a + (p.length * p.width) / 1_000_000, 0);
    return {
      pieces: ordered.map((p, i) => ({ ...p, label: i + 1 })),
      usedM2: Math.round(usedM2 * 100) / 100,
      usePct: Math.round((usedM2 / sheetM2) * 100),
    };
  });
  const placedM2 = sheets.reduce((a, s) => a + s.usedM2, 0);
  return {
    material, thickness, options: o, sheets, tooBig: [...tooBig.values()],
    piecesCount, piecesM2: Math.round(piecesM2 * 100) / 100,
    usePct: sheets.length ? Math.round((placedM2 / (sheets.length * sheetM2)) * 100) : 0,
  };
}

/** Colores con veta (imitación madera, mármol): por defecto no se giran las piezas. */
const GRAIN_MATERIAL = /madera|roble|nogal|cedro|teca|fresno|pino|haya|wengue|veta|synchro|cartagena|m[aá]rmol/i;

/** Veta: "auto" = solo en colores con veta; "si" = en todo; "no" = se giran libremente. */
export type GrainMode = "auto" | "si" | "no";

export function grainFor(material: string, mode: GrainMode): boolean {
  if (mode === "no" || /^fondo/i.test(material)) return false;
  // Solo el color principal (antes de "con", "+" o coma): "gris topo con cubierta madera" no lleva veta.
  const main = material.split(/\s+con\s+|\+|,/i)[0];
  return mode === "si" || GRAIN_MATERIAL.test(main);
}

/** Acomoda todas las piezas de tablero del diseño, separadas por material y espesor. */
export function nestPieces(pieces: Piece[], o: Omit<SheetOptions, "grain"> = defaultSheetOptions, grain: GrainMode = "auto"): SheetGroup[] {
  const groups = new Map<string, { material: string; thickness: number; pieces: Piece[] }>();
  for (const p of pieces) {
    if (!isBoardPiece(p)) continue;
    const key = `${p.material}|${p.thickness}`;
    const g = groups.get(key) ?? { material: p.material, thickness: p.thickness, pieces: [] };
    g.pieces.push(p);
    groups.set(key, g);
  }
  return [...groups.values()]
    .sort((a, b) => b.thickness - a.thickness || a.material.localeCompare(b.material, "es"))
    .map((g) => nestGroup(g.material, g.thickness, g.pieces, { ...o, grain: grainFor(g.material, grain) }));
}
