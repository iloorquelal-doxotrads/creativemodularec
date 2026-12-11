import type { Metadata } from "next";
import { services } from "@/config/services";
import { site, siteWhatsappLink } from "@/config/site";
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
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-14">
      <h1 className="text-4xl font-bold">Cotiza tu proyecto</h1>
      <p className="mt-3 text-lg text-ink-muted">Cuéntanos qué necesitas. Te respondemos por WhatsApp para coordinar las medidas y enviarte la propuesta en 3D.</p>
      <div className="mt-8 rounded-2xl border border-line bg-white p-6 shadow-[var(--shadow-card)]">
        <QuoteForm services={names} defaultService={pre} whatsapp={siteWhatsappLink("Hola, acabo de enviar mi solicitud por la web. Les mando fotos de mi espacio.")} />
      </div>
    </main>
  );
}
