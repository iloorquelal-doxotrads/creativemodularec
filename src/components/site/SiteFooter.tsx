import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { formatLocalPhone, site, siteWhatsappLink } from "@/config/site";

export function SiteFooter() {
  const wa = siteWhatsappLink();
  return (
    <footer className="mt-auto border-t border-white/10 bg-night text-white/65">
      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-16 sm:grid-cols-3">
        <div>
          <Logo variant="symbol" height={52} />
          <p className="mt-3 font-heading">{site.slogan}</p>
        </div>
        <div>
          <p className="font-heading text-lg font-medium text-white">Contacto</p>
          <ul className="mt-3 space-y-2 text-sm">
            {wa && site.whatsapp ? <li><a href={wa} target="_blank" rel="noreferrer" className="hover:text-white">WhatsApp {formatLocalPhone(site.whatsapp)}</a></li> : null}
            {site.email ? <li><a href={`mailto:${site.email}`} className="hover:text-white">{site.email}</a></li> : null}
            {site.instagram ? <li><a href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noreferrer" className="hover:text-white">Instagram @{site.instagram}</a></li> : null}
            {site.googleReview ? <li><a href={site.googleReview} target="_blank" rel="noreferrer" className="hover:text-white">Deja tu reseña en Google</a></li> : null}
            <li>{site.city}, {site.province}, {site.country}</li>
          </ul>
        </div>
        <div>
          <p className="font-heading text-lg font-medium text-white">Sitio</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/servicios" className="hover:text-white">Servicios</Link></li>
            <li><Link href="/portafolio" className="hover:text-white">Proyectos</Link></li>
            <li><Link href="/tendencias" className="hover:text-white">Tendencias e ideas</Link></li>
            <li><Link href="/cotizar" className="hover:text-white">Cotiza tu proyecto</Link></li>
          </ul>
        </div>
      </div>
      <div className="flex flex-col items-center gap-3 border-t border-white/10 px-6 py-5 text-xs text-white/55">
        <p>© {new Date().getFullYear()} {site.name}</p>
        {/* Botón pequeño para el equipo (Ivanna, dic 2026): visible, pero sin competir con los botones para clientes. */}
        <Link href="/login" prefetch={false} rel="nofollow" className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-5 text-white/70 transition hover:border-white/50 hover:text-white">
          Acceso equipo
        </Link>
      </div>
    </footer>
  );
}
