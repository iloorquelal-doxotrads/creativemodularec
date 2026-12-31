import type { Layout, SpaceStyle } from "@/lib/studio/types";

/**
 * Copia de respaldo del diseño en el teléfono o la computadora.
 * Se escribe con cada cambio y se borra cuando el sistema confirma que guardó.
 * Si algo falla (error, sin internet, se cerró la página), al volver a abrir
 * el diseño se ofrece recuperarla.
 */
export type Backup = { at: string; name: string; notes: string | null; layout: Layout; style: SpaceStyle };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const key = (spaceId: string) => `modular-studio:respaldo:${spaceId}`;

/** Devuelve false si el navegador no pudo guardar la copia. */
export function writeBackup(store: Store, spaceId: string, b: Omit<Backup, "at">, now = new Date()): boolean {
  const data: Backup = { at: now.toISOString(), ...b };
  try {
    store.setItem(key(spaceId), JSON.stringify(data));
    return true;
  } catch {
    try {
      // Sin espacio: el logo ya está en el sistema, lo importante son los muebles
      store.setItem(key(spaceId), JSON.stringify({ ...data, style: { ...data.style, logo: undefined } }));
      return true;
    } catch {
      return false;
    }
  }
}

export function readBackup(store: Store, spaceId: string): Backup | null {
  try {
    const b = JSON.parse(store.getItem(key(spaceId)) ?? "null") as Partial<Backup> | null;
    const l = b?.layout;
    if (!b || typeof b.at !== "string" || typeof b.name !== "string" || !b.style || !l) return null;
    if (![l.walls, l.obstacles, l.modules].every(Array.isArray) || !l.walls.length) return null;
    return b as Backup;
  } catch {
    return null;
  }
}

export function clearBackup(store: Store, spaceId: string): void {
  try { store.removeItem(key(spaceId)); } catch { /* sin almacenamiento */ }
}
