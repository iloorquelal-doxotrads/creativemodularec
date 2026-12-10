/**
 * Valores del negocio que guarda la base de datos, con su texto en español
 * y su orden. Deben coincidir con los "check" de la migración
 * 20261210024528_nucleo_creativeos.sql (una prueba lo verifica).
 */

type Option<T extends string> = { value: T; label: string };

function options<const T extends string>(list: readonly Option<T>[]) {
  const labels = Object.fromEntries(list.map((o) => [o.value, o.label])) as Record<T, string>;
  const values = list.map((o) => o.value) as T[];
  return {
    list,
    values,
    label: (v: string | null | undefined) => (v && v in labels ? labels[v as T] : (v ?? "")),
    is: (v: unknown): v is T => typeof v === "string" && (values as string[]).includes(v),
  };
}

export type Role = "owner" | "kitim" | "luisao";

export const roles = options([
  { value: "owner", label: "Dueña" },
  { value: "kitim", label: "Kitim (co-dueño)" },
  { value: "luisao", label: "Luisao" },
] as const);

export const clientCategories = options([
  { value: "residencial", label: "Residencial" },
  { value: "comercial", label: "Comercial" },
  { value: "arquitecto", label: "Arquitecto" },
  { value: "disenador_interiores", label: "Diseñador de interiores" },
  { value: "constructora", label: "Constructora" },
  { value: "inmobiliaria", label: "Inmobiliaria" },
  { value: "inversionista", label: "Inversionista" },
  { value: "otro", label: "Otro" },
] as const);

export const leadSources = options([
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "google", label: "Google" },
  { value: "sitio_web", label: "Sitio web" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "referido", label: "Referido" },
  { value: "arquitecto", label: "Arquitecto" },
  { value: "otro", label: "Otro" },
] as const);

export const leadStages = options([
  { value: "nuevo", label: "Nuevo" },
  { value: "contactado", label: "Contactado" },
  { value: "cita_medicion", label: "Cita de medición" },
  { value: "diseno", label: "Diseño en proceso" },
  { value: "preparando_cotizacion", label: "Preparando cotización" },
  { value: "cotizacion_enviada", label: "Cotización enviada" },
  { value: "negociacion", label: "Negociación" },
  { value: "ganado", label: "Ganado" },
  { value: "perdido", label: "Perdido" },
] as const);
export const closedLeadStages = ["ganado", "perdido"] as const;

export const leadActivityKinds = options([
  { value: "nota", label: "Nota" },
  { value: "llamada", label: "Llamada" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "visita", label: "Visita" },
  { value: "correo", label: "Correo" },
  { value: "reunion", label: "Reunión" },
  { value: "etapa", label: "Cambio de etapa" },
  { value: "sistema", label: "Sistema" },
] as const);

export const projectStatuses = options([
  { value: "prospecto", label: "Prospecto" },
  { value: "diseno", label: "Diseño" },
  { value: "cotizacion", label: "Cotización" },
  { value: "esperando_aprobacion", label: "Esperando aprobación" },
  { value: "esperando_anticipo", label: "Esperando anticipo" },
  { value: "planificacion", label: "Planificación" },
  { value: "compras", label: "Compras" },
  { value: "listo_produccion", label: "Listo para producción" },
  { value: "fabricacion", label: "Fabricación" },
  { value: "armado", label: "Armado" },
  { value: "control_calidad", label: "Control de calidad" },
  { value: "listo_transporte", label: "Listo para transporte" },
  { value: "instalacion", label: "Instalación" },
  { value: "entregado", label: "Entregado" },
  { value: "posventa", label: "Posventa" },
  { value: "cerrado", label: "Cerrado" },
  { value: "cancelado", label: "Cancelado" },
] as const);

/** Proyectos que ya no están en curso (no cuentan como activos ni atrasados). */
export const finishedProjectStatuses: readonly string[] = ["entregado", "posventa", "cerrado", "cancelado"];
/** Antes de confirmar la venta. */
export const preSaleProjectStatuses: readonly string[] = [
  "prospecto", "diseno", "cotizacion", "esperando_aprobacion", "esperando_anticipo",
];

export const priorities = options([
  { value: "baja", label: "Baja" },
  { value: "media", label: "Media" },
  { value: "alta", label: "Alta" },
  { value: "urgente", label: "Urgente" },
] as const);

export const projectWorkflows = options([
  { value: "estandar", label: "Estándar (fabricación y armado en taller)" },
  { value: "fabricacion_externa", label: "Fabricación externa" },
  { value: "armado_en_sitio", label: "Armado en el sitio del cliente" },
] as const);

export const taskStatuses = options([
  { value: "pendiente", label: "Pendiente" },
  { value: "lista", label: "Lista para empezar" },
  { value: "en_progreso", label: "En progreso" },
  { value: "bloqueada", label: "Bloqueada" },
  { value: "en_revision", label: "En revisión" },
  { value: "completada", label: "Completada" },
  { value: "cancelada", label: "Cancelada" },
] as const);
export const openTaskStatuses: readonly string[] = ["pendiente", "lista", "en_progreso", "bloqueada", "en_revision"];
/** Estados que Kitim y Luisao pueden elegir (cancelar es solo de la dueña). */
export const teamTaskStatuses = taskStatuses.list.filter((s) => s.value !== "cancelada");

export const taskKinds = options([
  { value: "general", label: "General" },
  { value: "medicion", label: "Medición" },
  { value: "diseno", label: "Diseño" },
  { value: "compra", label: "Compra de materiales" },
  { value: "fabricacion", label: "Corte y fabricación" },
  { value: "armado", label: "Armado" },
  { value: "control_calidad", label: "Control de calidad" },
  { value: "transporte", label: "Transporte" },
  { value: "instalacion", label: "Instalación" },
  { value: "entrega_proveedor", label: "Entrega de proveedor" },
  { value: "cita_cliente", label: "Cita con cliente" },
  { value: "mantenimiento", label: "Mantenimiento" },
  { value: "posventa", label: "Posventa" },
] as const);

export const taskRecurrences = options([
  { value: "ninguna", label: "No se repite" },
  { value: "semanal", label: "Cada semana" },
  { value: "mensual", label: "Cada mes" },
] as const);

export const taskCommentKinds = options([
  { value: "comentario", label: "Comentario" },
  { value: "avance", label: "Avance" },
  { value: "problema", label: "Problema" },
  { value: "material_necesario", label: "Material necesario" },
] as const);

export const eventKinds = options([
  { value: "cita_cliente", label: "Cita con cliente" },
  { value: "medicion", label: "Medición" },
  { value: "entrega_proveedor", label: "Entrega de proveedor" },
  { value: "compra", label: "Compra" },
  { value: "transporte", label: "Transporte" },
  { value: "instalacion", label: "Instalación" },
  { value: "plazo_entrega", label: "Plazo de entrega" },
  { value: "otro", label: "Otro" },
] as const);

/** Código visible de cliente, prospecto y tarea. */
export const displayCode = {
  client: (n: number) => `CL-${String(n).padStart(4, "0")}`,
  lead: (n: number) => `P-${String(n).padStart(4, "0")}`,
  task: (n: number) => `T-${String(n).padStart(4, "0")}`,
};
