import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

const links: { href: string; label: string; short?: string }[] = [
  { href: "/servicios", label: "Servicios" },
  { href: "/portafolio", label: "Proyectos" },
  { href: "/tendencias", label: "Tendencias" },
  { href: "/#como-trabajamos", label: "Proceso" },
  { href: "/#nosotros", label: "Nosotros" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-night/95 text-white backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" aria-label="Inicio" className="flex shrink-0 items-center gap-2.5">
          <Logo variant="symbol" height={38} priority />
          <span className="hidden font-heading text-lg font-bold tracking-tight text-white min-[360px]:inline">CreativeModularEC</span>
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-8 text-sm font-medium text-white/75 lg:flex">
          {links.map((l) => <Link key={l.href} href={l.href} className="hover:text-brand-cyan">{l.label}</Link>)}
        </nav>
        <Link href="/cotizar" className="rounded-full bg-brand-cyan px-5 py-2.5 text-sm font-semibold text-night hover:bg-blue-200">
          <span className="sm:hidden">Cotizar</span><span className="hidden sm:inline">Ver tu proyecto en 3D</span>
        </Link>
      </div>
      <nav aria-label="Secciones" className="flex justify-between border-t px-4 sm:justify-center sm:gap-8 border-white/10 py-2 text-xs font-medium text-white/75 min-[385px]:text-[0.82rem] min-[430px]:text-sm lg:hidden">
        {links.map((l) => <Link key={l.href} href={l.href}>{l.short ?? l.label}</Link>)}
      </nav>
    </header>
  );
}
