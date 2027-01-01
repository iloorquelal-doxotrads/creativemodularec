import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { costKinds, materialCategories, materialUnits, quoteStatuses, versionStatuses } from "@/config/quotes";
import { formatMoney, itemUnitCost, marginOf, parseDecimal, priceFromCost } from "@/lib/quotes/calc";
import { edgeMeters, estimateFromLayout, type CatalogMaterial } from "@/lib/quotes/fromStudio";
import type { Layout, StudioModule, Wall } from "@/lib/studio/types";

const sql = readFileSync(new URL("../supabase/migrations/20261210080000_cotizaciones.sql", import.meta.url), "utf8");

describe("Cotizaciones: fórmula", () => {
  it("precio = costo / (1 − margen) (ejemplo del documento maestro, no es un precio real)", () => {
    expect(priceFromCost(600, 35)).toBe(923.08);
    expect(priceFromCost(0, 35)).toBe(0);
    expect(() => priceFromCost(100, 95)).toThrow();
  });
  it("margen real", () => {
    expect(marginOf(923.08, 600)).toBe(35);
    expect(marginOf(0, 10)).toBeNull();
  });
  it("desperdicio solo sobre material y canto; indirectos sobre todo", () => {
    const r = itemUnitCost([{ kind: "material", qty: 5, unitCost: 100 }, { kind: "mano_obra", qty: 1, unitCost: 50 }], 10, 0);
    expect(r).toEqual({ direct: 550, waste: 50, indirect: 0, unitCost: 600 });
    expect(itemUnitCost([{ kind: "herraje", qty: 2, unitCost: 50 }], 10, 10).unitCost).toBe(110);
  });
  it("lee montos escritos de varias formas", () => {
    expect(parseDecimal("1.127,50")).toBe(1127.5);
    expect(parseDecimal("1,127.50")).toBe(1127.5);
    expect(parseDecimal("45,00")).toBe(45);
    expect(parseDecimal("$ 3.32")).toBe(3.32);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
  });
  it("muestra el dinero como en las cotizaciones de la empresa", () => {
    expect(formatMoney(1127)).toMatch(/^1\.127,00 \$$/);
  });
});

describe("Cotizaciones: valores iguales a la base de datos", () => {
  const checkList = (column: string) => {
    const m = sql.match(new RegExp(`${column}\\s+text not null default '[a-z_]+' check \\(${column} in\\s*\\(([^)]*)\\)`));
    expect(m, column).toBeTruthy();
    return [...m![1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
  };
  it("categorías, unidades y tipos de costo", () => {
    expect(checkList("category")).toEqual(materialCategories.values);
    expect(checkList("unit")).toEqual(materialUnits.values);
    expect(checkList("kind")).toEqual(costKinds.values);
  });
  it("estados", () => {
    const statuses = [...sql.matchAll(/status\s+text not null default 'borrador' check \(status in\s*\(([^)]*)\)/g)].map((m) => [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]));
    expect(statuses).toContainEqual(quoteStatuses.values);
    expect(statuses).toContainEqual(versionStatuses.values);
  });
});

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const wall: Wall = { id: uid(1), label: "Fondo", side: "fondo", width: 3000, widthTop: null, widthBottom: null, height: 2400, heightRight: null, depth: null, floorUnevenness: null, notes: null };
const mod = (p: Partial<StudioModule>): StudioModule => ({
  id: uid(100), wallId: uid(1), template: "cocina_bajo", label: "Bajo", x: 0, y: 100, width: 600, height: 720, depth: 560, offset: 0,
  color: "#ffffff", frontColor: "#ffffff", topColor: null, board: 15, back: 4, doors: 2, drawers: 0, shelves: 1, divisions: 0, led: false, slats: false, handleless: false, handleColor: "negro",
  material: null, finish: null, hardwareNotes: null, notes: null, ...p,
});

describe("Cotizaciones: desde un diseño de Modular Studio", () => {
  const layout: Layout = { walls: [wall], obstacles: [], modules: [mod({}), mod({ id: uid(101), x: 600 })] };
  const board: CatalogMaterial = { id: uid(500), name: "Tablero PRUEBA 15 mm", unit: "plancha", thicknessMm: 15, widthMm: 2134, lengthMm: 2438, priceId: uid(501), unitCost: 45 };

  it("sin catálogo: todo queda por definir (costo 0), con mano de obra, transporte e instalación", () => {
    const r = estimateFromLayout(layout, { board: null, edge: null });
    expect(r.costs.every((c) => c.unitCost === 0)).toBe(true);
    expect(r.costs.map((c) => c.kind)).toEqual(expect.arrayContaining(["material", "canto", "herraje", "mano_obra", "transporte", "instalacion"]));
    expect(r.description).toBe("2 × Bajo (60 × 72 × 56 cm)");
    expect(r.measurements).toMatch(/300 cm de ancho/);
  });

  it("con tablero por defecto: planchas enteras con su precio", () => {
    const r = estimateFromLayout(layout, { board, edge: null });
    const b = r.costs.find((c) => c.materialId === board.id)!;
    expect(b.unit).toBe("plancha");
    expect(Number.isInteger(b.qty) && b.qty >= 1).toBe(true);
    expect(b.unitCost).toBe(45);
    expect(b.materialPriceId).toBe(uid(501));
  });

  it("herrajes: toma el precio del catálogo solo si corresponde", () => {
    const hw = (n: number, name: string, unit: string, unitCost: number | null, lengthMm: number | null = null): CatalogMaterial =>
      ({ id: uid(n), name, unit, thicknessMm: null, widthMm: null, lengthMm, priceId: uid(n + 100), unitCost });
    const hardware = [hw(600, "Bisagra recta", "unidad", 0.7), hw(601, "Jaladera inox 96 mm", "unidad", 0.4),
      hw(602, "Riel de extensión 40 cm", "par", 2.5, 400), hw(603, "Riel de extensión 55 cm", "par", 3.3, 550), hw(604, "Bisagra sin precio", "unidad", null)];
    const l: Layout = { ...layout, modules: [
      mod({ handleColor: "plateado" }),
      mod({ id: uid(101), x: 600, doors: 0, drawers: 2, depth: 500 }),
      mod({ id: uid(102), x: 1200, doors: 0, drawers: 2, depth: 350 }),
    ] };
    const { costs } = estimateFromLayout(l, { board: null, edge: null, hardware });
    const of = (re: RegExp) => costs.filter((c) => re.test(c.description)).map((c) => [c.qty, c.unitCost, c.materialId]);
    expect(of(/^Bisagras/)).toEqual([[4, 0.7, uid(600)]]);
    expect(of(/^Tiradores.*plateado/)).toEqual([[2, 0.4, uid(601)]]);
    expect(of(/^Tiradores.*negro/)).toEqual([[4, 0, null]]);
    // Cajón de 45 cm: entra el riel de 40, no el de 55. Cajón de 30 cm: ninguno.
    expect(of(/^Correderas/)).toEqual([[2, 2.5, uid(602)], [2, 0, null]]);
  });

  it("canto: contorno en frentes, un borde en lo demás, nada en fondos", () => {
    expect(edgeMeters([
      { moduleId: "a", moduleNumber: 1, name: "Puerta", qty: 1, length: 700, width: 300, thickness: 15, material: "x" },
      { moduleId: "a", moduleNumber: 1, name: "Lateral", qty: 2, length: 720, width: 556, thickness: 15, material: "x" },
      { moduleId: "a", moduleNumber: 1, name: "Fondo", qty: 1, length: 720, width: 600, thickness: 4, material: "x" },
    ])).toBe(Math.ceil((2000 + 1440) / 1000));
  });
});
