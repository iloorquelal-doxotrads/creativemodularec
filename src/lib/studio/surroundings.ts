import type { Layout, Obstacle, StudioModule, WallPart } from "./types";

/**
 * Paredes reales del local: acabado de cada pared (ladrillo visto, pintura…),
 * partes con otro acabado, muros interiores y techo.
 * Se guardan juntas en studio_spaces.surroundings.
 */

/** Desde este grueso, una parte es un muro de verdad y los muebles no lo pueden atravesar. */
export const SOLID_MM = 30;
/** Bloque grande: un cuarto cerrado (baño, bodega). Se dibuja tapado y con su nombre. */
export const isClosedRoom = (p: Pick<WallPart, "width" | "depth">) => Math.min(p.width, p.depth) >= 600;
export const MAX_PARTS = 40;

type Row = Record<string, unknown>;
const HEX = /^#[0-9a-fA-F]{6}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const hex = (v: unknown): string | null => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : null);
const mm = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

export type Surroundings = {
  ceiling: string | null;
  /** Color de cada pared (solo las que son distintas a las demás). */
  walls: Record<string, string>;
  parts: WallPart[];
};

/** Deja solo datos válidos (sirve para leer de la base y para guardar). */
export function cleanSurroundings(input: unknown, wallIds: Iterable<string>): Surroundings {
  const s = isRow(input) ? input : {};
  const valid = new Set(wallIds);
  const walls: Record<string, string> = {};
  for (const [id, c] of Object.entries(isRow(s.walls) ? s.walls : {})) {
    const color = hex(c);
    if (color && valid.has(id)) walls[id] = color;
  }
  const parts = (Array.isArray(s.parts) ? s.parts : []).filter(isRow)
    .filter((p) => typeof p.id === "string" && UUID.test(p.id) && typeof p.wallId === "string" && valid.has(p.wallId))
    .slice(0, MAX_PARTS)
    .map((p): WallPart => ({
      id: p.id as string,
      wallId: p.wallId as string,
      label: typeof p.label === "string" && p.label.trim() ? p.label.trim().slice(0, 60) : "Muro",
      x: mm(p.x, -1000, 30000, 0),
      y: mm(p.y, -1000, 10000, 0),
      width: mm(p.width, 10, 30000, 1000),
      height: mm(p.height, 10, 10000, 2400),
      depth: mm(p.depth, 1, 10000, 10),
      offset: mm(p.offset, 0, 20000, 0),
      color: hex(p.color) ?? "#f1f5f9",
    }));
  return { ceiling: hex(s.ceiling), walls, parts };
}

/** Lo que se guarda, a partir del diseño en pantalla. */
export function toSurroundings(layout: Layout, ceiling: string | null | undefined): Surroundings {
  return cleanSurroundings(
    {
      ceiling,
      walls: Object.fromEntries(layout.walls.filter((w) => w.color).map((w) => [w.id, w.color])),
      parts: layout.parts ?? [],
    },
    layout.walls.map((w) => w.id),
  );
}

/** Copia para un diseño nuevo, con los códigos de pared nuevos. */
export function remapSurroundings(input: unknown, wallMap: Map<string, string>, newId: () => string): Surroundings {
  const s = cleanSurroundings(input, wallMap.keys());
  return {
    ceiling: s.ceiling,
    walls: Object.fromEntries(Object.entries(s.walls).map(([id, c]) => [wallMap.get(id)!, c])),
    parts: s.parts.map((p) => ({ ...p, id: newId(), wallId: wallMap.get(p.wallId)! })),
  };
}

type Rect = Pick<WallPart, "x" | "y" | "width" | "height">;

/** Muros gruesos de una pared. */
export const solidParts = (layout: Layout, wallId: string) =>
  (layout.parts ?? []).filter((p) => p.wallId === wallId && p.depth >= SOLID_MM);

/** Distancia desde la pared hasta la cara visible en el centro de esa zona (0 = la pared misma). */
export function faceAt(layout: Layout, wallId: string, r: Rect): number {
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  return Math.max(0, ...(layout.parts ?? [])
    .filter((p) => p.wallId === wallId && cx >= p.x && cx <= p.x + p.width && cy >= p.y && cy <= p.y + p.height)
    .map((p) => p.offset + p.depth));
}
/** Las puertas y ventanas se ven en la cara del muro que las rodea; las tuberías se quedan en la pared. */
export const obstacleFace = (layout: Layout, o: Obstacle): number =>
  o.kind === "puerta" || o.kind === "ventana" ? faceAt(layout, o.wallId, o) : 0;

/** ¿El mueble está pegado a la pared o a la cara de un muro? (no es una isla). */
export function isAgainstWall(layout: Layout, m: StudioModule): boolean {
  return m.offset === 0 || solidParts(layout, m.wallId).some((p) => leansOn(m, p));
}
export const leansOn = (m: StudioModule, p: WallPart): boolean =>
  m.wallId === p.wallId && Math.abs(p.offset + p.depth - m.offset) <= 1 && m.x < p.x + p.width && p.x < m.x + m.width;
