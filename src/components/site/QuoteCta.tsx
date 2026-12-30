import Link from "next/link";
import { Arrow, Kicker, Title } from "@/components/site/Title";
import { site, siteWhatsappLink } from "@/config/site";

/** Cierre de las páginas interiores: las dos formas de pedir una cotización. */
export function QuoteCta({ service }: { service?: string }) {
  const wa = siteWhatsappLink();
  return (
    <section className="glow bg-night text-white">
      <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
        <Kicker dark>Empecemos</Kicker>
        <Title light="Transforma tu espacio" bold={`con ${site.name}`} accent className="text-[1.75rem] min-[400px]:text-4xl md:text-5xl" />
        <p className="mt-6 max-w-xl text-lg text-white/65">Cuéntanos qué necesitas y te respondemos por WhatsApp.</p>
        <div className="mt-9 flex flex-col gap-3 sm:flex-row">
          <Link href={`/cotizar${service ? `?servicio=${encodeURIComponent(service)}` : ""}`} className="inline-flex items-center justify-center gap-3 rounded-full bg-brand-cyan px-8 py-4 font-semibold text-night hover:bg-blue-200">Cotiza tu proyecto <Arrow /></Link>
          {wa ? <a href={wa} target="_blank" rel="noreferrer" className="rounded-full border border-white/25 px-8 py-4 text-center font-medium text-white hover:border-white">Escríbenos por WhatsApp</a> : null}
        </div>
      </div>
    </section>
  );
}
