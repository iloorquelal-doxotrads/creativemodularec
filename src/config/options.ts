/** Lista de opciones con su texto en español, en orden. */
export type Option<T extends string> = { value: T; label: string };

export function options<const T extends string>(list: readonly Option<T>[]) {
  const labels = Object.fromEntries(list.map((o) => [o.value, o.label])) as Record<T, string>;
  const values = list.map((o) => o.value) as T[];
  return {
    list,
    values,
    label: (v: string | null | undefined) => (v && v in labels ? labels[v as T] : (v ?? "")),
    is: (v: unknown): v is T => typeof v === "string" && (values as string[]).includes(v),
  };
}
