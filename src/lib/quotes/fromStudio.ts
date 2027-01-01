import { isMade, templateOf } from "@/lib/studio/library";
import { cutList, type Piece } from "@/lib/studio/pieces";
import { roomOf } from "@/lib/studio/plan";
import { defaultSheetOptions, grainFor, nestGroup } from "@/lib/studio/sheets";
import { cm } from "@/lib/studio/units";
import type { Layout } from "@/lib/studio/types";
import { moduleNumbers } from "@/lib/studio/validate";

/**
 * Convierte un diseño de Modular Studio en costos para una cotización.
 * Todo es ESTIMADO (sale de la lista de piezas estimada): revisar antes de enviar.
 * Lo que no tiene precio en el catálogo queda con costo 0 y la pantalla lo marca.
 */

export type CatalogMaterial = {
  id: string;
  name: string;
  unit: string;
  thicknessMm: number | null;
  widthMm: number | null;
  lengthMm: number | null;
  priceId: string | null;
  color?: string | null;
  /** Costo por unidad que se usa (con o sin IVA según la configuración). */
  unitCost: number | null;
};

export type EstimatedCost = {
  kind: string;
  description: string;
  unit: string;
  qty: number;
  unitCost: number;
  materialId: string | null;
  materialPriceId: string | null;
};

/** Piezas que llevan canto en todo el contorno (frentes vistos). */
const FULL_EDGE = /^(Puerta|Frente|Panel|Listón)/;
/** Piezas que no llevan canto. */
const NO_EDGE = /^(Fondo|Puerta de vidrio)/;

/** Metros de canto estimados: contorno en frentes, un borde largo en lo demás. */
export function edgeMeters(pieces: Piece[]): number {
  let mm = 0;
  for (const p of pieces) {
    if (NO_EDGE.test(p.name) || p.thickness < 9) continue;
    mm += p.qty * (FULL_EDGE.test(p.name) ? 2 * (p.length + p.width) : p.length);
  }
  return Math.ceil(mm / 1000);
}

const hardwareUnit = (name: string) => (/metros/i.test(name) ? "metro" : /pares/i.test(name) ? "par" : "unidad");

/**
 * Busca en el catálogo el herraje del diseño. Solo si corresponde de verdad:
 * el riel debe caber en el cajón y la jaladera ser del color elegido. Si hay
 * varios, el riel más largo que cabe y luego el más barato.
 */
export function matchHardware(name: string, detail: string | undefined, catalog: CatalogMaterial[]): CatalogMaterial | null {
  const of = (re: RegExp, unit: string) => catalog.filter((m) => re.test(m.name) && m.unit === unit && m.unitCost !== null);
  const cheapest = (list: CatalogMaterial[]) => [...list].sort((a, b) => a.unitCost! - b.unitCost!)[0] ?? null;
  if (name === "Bisagras") return cheapest(of(/^bisagra/i, "unidad").filter((m) => !/vidrio/i.test(m.name)));
  if (name === "Tiradores / manijas") {
    const color = HANDLE_WORDS[detail ?? ""];
    return color ? cheapest(of(/^(jaladera|tirador|manija|agarradera)/i, "unidad").filter((m) => color.test(`${m.name} ${m.color ?? ""}`))) : null;
  }
  if (name === "Correderas (pares)") {
    const max = parseFloat(detail ?? "") * 10;
    const fits = of(/^(riel|corredera)/i, "par").filter((m) => m.lengthMm !== null && m.lengthMm <= max);
    const longest = Math.max(...fits.map((m) => m.lengthMm!));
    return cheapest(fits.filter((m) => m.lengthMm === longest));
  }
  return null;
}
const HANDLE_WORDS: Record<string, RegExp> = {
  plateado: /plate|inox|crom|níquel|niquel|alumin/i, negro: /negr/i, dorado: /dorad/i, blanco: /blanc/i,
};
/** Herrajes que se compran según su medida o color: una línea por cada uno. */
const BY_DETAIL = new Set(["Correderas (pares)", "Tiradores / manijas"]);

export function estimateFromLayout(
  layout: Layout,
  defaults: { board: CatalogMaterial | null; edge: CatalogMaterial | null; hardware?: CatalogMaterial[] },
): { costs: EstimatedCost[]; description: string; measurements: string } {
  const cl = cutList(layout);
  const costs: EstimatedCost[] = [];
  const board = defaults.board;
  const sheetM2 = board?.widthMm && board.lengthMm ? (board.widthMm * board.lengthMm) / 1_000_000 : null;

  for (const m of cl.materials) {
    const label = `${m.material} ${m.thickness} mm`;
    const isBoard = board && sheetM2 && board.unit === "plancha" && m.thickness === Number(board.thicknessMm) && !/vidrio|fondo/i.test(m.material);
    if (isBoard) {
      // Planchas según el acomodo de cortes (no solo el área), como en "Planchas y cortes".
      const groupPieces = cl.pieces.filter((p) => p.material === m.material && p.thickness === m.thickness);
      const nest = nestGroup(m.material, m.thickness, groupPieces, {
        ...defaultSheetOptions,
        sheetLength: Math.max(board.widthMm!, board.lengthMm!), sheetWidth: Math.min(board.widthMm!, board.lengthMm!),
        grain: grainFor(m.material, "auto"),
      });
      const extra = nest.tooBig.reduce((a, t) => a + t.qty, 0);
      costs.push({
        kind: "material",
        description: `${board.name} — ${m.pieces} piezas, ${m.areaM2.toFixed(2)} m² (${label})${extra ? ` (${extra} piezas más grandes que la plancha)` : ""}`,
        unit: "plancha",
        qty: Math.max(nest.sheets.length + extra, Math.ceil(m.areaM2 / sheetM2)),
        unitCost: board.unitCost ?? 0,
        materialId: board.id,
        materialPriceId: board.priceId,
      });
    } else {
      costs.push({
        kind: "material", description: `${label} — ${m.pieces} piezas (elegir material)`, unit: "m²",
        qty: Math.ceil(m.areaM2 * 100) / 100, unitCost: 0, materialId: null, materialPriceId: null,
      });
    }
  }

  const meters = edgeMeters(cl.pieces);
  if (meters > 0) {
    const e = defaults.edge;
    costs.push(e
      ? { kind: "canto", description: `${e.name} (estimado)`, unit: "metro", qty: meters, unitCost: e.unitCost ?? 0, materialId: e.id, materialPriceId: e.priceId }
      : { kind: "canto", description: "Canto PVC (estimado, elegir material)", unit: "metro", qty: meters, unitCost: 0, materialId: null, materialPriceId: null });
  }

  for (const h of cl.hardwareTotals) {
    const parts = new Map<string | undefined, number>();
    if (BY_DETAIL.has(h.name)) for (const i of cl.hardware) { if (i.name === h.name) parts.set(i.detail, (parts.get(i.detail) ?? 0) + i.qty); }
    else parts.set(undefined, h.qty);
    for (const [detail, qty] of parts) {
      const c = matchHardware(h.name, detail, defaults.hardware ?? []);
      costs.push({
        kind: "herraje", description: `${h.name}${detail ? `, ${detail}` : ""}${c ? ` — ${c.name}` : ""}`, unit: hardwareUnit(h.name), qty,
        unitCost: c?.unitCost ?? 0, materialId: c?.id ?? null, materialPriceId: c?.priceId ?? null,
      });
    }
  }
  if (cl.metalModules.length) {
    costs.push({ kind: "servicio_externo", description: `Estructura metálica (módulos ${cl.metalModules.join(", ")})`, unit: "global", qty: 1, unitCost: 0, materialId: null, materialPriceId: null });
  }
  for (const [kind, description] of [["mano_obra", "Mano de obra (fabricación y armado)"], ["transporte", "Transporte"], ["instalacion", "Instalación"]] as const) {
    costs.push({ kind, description, unit: "global", qty: 1, unitCost: 0, materialId: null, materialPriceId: null });
  }

  // Lista de muebles para las notas internas (iguales agrupados): el cliente ve un solo precio final.
  const nums = moduleNumbers(layout);
  const groups = new Map<string, { label: string; size: string; count: number; first: number }>();
  for (const m of layout.modules.filter(isMade)) {
    const size = `${cm(m.width)} × ${cm(m.height)} × ${cm(m.depth)} cm`;
    const key = `${m.label}|${size}`;
    const g = groups.get(key);
    if (g) g.count += 1;
    else groups.set(key, { label: m.label || templateOf(m.template).label, size, count: 1, first: nums.get(m.id) ?? 0 });
  }
  const description = [...groups.values()]
    .sort((a, b) => a.first - b.first)
    .map((g) => `${g.count > 1 ? `${g.count} × ` : ""}${g.label} (${g.size})`)
    .join("\n");

  const room = roomOf(layout);
  const height = layout.walls.length ? Math.max(...layout.walls.map((w) => w.height)) : 0;
  const hasSides = layout.walls.some((w) => w.side === "izquierda" || w.side === "derecha");
  const measurements = hasSides
    ? `Espacio de ${cm(room.width)} cm de ancho × ${cm(room.depth)} cm de fondo × ${cm(height)} cm de alto.`
    : `Pared de ${cm(room.width)} cm de ancho × ${cm(height)} cm de alto.`;

  return { costs, description, measurements };
}
