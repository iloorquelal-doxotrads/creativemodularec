/**
 * Utilidades para leer formularios y traducir errores de la base de datos
 * a mensajes claros en español.
 */

export type FormState = {
  ok?: boolean;
  error?: string;
  message?: string;
  /** Avisos que no impiden guardar (por ejemplo, choques de horario). */
  warnings?: string[];
};

export const initialFormState: FormState = {};

export function text(form: FormData, name: string, max = 5000): string | null {
  const v = form.get(name);
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (!t) return null;
  return t.slice(0, max);
}

export function requiredText(form: FormData, name: string, label: string, max = 5000): string {
  const v = text(form, name, max);
  if (!v) throw new FormError(`Falta completar: ${label}.`);
  return v;
}

export function oneOf<T extends string>(form: FormData, name: string, allowed: readonly T[], fallback?: T): T {
  const v = form.get(name);
  if (typeof v === "string" && (allowed as readonly string[]).includes(v)) return v as T;
  if (fallback !== undefined) return fallback;
  throw new FormError("Hay una opción no válida en el formulario.");
}

export function numberOrNull(form: FormData, name: string, label: string, { min = 0, max = 1e9 } = {}): number | null {
  const raw = text(form, name, 50);
  if (raw === null) return null;
  const n = Number(raw.replace(",", "."));
  if (!Number.isFinite(n) || n < min || n > max) throw new FormError(`${label}: número no válido.`);
  return n;
}

export function uuidOrNull(form: FormData, name: string): string | null {
  const v = text(form, name, 64);
  if (!v) return null;
  if (!/^[0-9a-f-]{36}$/i.test(v)) throw new FormError("Referencia no válida.");
  return v;
}

export function uuids(form: FormData, name: string): string[] {
  return [...new Set(form.getAll(name).filter((v): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v)))];
}

export function isUuid(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/** Error de validación con mensaje para mostrar a la persona. */
export class FormError extends Error {}

type DbError = { code?: string; message?: string; details?: string | null } | null | undefined;

const constraintMessages: Record<string, string> = {
  clients_whatsapp_unique: "Ya existe un cliente con ese número de WhatsApp. Búscalo en la lista de clientes.",
  clients_email_unique: "Ya existe un cliente con ese correo. Búscalo en la lista de clientes.",
  clients_contact_required: "Escribe al menos un medio de contacto: teléfono, WhatsApp o correo.",
  clients_email_check: "El correo no parece válido.",
  leads_next_action_required: "Todo prospecto activo necesita una próxima acción con fecha.",
  leads_lost_reason_required: "Escribe el motivo por el que se perdió.",
  projects_dates_order: "La entrega planificada no puede ser antes del inicio.",
  projects_confirmed_needs_date: "Para confirmar la fecha al cliente primero pon la fecha de entrega.",
  projects_lead_id_key: "Este prospecto ya tiene un proyecto.",
  tasks_schedule_pair: "Pon el inicio y el fin, o deja los dos vacíos.",
  tasks_schedule_order: "El fin debe ser después del inicio.",
  tasks_blocked_reason: "Escribe por qué está bloqueada.",
  calendar_events_order: "El fin debe ser después del inicio.",
  task_dependencies_not_self: "Una tarea no puede depender de sí misma.",
};

/** Traduce un error de Supabase/PostgreSQL a un mensaje entendible. */
export function dbErrorMessage(error: DbError): string {
  if (!error) return "Ocurrió un error inesperado.";
  const msg = error.message ?? "";
  for (const [name, text] of Object.entries(constraintMessages)) {
    if (msg.includes(name)) return text;
  }
  switch (error.code) {
    case "23505":
      return "Ese registro ya existe.";
    case "23514":
    case "P0001":
      // Nuestros mensajes de la base de datos ya están en español.
      return msg || "Algún dato no cumple las reglas.";
    case "42501":
      return /[áéíóúñ]/i.test(msg) || msg.startsWith("Solo") ? msg : "No tienes permiso para hacer esto.";
    case "23503":
      return "Este registro está relacionado con otro que no existe o no se puede quitar.";
    case "PGRST116":
      return "No se encontró el registro o no tienes acceso.";
    default:
      return "No se pudo guardar. Revisa los datos e inténtalo otra vez.";
  }
}

/** Convierte cualquier error en un FormState para mostrarlo en el formulario. */
export function toFormState(e: unknown): FormState {
  if (e instanceof FormError) return { error: e.message };
  // redirect() y notFound() de Next.js se propagan
  throw e;
}
