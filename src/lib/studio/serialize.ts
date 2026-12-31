import { DEFAULT_BOARD_MM, MAX_BOARD_MM, MIN_BOARD_MM } from "./library";
import { isLogoData } from "./pvc";
import { cleanSurroundings } from "./surroundings";
import { DEFAULT_HANDLE_COLOR, isHandleColor, obstacleKinds, wallSides, type Layout, type Obstacle, type SpaceStyle, type StudioModule, type Wall } from "./types";

/** Conversión entre filas de la base de datos y el diseño en pantalla. */

type Row = Record<string, unknown>;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const HEX = /^#[0-9a-fA-F]{6}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const color = (v: unknown, fallback: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback);

export const defaultStyle: SpaceStyle = { wallColor: "#f1f5f9", floorColor: "#d9dee5" };

export function rowsToLayout(walls: Row[], obstacles: Row[], modules: Row[], surroundings?: unknown): Layout {
  const sur = cleanSurroundings(surroundings, walls.map((w) => String(w.id)));
  return {
    walls: [...walls]
      .sort((a, b) => (num(a.sort) ?? 0) - (num(b.sort) ?? 0))
      .map((w): Wall => ({
        id: String(w.id),
        label: String(w.label ?? "Pared"),
        side: (wallSides.some((s) => s.value === w.side) ? w.side : "fondo") as Wall["side"],
        width: num(w.width_mm) ?? 1000,
        widthTop: num(w.width_top_mm),
        widthBottom: num(w.width_bottom_mm),
        height: num(w.height_mm) ?? 2400,
        heightRight: num(w.height_right_mm),
        depth: num(w.depth_mm),
        floorUnevenness: num(w.floor_unevenness_mm),
        notes: str(w.notes),
        color: sur.walls[String(w.id)] ?? null,
      })),
    obstacles: obstacles.map((o): Obstacle => ({
      id: String(o.id),
      wallId: String(o.wall_id),
      kind: (obstacleKinds.some((k) => k.value === o.kind) ? o.kind : "otro") as Obstacle["kind"],
      x: num(o.x_mm) ?? 0,
      y: num(o.y_mm) ?? 0,
      width: num(o.width_mm) ?? 100,
      height: num(o.height_mm) ?? 100,
      depth: num(o.depth_mm),
      notes: str(o.notes),
    })),
    modules: modules.map((m): StudioModule => ({
      id: String(m.id),
      wallId: String(m.wall_id),
      template: String(m.template),
      label: String(m.label ?? "Módulo"),
      x: num(m.x_mm) ?? 0,
      y: num(m.y_mm) ?? 0,
      width: num(m.width_mm) ?? 600,
      height: num(m.height_mm) ?? 700,
      depth: num(m.depth_mm) ?? 400,
      offset: num(m.offset_mm) ?? 0,
      color: color(m.color, "#ffffff"),
      frontColor: color(m.front_color, "#ffffff"),
      topColor: typeof m.top_color === "string" && HEX.test(m.top_color) ? m.top_color.toLowerCase() : null,
      board: num(m.board_mm) ?? DEFAULT_BOARD_MM,
      back: num(m.back_mm) ?? 4,
      doors: num(m.doors) ?? 0,
      drawers: num(m.drawers) ?? 0,
      shelves: num(m.shelves) ?? 0,
      divisions: num(m.divisions) ?? 0,
      led: m.led === true,
      slats: m.slats === true,
      handleless: m.handleless === true,
      handleColor: isHandleColor(m.handle_color) ? m.handle_color : DEFAULT_HANDLE_COLOR,
      material: str(m.material),
      finish: str(m.finish),
      hardwareNotes: str(m.hardware_notes),
      notes: str(m.notes),
    })),
    parts: sur.parts,
  };
}

/** Problema con los datos recibidos para guardar. */
export class LayoutError extends Error {}

const int = (v: unknown, label: string, min: number, max: number): number => {
  const n = typeof v === "number" ? Math.round(v) : NaN;
  if (!Number.isFinite(n) || n < min || n > max) throw new LayoutError(`${label}: medida no válida.`);
  return n;
};
const optInt = (v: unknown, label: string, min: number, max: number): number | null =>
  v === null || v === undefined ? null : int(v, label, min, max);
/** Un espesor imposible no debe bloquear el guardado de todo el diseño: se usa el del taller. */
const boardMm = (v: unknown): number =>
  typeof v === "number" && v >= MIN_BOARD_MM && v <= MAX_BOARD_MM ? Math.round(v) : DEFAULT_BOARD_MM;
const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const id = (v: unknown): string => {
  if (typeof v !== "string" || !UUID.test(v)) throw new LayoutError("Identificador no válido.");
  return v.toLowerCase();
};

/**
 * Revisa lo que llega del navegador y lo deja listo para la base de datos
 * (milímetros enteros, textos recortados). Lanza LayoutError si algo no sirve.
 */
export function layoutToPayload(input: unknown) {
  const l = input as Partial<Record<keyof Layout, unknown>>;
  if (!l || !Array.isArray(l.walls) || !Array.isArray(l.obstacles) || !Array.isArray(l.modules)) {
    throw new LayoutError("El diseño llegó incompleto.");
  }
  if (!l.walls.length) throw new LayoutError("El diseño necesita al menos una pared.");
  if (l.walls.length > 12 || l.modules.length > 200 || l.obstacles.length > 200) throw new LayoutError("El diseño es demasiado grande.");

  const walls = (l.walls as Row[]).map((w) => {
    const label = text(w.label, 60) ?? "Pared";
    return {
      id: id(w.id),
      label,
      side: wallSides.some((s) => s.value === w.side) ? (w.side as string) : "fondo",
      width_mm: int(w.width, `${label}, ancho`, 100, 30000),
      width_top_mm: optInt(w.widthTop, `${label}, ancho arriba`, 100, 30000),
      width_bottom_mm: optInt(w.widthBottom, `${label}, ancho abajo`, 100, 30000),
      height_mm: int(w.height, `${label}, alto`, 100, 10000),
      height_right_mm: optInt(w.heightRight, `${label}, alto derecho`, 100, 10000),
      depth_mm: optInt(w.depth, `${label}, profundidad`, 50, 10000),
      floor_unevenness_mm: optInt(w.floorUnevenness, `${label}, desnivel`, 0, 500),
      notes: text(w.notes, 2000),
    };
  });
  const wallIds = new Set(walls.map((w) => w.id));
  const wallOf = (v: unknown) => {
    const w = id(v);
    if (!wallIds.has(w)) throw new LayoutError("Hay un elemento sin pared.");
    return w;
  };

  const obstacles = (l.obstacles as Row[]).map((o) => ({
    id: id(o.id),
    wall_id: wallOf(o.wallId),
    kind: obstacleKinds.some((k) => k.value === o.kind) ? (o.kind as string) : "otro",
    x_mm: int(o.x, "Obstáculo, posición", -1000, 30000),
    y_mm: int(o.y, "Obstáculo, altura desde el piso", -1000, 10000),
    width_mm: int(o.width, "Obstáculo, ancho", 10, 30000),
    height_mm: int(o.height, "Obstáculo, alto", 10, 10000),
    depth_mm: optInt(o.depth, "Obstáculo, cuánto sobresale", 10, 10000),
    notes: text(o.notes, 500),
  }));

  const modules = (l.modules as Row[]).map((m) => {
    const label = text(m.label, 100) ?? "Módulo";
    return {
      id: id(m.id),
      wall_id: wallOf(m.wallId),
      template: typeof m.template === "string" && /^[a-z_]{2,60}$/.test(m.template) ? m.template : "mueble_bajo",
      label,
      x_mm: int(m.x, `${label}, posición`, -1000, 30000),
      y_mm: int(m.y, `${label}, altura desde el piso`, -1000, 10000),
      width_mm: int(m.width, `${label}, ancho`, 50, 10000),
      height_mm: int(m.height, `${label}, alto`, 10, 10000),
      depth_mm: int(m.depth, `${label}, fondo`, 10, 5000),
      offset_mm: int(m.offset ?? 0, `${label}, separación de la pared`, 0, 20000),
      color: color(m.color, "#ffffff"),
      front_color: color(m.frontColor, "#ffffff"),
      top_color: typeof m.topColor === "string" && HEX.test(m.topColor) ? m.topColor.toLowerCase() : null,
      board_mm: boardMm(m.board),
      back_mm: int(m.back, `${label}, espesor del fondo`, 0, 40),
      doors: int(m.doors, `${label}, puertas`, 0, 12),
      drawers: int(m.drawers, `${label}, cajones`, 0, 12),
      shelves: int(m.shelves, `${label}, repisas`, 0, 20),
      divisions: int(m.divisions, `${label}, divisiones`, 0, 12),
      led: m.led === true,
      slats: m.slats === true,
      handleless: m.handleless === true,
      handle_color: isHandleColor(m.handleColor) ? m.handleColor : DEFAULT_HANDLE_COLOR,
      material: text(m.material, 120),
      finish: text(m.finish, 120),
      hardware_notes: text(m.hardwareNotes, 500),
      notes: text(m.notes, 1000),
    };
  });

  return { walls, obstacles, modules };
}

export function sanitizeStyle(input: unknown) {
  const s = (input ?? {}) as Row;
  return {
    wall_color: color(s.wallColor, defaultStyle.wallColor),
    floor_color: color(s.floorColor, defaultStyle.floorColor),
    logo_data: isLogoData(s.logo) ? s.logo : null,
  };
}
