import { moduleSteps } from "@/lib/studio/assembly";
import { describe, expect, it } from "vitest";
import { clearBackup, readBackup, writeBackup } from "@/app/app/modular-studio/editor/backup";
import { moduleLibrary, findTemplate, initialBoard } from "@/lib/studio/library";
import { cutList, hingesPerDoor, modulePieces, slideLength } from "@/lib/studio/pieces";
import { modulePlanRect, roomOf } from "@/lib/studio/plan";
import { layoutToPayload, LayoutError, rowsToLayout } from "@/lib/studio/serialize";
import type { Layout, Obstacle, StudioModule, Wall, WallPart } from "@/lib/studio/types";
import { cleanSurroundings, remapSurroundings, toSurroundings } from "@/lib/studio/surroundings";
import { findImage, freeColor } from "@/lib/studio/colorImages";
import { cm, parseCm } from "@/lib/studio/units";
import { findFreeX, largestGap, usableWidth, validateLayout } from "@/lib/studio/validate";

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function wall(p: Partial<Wall> = {}): Wall {
  return { id: uid(1), label: "Pared A", side: "fondo", width: 3000, widthTop: null, widthBottom: null, height: 2400, heightRight: null, depth: null, floorUnevenness: null, notes: null, ...p };
}
function mod(p: Partial<StudioModule> = {}): StudioModule {
  return {
    id: uid(100), wallId: uid(1), template: "cocina_bajo", label: "Bajo", x: 0, y: 100, width: 600, height: 720, depth: 560, offset: 0,
    color: "#ffffff", frontColor: "#ffffff", topColor: null, board: 18, back: 4, doors: 2, drawers: 0, shelves: 1, divisions: 0, led: false, slats: false, handleless: false, handleColor: "negro",
    material: "Melamina blanca", finish: null, hardwareNotes: null, notes: null, ...p,
  };
}
function obs(p: Partial<Obstacle> = {}): Obstacle {
  return { id: uid(200), wallId: uid(1), kind: "ventana", x: 1000, y: 1100, width: 1000, height: 1000, depth: null, notes: null, ...p };
}
const layout = (p: Partial<Layout> = {}): Layout => ({ walls: [wall()], obstacles: [], modules: [], ...p });

describe("Modular Studio: medidas", () => {
  it("usa la medida más corta si la pared no es recta", () => {
    expect(usableWidth(wall({ width: 3000, widthTop: 2990, widthBottom: 3010 }))).toBe(2990);
  });
  it("convierte centímetros escritos con coma", () => {
    expect(parseCm("60,5")).toBe(605);
    expect(parseCm("257.5")).toBe(2575);
    expect(parseCm("abc")).toBeNull();
    expect(cm(2575)).toBe("257,5");
  });
  it("la biblioteca no repite códigos y no trae precios", () => {
    const codes = moduleLibrary.map((t) => t.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const t of moduleLibrary) expect(JSON.stringify(t)).not.toMatch(/precio|price|\$/i);
  });
});

describe("Modular Studio: revisión del diseño", () => {
  it("un diseño que entra no tiene errores", () => {
    const issues = validateLayout(layout({ modules: [mod()] }));
    expect(issues.filter((i) => i.level === "error")).toHaveLength(0);
  });
  it("avisa cuando un módulo se sale de la pared o pasa el techo", () => {
    const issues = validateLayout(layout({ modules: [mod({ x: 2600, height: 2400 })] }));
    const text = issues.map((i) => i.message).join(" | ");
    expect(text).toContain("se sale de la pared por 20 cm");
    expect(text).toContain("pasa el techo");
  });
  it("avisa si es más profundo que el espacio disponible (con separación)", () => {
    const issues = validateLayout(layout({ walls: [wall({ depth: 500 })], modules: [mod()] }));
    expect(issues.some((i) => i.level === "error" && i.message.includes("solo hay 50 cm"))).toBe(true);
  });
  it("detecta módulos que se cruzan, pero no una góndola separada de la pared", () => {
    const a = mod({ id: uid(101) });
    const b = mod({ id: uid(102), x: 500 });
    expect(validateLayout(layout({ modules: [a, b] })).some((i) => i.message.includes("se cruza con el módulo 1"))).toBe(true);
    const gondola = mod({ id: uid(103), template: "gondola", x: 0, offset: 1000, depth: 700 });
    expect(validateLayout(layout({ modules: [a, gondola] })).some((i) => i.message.includes("se cruza"))).toBe(false);
  });
  it("un mueble alto que tapa la ventana es error; uno bajo bajo la ventana no", () => {
    const tall = mod({ template: "exhibidor_pared", x: 1200, height: 2200, y: 100 });
    expect(validateLayout(layout({ obstacles: [obs()], modules: [tall] })).some((i) => i.message.includes("tapa ventana"))).toBe(true);
    const low = mod({ x: 1200 });
    expect(validateLayout(layout({ obstacles: [obs()], modules: [low] })).filter((i) => i.level === "error")).toHaveLength(0);
  });
  it("un enchufe detrás solo es información", () => {
    const issues = validateLayout(layout({ obstacles: [obs({ kind: "enchufe", x: 100, y: 300, width: 100, height: 100 })], modules: [mod()] }));
    expect(issues.find((i) => i.message.includes("enchufe"))?.level).toBe("info");
  });
  it("fregadero sin punto de agua: aviso", () => {
    const issues = validateLayout(layout({ modules: [mod({ template: "cocina_bajo_fregadero" })] }));
    expect(issues.some((i) => i.level === "aviso" && i.message.includes("punto de agua"))).toBe(true);
  });
  it("detecta choques en la esquina entre dos paredes", () => {
    const fondo = wall({ id: uid(1), side: "fondo", width: 3000 });
    const izq = wall({ id: uid(2), side: "izquierda", label: "Pared B", width: 2500 });
    const a = mod({ id: uid(101), wallId: fondo.id, x: 0 });
    // En la pared izquierda, x crece hacia el fondo: x = 2500 - 600 queda en la esquina del fondo.
    const b = mod({ id: uid(102), wallId: izq.id, x: 1900 });
    const issues = validateLayout({ walls: [fondo, izq], obstacles: [], modules: [a, b] });
    expect(issues.some((i) => i.message.includes("choca en la esquina"))).toBe(true);
  });
  it("una columna que sobresale choca con el mueble de la pared vecina", () => {
    const fondo = wall({ id: uid(1), side: "fondo", width: 3225 });
    const der = wall({ id: uid(2), side: "derecha", label: "Derecha", width: 2650 });
    // Columna en la pared derecha, junto a la entrada: 69 cm a lo largo, sobresale 35 cm
    const col = obs({ id: uid(201), wallId: der.id, kind: "columna", x: 2650 - 690, y: 0, width: 690, height: 2400, depth: 350 });
    const frente = wall({ id: uid(3), side: "frente", label: "Entrada", width: 3225 });
    const m = mod({ id: uid(101), wallId: frente.id, x: 0, width: 600 });
    const issues = validateLayout({ walls: [fondo, der, frente], obstacles: [col], modules: [m] });
    expect(issues.some((i) => i.message.includes("choca con columna"))).toBe(true);
  });
});

describe("Modular Studio: planta", () => {
  it("ubica los módulos según la pared", () => {
    const l: Layout = {
      walls: [wall({ id: uid(1), side: "fondo", width: 3000 }), wall({ id: uid(2), side: "izquierda", width: 2000 }), wall({ id: uid(3), side: "derecha", width: 2000 })],
      obstacles: [], modules: [],
    };
    const room = roomOf(l);
    expect(room).toEqual({ width: 3000, depth: 2000 });
    expect(modulePlanRect(mod({ x: 100 }), l.walls[0], room)).toEqual({ x: 100, z: 0, w: 600, d: 560 });
    expect(modulePlanRect(mod({ x: 0 }), l.walls[1], room)).toEqual({ x: 0, z: 1400, w: 560, d: 600 });
    expect(modulePlanRect(mod({ x: 0 }), l.walls[2], room)).toEqual({ x: 2440, z: 0, w: 560, d: 600 });
  });
  it("busca el primer lugar libre sin tapar la ventana", () => {
    const l = layout({ obstacles: [obs({ x: 600, y: 0, width: 900, height: 2100, kind: "puerta" })], modules: [mod()] });
    expect(findFreeX(l.walls[0], l, { y: 100, width: 600, height: 720 })).toBe(1500);
    expect(largestGap(l.walls[0], l, { y: 100, height: 720 })).toEqual({ x: 1500, width: 1500 });
  });
});

describe("Modular Studio: lista de piezas (estimada)", () => {
  it("caja de mueble bajo de 60 cm con 2 puertas y 1 repisa", () => {
    const { pieces, hardware } = modulePieces(mod(), 1);
    const get = (n: string) => pieces.find((p) => p.name === n);
    expect(get("Lateral")).toMatchObject({ qty: 2, length: 720, width: 556, thickness: 18 });
    expect(get("Piso")).toMatchObject({ qty: 1, length: 564, width: 556 });
    expect(get("Listón superior")).toMatchObject({ qty: 2, length: 564, width: 100 });
    expect(get("Fondo")).toMatchObject({ qty: 1, length: 720, width: 600, thickness: 4 });
    expect(get("Repisa interior")).toMatchObject({ qty: 1, length: 564, width: 536 });
    expect(get("Puerta")).toMatchObject({ qty: 2, length: 717, width: 297 });
    expect(hardware.find((h) => h.name === "Bisagras")?.qty).toBe(4);
    expect(hardware.find((h) => h.name === "Patas regulables")?.qty).toBe(4);
  });
  it("cajonera: frentes, cajones y correderas", () => {
    const { pieces, hardware } = modulePieces(mod({ template: "cocina_cajonera", doors: 0, drawers: 3, shelves: 0 }), 1);
    expect(pieces.find((p) => p.name === "Frente de cajón")?.qty).toBe(3);
    expect(pieces.find((p) => p.name === "Lateral de cajón")?.qty).toBe(6);
    expect(hardware.find((h) => h.name === "Correderas (pares)")).toMatchObject({ qty: 3, detail: "50 cm" });
  });
  it("reglas de bisagras y correderas", () => {
    expect(hingesPerDoor(700)).toBe(2);
    expect(hingesPerDoor(1200)).toBe(3);
    expect(hingesPerDoor(1900)).toBe(4);
    expect(slideLength(556)).toBe(500);
    expect(slideLength(200)).toBe(250);
  });
  it("vitrina usa vidrio; estructura metálica no da piezas de tablero", () => {
    const v = modulePieces(mod({ template: "vitrina" }), 1);
    expect(v.pieces.find((p) => p.name === "Puerta de vidrio")?.material).toMatch(/Vidrio/);
    expect(modulePieces(mod({ template: "estructura_metalica" }), 1).pieces).toHaveLength(0);
  });
  it("junta piezas iguales y suma m² por material", () => {
    const list = cutList(layout({ modules: [mod({ id: uid(101) }), mod({ id: uid(102), x: 600 })] }));
    const laterales = list.consolidated.find((c) => c.name === "Lateral");
    expect(laterales).toMatchObject({ qty: 4, modules: [1, 2] });
    const mel = list.materials.find((m) => m.material === "Melamina blanca" && m.thickness === 18);
    expect(mel?.areaM2).toBeGreaterThan(0);
    expect(list.hardwareTotals.find((h) => h.name === "Bisagras")?.qty).toBe(8);
  });
});

describe("Modular Studio: guardar", () => {
  it("convierte y vuelve sin perder datos", () => {
    const l = layout({ obstacles: [obs()], modules: [mod({ offset: 250, color: "#112233" })] });
    const p = layoutToPayload(l);
    const back = rowsToLayout(p.walls.map((w, i) => ({ ...w, sort: i })), p.obstacles, p.modules);
    expect(back.modules[0]).toMatchObject({ offset: 250, color: "#112233", width: 600 });
    expect(back.walls[0].width).toBe(3000);
  });
  it("rechaza medidas imposibles y elementos sin pared", () => {
    expect(() => layoutToPayload(layout({ walls: [wall({ width: 0 })] }))).toThrow(LayoutError);
    expect(() => layoutToPayload(layout({ modules: [mod({ wallId: uid(9) })] }))).toThrow(LayoutError);
    expect(() => layoutToPayload({ walls: [] , obstacles: [], modules: [] })).toThrow(LayoutError);
  });
  it("todas las plantillas existen", () => {
    expect(findTemplate("mostrador")?.group).toBe("Comercial");
  });
});

describe("Modular Studio: pasillos", () => {
  it("no cuenta como pasillo el espacio entre muebles vecinos de la misma pared", async () => {
    const { minAisle } = await import("@/lib/studio/plan");
    const l = layout({ modules: [mod({ id: uid(101), x: 0 }), mod({ id: uid(102), x: 700 })] });
    expect(minAisle(l)).toBeNull();
    const isla = mod({ id: uid(103), x: 0, offset: 1000, depth: 800 });
    expect(minAisle(layout({ modules: [mod({ id: uid(101) }), isla] }))).toBe(440);
  });
  it("no avisa de pasillo si otro mueble llena el hueco de la esquina", async () => {
    const { minAisle } = await import("@/lib/studio/plan");
    const walls = [wall(), wall({ id: uid(2), side: "izquierda" })];
    const lateral = mod({ id: uid(101), wallId: uid(2), x: 2600, width: 400, depth: 400 });
    const apoyo = mod({ id: uid(102), x: 1000, width: 1000, depth: 350 });
    expect(minAisle(layout({ walls, modules: [lateral, apoyo] }))).toBe(600);
    const torre = mod({ id: uid(103), x: 400, width: 600, depth: 400, offset: 1 });
    expect(minAisle(layout({ walls, modules: [lateral, apoyo, torre] }))).toBeNull();
  });
});

describe("Modular Studio: manual de armado y opciones modernas", () => {
  it("frente ranurado suma listones y sin jaladeras cambia tiradores por push", async () => {
    const { modulePieces, slatCount } = await import("@/lib/studio/pieces");
    const m = mod({ template: "exhibidor_bajo", width: 1000, slats: true, handleless: true, doors: 2 });
    const r = modulePieces(m);
    expect(r.pieces.find((p) => p.name.startsWith("Listón de frente"))?.qty).toBe(slatCount(1000));
    expect(r.hardware.some((h) => h.name.startsWith("Expulsores push"))).toBe(true);
    expect(r.hardware.some((h) => h.name.startsWith("Tiradores"))).toBe(false);
    expect(r.pieces.some((p) => p.name === "Zócalo")).toBe(true);
  });
  it("agrupa muebles iguales y avisa anclar los altos", async () => {
    const { assemblyGroups } = await import("@/lib/studio/assembly");
    const alto = { template: "exhibidor_pared", height: 2200, doors: 0, shelves: 5 };
    const l = layout({ modules: [mod({ id: uid(101), x: 0, ...alto }), mod({ id: uid(102), x: 700, ...alto }), mod({ id: uid(103), x: 1400 })] });
    const g = assemblyGroups(l);
    expect(g).toHaveLength(2);
    expect(g[0].numbers).toHaveLength(2);
    expect(g[0].warnings.join(" ")).toMatch(/anclarlo/);
  });
});

describe("Modular Studio: color de jaladeras", () => {
  it("se guarda, se lee y sale en herrajes; un valor raro vuelve a negro", async () => {
    const { layoutToPayload, rowsToLayout } = await import("@/lib/studio/serialize");
    const { modulePieces } = await import("@/lib/studio/pieces");
    const m = mod({ handleColor: "dorado" });
    const payload = layoutToPayload(layout({ modules: [m] }));
    expect(payload.modules[0].handle_color).toBe("dorado");
    const back = rowsToLayout(payload.walls as never, [], [{ ...payload.modules[0], handle_color: "verde" }] as never);
    expect(back.modules[0].handleColor).toBe("negro");
    expect(modulePieces(m).hardware.find((h) => h.name.startsWith("Tiradores"))?.detail).toBe("dorado");
  });
});

describe("Modular Studio: panel de lámina PVC con apliques dorados", () => {
  it("reparte láminas de 1,20 × 2,40 m y calcula los apliques de las uniones", async () => {
    const { pvcGrid, goldTrimMeters, PVC_MATERIAL, GOLD_TRIM_FINISH } = await import("@/lib/studio/pvc");
    const { modulePieces } = await import("@/lib/studio/pieces");
    const { moduleSteps } = await import("@/lib/studio/assembly");
    expect(pvcGrid(1225, 1500)).toMatchObject({ cols: 2, rows: 1, sheets: 2, xJoints: [613] });
    expect(goldTrimMeters(1225, 1500)).toBe(1.5);
    const m = mod({ template: "panel_decorativo", width: 1225, height: 1500, depth: 15, doors: 0, shelves: 0, material: PVC_MATERIAL, finish: GOLD_TRIM_FINISH });
    const r = modulePieces(m);
    expect(r.pieces.some((p) => p.name === "Panel")).toBe(false);
    expect(r.hardware.find((h) => h.name.startsWith("Láminas PVC"))?.qty).toBe(2);
    expect(r.hardware.find((h) => h.name.startsWith("Aplique dorado"))?.qty).toBe(1.5);
    expect(moduleSteps(m).steps.join(" ")).toMatch(/apliques dorados/);
  });
});

describe("Modular Studio: logo del cliente en letras corpóreas", () => {
  it("lista letras CNC y separadores, y solo guarda logos PNG pequeños", async () => {
    const { LOGO_FINISH } = await import("@/lib/studio/pvc");
    const { modulePieces } = await import("@/lib/studio/pieces");
    const { moduleSteps } = await import("@/lib/studio/assembly");
    const { sanitizeStyle } = await import("@/lib/studio/serialize");
    const m = mod({ template: "panel_decorativo", width: 900, height: 290, depth: 15, doors: 0, shelves: 0, finish: LOGO_FINISH, led: true });
    const r = modulePieces(m);
    expect(r.pieces.some((p) => p.name.startsWith("Letras del logo"))).toBe(true);
    expect(r.hardware.some((h) => h.name.startsWith("Separadores"))).toBe(true);
    expect(moduleSteps(m).steps.join(" ")).toMatch(/logo/i);
    const png = "data:image/png;base64,iVBORw0KGgo=";
    expect(sanitizeStyle({ wallColor: "#ffffff", logo: png }).logo_data).toBe(png);
    expect(sanitizeStyle({ logo: "javascript:alert(1)" }).logo_data).toBeNull();
    expect(sanitizeStyle({ logo: "data:image/png;base64," + "A".repeat(500_000) }).logo_data).toBeNull();
  });
});

describe("Modular Studio: apliques dorados solo en uniones verticales", () => {
  it("no cuenta la tira horizontal", async () => {
    const { goldTrimMeters, hasHorizontalTrim, PVC_MATERIAL, GOLD_TRIM_VERTICAL_FINISH, GOLD_TRIM_FINISH } = await import("@/lib/studio/pvc");
    const { modulePieces } = await import("@/lib/studio/pieces");
    expect(goldTrimMeters(2625, 2550)).toBe(7.8);
    expect(goldTrimMeters(2625, 2550, false)).toBe(5.1);
    expect(hasHorizontalTrim({ finish: GOLD_TRIM_FINISH })).toBe(true);
    expect(hasHorizontalTrim({ finish: GOLD_TRIM_VERTICAL_FINISH })).toBe(false);
    const m = mod({ template: "panel_decorativo", width: 2625, height: 2550, depth: 15, doors: 0, shelves: 0, material: PVC_MATERIAL, finish: GOLD_TRIM_VERTICAL_FINISH });
    expect(modulePieces(m).hardware.find((h) => h.name.startsWith("Aplique dorado"))?.qty).toBe(5.1);
  });
});

describe("Modular Studio: guardar sin perder el trabajo", () => {
  it("todo lo que se agrega de la biblioteca se puede guardar tal como viene", () => {
    for (const t of moduleLibrary) {
      const m = mod({ template: t.code, label: t.label, ...t.defaults, board: initialBoard(t), back: 0 });
      const saved = layoutToPayload(layout({ modules: [m] })).modules[0];
      expect(saved.board_mm, t.label).toBe(initialBoard(t));
    }
  });
  it("un espesor imposible no bloquea el diseño (paneles con 120 cm de espesor)", () => {
    expect(layoutToPayload(layout({ modules: [mod({ board: 1200 })] })).modules[0].board_mm).toBe(15);
  });
  it("deja una copia en el equipo y la recupera completa", () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
    const l = layout({ modules: [mod()] });
    expect(readBackup(store, "a")).toBeNull();
    expect(writeBackup(store, "a", { name: "Salón", notes: null, layout: l, style: { wallColor: "#ffffff", floorColor: "#ffffff" } })).toBe(true);
    expect(readBackup(store, "a")?.layout).toEqual(l);
    expect(readBackup(store, "b")).toBeNull();
    clearBackup(store, "a");
    expect(readBackup(store, "a")).toBeNull();
    data.set("modular-studio:respaldo:a", "{roto");
    expect(readBackup(store, "a")).toBeNull();
  });
});

describe("Modular Studio: paredes reales, colores con foto y muebles de salón", () => {
  const part = (p: Partial<WallPart> = {}): WallPart => ({ id: uid(300), wallId: uid(1), label: "Pared blanca", x: 1000, y: 0, width: 1500, height: 2400, depth: 100, offset: 1000, color: "#ffffff", ...p });

  it("todos los muebles de la biblioteca se pueden guardar tal como se agregan", () => {
    const modules = moduleLibrary.map((t, i): StudioModule => mod({
      id: uid(1000 + i), template: t.code, label: t.label, ...t.defaults, x: 0, offset: t.defaults.offset ?? 0,
      board: initialBoard(t), ...t.preset,
    }));
    expect(layoutToPayload(layout({ modules })).modules).toHaveLength(moduleLibrary.length);
  });
  it("la decoración y los equipos se ven, pero no salen en las piezas", () => {
    for (const t of moduleLibrary.filter((x) => x.construction === "decoracion")) {
      expect(modulePieces(mod({ template: t.code, ...t.defaults }), 1)).toEqual({ pieces: [], hardware: [] });
    }
  });
  it("counters y tocador traen piezas que caben en el mueble", () => {
    for (const code of ["counter_recto", "counter_l", "tocador_peluqueria"]) {
      const t = findTemplate(code)!;
      const { pieces } = modulePieces(mod({ template: code, ...t.defaults, board: 15, ...t.preset }), 1);
      expect(pieces.length).toBeGreaterThan(3);
      for (const p of pieces) expect(Math.min(p.length, p.width)).toBeGreaterThan(0);
    }
  });
  it("un mueble en L deja libre el espacio de adentro y sale completo en las piezas", () => {
    const under = cutList({ walls: [], obstacles: [], modules: [mod({ template: "esquina_repisas_der", width: 910, height: 900, depth: 1130, y: 1350, doors: 0, shelves: 3, led: true })] });
    expect(under.hardwareTotals.find((h) => /^Cinta LED/.test(h.name))?.qty).toBe(1.9);
    for (const code of ["esquina_bajo_der", "esquina_repisas_izq", "esquina_fregadero_der"]) {
      const t = findTemplate(code)!;
      const l = mod({ template: code, ...t.defaults, y: 0, width: 1500, depth: 1500, board: 15, ...t.preset });
      const clash = (p: Partial<StudioModule>) => validateLayout(layout({ modules: [l, mod({ id: uid(101), y: 0, width: 500, depth: 500, ...p })] })).some((i) => i.message.includes("se cruza"));
      expect(clash({ x: 500, offset: 500 })).toBe(false);
      expect(clash({ x: 500, offset: 100 })).toBe(true);
      expect(clash({ x: t.corner === "derecha" ? 1100 : 0, offset: 800 })).toBe(true);
      const names = modulePieces(l, 1).pieces.map((p) => p.name).join("|");
      expect(names).toContain("tramo de la pared");
      expect(names).toContain("tramo que sale");
      expect(moduleSteps(l).steps.length).toBeGreaterThan(5);
    }
  });
  it("un mueble en U cierra el frente, deja libre el medio y suma el tercer tramo", () => {
    const u = mod({ template: "u_fregadero", ...findTemplate("u_fregadero")!.defaults, width: 910, depth: 1130, board: 15 });
    const clash = (p: Partial<StudioModule>) => validateLayout(layout({ modules: [u, mod({ id: uid(101), y: 0, width: 300, depth: 300, ...p })] })).some((i) => i.message.includes("se cruza"));
    expect(clash({ x: 50, offset: 400 })).toBe(false);
    expect(clash({ x: 50, offset: 850 })).toBe(true);
    expect(clash({ x: 600, offset: 400 })).toBe(true);
    const { pieces } = modulePieces(u, 1);
    for (const p of pieces) expect(Math.min(p.length, p.width)).toBeGreaterThan(0);
    expect(pieces.filter((p) => /^Puerta/.test(p.name)).reduce((a, p) => a + p.qty, 0)).toBe(4);
    expect(pieces.filter((p) => /^Cubierta/.test(p.name)).map((p) => p.length)).toEqual([910, 530, 910]);
    const high = cutList({ walls: [], obstacles: [], modules: [mod({ template: "u_repisas", width: 910, height: 900, depth: 1130, y: 1350, doors: 0, shelves: 3, led: true })] });
    expect(high.pieces.filter((p) => /^Fondo/.test(p.name)).length).toBe(3);
    expect(moduleSteps(u).steps.join(" ")).toContain("tres cajas");
  });
  it("lo que se guarda de las paredes vuelve igual y descarta datos inválidos", () => {
    const l = layout({ walls: [wall({ color: "#986d5b" })], parts: [part()] });
    const saved = JSON.parse(JSON.stringify(toSurroundings(l, "#1e1e1f")));
    expect(saved).toEqual({ ceiling: "#1e1e1f", walls: { [uid(1)]: "#986d5b" }, parts: [part()] });
    expect(cleanSurroundings({ ceiling: "rojo", walls: { [uid(9)]: "#ffffff" }, parts: [{ ...part(), wallId: uid(9) }, null] }, [uid(1)])).toEqual({ ceiling: null, walls: {}, parts: [] });
    expect(cleanSurroundings(null, [uid(1)])).toEqual({ ceiling: null, walls: {}, parts: [] });
  });
  it("al copiar un diseño, los muros pasan a las paredes nuevas", () => {
    const s = remapSurroundings(toSurroundings(layout({ walls: [wall({ color: "#986d5b" })], parts: [part()] }), null), new Map([[uid(1), uid(2)]]), () => uid(301));
    expect(s.walls).toEqual({ [uid(2)]: "#986d5b" });
    expect(s.parts[0]).toMatchObject({ id: uid(301), wallId: uid(2) });
  });
  it("avisa si un mueble atraviesa un muro, pero no si se apoya en él", () => {
    const at = (offset: number) => validateLayout(layout({ parts: [part()], modules: [mod({ x: 1200, offset })] })).filter((i) => i.level === "error");
    expect(at(800).some((i) => i.message.includes("atraviesa el muro"))).toBe(true);
    expect(at(1100)).toHaveLength(0);
  });
  it("cada foto tiene un color propio", () => {
    expect(findImage([], "#986D5B")?.name).toBe("Ladrillo visto");
    const c = freeColor("#c8a27a", ["#c8a27a", "#c9a27a"]);
    expect(["#c8a27a", "#c9a27a"]).not.toContain(c);
    expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });
});
