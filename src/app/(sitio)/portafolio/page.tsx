import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PortfolioGrid } from "@/components/site/PortfolioGrid";
import { site } from "@/config/site";
import { getPublishedPortfolio } from "@/lib/public/data";

export const metadata: Metadata = {
  title: "Portafolio de trabajos realizados",
  description: `Muebles a medida que hemos diseñado, fabricado e instalado en ${site.city} y ${site.province}.`,
  alternates: { canonical: "/portafolio" },
};

export default async function Page() {
  await connection();
  const items = await getPublishedPortfolio();
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-14">
      <h1 className="text-4xl font-bold">Portafolio</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-muted">Trabajos reales que hemos diseñado, fabricado e instalado.</p>
      <div className="mt-10">
        {items.length ? <PortfolioGrid items={items} /> : (
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-8 text-center text-brand-deep">
            <p className="text-lg font-semibold">Estamos preparando las fotos de nuestros trabajos.</p>
            <p className="mt-2">Mientras tanto, pídenos fotos por WhatsApp o <Link href="/cotizar" className="font-semibold underline">cuéntanos tu proyecto</Link>.</p>
          </div>
        )}
      </div>
    </main>
  );
}
