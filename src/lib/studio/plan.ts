import type { Layout, Obstacle, StudioModule, Wall } from "./types";
import { footprint } from "./corner";
import { templateOf } from "./library";
import { usableWidth } from "./units";

/**
 * Planta del cuarto (vista desde arriba), en mm.
 * Origen: esquina del FONDO a la IZQUIERDA, sobre el piso.
 *   X: de izquierda a derecha (ancho del cuarto)
 *   Z: del fondo hacia la entrada (profundidad del cuarto)
 * Es un cuarto rectangular: si las paredes opuestas no miden igual,
 * se usa la más larga para el rectángulo (y la diferencia se ve como
 * espacio vacío). Las columnas se dibujan aparte.
 */

export type Room = { width: number; depth: number };
export type PlanRect = { x: number; z: number; w: number; d: number };

export function roomOf(layout: Layout): Room {
  const by = (side: Wall["side"]) => layout.walls.find((w) => w.side === side);
  const fondo = by("fondo"), frente = by("frente"), izq = by("izquierda"), der = by("derecha");
  const width = Math.max(fondo ? usableWidth(fondo) : 0, frente ? usableWidth(frente) : 0) || 3000;
  const depth = Math.max(izq ? usableWidth(izq) : 0, der ? usableWidth(der) : 0) || 3000;
  return { width, depth };
}

/** Rectángulo en planta de algo que está contra una pared. */
export function planRectOnWall(wall: Wall, room: Room, x: number, width: number, offset: number, depth: number): PlanRect {
  switch (wall.side) {
    case "fondo":
      return { x, z: offset, w: width, d: depth };
    case "frente":
      // Mirando la entrada desde adentro, x empieza a la DERECHA.
      return { x: room.width - x - width, z: room.depth - offset - depth, w: width, d: depth };
    case "izquierda":
      // Mirando la pared izquierda desde adentro, x empieza en la entrada.
      return { x: offset, z: room.depth - x - width, w: depth, d: width };
    case "derecha":
      // Mirando la pared derecha desde adentro, x empieza en el fondo.
      return { x: room.width - offset - depth, z: x, w: depth, d: width };
  }
}

export function modulePlanRect(m: StudioModule, wall: Wall, room: Room): PlanRect {
  return planRectOnWall(wall, room, m.x, m.width, m.offset, m.depth);
}

export function obstaclePlanRect(o: Obstacle, wall: Wall, room: Room): PlanRect | null {
  if (!o.depth) return null;
  return planRectOnWall(wall, room, o.x, o.width, 0, o.depth);
}

export function planOverlap(a: PlanRect, b: PlanRect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d;
}

/** Espacio libre para caminar entre muebles enfrentados (aprox.), en mm. */
export function minAisle(layout: Layout): number | null {
  const room = roomOf(layout);
  const walls = new Map(layout.walls.map((w) => [w.id, w]));
  const items = layout.modules
    .filter((m) => !templateOf(m.template).flat && !/silla_peluqueria|otomano|mesa_centro/.test(m.template) && m.y <= 300 && walls.has(m.wallId)) // solo muebles que se apoyan en el piso
    .flatMap((m) => footprint(m).map((f) => ({ m, r: modulePlanRect(f, walls.get(m.wallId)!, room) })));
  if (items.length < 2) return null;
  let min: number | null = null;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (items[i].m === items[j].m) continue;
      // Vecinos en la misma pared no forman un pasillo
      if (items[i].m.wallId === items[j].m.wallId && items[i].m.offset === items[j].m.offset) continue;
      const a = items[i].r, b = items[j].r;
      const overlapX = a.x < b.x + b.w && b.x < a.x + a.w;
      const overlapZ = a.z < b.z + b.d && b.z < a.z + a.d;
      let gap: number | null = null;
      if (overlapX && !overlapZ) gap = Math.max(b.z - (a.z + a.d), a.z - (b.z + b.d));
      if (overlapZ && !overlapX) gap = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
      if (gap === null || gap <= 0) continue;
      // Si otro mueble ocupa ese hueco, no es un pasillo (p. ej. una torre en la esquina)
      const hole = overlapX
        ? { x: Math.max(a.x, b.x), w: Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
            z: Math.min(a.z + a.d, b.z + b.d), d: gap }
        : { x: Math.min(a.x + a.w, b.x + b.w), w: gap,
            z: Math.max(a.z, b.z), d: Math.min(a.z + a.d, b.z + b.d) - Math.max(a.z, b.z) };
      const filled = items.some((it, k) => k !== i && k !== j &&
        it.r.x < hole.x + hole.w && hole.x < it.r.x + it.r.w && it.r.z < hole.z + hole.d && hole.z < it.r.z + it.r.d);
      if (filled) continue;
      if (min === null || gap < min) min = gap;
    }
  }
  return min;
}
