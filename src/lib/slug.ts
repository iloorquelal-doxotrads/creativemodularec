/** "Cocina en L — Manta" → "cocina-en-l-manta" (para direcciones del sitio). */
export function slugify(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 70).replace(/^-+|-+$/g, "") || "trabajo";
}
