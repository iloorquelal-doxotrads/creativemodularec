import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isReference, referenceImage, referencePhotos } from "@/config/reference-photos";
import { works } from "@/config/site-photos";
import { allExtras, categoriesByRoom, sampleColors, sampleImage, visitStyles } from "@/lib/visits/ideas";
import { layoutToPayload } from "@/lib/studio/serialize";
import { measureProblem, readVisitData, visitLayout, visitMissing, visitPhotoPath, visitSummary, wallRanges, type VisitWall } from "@/lib/visits/data";

const visit = "11111111-1111-4111-8111-111111111111";
const id = (n: number) => `22222222-2222-4222-8222-${String(n).padStart(12, "0")}`;
const wall = (over: Partial<VisitWall> = {}): VisitWall => ({
  id: id(1), side: "fondo", width: "322,5", widthTop: "", widthBottom: "", height: "257.5", heightRight: "", notes: "", photos: [visitPhotoPath(visit, id(9))], obstacles: [], clear: true, ...over,
});
const data = (walls: VisitWall[], over = {}) => ({ ...readVisitData({ walls }, visit), ...over });

describe("ideas para mostrar", () => {
  it("cada estilo y accesorio se puede guardar y leer igual", () => {
    const all = { styles: visitStyles.map((s) => s.name), mixes: visitStyles.slice(0, 4).map((s) => s.mix), extras: [...allExtras], favorites: [{ slug: "cocina-a-medida", title: "Cocina a medida" }] };
    expect(readVisitData(all, visit)).toMatchObject(all);
    expect(readVisitData({ mixes: [{ front: "rosado" }], extras: ["<b>"], styles: ["x"] }, visit)).toMatchObject({ mixes: [], extras: [], styles: [] });
  });

  it("cada muestra de color tiene su imagen", () => {
    for (const c of sampleColors) expect(existsSync(new URL(`../public${sampleImage(c.key)}`, import.meta.url)), c.key).toBe(true);
  });

  it("las fotos de referencia tienen archivo, autor y origen, y no se mezclan con los trabajos", () => {
    for (const r of referencePhotos) {
      expect(existsSync(new URL(`../public${referenceImage(r.slug)}`, import.meta.url)), r.slug).toBe(true);
      expect(r.author.trim()).not.toBe("");
      expect(r.url).toMatch(/^https:\/\/(unsplash\.com\/photos|www\.pexels\.com\/photo)\//);
      expect(visitStyles.map((s) => s.name)).toContain(r.style);
    }
    expect(new Set(referencePhotos.map((r) => r.slug)).size).toBe(referencePhotos.length);
    expect(works.some((w) => isReference(w.slug))).toBe(false);
    const d = data([], { favorites: [{ slug: "ref-a", title: "Isla clara" }, { slug: "cocina-a-medida", title: "Cocina a medida" }] });
    expect(visitSummary(d)).toContain("De nuestros trabajos le gustó: Cocina a medida\nIdeas de referencia que le gustaron: Isla clara");
  });

  it("los trabajos del sitio aparecen en algún tipo de espacio", () => {
    const known = Object.values(categoriesByRoom).flat();
    for (const w of works) expect(known).toContain(w.category);
  });
});

describe("visitas", () => {
  it("una visita vacía o dañada se abre sin fallar y dice qué falta", () => {
    for (const bad of [null, "x", { walls: [null, 3, { id: "x" }], audios: "no", wants: 4 }]) {
      const d = readVisitData(bad, visit);
      expect(d.walls).toEqual([]);
      expect(visitMissing(d).map((m) => m.step)).toEqual([1, 1, 2, 3]);
    }
  });

  it("no acepta fotos de otra visita ni paredes repetidas", () => {
    const d = readVisitData({ generalPhotos: [visitPhotoPath(id(5), id(1)), visitPhotoPath(visit, id(1))], walls: [wall(), wall({ id: id(2) })] }, visit);
    expect(d.generalPhotos).toEqual([visitPhotoPath(visit, id(1))]);
    expect(d.walls).toHaveLength(1);
  });

  it("detecta medidas escritas en metros o con letras", () => {
    expect(measureProblem("3,20", wallRanges.width)).toMatch(/320/);
    expect(measureProblem("abc", wallRanges.width)).toMatch(/número/);
    expect(measureProblem("322,5", wallRanges.width)).toBeNull();
    expect(measureProblem("", wallRanges.width)).toBeNull();
  });

  it("pasa las medidas a Modular Studio en milímetros", () => {
    const o = { x: "", y: "", width: "", height: "", depth: "" };
    const layout = visitLayout(data([
      wall({ obstacles: [
        { ...o, id: id(10), kind: "enchufe", x: "40", y: "30" },
        { ...o, id: id(11), kind: "columna", x: "0", width: "35", depth: "20" },
        { ...o, id: id(12), kind: "ventana", x: "100" },
      ] }),
      wall({ id: id(2), side: "izquierda", width: "" }),
    ]));
    expect(layout.walls).toHaveLength(1);
    expect(layout.walls[0]).toMatchObject({ width: 3225, height: 2575 });
    expect(layout.obstacles.map((x) => [x.kind, x.x, x.y, x.width, x.height, x.depth])).toEqual([
      ["enchufe", 400, 300, 100, 100, null], ["columna", 0, 0, 350, 2575, 200],
    ]);
    expect(() => layoutToPayload(layout)).not.toThrow();
  });

  it("avisa lo que falta en cada pared", () => {
    const o = { id: id(10), kind: "puerta" as const, x: "300", y: "", width: "90", height: "210", depth: "" };
    const texts = visitMissing(data([wall({ photos: [], height: "", clear: false }), wall({ id: id(2), side: "derecha", obstacles: [o] })])).map((m) => m.text);
    expect(texts).toContain("Pared del fondo: falta el alto");
    expect(texts).toContain("Pared del fondo: falta la foto");
    expect(texts.some((t) => t.startsWith("Pared del fondo: marcar"))).toBe(true);
    expect(texts).toContain("Pared derecha, Puerta: se sale de la pared, revisar medidas");
    expect(texts).toContain("Foto general del lugar");
  });

  it("el resumen del cliente no lleva notas internas", () => {
    const d = data([wall({ notes: "humedad abajo" })]);
    d.wants.notes = "regatea mucho";
    d.wants.colors = "blanco";
    expect(visitSummary(d)).toContain("regatea mucho");
    const c = visitSummary(d, { forClient: true });
    expect(c).toContain("Colores: blanco");
    expect(c).toContain("322,5 de ancho × 257,5 de alto");
    expect(c).not.toMatch(/regatea|humedad/);
  });
});
