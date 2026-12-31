import { isReference } from "@/config/reference-photos";
import { obstacleKinds, roomTypes, wallSides, type Layout, type Obstacle, type ObstacleKind, type RoomType, type Wall, type WallSide } from "@/lib/studio/types";
import { parseCm } from "@/lib/studio/units";
import { allExtras, MAX_MIXES, mixText, readMix, sameMix, visitStyles, type Mix } from "./ideas";

/**
 * Visita a un cliente: lo que pide y las medidas del lugar.
 * Las medidas se guardan como se escriben, en centímetros ("322,5"), para no
 * perder nada a medio escribir. Se pasan a milímetros al terminar la visita.
 */

export const MAX_VISIT_AUDIO_SECONDS = 600;
export const MAX_VISIT_AUDIOS = 10;
export const MAX_GROUP_PHOTOS = 12;

export const wantFields = [
  { key: "uses", label: "¿Para qué lo van a usar y quiénes?", placeholder: "Ej.: cocina para 4 personas, cocinan todos los días", max: 1000 },
  { key: "stores", label: "¿Qué necesitan guardar?", placeholder: "Ej.: ollas grandes, microondas, vajilla", max: 1000 },
  { key: "mustHave", label: "¿Qué no puede faltar?", placeholder: "Ej.: cajones amplios, luz LED, espacio para el horno", max: 1000 },
  { key: "colors", label: "¿Qué colores les gustan?", placeholder: "Ej.: blanco con madera clara", max: 500 },
  { key: "budget", label: "¿Qué presupuesto tienen pensado?", placeholder: "Ej.: hasta $1.500, o “todavía no sabe”", max: 200 },
  { key: "deadline", label: "¿Para cuándo lo necesitan?", placeholder: "Ej.: antes de marzo", max: 200 },
  { key: "notes", label: "Algo más", placeholder: "Lo que quieras recordar", max: 2000 },
] as const;
export type WantKey = (typeof wantFields)[number]["key"];

export type VisitObstacle = { id: string; kind: ObstacleKind; x: string; y: string; width: string; height: string; depth: string };
export type VisitWall = {
  id: string; side: WallSide; width: string; widthTop: string; widthBottom: string; height: string; heightRight: string;
  notes: string; photos: string[]; obstacles: VisitObstacle[];
  /** Se confirmó que la pared no tiene puertas, tomacorrientes, etc. */
  clear: boolean;
};
export type VisitAudio = { path: string; seconds: number; text: string | null };
export type VisitData = {
  roomType: RoomType | null;
  styles: string[];
  /** Trabajos nuestros y fotos de referencia ("ref-…") que le gustaron. */
  favorites: { slug: string; title: string }[];
  mixes: Mix[];
  extras: string[];
  wants: Record<WantKey, string>;
  audioConsent: boolean;
  audios: VisitAudio[];
  ideaPhotos: string[];
  generalPhotos: string[];
  detailPhotos: string[];
  walls: VisitWall[];
  /** Teléfono que guardó por última vez (para no pisar cambios de otro). */
  device: string;
};
export type PhotoGroup = "ideaPhotos" | "generalPhotos" | "detailPhotos";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const isId = (v: unknown): v is string => typeof v === "string" && new RegExp(`^${UUID}$`).test(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const list = (v: unknown, max: number): Record<string, unknown>[] =>
  (Array.isArray(v) ? v : []).filter((x) => x && typeof x === "object").slice(0, max);

export const visitPhotoPath = (visitId: string, id: string) => `visitas/${visitId}/${id}.jpg`;
export const isVisitAudioPath = (v: unknown): v is string => typeof v === "string" && new RegExp(`^${UUID}/${UUID}\\.[a-z0-9]{3,4}$`).test(v);

/** Limpia lo que llega del teléfono o de la base de datos. Nunca falla: lo que no sirve se omite. */
export function readVisitData(input: unknown, visitId: string): VisitData {
  const d = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const wants = (d.wants && typeof d.wants === "object" ? d.wants : {}) as Record<string, unknown>;
  const photo = new RegExp(`^visitas/${visitId}/${UUID}\\.jpg$`);
  const photos = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).filter((p): p is string => typeof p === "string" && photo.test(p)))].slice(0, MAX_GROUP_PHOTOS);
  return {
    roomType: roomTypes.find((r) => r.value === d.roomType)?.value ?? null,
    styles: visitStyles.map((s) => s.name as string).filter((s) => Array.isArray(d.styles) && d.styles.includes(s)),
    favorites: list(d.favorites, 40).filter((f) => typeof f.slug === "string" && /^[a-z0-9-]{3,80}$/.test(f.slug)).map((f) => ({ slug: f.slug as string, title: str(f.title, 200) })),
    mixes: list(d.mixes, MAX_MIXES).map(readMix).filter((m): m is Mix => m !== null).filter((m, i, all) => all.findIndex((x) => sameMix(x, m)) === i),
    extras: (Array.isArray(d.extras) ? d.extras : []).filter((x): x is string => typeof x === "string" && allExtras.has(x)),
    wants: Object.fromEntries(wantFields.map((f) => [f.key, str(wants[f.key], f.max)])) as Record<WantKey, string>,
    audioConsent: d.audioConsent === true,
    audios: list(d.audios, MAX_VISIT_AUDIOS).filter((a) => isVisitAudioPath(a.path)).map((a) => ({
      path: a.path as string,
      seconds: typeof a.seconds === "number" && Number.isFinite(a.seconds) ? Math.max(0, Math.round(a.seconds)) : 0,
      text: str(a.text, 20_000) || null,
    })),
    ideaPhotos: photos(d.ideaPhotos),
    generalPhotos: photos(d.generalPhotos),
    detailPhotos: photos(d.detailPhotos),
    walls: list(d.walls, 4).filter((w, i, all) => isId(w.id) && wallSides.some((s) => s.value === w.side) && all.findIndex((x) => x.side === w.side) === i).map((w) => ({
      id: w.id as string,
      side: w.side as WallSide,
      width: str(w.width, 20), widthTop: str(w.widthTop, 20), widthBottom: str(w.widthBottom, 20),
      height: str(w.height, 20), heightRight: str(w.heightRight, 20),
      notes: str(w.notes, 1000),
      photos: photos(w.photos),
      clear: w.clear === true,
      obstacles: list(w.obstacles, 30).filter((o) => isId(o.id) && obstacleKinds.some((k) => k.value === o.kind)).map((o) => ({
        id: o.id as string, kind: o.kind as ObstacleKind,
        x: str(o.x, 20), y: str(o.y, 20), width: str(o.width, 20), height: str(o.height, 20), depth: str(o.depth, 20),
      })),
    })),
    device: str(d.device, 40),
  };
}

export const sideLabel = (side: WallSide) => wallSides.find((s) => s.value === side)!.label;
/** "Enchufe" en la base de datos; en Ecuador se dice tomacorriente. */
export const kindLabel = (kind: ObstacleKind) => (kind === "enchufe" ? "Tomacorriente" : obstacleKinds.find((k) => k.value === kind)!.label);

export type ObstacleField = "x" | "y" | "width" | "height" | "depth";
const small: ObstacleField[] = ["x", "y"];
/** Medidas que se piden según lo que hay en la pared. El resto se completa solo. */
export const obstacleFields: Record<ObstacleKind, ObstacleField[]> = {
  puerta: ["x", "width", "height"],
  ventana: ["x", "y", "width", "height"],
  columna: ["x", "width", "depth"],
  viga: ["y", "height", "depth"],
  enchufe: small, interruptor: small, punto_agua: small, desague: small, gas: small,
  otro: ["x", "y", "width", "height"],
};
export const obstacleFieldLabels: Record<ObstacleField, string> = {
  x: "Desde la izquierda", y: "Desde el piso", width: "Ancho", height: "Alto", depth: "Cuánto sobresale",
};

type Range = { min: number; max: number };
export const wallRanges = { width: { min: 10, max: 3000 }, height: { min: 50, max: 1000 } } satisfies Record<string, Range>;
export const obstacleRanges: Record<ObstacleField, Range> = {
  x: { min: 0, max: 3000 }, y: { min: 0, max: 1000 }, width: { min: 1, max: 3000 }, height: { min: 1, max: 1000 }, depth: { min: 1, max: 1000 },
};

/** Problema de una medida escrita, o null si está bien. Vacía no es problema aquí. */
export function measureProblem(raw: string, { min, max }: Range): string | null {
  if (!raw.trim()) return null;
  const mm = parseCm(raw);
  if (mm === null) return "Escribe solo el número, por ejemplo 322,5.";
  if (mm < min * 10) return mm > 0 && mm <= 100 && min >= 10 ? "Va en centímetros: 3,2 metros se escribe 320." : `Debe ser al menos ${min} cm.`;
  if (mm > max * 10) return `Es demasiado: el máximo es ${max} cm.`;
  return null;
}
const mmOf = (raw: string, range: Range) => (measureProblem(raw, range) ? null : parseCm(raw));

/** Pared lista para dibujar, o null si le falta el ancho o el alto. */
export function toWall(w: VisitWall): Wall | null {
  const width = mmOf(w.width, wallRanges.width), height = mmOf(w.height, wallRanges.height);
  if (width === null || height === null) return null;
  return {
    id: w.id, label: sideLabel(w.side), side: w.side, width, height,
    widthTop: mmOf(w.widthTop, wallRanges.width), widthBottom: mmOf(w.widthBottom, wallRanges.width),
    heightRight: mmOf(w.heightRight, wallRanges.height), depth: null, floorUnevenness: null, notes: w.notes.trim() || null,
  };
}

export function toObstacle(o: VisitObstacle, wall: Wall): Obstacle | null {
  const v = {} as Record<ObstacleField, number | null>;
  for (const f of ["x", "y", "width", "height", "depth"] as const) v[f] = mmOf(o[f], obstacleRanges[f]);
  if (obstacleFields[o.kind].some((f) => v[f] === null)) return null;
  const point = obstacleFields[o.kind] === small;
  return {
    id: o.id, wallId: wall.id, kind: o.kind,
    x: v.x ?? 0, y: v.y ?? 0,
    width: point ? 100 : v.width ?? wall.width,
    height: point ? 100 : v.height ?? wall.height,
    depth: v.depth, notes: null,
  };
}

/** Lo que ya se puede pasar a Modular Studio (paredes con ancho y alto). */
export function visitLayout(d: VisitData): Layout {
  const walls: Wall[] = [], obstacles: Obstacle[] = [];
  for (const s of wallSides) {
    const vw = d.walls.find((w) => w.side === s.value);
    const wall = vw && toWall(vw);
    if (!wall) continue;
    walls.push(wall);
    for (const o of vw.obstacles) {
      const ob = toObstacle(o, wall);
      if (ob) obstacles.push(ob);
    }
  }
  return { walls, obstacles, modules: [] };
}

export type Missing = { step: 1 | 2 | 3; text: string };

/** Lo que conviene completar antes de salir de donde el cliente. */
export function visitMissing(d: VisitData): Missing[] {
  const out: Missing[] = [];
  const add = (step: Missing["step"], text: string) => out.push({ step, text });
  if (!d.roomType) add(1, "Elegir qué quieren hacer");
  if (!d.audios.length && !wantFields.some((f) => d.wants[f.key].trim())) add(1, "Anotar o grabar lo que piden");
  if (!d.walls.length) add(2, "Elegir las paredes y medirlas");
  for (const s of wallSides) {
    const w = d.walls.find((x) => x.side === s.value);
    if (!w) continue;
    const name = s.label;
    const check = (raw: string, range: Range, what: string, optional = false) => {
      if (!raw.trim()) { if (!optional) add(2, `${name}: falta ${what}`); } else if (measureProblem(raw, range)) add(2, `${name}: revisar ${what}`);
    };
    check(w.width, wallRanges.width, "el ancho");
    check(w.height, wallRanges.height, "el alto");
    check(w.widthTop, wallRanges.width, "el ancho de arriba", true);
    check(w.widthBottom, wallRanges.width, "el ancho de abajo", true);
    check(w.heightRight, wallRanges.height, "el alto del lado derecho", true);
    if (!w.photos.length) add(2, `${name}: falta la foto`);
    if (!w.obstacles.length && !w.clear) add(2, `${name}: marcar qué hay en la pared, o que no hay nada`);
    const wall = toWall(w);
    w.obstacles.forEach((o) => {
      const same = w.obstacles.filter((x) => x.kind === o.kind);
      const label = same.length > 1 ? `${kindLabel(o.kind)} ${same.indexOf(o) + 1}` : kindLabel(o.kind);
      const bad = obstacleFields[o.kind].filter((f) => mmOf(o[f], obstacleRanges[f]) === null).map((f) => obstacleFieldLabels[f].toLowerCase());
      if (bad.length) add(2, `${name}, ${label}: falta ${bad.join(", ")}`);
      else if (wall) {
        const ob = toObstacle(o, wall)!;
        if (ob.x + ob.width > wall.width || ob.y + ob.height > wall.height) add(2, `${name}, ${label}: se sale de la pared, revisar medidas`);
      }
    });
  }
  if (d.walls.length && !d.generalPhotos.length) add(2, "Foto general del lugar");
  if (!d.styles.length && !d.favorites.length && !d.mixes.length) add(3, "Mostrar ideas y marcar lo que le gusta");
  return out;
}

const cmText = (raw: string) => raw.trim().replace(".", ",");

/** Resumen en texto. Para el cliente no lleva las notas internas ("Algo más"). */
export function visitSummary(d: VisitData, { forClient = false } = {}): string {
  const lines: string[] = [];
  if (d.roomType) lines.push(`Para: ${roomTypes.find((r) => r.value === d.roomType)!.label}`);
  const short: Record<WantKey, string> = { uses: "Uso", stores: "Qué guardar", mustHave: "No puede faltar", colors: "Colores", budget: "Presupuesto", deadline: "Para cuándo", notes: "Notas" };
  if (d.styles.length) lines.push(`Estilo: ${d.styles.join(", ")}`);
  for (const f of wantFields) {
    if (forClient && f.key === "notes") continue;
    const v = d.wants[f.key].trim();
    if (v) lines.push(`${short[f.key]}: ${v}`);
  }
  d.mixes.forEach((m, i) => lines.push(`Combinación${d.mixes.length > 1 ? ` ${i + 1}` : ""}: ${mixText(m)}`));
  if (d.extras.length) lines.push(`Le gustaría: ${d.extras.join(", ")}`);
  const liked = (ref: boolean) => d.favorites.filter((f) => isReference(f.slug) === ref).map((f) => f.title).join(", ");
  if (liked(false)) lines.push(`De nuestros trabajos le gustó: ${liked(false)}`);
  if (liked(true)) lines.push(`Ideas de referencia que le gustaron: ${liked(true)}`);
  const walls = wallSides.flatMap((s) => d.walls.filter((w) => w.side === s.value));
  if (walls.length) {
    lines.push("", "Medidas (cm):");
    for (const w of walls) {
      const things = w.obstacles.map((o) => {
        const dims = obstacleFields[o.kind].filter((f) => o[f].trim()).map((f) => `${obstacleFieldLabels[f].toLowerCase()} ${cmText(o[f])}`);
        return `${kindLabel(o.kind)}${dims.length ? ` (${dims.join(", ")})` : ""}`;
      });
      const extra = [
        w.widthTop.trim() && `ancho arriba ${cmText(w.widthTop)}`,
        w.widthBottom.trim() && `ancho abajo ${cmText(w.widthBottom)}`,
        w.heightRight.trim() && `alto a la derecha ${cmText(w.heightRight)}`,
      ].filter(Boolean);
      lines.push(`• ${sideLabel(w.side)}: ${cmText(w.width) || "?"} de ancho × ${cmText(w.height) || "?"} de alto${extra.length ? ` (${extra.join(", ")})` : ""}`);
      if (things.length) lines.push(`   ${things.join("; ")}`);
      if (w.notes.trim() && !forClient) lines.push(`   Nota: ${w.notes.trim()}`);
    }
  }
  return lines.join("\n").trim();
}
