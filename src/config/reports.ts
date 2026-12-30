import { options } from "./options";

/** Qué cuenta el equipo. Debe coincidir con field_reports.kind en la base de datos. */
export const reportKinds = options([
  { value: "terminado", label: "Terminé algo" },
  { value: "avance", label: "Avance" },
  { value: "compra", label: "Compré algo" },
  { value: "material", label: "Falta material" },
  { value: "problema", label: "Problema" },
  { value: "nota", label: "Otra cosa" },
] as const);
export type ReportKind = (typeof reportKinds.values)[number];

export const reportIcons: Record<ReportKind, string> = {
  terminado: "✅", avance: "🔨", compra: "🛒", material: "📦", problema: "⚠️", nota: "📝",
};

export const MAX_AUDIO_SECONDS = 180;
export const MAX_AUDIO_BYTES = 5_242_880;
