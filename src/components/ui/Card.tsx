import Link from "next/link";
import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)] sm:p-5 ${className}`}>
      {children}
    </section>
  );
}

export function CardTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-base font-bold sm:text-lg">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-5 sm:mb-6">
      {back ? (
        <Link href={back.href} className="mb-2 inline-block text-sm text-brand-blue hover:underline">
          ← {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-ink-muted">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

const tones = {
  neutral: "bg-slate-100 text-slate-700",
  blue: "bg-blue-100 text-brand-deep",
  cyan: "bg-cyan-50 text-cyan-800",
  green: "bg-emerald-50 text-success",
  amber: "bg-amber-50 text-warning",
  red: "bg-red-50 text-danger",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Stat({ label, value, tone = "neutral", href, hint }: { label: string; value: number | string; tone?: Tone; href?: string; hint?: string }) {
  const body = (
    <div className={`h-full rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)] ${href ? "transition-colors hover:border-brand-blue" : ""}`}>
      <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</p>
      <p className={`mt-1 font-heading text-3xl font-bold ${tone === "red" ? "text-danger" : tone === "amber" ? "text-warning" : "text-brand-deep"}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

export function PageLoading() {
  return (
    <div className="animate-pulse space-y-4" aria-label="Cargando">
      <div className="h-8 w-48 rounded bg-blue-100" />
      <div className="h-24 rounded-[var(--radius-card)] bg-white" />
      <div className="h-24 rounded-[var(--radius-card)] bg-white" />
    </div>
  );
}
