import { es } from "./es";

export type MessageKey = keyof typeof es;
export type Locale = "es";

export const defaultLocale: Locale = "es";

const dictionaries: Record<Locale, Record<MessageKey, string>> = { es };

/** Devuelve el texto traducido. Preparado para sumar "en" sin reescribir componentes. */
export function t(key: MessageKey, locale: Locale = defaultLocale): string {
  return dictionaries[locale][key];
}
