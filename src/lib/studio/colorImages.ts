import type { ColorImage } from "./types";

/**
 * Colores con foto. En los muebles y paredes solo se guarda un color #RRGGBB;
 * si ese color pertenece a una foto, se dibuja la foto con su tamaño real.
 */

/** Medida de la plancha que compra el taller (7 × 8 pies). */
export const SHEET_W_MM = 2140;
export const COLOR_IMAGE_MAX_CHARS = 700_000;

/** Acabados del local que ya vienen en el sistema. */
export const builtInImages: readonly ColorImage[] = [
  { color: "#986d5b", name: "Ladrillo visto", url: "/texturas/ladrillo-visto.jpg", width: 1000, height: 1000, use: "local" },
  { color: "#e0e0de", name: "Porcelanato mármol", url: "/texturas/piso-marmol.jpg", width: 1200, height: 1200, use: "local" },
  { color: "#1e1e1f", name: "Techo negro con vigas", url: "/texturas/techo-vigas.jpg", width: 1000, height: 1000, use: "local" },
];

export function findImage(images: readonly ColorImage[] | undefined, color: string | null | undefined): ColorImage | undefined {
  if (!color) return undefined;
  const c = color.toLowerCase();
  return images?.find((i) => i.color === c) ?? builtInImages.find((i) => i.color === c);
}

/** Color parecido que todavía no usa nadie (cambia apenas un punto, no se nota). */
export function freeColor(color: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((c) => c.toLowerCase()));
  const base = parseInt(color.slice(1), 16);
  const rgb = [base >> 16, (base >> 8) & 255, base & 255];
  for (let i = 0; i < 4096; i++) {
    // Prueba combinaciones cercanas: 0, +1, −1, +2, −2…
    const step = (n: number) => (n % 2 ? (n + 1) / 2 : -n / 2);
    const d = [step(i % 16), step((i >> 4) % 16), step((i >> 8) % 16)];
    const c = `#${rgb.map((v, k) => Math.min(255, Math.max(0, v + d[k])).toString(16).padStart(2, "0")).join("")}`;
    if (!used.has(c)) return c;
  }
  return color;
}

/** Colores rápidos del selector. */
export const basePalette = ["#ffffff", "#f5f5f4", "#d6d3d1", "#a8a29e", "#57534e", "#1f2937", "#000000", "#c8a27a", "#8b5a2b", "#0f766e", "#006ebd", "#033d90", "#be123c", "#f59e0b"];
