/**
 * Fechas y horas en la zona de Ecuador continental (UTC−5, sin horario de verano).
 * La base de datos guarda instantes (timestamptz); aquí se muestran y se leen
 * siempre en hora de Manta, sin importar dónde esté el servidor.
 */
export const TIME_ZONE = "America/Guayaquil";
const OFFSET = "-05:00";
const DAY_MS = 86_400_000;

const dateFmt = new Intl.DateTimeFormat("es-EC", { timeZone: TIME_ZONE, day: "numeric", month: "short", year: "numeric" });
const shortDateFmt = new Intl.DateTimeFormat("es-EC", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("es-EC", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false });
const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

/** "2026-12-10" de un instante, en hora de Ecuador. */
export function isoDateInEcuador(d: Date | string): string {
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Hoy en Ecuador, como "AAAA-MM-DD". */
export function todayInEcuador(now: Date = new Date()): string {
  return isoDateInEcuador(now);
}

/** Valor para <input type="datetime-local"> en hora de Ecuador. */
export function toDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const hour = p.hour === "24" ? "00" : p.hour;
  return `${p.year}-${p.month}-${p.day}T${hour}:${p.minute}`;
}

/** Lee "AAAA-MM-DDTHH:mm" (hora de Ecuador) y devuelve ISO con zona. Null si es inválido. */
export function fromDateTimeInput(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(value.trim());
  if (!m) return null;
  const iso = `${m[1]}T${m[2]}:00${OFFSET}`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

/** Valida "AAAA-MM-DD". */
export function parseDateInput(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return Number.isNaN(Date.parse(`${v}T00:00:00${OFFSET}`)) ? null : v;
}

/** Inicio del día (00:00 en Ecuador) de una fecha "AAAA-MM-DD", como Date. */
export function startOfEcuadorDay(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00${OFFSET}`);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(startOfEcuadorDay(isoDate).getTime() + days * DAY_MS);
  return isoDateInEcuador(d);
}

/** Lunes de la semana de una fecha "AAAA-MM-DD". */
export function mondayOf(isoDate: string): string {
  const d = startOfEcuadorDay(isoDate);
  // getUTCDay del mediodía de Ecuador evita errores de borde
  const weekday = new Date(d.getTime() + 12 * 3_600_000).getUTCDay(); // 0 = domingo
  return addDays(isoDate, weekday === 0 ? -6 : 1 - weekday);
}

/** Días entre dos fechas "AAAA-MM-DD" (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((startOfEcuadorDay(b).getTime() - startOfEcuadorDay(a).getTime()) / DAY_MS);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00${OFFSET}`) : new Date(value);
  return dateFmt.format(d);
}

export function formatShortDate(value: string | Date): string {
  const d = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00${OFFSET}`) : new Date(value);
  return shortDateFmt.format(d);
}

export function formatTime(value: string): string {
  return timeFmt.format(new Date(value));
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return `${formatDate(value)}, ${formatTime(value)}`;
}

export function formatRange(start: string, end: string): string {
  const sameDay = isoDateInEcuador(start) === isoDateInEcuador(end);
  return sameDay
    ? `${formatShortDate(start)} · ${formatTime(start)}–${formatTime(end)}`
    : `${formatShortDate(start)} ${formatTime(start)} → ${formatShortDate(end)} ${formatTime(end)}`;
}

/** Hora actual (ms). En el servidor se llama después de leer la sesión, así que es por solicitud. */
export function nowMs(): number {
  return Date.now();
}
