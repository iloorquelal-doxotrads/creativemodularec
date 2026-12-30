import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { t } from "@/i18n";
import { MobileMenu, SideNav, UserBar } from "./UserArea";

export const metadata: Metadata = {
  title: { default: "CreativeOS", template: "%s | CreativeOS" },
  // Para instalar CreativeOS como app en el teléfono (necesario para los avisos en iPhone).
  manifest: "/creativeos.webmanifest",
  appleWebApp: { capable: true, title: "CreativeOS" },
  icons: { apple: "/app-icon-180.png" },
  // La aplicación privada nunca debe aparecer en buscadores.
  robots: { index: false, follow: false },
};

function NavSkeleton() {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-8 animate-pulse rounded-lg bg-white/10" />
      ))}
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-screen flex-1 bg-surface-muted print:bg-white">
      {/* Barra lateral (computadora) */}
      <aside className="sticky top-0 hidden h-screen print:!hidden w-64 shrink-0 flex-col bg-brand-deep px-4 py-6 lg:flex">
        <Link href="/app" className="mb-6 flex items-center gap-3 px-2">
          <span className="rounded-lg bg-white p-1"><Logo variant="symbol" height={30} /></span>
          <span className="font-heading text-lg font-bold text-white">{t("app.title")}</span>
        </Link>
        <nav className="flex-1 overflow-y-auto" aria-label="CreativeOS">
          <Suspense fallback={<NavSkeleton />}>
            <SideNav />
          </Suspense>
        </nav>
        <Link href="/" className="mt-4 px-3 text-xs text-blue-200 hover:text-white">
          {t("app.backToSite")}
        </Link>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior (teléfono) */}
        <header className="sticky top-0 z-20 flex print:hidden items-center justify-between gap-2 bg-brand-deep px-4 py-2.5 lg:hidden">
          <Link href="/app" className="flex items-center gap-2">
            <span className="rounded-md bg-white p-0.5"><Logo variant="symbol" height={26} /></span>
            <span className="font-heading font-bold text-white">{t("app.title")}</span>
          </Link>
          <div className="flex items-center gap-1">
            <Suspense>
              <UserBar compact />
            </Suspense>
            <Suspense>
              <MobileMenu />
            </Suspense>
          </div>
        </header>

        {/* Barra superior (computadora) */}
        <div className="hidden items-center justify-end border-b print:!hidden border-line bg-white px-8 py-2 lg:flex">
          <Suspense fallback={<div className="h-9" />}>
            <UserBar />
          </Suspense>
        </div>

        <main className="flex-1 px-4 py-5 sm:px-8 sm:py-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
