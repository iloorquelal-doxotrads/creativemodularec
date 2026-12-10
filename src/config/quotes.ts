/**
 * Valores de cotizaciones y materiales. Deben coincidir con los "check" de la
 * migración 20261210080000_cotizaciones.sql (una prueba lo verifica).
 */
import { options } from "./options";

export const quoteStatuses = options([
  { value: "borrador", label: "Borrador" },
  { value: "enviada", label: "Enviada al cliente" },
  { value: "aprobada", label: "Aprobada" },
  { value: "rechazada", label: "No aceptada" },
  { value: "anulada", label: "Anulada" },
] as const);

export const versionStatuses = options([
  { value: "borrador", label: "Borrador" },
  { value: "enviada", label: "Enviada" },
  { value: "aprobada", label: "Aprobada" },
  { value: "rechazada", label: "No aceptada" },
  { value: "reemplazada", label: "Reemplazada" },
] as const);

/** Tipos de costo (sección 14). El desperdicio se aplica a "material" y "canto". */
export const costKinds = options([
  { value: "material", label: "Material (tablero, madera, vidrio, metal)" },
  { value: "canto", label: "Canto" },
  { value: "herraje", label: "Herrajes (bisagras, correderas, jaladeras, tornillos)" },
  { value: "corte", label: "Corte y maquinado" },
  { value: "mano_obra", label: "Mano de obra" },
  { value: "servicio_externo", label: "Servicio externo" },
  { value: "transporte", label: "Transporte" },
  { value: "instalacion", label: "Instalación" },
  { value: "otro", label: "Otro" },
] as const);
export const wasteKinds: readonly string[] = ["material", "canto"];

export const materialCategories = options([
  { value: "tablero", label: "Tablero / melamina" },
  { value: "mdf", label: "MDF" },
  { value: "triplex", label: "Triplex / plywood" },
  { value: "madera", label: "Madera natural" },
  { value: "vidrio", label: "Vidrio / espejo" },
  { value: "metal", label: "Metal" },
  { value: "canto", label: "Canto" },
  { value: "herraje", label: "Herraje" },
  { value: "tornilleria", label: "Tornillería" },
  { value: "iluminacion", label: "Iluminación (LED)" },
  { value: "electrico", label: "Eléctrico" },
  { value: "acabado", label: "Pintura y acabados" },
  { value: "otro", label: "Otro" },
] as const);

export const materialUnits = options([
  { value: "plancha", label: "plancha" },
  { value: "metro", label: "metro" },
  { value: "metro_cuadrado", label: "m²" },
  { value: "unidad", label: "unidad" },
  { value: "par", label: "par" },
  { value: "juego", label: "juego" },
  { value: "caja", label: "caja" },
  { value: "rollo", label: "rollo" },
  { value: "litro", label: "litro" },
  { value: "galon", label: "galón" },
  { value: "kilo", label: "kilo" },
] as const);

/** Qué tipo de costo corresponde a cada categoría de material. */
export function costKindForCategory(category: string): string {
  if (category === "canto") return "canto";
  if (["herraje", "tornilleria", "iluminacion", "electrico"].includes(category)) return "herraje";
  return "material";
}

/** Categoría de margen que se usa cuando la del servicio no tiene uno propio. */
export const GENERAL_MARGIN = "General";

export const quoteCode = (n: number) => `N.º ${n}`;
