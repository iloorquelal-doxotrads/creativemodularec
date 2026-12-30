import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

const links: { href: string; label: string; short?: string }[] = [
  { href: "/servicios", label: "Servicios" },
  { href: "/portafolio", label: "Portafolio" },
  { href: "/tendencias", label: "Tendencias" },
  { href: "/#como-trabajamos", label: "Cómo trabajamos", short: "Proceso" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" aria-label="Inicio" className="flex shrink-0 items-center gap-2.5">
          <Logo variant="symbol" height={38} priority />
          <span className="hidden font-heading text-lg font-extrabold tracking-tight text-brand-deep min-[360px]:inline">CreativeModularEC</span>
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-6 text-sm font-semibold text-brand-deep md:flex">
          {links.map((l) => <Link key={l.href} href={l.href} className="hover:text-brand-blue">{l.label}</Link>)}
        </nav>
        <Link href="/cotizar" className="rounded-full bg-brand-blue px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-600">
          <span className="sm:hidden">Cotizar</span><span className="hidden sm:inline">Cotiza tu proyecto</span>
        </Link>
      </div>
      <nav aria-label="Secciones" className="flex justify-center gap-5 border-t border-line/60 py-2 text-sm font-semibold text-brand-deep md:hidden">
        {links.map((l) => <Link key={l.href} href={l.href}>{l.short ?? l.label}</Link>)}
      </nav>
    </header>
  );
}
