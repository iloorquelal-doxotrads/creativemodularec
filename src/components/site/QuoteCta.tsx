import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { siteWhatsappLink } from "@/config/site";

/** Cierre de cada página: logo completo y las dos formas de pedir una cotización. */
export function QuoteCta({ service }: { service?: string }) {
  const wa = siteWhatsappLink();
  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
      <div className="grid items-center gap-8 md:grid-cols-[auto_1fr] md:gap-14">
        <Logo height={190} className="h-32 w-auto md:h-48" />
        <div>
          <h2 className="text-4xl leading-[1.08] md:text-6xl">¿Tienes un espacio que quieres aprovechar?</h2>
          <p className="mt-3 max-w-xl text-lg text-ink-muted">Cuéntanos qué necesitas y te respondemos por WhatsApp.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href={`/cotizar${service ? `?servicio=${encodeURIComponent(service)}` : ""}`} className="rounded-full bg-brand-blue px-7 py-3.5 text-center font-semibold text-white hover:bg-blue-600">Cotiza tu proyecto</Link>
            {wa ? <a href={wa} target="_blank" rel="noreferrer" className="rounded-full border border-blue-200 px-7 py-3.5 text-center font-semibold text-brand-deep hover:border-brand-blue">Escríbenos por WhatsApp</a> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
