/**
 * Barras horizontales de una sola serie (cantidad por categoría).
 * Un solo color (azul de marca), valores en texto, sin leyenda.
 * Cada fila muestra su valor al pasar el mouse y la tabla equivalente
 * es la propia lista (etiqueta + número), legible sin color.
 */
export function BarList({ title, rows, emptyText }: { title: string; rows: { label: string; value: number; href?: string }[]; emptyText: string }) {
  const visible = rows.filter((r) => r.value > 0);
  const max = Math.max(1, ...visible.map((r) => r.value));
  return (
    <figure>
      <figcaption className="mb-3 font-heading text-base font-bold text-brand-deep sm:text-lg">{title}</figcaption>
      {visible.length ? (
        <ul className="space-y-2">
          {visible.map((r) => (
            <li key={r.label} title={`${r.label}: ${r.value}`} className="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-2 text-sm">
              <span className="truncate text-ink-muted">{r.label}</span>
              <span className="h-3 rounded-r bg-blue-50">
                <span className="block h-3 rounded-r-[4px] bg-brand-blue" style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <span className="text-right font-semibold tabular-nums text-ink">{r.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">{emptyText}</p>
      )}
    </figure>
  );
}
