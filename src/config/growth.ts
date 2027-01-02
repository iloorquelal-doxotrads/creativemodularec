/**
 * Valores de posventa y marketing. Deben coincidir con los "check" de la
 * migración 20261230300000_posventa_marketing.sql (una prueba lo verifica).
 */
import { options } from "./options";
import { site } from "./site";
import type { Tone } from "@/components/ui/Card";

export const caseKinds = options([
  { value: "garantia", label: "Garantía" },
  { value: "reclamo", label: "Reclamo" },
  { value: "ajuste", label: "Ajuste o arreglo" },
  { value: "mantenimiento", label: "Mantenimiento" },
  { value: "consulta", label: "Consulta" },
] as const);

export const caseStatuses = options([
  { value: "abierto", label: "Abierto" },
  { value: "en_proceso", label: "En proceso" },
  { value: "resuelto", label: "Resuelto" },
  { value: "cerrado", label: "Cerrado" },
] as const);

export const caseStatusTone: Record<string, Tone> = {
  abierto: "red", en_proceso: "amber", resuelto: "green", cerrado: "neutral",
};

export const followupKinds = options([
  { value: "llamada", label: "Llamada" },
  { value: "resena", label: "Pedir reseña" },
  { value: "mantenimiento", label: "Mantenimiento" },
  { value: "otro", label: "Otro" },
] as const);

/** Mensaje para pedir la reseña por WhatsApp. Se pide a TODOS los clientes y nunca a cambio de un regalo (regla de Google). */
export const reviewRequestText = [
  `¡Hola! Te escribimos de ${site.name}. Esperamos que estés disfrutando tu mueble.`,
  `¿Nos ayudas con una reseña en Google? Toma un minuto y nos ayuda muchísimo: ${site.googleReview}`,
  "Si puedes, cuenta qué te hicimos y cómo quedó, y agrega una foto. ¡Gracias por confiar en nosotros!",
].join("\n\n");

export const postChannels = options([
  { value: "instagram_feed", label: "Instagram (publicación)" },
  { value: "instagram_historia", label: "Instagram (historia)" },
  { value: "instagram_reel", label: "Instagram (reel)" },
  { value: "facebook", label: "Facebook" },
  { value: "tiktok", label: "TikTok" },
  { value: "whatsapp_estado", label: "Estado de WhatsApp" },
  { value: "otro", label: "Otro" },
] as const);

/** Dibujo de cada formato en el calendario. */
export const postChannelIcon: Record<string, string> = {
  instagram_feed: "🖼️", instagram_historia: "⭕", instagram_reel: "🎬", facebook: "📘", tiktok: "🎵", whatsapp_estado: "💬", otro: "📌",
};

export const postStatuses = options([
  { value: "idea", label: "Idea" },
  { value: "preparando", label: "Preparando" },
  { value: "programada", label: "Lista / programada" },
  { value: "publicada", label: "Publicada" },
  { value: "descartada", label: "Descartada" },
] as const);

export const postStatusTone: Record<string, Tone> = {
  idea: "neutral", preparando: "amber", programada: "blue", publicada: "green", descartada: "neutral",
};

