import { obstacleKinds, type Layout, type Obstacle, type StudioModule, type Wall } from "./types";
import { footprint } from "./corner";
import { templateOf } from "./library";
import { modulePlanRect, obstaclePlanRect, minAisle, planOverlap, planRectOnWall, roomOf } from "./plan";
import { obstacleFace, solidParts } from "./surroundings";
import { cm, usableHeight, usableWidth } from "./units";

export { cm, usableHeight, usableWidth } from "./units";

/**
 * Revisión de medidas de Modular Studio: avisa cuando un módulo no cabe,
 * se cruza con otro o tapa una puerta, ventana o columna.
 * Es una ayuda para planificar; no reemplaza la medición en sitio.
 */

export type IssueLevel = "error" | "aviso" | "info";
export type Issue = { level: IssueLevel; moduleId?: string; obstacleId?: string; wallId: string; message: string };

type Rect = { x: number; y: number; width: number; height: number };

/** Cuánto se cruzan dos rectángulos (0 si solo se tocan). */
function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function horizontallyOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width;
}

const obstacleLabel = (k: string) => obstacleKinds.find((o) => o.value === k)?.label ?? "Obstáculo";
const isFlat = (m: StudioModule) => templateOf(m.template).flat === true;
const blocks = (k: string) => obstacleKinds.find((o) => o.value === k)?.blocks ?? false;

/** Números de módulo (1, 2, 3…) en el orden de las paredes y de izquierda a derecha. */
export function moduleNumbers(layout: Layout): Map<string, number> {
  const wallOrder = new Map(layout.walls.map((w, i) => [w.id, i]));
  const sorted = [...layout.modules].sort(
    (a, b) => (wallOrder.get(a.wallId) ?? 0) - (wallOrder.get(b.wallId) ?? 0) || a.x - b.x || a.y - b.y,
  );
  return new Map(sorted.map((m, i) => [m.id, i + 1]));
}

export function validateLayout(layout: Layout): Issue[] {
  const issues: Issue[] = [];
  const nums = moduleNumbers(layout);
  const name = (m: StudioModule) => `Módulo ${nums.get(m.id)} (${m.label})`;

  for (const wall of layout.walls) {
    const W = usableWidth(wall);
    const H = usableHeight(wall);
    const mods = layout.modules.filter((m) => m.wallId === wall.id);
    const obs = layout.obstacles.filter((o) => o.wallId === wall.id);

    if (wall.widthTop != null || wall.widthBottom != null) {
      const max = Math.max(wall.width, wall.widthTop ?? 0, wall.widthBottom ?? 0);
      if (max - W >= 10) {
        issues.push({ level: "info", wallId: wall.id, message: `${wall.label}: la pared no es recta (${cm(max - W)} cm de diferencia). Se usa la medida más corta: ${cm(W)} cm.` });
      }
    }
    if (wall.heightRight != null && Math.abs(wall.heightRight - wall.height) >= 10) {
      issues.push({ level: "info", wallId: wall.id, message: `${wall.label}: el techo o el piso no está a nivel (${cm(Math.abs(wall.heightRight - wall.height))} cm). Se usa el alto menor: ${cm(H)} cm.` });
    }
    if (wall.floorUnevenness != null && wall.floorUnevenness >= 5) {
      issues.push({ level: "aviso", wallId: wall.id, message: `${wall.label}: el piso tiene ${cm(wall.floorUnevenness)} cm de desnivel. Usar patas regulables o calzar los muebles bajos.` });
    }

    for (const o of obs) {
      if (o.x < 0 || o.x + o.width > W + 0.5 || o.y < 0 || o.y + o.height > H + 0.5) {
        issues.push({ level: "aviso", obstacleId: o.id, wallId: wall.id, message: `${wall.label}: ${obstacleLabel(o.kind)} queda fuera de la pared. Revisa su posición.` });
      }
    }

    for (const m of mods) {
      const tpl = templateOf(m.template);
      if (m.x < 0) {
        issues.push({ level: "error", moduleId: m.id, wallId: wall.id, message: `${name(m)}: empieza fuera de la pared (a la izquierda).` });
      }
      if (m.x + m.width > W) {
        issues.push({ level: "error", moduleId: m.id, wallId: wall.id, message: `${name(m)}: se sale de la pared por ${cm(m.x + m.width - W)} cm.` });
      }
      if (m.y < 0) {
        issues.push({ level: "error", moduleId: m.id, wallId: wall.id, message: `${name(m)}: queda bajo el piso.` });
      }
      if (m.y + m.height > H) {
        issues.push({ level: "error", moduleId: m.id, wallId: wall.id, message: `${name(m)}: pasa el techo por ${cm(m.y + m.height - H)} cm.` });
      } else if (H - (m.y + m.height) < 20 && m.y + m.height > 1800) {
        issues.push({ level: "aviso", moduleId: m.id, wallId: wall.id, message: `${name(m)}: queda a menos de 2 cm del techo. Puede no entrar al pararlo; deja holgura o arma en sitio.` });
      }
      if (wall.depth != null && m.offset + m.depth > wall.depth) {
        issues.push({ level: "error", moduleId: m.id, wallId: wall.id, message: `${name(m)}: ocupa ${cm(m.offset + m.depth)} cm desde la pared y solo hay ${cm(wall.depth)} cm disponibles.` });
      }

      for (const o of obs) {
        if (tpl.flat || !overlaps(m, o)) continue;
        // Un mueble separado de la pared (góndola) no tapa lo que está en la pared.
        const face = obstacleFace(layout, o);
        if (m.offset >= face + (o.depth ?? 100)) continue;
        // Un mueble detrás del muro donde está la puerta tampoco la tapa.
        if (face > 0 && m.offset + m.depth <= face) continue;
        if (blocks(o.kind)) {
          issues.push({ level: "error", moduleId: m.id, obstacleId: o.id, wallId: wall.id, message: `${name(m)}: tapa ${o.kind === "columna" || o.kind === "viga" ? "o choca con " : ""}${obstacleLabel(o.kind).toLowerCase()}.` });
        } else {
          issues.push({ level: "info", moduleId: m.id, obstacleId: o.id, wallId: wall.id, message: `${name(m)}: detrás hay ${obstacleLabel(o.kind).toLowerCase()}. Dejar el corte o la perforación en el fondo.` });
        }
      }

      if (tpl.needsWater) {
        const water = obs.some((o) => (o.kind === "punto_agua" || o.kind === "desague") && horizontallyOverlap(m, o));
        if (!water) {
          issues.push({ level: "aviso", moduleId: m.id, wallId: wall.id, message: `${name(m)}: no hay punto de agua ni desagüe marcado detrás. Confirma dónde están.` });
        }
      }
    }

    // Módulos que se cruzan entre sí
    for (let i = 0; i < mods.length; i++) {
      for (let j = i + 1; j < mods.length; j++) {
        const a = mods[i], b = mods[j];
        if (isFlat(a) || isFlat(b)) continue;
        const crash = footprint(a).some((p) => footprint(b).some((q) => overlaps(p, q) && p.offset < q.offset + q.depth && q.offset < p.offset + p.depth));
        if (crash) {
          const [first, second] = (nums.get(a.id) ?? 0) < (nums.get(b.id) ?? 0) ? [a, b] : [b, a];
          issues.push({ level: "error", moduleId: second.id, wallId: wall.id, message: `${name(second)}: se cruza con el módulo ${nums.get(first.id)}.` });
        }
      }
    }

    // Espacio de trabajo entre muebles bajos y altos (cocina)
    const lows = mods.filter((m) => templateOf(m.template).construction === "caja_baja");
    const highs = mods.filter((m) => m.y >= 1000 && templateOf(m.template).construction === "caja");
    for (const h of highs) {
      for (const l of lows) {
        if (!horizontallyOverlap(h, l)) continue;
        // ~3 cm de mesón sobre el mueble bajo
        const gap = h.y - (l.y + l.height + 30);
        if (gap >= 0 && gap < 450) {
          issues.push({ level: "aviso", moduleId: h.id, wallId: wall.id, message: `${name(h)}: queda a ${cm(gap)} cm del mesón. Revisa que se pueda trabajar cómodo debajo.` });
          break;
        }
      }
    }
  }

  // Choques en las esquinas (entre paredes distintas) y con columnas
  const room = roomOf(layout);
  const wallById = new Map(layout.walls.map((w) => [w.id, w]));
  const placed = layout.modules
    .filter((m) => wallById.has(m.wallId) && !isFlat(m))
    .flatMap((m) => footprint(m).map((f) => ({ m, r: modulePlanRect(f, wallById.get(m.wallId)!, room), wall: wallById.get(m.wallId)! })));
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i], b = placed[j];
      if (a.wall.id === b.wall.id) continue;
      const vertical = a.m.y < b.m.y + b.m.height && b.m.y < a.m.y + a.m.height;
      if (vertical && planOverlap(a.r, b.r)) {
        const [first, second] = (nums.get(a.m.id) ?? 0) < (nums.get(b.m.id) ?? 0) ? [a, b] : [b, a];
        issues.push({ level: "error", moduleId: second.m.id, wallId: second.wall.id, message: `${name(second.m)}: choca en la esquina con el módulo ${nums.get(first.m.id)}.` });
      }
    }
  }
  for (const o of layout.obstacles) {
    const ow = wallById.get(o.wallId);
    if (!ow) continue;
    const orect = obstaclePlanRect(o, ow, room);
    if (!orect) continue;
    for (const p of placed) {
      if (p.wall.id === ow.id) continue;
      const vertical = p.m.y < o.y + o.height && o.y < p.m.y + p.m.height;
      if (vertical && planOverlap(orect, p.r)) {
        issues.push({ level: "error", moduleId: p.m.id, obstacleId: o.id, wallId: p.wall.id, message: `${name(p.m)}: choca con ${obstacleLabel(o.kind).toLowerCase()} de ${ow.label}.` });
      }
    }
  }
  // Muros interiores: ningún mueble puede atravesarlos
  for (const wall of layout.walls) {
    for (const part of solidParts(layout, wall.id)) {
      const prect = planRectOnWall(wall, room, part.x, part.width, part.offset, part.depth);
      for (const p of placed) {
        const vertical = p.m.y < part.y + part.height && part.y < p.m.y + p.m.height;
        if (vertical && planOverlap(prect, p.r)) {
          issues.push({ level: "error", moduleId: p.m.id, wallId: p.wall.id, message: `${name(p.m)}: atraviesa el muro “${part.label}”. Muévelo o usa “Apoyar en” para ponerlo sobre el muro.` });
        }
      }
    }
  }
  const aisle = minAisle(layout);
  if (aisle !== null && aisle < 700) {
    issues.push({ level: "aviso", wallId: layout.walls[0]?.id ?? "", message: `Hay un paso de solo ${cm(aisle)} cm entre muebles. Revisa que se pueda caminar cómodo.` });
  }

  const order: Record<IssueLevel, number> = { error: 0, aviso: 1, info: 2 };
  return issues.sort((a, b) => order[a.level] - order[b.level]);
}

/**
 * Primer lugar libre en la pared (de izquierda a derecha) para un módulo
 * de cierto ancho y altura, sin cruzarse con otros módulos ni con puertas,
 * ventanas o columnas. Devuelve null si no hay espacio.
 */
export function findFreeX(wall: Wall, layout: Layout, rect: { y: number; width: number; height: number }, ignoreId?: string): number | null {
  const W = usableWidth(wall);
  const blockers: Rect[] = [
    ...layout.modules.filter((m) => m.wallId === wall.id && m.id !== ignoreId && !isFlat(m)),
    ...layout.obstacles.filter((o: Obstacle) => o.wallId === wall.id && blocks(o.kind)),
    ...solidParts(layout, wall.id),
  ].filter((b) => b.y < rect.y + rect.height && rect.y < b.y + b.height);
  const candidates = [0, ...blockers.map((b) => b.x + b.width)].sort((a, b) => a - b);
  for (const x of candidates) {
    if (x + rect.width > W) continue;
    const r = { x, ...rect };
    if (!blockers.some((b) => overlaps(r, b))) return x;
  }
  return null;
}

/** Ancho libre más grande en la pared para una franja de altura dada. */
export function largestGap(wall: Wall, layout: Layout, band: { y: number; height: number }, ignoreId?: string): { x: number; width: number } {
  const W = usableWidth(wall);
  const blockers = [
    ...layout.modules.filter((m) => m.wallId === wall.id && m.id !== ignoreId && !isFlat(m)),
    ...layout.obstacles.filter((o) => o.wallId === wall.id && blocks(o.kind)),
    ...solidParts(layout, wall.id),
  ]
    .filter((b) => b.y < band.y + band.height && band.y < b.y + b.height)
    .map((b) => [Math.max(0, b.x), Math.min(W, b.x + b.width)] as const)
    .sort((a, b) => a[0] - b[0]);
  let best = { x: 0, width: 0 };
  let cursor = 0;
  for (const [s, e] of blockers) {
    if (s - cursor > best.width) best = { x: cursor, width: s - cursor };
    cursor = Math.max(cursor, e);
  }
  if (W - cursor > best.width) best = { x: cursor, width: W - cursor };
  return best;
}
