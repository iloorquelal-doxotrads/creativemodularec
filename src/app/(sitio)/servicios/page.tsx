import type { Metadata } from "next";
import Link from "next/link";
import { services } from "@/config/services";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Servicios: cocinas, closets y muebles a medida",
  description: `Cocinas modulares, closets, muebles de TV, home office, muebles de baño y mobiliario comercial a medida en ${site.city}, ${site.province}.`,
  alternates: { canonical: "/servicios" },
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-14">
      <h1 className="text-4xl font-bold">Servicios</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-muted">
        Diseñamos y fabricamos muebles a medida en nuestro taller de {site.city}. Cada proyecto empieza con las medidas reales de tu espacio
        y una propuesta en 3D para que lo veas antes de fabricarlo.
      </p>
      <ul className="mt-10 grid gap-5 sm:grid-cols-2">
        {services.map((s) => (
          <li key={s.slug} id={s.slug} className="scroll-mt-24 rounded-2xl border border-line bg-white p-6 shadow-[var(--shadow-card)]">
            <p className="text-4xl" aria-hidden>{s.icon}</p>
            <h2 className="mt-3 font-heading text-xl font-bold text-brand-deep">{s.name}</h2>
            <p className="mt-2 text-ink-muted">{s.summary}</p>
            <Link href={`/cotizar?servicio=${encodeURIComponent(s.name)}`} className="mt-4 inline-block font-semibold text-brand-blue hover:underline">Cotizar {s.name.toLowerCase()} →</Link>
          </li>
        ))}
      </ul>
      <section className="mt-12 rounded-2xl bg-blue-50 p-6 text-brand-deep">
        <h2 className="font-heading text-xl font-bold">Cómo se paga</h2>
        <p className="mt-2">50 % de anticipo al aprobar la cotización y 50 % a la entrega, en efectivo o transferencia.</p>
      </section>
    </main>
  );
}
