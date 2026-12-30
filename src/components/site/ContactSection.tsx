import { QuoteForm } from "@/app/(sitio)/cotizar/QuoteForm";
import { Kicker, Title } from "@/components/site/Title";
import { services } from "@/config/services";
import { formatLocalPhone, site, siteWhatsappLink } from "@/config/site";

/** Contacto y formulario de cotización (inicio y /cotizar). */
export function ContactSection({ as = "h2", defaultService }: { as?: "h1" | "h2"; defaultService?: string }) {
  const wa = siteWhatsappLink();
  const contacts = [
    wa && site.whatsapp ? { label: "WhatsApp", value: formatLocalPhone(site.whatsapp), href: wa } : null,
    site.email ? { label: "Correo", value: site.email, href: `mailto:${site.email}` } : null,
    site.instagram ? { label: "Instagram", value: `@${site.instagram}`, href: `https://instagram.com/${site.instagram}` } : null,
  ].filter((c) => c !== null);
  return (
    <section id="cotizar" className="glow scroll-mt-16 bg-night text-white">
      <div className="mx-auto grid w-full max-w-7xl gap-12 px-6 py-20 md:grid-cols-2 md:gap-16 md:py-32">
        <div>
          <Kicker dark>Empecemos</Kicker>
          <Title as={as} light="Transforma tu espacio" bold={`con ${site.name}`} accent className="text-[1.75rem] min-[400px]:text-4xl lg:text-5xl" />
          <p className="mt-6 max-w-md text-lg text-white/65">Cuéntanos sobre tu proyecto y recibe una cotización personalizada sin compromiso. Te respondemos por WhatsApp en menos de 24 horas.</p>
          <ul className="mt-10 space-y-5">
            {contacts.map((c) => (
              <li key={c.label}>
                <a href={c.href} {...(c.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})} className="group inline-block">
                  <span className="block font-semibold">{c.label}</span>
                  <span className="block text-white/65 group-hover:text-brand-cyan">{c.value}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border border-white/10 bg-night-card p-6 sm:p-10">
          <h3 className="mb-6 text-xl">Solicita tu cotización gratuita</h3>
          <QuoteForm services={services.map((s) => s.name)} defaultService={defaultService} whatsapp={siteWhatsappLink("Hola, acabo de enviar mi solicitud por la web. Les mando fotos de mi espacio.")} />
        </div>
      </div>
    </section>
  );
}
