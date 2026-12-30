import type { Metadata } from "next";
import { connection } from "next/server";
import { DesignToReality } from "@/components/site/DesignToReality";
import { PortfolioGrid } from "@/components/site/PortfolioGrid";
import { QuoteCta } from "@/components/site/QuoteCta";
import { WorksGrid } from "@/components/site/WorksGrid";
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
    <main>
    <div className="mx-auto w-full max-w-6xl px-6 pt-14">
      <h1 className="text-4xl font-bold">Portafolio</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-muted">Trabajos reales que hemos diseñado, fabricado e instalado.</p>
      <div className="mt-10">
        {items.length ? <div className="mb-12"><PortfolioGrid items={items} /></div> : null}
        <WorksGrid />
      </div>
    </div>
    <div className="mt-16"><DesignToReality /></div>
    <QuoteCta />
    </main>
  );
}
