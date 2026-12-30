import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { WorkDetail } from "@/components/site/WorkDetail";
import { site } from "@/config/site";
import { findWork } from "@/config/site-photos";
import { getPublishedItem } from "@/lib/public/data";

export async function generateMetadata({ params }: PageProps<"/portafolio/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const item = await getPublishedItem(slug);
  if (!item) {
    const work = findWork(slug);
    if (!work) return { title: "Trabajo no encontrado" };
    return {
      title: work.title, description: work.summary, alternates: { canonical: `/portafolio/${work.slug}` },
      openGraph: { images: [{ url: `${work.photo.base}-1400.webp` }] },
    };
  }
  return {
    title: item.title,
    description: item.description?.slice(0, 160) ?? `${item.title}: mueble a medida hecho por ${site.name}${item.city ? ` en ${item.city}` : ""}.`,
    alternates: { canonical: `/portafolio/${item.slug}` },
    openGraph: { images: item.photos[0] ? [{ url: item.photos[0].url }] : undefined },
  };
}

export default async function Page({ params }: PageProps<"/portafolio/[slug]">) {
  await connection();
  const { slug } = await params;
  const item = await getPublishedItem(slug);
  if (!item) {
    const work = findWork(slug);
    if (!work) notFound();
    return <WorkDetail work={work} />;
  }
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <Link href="/portafolio" className="text-sm text-brand-blue hover:underline">← Portafolio</Link>
      <h1 className="mt-3 text-4xl font-bold">{item.title}</h1>
      <p className="mt-2 text-ink-muted">{[item.category, item.city, item.year].filter(Boolean).join(" · ")}</p>
      {item.description ? <p className="mt-5 max-w-3xl whitespace-pre-line text-lg">{item.description}</p> : null}
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {item.photos.map((p, i) => (
          <li key={p.id} className={i === 0 ? "sm:col-span-2" : ""}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.caption ?? item.title} loading={i === 0 ? "eager" : "lazy"} className="w-full rounded-md object-cover" />
            {p.caption ? <p className="mt-1 text-sm text-ink-muted">{p.caption}</p> : null}
          </li>
        ))}
      </ul>
      <div className="mt-10 rounded-md bg-blue-50 p-6 text-center">
        <p className="font-heading text-xl font-bold text-brand-deep">¿Quieres algo así para tu espacio?</p>
        <Link href={`/cotizar${item.category ? `?servicio=${encodeURIComponent(item.category)}` : ""}`} className="mt-4 inline-block rounded-full bg-brand-blue px-7 py-3 font-bold text-white hover:bg-blue-600">Cotiza tu proyecto</Link>
      </div>
    </main>
  );
}
