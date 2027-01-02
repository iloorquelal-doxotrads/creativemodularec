import { roomTypes, type RoomType } from "@/lib/studio/types";

/**
 * Fotos que Ivanna y Kitim agregan desde el celular para mostrar en las visitas
 * (pedido de Ivanna, 1 ene 2027: "lo que tenemos en Instagram"). Van en la carpeta
 * privada "fotos"; todo lo que se sabe de cada una va en el nombre del archivo:
 *   muestrario/<tipo>_<espacio>_<id>_<nombre en base64url>.jpg
 */
export const OWN_FOLDER = "muestrario";
export const MAX_OWN_PHOTOS = 300;
export const OWN_TITLE_MAX = 60;
export type OwnKind = "trabajo" | "idea";
export type OwnPhoto = { path: string; slug: string; kind: OwnKind; room: RoomType; title: string };

const encode = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
function decode(s: string): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

export function ownPhotoPath(kind: OwnKind, room: RoomType, id: string, title: string): string {
  return `${OWN_FOLDER}/${kind}_${room}_${id}_${encode([...title.trim()].slice(0, OWN_TITLE_MAX).join(""))}.jpg`;
}

/** Lee el nombre de un archivo; null si no es una foto del muestrario. */
export function readOwnPhoto(file: string): OwnPhoto | null {
  const m = /^(trabajo|idea)_([a-z]+)_([0-9a-f-]{36})_([\w-]+)\.jpg$/.exec(file);
  const title = m ? decode(m[4]) : null;
  if (!m || !title || !roomTypes.some((r) => r.value === m[2])) return null;
  const kind = m[1] as OwnKind;
  // "ref-": igual que las demás fotos de referencia, nunca se cuenta como trabajo nuestro.
  return { path: `${OWN_FOLDER}/${file}`, slug: `${kind === "idea" ? "ref" : "foto"}-${m[3]}`, kind, room: m[2] as RoomType, title };
}

/** Nombres para un grupo de fotos: "Cocina blanca" o, si son varias o no hay nombre, con número. */
export function ownTitles(name: string, room: RoomType, count: number, existing: readonly Pick<OwnPhoto, "title">[]): string[] {
  const typed = name.trim().slice(0, OWN_TITLE_MAX - 5);
  const base = typed || (roomTypes.find((r) => r.value === room)?.label ?? "Foto");
  const used = new Set(existing.map((p) => p.title));
  if (typed && count === 1 && !used.has(typed)) return [typed];
  const out: string[] = [];
  for (let n = 1; out.length < count; n++) if (!used.has(`${base} ${n}`)) out.push(`${base} ${n}`);
  return out;
}
