import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { formatLocalPhone, site, siteWhatsappLink } from "@/config/site";

export function SiteFooter() {
  const wa = siteWhatsappLink();
  return (
    <footer className="mt-auto bg-brand-deep text-blue-100">
      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 sm:grid-cols-3">
        <div>
          <div className="inline-block rounded-xl bg-white p-3"><Logo height={44} /></div>
          <p className="mt-3 font-heading italic">{site.slogan}</p>
        </div>
        <div>
          <p className="font-heading text-lg font-bold text-white">Contacto</p>
          <ul className="mt-3 space-y-2 text-sm">
            {wa && site.whatsapp ? <li><a href={wa} target="_blank" rel="noreferrer" className="hover:text-white">WhatsApp {formatLocalPhone(site.whatsapp)}</a></li> : null}
            {site.email ? <li><a href={`mailto:${site.email}`} className="hover:text-white">{site.email}</a></li> : null}
            {site.instagram ? <li><a href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noreferrer" className="hover:text-white">Instagram @{site.instagram}</a></li> : null}
            <li>{site.city}, {site.province}, {site.country}</li>
          </ul>
        </div>
        <div>
          <p className="font-heading text-lg font-bold text-white">Sitio</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/servicios" className="hover:text-white">Servicios</Link></li>
            <li><Link href="/portafolio" className="hover:text-white">Portafolio</Link></li>
            <li><Link href="/tendencias" className="hover:text-white">Tendencias e ideas</Link></li>
            <li><Link href="/cotizar" className="hover:text-white">Cotiza tu proyecto</Link></li>
          </ul>
        </div>
      </div>
      <p className="border-t border-white/10 py-4 text-center text-xs text-blue-200">
        {/* Acceso discreto para el equipo (Ivanna, dic 2026): el "©" lleva a /login. Sin estilo de enlace a propósito. */}
        <a href="/login" rel="nofollow" aria-label="Acceso del equipo" className="cursor-text px-1 py-2 text-inherit no-underline">©</a>
        {" "}{new Date().getFullYear()} {site.name}
      </p>
    </footer>
  );
}
