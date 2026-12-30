import type { Metadata } from "next";
import { BrandFrame } from "@/components/site/BrandFrame";
import { SitePicture } from "@/components/site/SitePicture";
import { services } from "@/config/services";
import { site, siteWhatsappLink } from "@/config/site";
import { sitePhotos } from "@/config/site-photos";
import { QuoteForm } from "./QuoteForm";

export const metadata: Metadata = {
  title: "Cotiza tu proyecto",
  description: `Pide la cotización de tu mueble a medida en ${site.city}: cocinas, closets, muebles de TV y más. Te respondemos por WhatsApp.`,
  alternates: { canonical: "/cotizar" },
};

export default async function Page({ searchParams }: PageProps<"/cotizar">) {
  const sp = await searchParams;
  const names = services.map((s) => s.name);
  const pre = typeof sp.servicio === "string" && names.includes(sp.servicio) ? sp.servicio : undefined;
  const wa = siteWhatsappLink();
  return (
    <main className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-12 md:grid-cols-[4fr_6fr] md:gap-14 md:py-16">
      <div>
        <h1 className="text-4xl font-bold md:text-5xl">Cotiza tu proyecto</h1>
        <p className="mt-4 text-lg text-ink-muted">Cuéntanos qué necesitas. Te respondemos por WhatsApp para coordinar las medidas y enviarte la propuesta en 3D.</p>
        {wa ? <a href={wa} target="_blank" rel="noreferrer" className="mt-6 inline-block rounded-full border border-blue-200 px-6 py-3 font-semibold text-brand-deep hover:border-brand-blue">Prefiero escribir por WhatsApp</a> : null}
        <div className="mt-10 hidden md:block">
          <BrandFrame><SitePicture photo={sitePhotos.kitchen} sizes="440px" className="h-full w-full object-cover" /></BrandFrame>
        </div>
      </div>
      <div className="rounded-2xl bg-blue-50 p-5 sm:p-8">
        <QuoteForm services={names} defaultService={pre} whatsapp={siteWhatsappLink("Hola, acabo de enviar mi solicitud por la web. Les mando fotos de mi espacio.")} />
      </div>
    </main>
  );
}
