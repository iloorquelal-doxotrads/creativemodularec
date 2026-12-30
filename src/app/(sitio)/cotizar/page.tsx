import type { Metadata } from "next";
import { ContactSection } from "@/components/site/ContactSection";
import { services } from "@/config/services";
import { site } from "@/config/site";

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
    <main>
      <ContactSection as="h1" defaultService={pre} />
    </main>
  );
}
