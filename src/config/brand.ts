/**
 * Datos de marca y colores para usar desde código (PDF, correos, gráficos).
 * Deben coincidir con src/styles/tokens.css. Hay una prueba que lo verifica.
 */
export const brandColors = {
  blue: "#006EBD",
  deep: "#033D90",
  cyan: "#00C1FC",
  white: "#FFFFFF",
} as const;

/** Valores iniciales del documento maestro, antes de medirlos en el logo. */
export const blueprintReferenceColors = {
  blue: "#0068B8",
  deep: "#003890",
  cyan: "#00C0F8",
} as const;

export const brandLogos = {
  full: "/brand/logo.svg",
  symbol: "/brand/logo-simbolo.svg",
  png: "/brand/logo.png",
} as const;
