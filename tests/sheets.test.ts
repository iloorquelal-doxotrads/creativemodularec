import { describe, expect, it } from "vitest";
import type { Piece } from "@/lib/studio/pieces";
import { defaultSheetOptions, grainFor, nestGroup, nestPieces } from "@/lib/studio/sheets";

const pz = (name: string, qty: number, length: number, width: number, material = "Melamina blanca", thickness = 15): Piece =>
  ({ moduleId: "m", moduleNumber: 1, name, qty, length, width, thickness, material });

/** Ninguna pieza se sale de la parte útil ni se cruza con otra (dejando el corte de sierra). */
function checkLayout(g: ReturnType<typeof nestGroup>) {
  const { sheetLength: L, sheetWidth: W, trim, kerf } = g.options;
  for (const s of g.sheets) {
    for (const p of s.pieces) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(L - 2 * trim);
      expect(p.y + p.h).toBeLessThanOrEqual(W - 2 * trim);
      expect(p.rotated ? [p.h, p.w] : [p.w, p.h]).toEqual([p.length, p.width]);
    }
    for (let i = 0; i < s.pieces.length; i++) {
      for (let j = i + 1; j < s.pieces.length; j++) {
        const a = s.pieces[i], b = s.pieces[j];
        const apart = a.x + a.w + kerf <= b.x || b.x + b.w + kerf <= a.x || a.y + a.h + kerf <= b.y || b.y + b.h + kerf <= a.y;
        expect(apart).toBe(true);
      }
    }
  }
}

describe("Planchas: acomodo de piezas", () => {
  it("la parte útil de la plancha es 240 × 210 cm, sin los bordes", () => {
    const g = nestGroup("Melamina blanca", 15, [pz("Justa", 1, 2400, 2100), pz("Pasada", 1, 2410, 600)]);
    expect(g.sheets.length).toBe(1);
    expect(g.tooBig.map((p) => p.name)).toEqual(["Pasada"]);
    checkLayout(g);
  });

  it("4 piezas de 119 × 100 cm entran en 1 plancha", () => {
    const g = nestGroup("Melamina blanca", 15, [pz("Panel", 4, 1190, 1000)]);
    expect(g.sheets.length).toBe(1);
    checkLayout(g);
  });

  it("descuenta el corte de sierra: 2 piezas de 122 cm a lo largo ya no entran en una fila", () => {
    // 2 × 1220 = 2440 = todo el largo; con refilado y corte no caben lado a lado.
    const g = nestGroup("Melamina blanca", 15, [pz("Panel", 2, 1220, 1500)], { ...defaultSheetOptions, grain: true });
    expect(g.sheets.length).toBe(2);
    checkLayout(g);
  });

  it("cuenta más planchas que la simple suma de área cuando las piezas no encajan", () => {
    // 3 piezas de 130 × 105: por área (4,10 m²) sería 1 plancha, pero solo entran 2 por plancha.
    const g = nestGroup("Melamina blanca", 15, [pz("Lateral", 3, 1300, 1050)]);
    expect(g.piecesM2).toBeLessThan(5.2);
    expect(g.sheets.length).toBe(2);
  });

  it("muchas piezas pequeñas: no se cruzan y aprovechan bien la plancha", () => {
    const g = nestGroup("Melamina blanca", 15, [pz("Repisa", 30, 560, 280), pz("Lateral", 8, 830, 380), pz("Puerta", 6, 700, 395)]);
    checkLayout(g);
    expect(g.sheets.length).toBeLessThanOrEqual(Math.ceil(g.piecesM2 / 5.2216) + 1);
    expect(g.sheets[0].usePct).toBeGreaterThan(70);
  });

  it("con veta no gira las piezas", () => {
    const g = nestGroup("Melamina roble", 15, [pz("Puerta", 10, 700, 400, "Melamina roble")], { ...defaultSheetOptions, grain: true });
    checkLayout(g);
    expect(g.sheets.flatMap((s) => s.pieces).every((p) => !p.rotated)).toBe(true);
  });

  it("una pieza más grande que la plancha se avisa aparte", () => {
    const g = nestGroup("Melamina blanca", 15, [pz("Panel", 1, 2600, 600), pz("Repisa", 2, 800, 300)]);
    expect(g.tooBig).toHaveLength(1);
    expect(g.sheets.length).toBe(1);
  });

  it("separa por material y espesor, y deja fuera vidrio, espejo y PVC", () => {
    const groups = nestPieces([
      pz("Lateral", 2, 720, 556), pz("Lateral", 2, 720, 556, "Melamina turquesa"),
      pz("Fondo", 1, 720, 600, "Fondo (material por definir)", 4),
      pz("Puerta de vidrio", 1, 700, 300, "Vidrio (espesor por confirmar)", 6),
      pz("Panel", 1, 700, 300, "Espejo"), pz("Lámina", 2, 1200, 2400, "Lámina PVC mármol", 3),
    ]);
    expect(groups.map((g) => `${g.material}|${g.thickness}`)).toEqual(["Melamina blanca|15", "Melamina turquesa|15", "Fondo (material por definir)|4"]);
  });

  it("veta automática solo en colores madera o mármol, nunca en el fondo", () => {
    expect(grainFor("Melamina madera clara", "auto")).toBe(true);
    expect(grainFor("Melamina blanca", "auto")).toBe(false);
    expect(grainFor("Melamina gris topo con cubierta madera clara", "auto")).toBe(false);
    expect(grainFor("Melamina blanca", "si")).toBe(true);
    expect(grainFor("Fondo (material por definir)", "si")).toBe(false);
    expect(grainFor("Melamina madera clara", "no")).toBe(false);
  });
});
