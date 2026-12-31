import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClasses } from "@/components/ui/Button";
import { Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { addDays, formatDateTime, todayInEcuador } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { whatsappLink } from "@/lib/phone";
import { signPaths } from "@/lib/reports/load";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readVisitData, sideLabel, visitSummary } from "@/lib/visits/data";
import { mixText } from "@/lib/visits/ideas";
import { MixScene } from "../MixScene";
import { getShowContent } from "../show-content";
import { VisitLoader } from "../VisitLoader";

export const metadata = { title: "Visita" };

export default function Page({ params }: PageProps<"/app/visitas/[id]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<PageLoading />}><Content params={params} /></Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/visitas/[id]">["params"] }) {
  const user = await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase.from("visits")
    .select("id, status, version, data, finished_at, space_id, leads(id, title, clients(id, full_name, whatsapp, phone))").eq("id", id).maybeSingle();
  if (!row) notFound();
  const lead = row.leads as unknown as { id: string; title: string; clients: { id: string; full_name: string; whatsapp: string | null; phone: string | null } | null } | null;
  const data = readVisitData(row.data, id);
  const groups = [
    { title: "Lugar", paths: data.generalPhotos },
    ...data.walls.map((w) => ({ title: sideLabel(w.side), paths: w.photos })),
    { title: "Detalles", paths: data.detailPhotos },
    { title: "Ideas del cliente", paths: data.ideaPhotos },
  ].filter((g) => g.paths.length);
  const photos = await signPaths("fotos", groups.flatMap((g) => g.paths));
  const header = (
    <PageHeader back={{ href: "/app/visitas", label: "Visitas" }} title={lead?.clients?.full_name ?? "Visita"}
      subtitle={<>{lead ? <Link href={`/app/prospectos/${lead.id}`} className="text-brand-blue hover:underline">{lead.title}</Link> : null}{row.finished_at ? ` · Terminada ${formatDateTime(row.finished_at as string)}` : ""}</>} />
  );

  if (row.status === "abierta") {
    const content = await getShowContent();
    return <>{header}<VisitLoader visit={{ id, version: row.version as number, data }} userId={user.id} urls={Object.fromEntries(photos)} nextAt={`${addDays(todayInEcuador(), 3)}T10:00`} content={content} /></>;
  }

  const audios = await signPaths("audios", data.audios.map((a) => a.path));
  const wa = whatsappLink(lead?.clients?.whatsapp ?? lead?.clients?.phone);
  const forClient = visitSummary(data, { forClient: true });
  const message = `Hola${lead?.clients ? ` ${lead.clients.full_name.split(" ")[0]}` : ""}, gracias por recibirnos. Este es el resumen de lo que conversamos:\n\n${forClient}\n\n¿Está todo correcto?`;
  return (
    <>
      {header}
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {row.space_id ? <Link href={`/app/modular-studio/${row.space_id}`} className={buttonClasses("primary", "min-h-14 !text-base")}>Diseñar con estas medidas</Link> : null}
          {wa && forClient ? <a href={`${wa}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className={buttonClasses("secondary", "min-h-14 !text-base")}>Mandar resumen por WhatsApp</a> : null}
        </div>
        <Card><CardTitle>Resumen</CardTitle><p className="whitespace-pre-line text-base">{visitSummary(data) || "Sin notas escritas."}</p></Card>
        {data.mixes.length ? (
          <Card>
            <CardTitle>Combinaciones que le gustaron</CardTitle>
            <ul className="grid gap-4 sm:grid-cols-2">
              {data.mixes.map((m) => <li key={mixText(m)}><MixScene mix={m} room={data.roomType ?? "otro"} className="rounded-lg border border-line" /><p className="mt-1 text-sm first-letter:uppercase">{mixText(m)}</p></li>)}
            </ul>
          </Card>
        ) : null}
        {groups.length ? (
          <Card>
            <CardTitle>Fotos</CardTitle>
            <div className="space-y-4">
              {groups.map((g) => (
                <div key={g.title}>
                  <h3 className="mb-2 text-base font-semibold">{g.title}</h3>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {g.paths.map((p, i) => photos.get(p) ? (
                      <a key={p} href={photos.get(p)} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photos.get(p)} alt={`${g.title}, foto ${i + 1}`} loading="lazy" className="aspect-square w-full rounded-lg border border-line object-cover" />
                      </a>
                    ) : <span key={p} className="text-sm text-ink-muted">Foto no disponible</span>)}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
        {data.audios.length ? (
          <Card>
            <CardTitle>Conversación grabada</CardTitle>
            {data.audios.map((a) => (
              <div key={a.path} className="mb-4 last:mb-0">
                {audios.get(a.path) ? <audio controls preload="none" src={audios.get(a.path)} className="w-full" /> : <p className="text-sm text-ink-muted">Audio no disponible.</p>}
                {a.text ? <p className="mt-2 whitespace-pre-line text-base">“{a.text}”</p> : null}
              </div>
            ))}
          </Card>
        ) : null}
      </div>
    </>
  );
}
