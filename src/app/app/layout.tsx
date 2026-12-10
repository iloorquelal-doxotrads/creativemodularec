import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { t } from "@/i18n";
import { MobileNav } from "./MobileNav";
import { NavLinks } from "./NavLinks";

export const metadata: Metadata = {
  title: { default: "CreativeOS", template: "%s | CreativeOS" },
  // La aplicación privada nunca debe aparecer en buscadores.
  robots: { index: false, follow: false },
};

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-screen flex-1 bg-surface-muted">
      {/* Barra lateral (computadora) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-brand-deep px-4 py-6 lg:flex">
        <Link href="/app" className="mb-6 flex items-center gap-3 px-2">
          <span className="rounded-lg bg-white p-1"><Logo variant="symbol" height={30} /></span>
          <span className="font-heading text-lg font-bold text-white">{t("app.title")}</span>
        </Link>
        <nav className="flex-1 overflow-y-auto" aria-label="CreativeOS">
          <NavLinks />
        </nav>
        <Link href="/" className="mt-4 px-3 text-xs text-blue-200 hover:text-white">
          {t("app.backToSite")}
        </Link>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior (teléfono) */}
        <header className="relative flex items-center justify-between bg-brand-deep px-4 py-3 lg:hidden">
          <Link href="/app" className="flex items-center gap-2">
            <span className="rounded-md bg-white p-0.5"><Logo variant="symbol" height={26} /></span>
            <span className="font-heading font-bold text-white">{t("app.title")}</span>
          </Link>
          <MobileNav />
        </header>

        <div className="border-b border-blue-100 bg-blue-50 px-4 py-2 text-xs text-brand-deep sm:text-sm">
          {t("app.phaseBanner")}
        </div>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
