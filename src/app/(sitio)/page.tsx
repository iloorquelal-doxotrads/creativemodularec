import { Logo } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { serviceCategories } from "@/config/services";
import { site } from "@/config/site";
import { t } from "@/i18n";

/**
 * Portada provisional del sitio público (Fase 0).
 * El sitio completo (portafolio, cotizador, reseñas) se construye en la Fase 4.
 */
export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="relative overflow-hidden bg-brand-deep text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgb(0_193_252/0.25),transparent_55%)]"
        />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-10 px-6 py-20 md:flex-row md:py-28">
          <div className="flex-1 text-center md:text-left">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-cyan">
              {site.name}
            </p>
            <h1 className="mt-4 text-4xl font-extrabold uppercase leading-tight text-white md:text-6xl">
              {t("site.heroTitle")}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-blue-100">{t("site.heroSubtitle")}</p>
            <p className="mt-3 font-heading text-base italic text-blue-200">{site.slogan}</p>
          </div>
          <div className="shrink-0 rounded-3xl bg-white p-8 shadow-2xl ring-1 ring-white/10">
            <Logo height={260} priority />
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 py-16">
        <div className="rounded-[var(--radius-card)] border border-blue-100 bg-blue-50 p-6 text-brand-deep">
          {t("site.underConstruction")}
        </div>

        <h2 className="mt-14 text-2xl font-bold">{t("site.services")}</h2>
        <p className="mt-2 text-sm text-ink-muted">{t("site.servicesNote")}</p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {serviceCategories.map((service) => (
            <li
              key={service}
              className="rounded-[var(--radius-control)] border border-line bg-white px-4 py-3 text-sm font-medium shadow-[var(--shadow-card)]"
            >
              {service}
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-auto border-t border-line bg-surface-muted">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-ink-muted sm:flex-row">
          <div className="flex items-center gap-3">
            <Logo variant="symbol" height={32} />
            <span>
              © {site.name} · {t("site.location")}
            </span>
          </div>
          <ButtonLink href="/app" variant="ghost">
            CreativeOS
          </ButtonLink>
        </div>
      </footer>
    </main>
  );
}
