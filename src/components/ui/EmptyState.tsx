type EmptyStateProps = {
  title: string;
  body: string;
};

/** Estado vacío estándar: se usa cuando no hay registros reales que mostrar. */
export function EmptyState({ title, body }: EmptyStateProps) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-line bg-surface-muted px-6 py-10 text-center">
      <p className="font-heading text-lg font-semibold text-brand-deep">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{body}</p>
    </div>
  );
}
