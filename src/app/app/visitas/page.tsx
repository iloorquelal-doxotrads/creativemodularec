import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireOwner } from "@/lib/auth";
import { getVisits } from "./load";
import { VisitList } from "./VisitList";

export const metadata = { title: "Visitas" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Visitas" subtitle="Lo que pide el cliente, medidas y fotos del lugar, desde el celular." />
      <ButtonLink href="/app/visitas/nueva" className="mb-3 min-h-16 w-full !text-lg">📐 Empezar una visita</ButtonLink>
      <ButtonLink href="/app/visitas/muestrario" variant="secondary" className="mb-3 min-h-14 w-full bg-white !text-base">🎨 Ideas para mostrar</ButtonLink>
      <ButtonLink href="/app/visitas/fotos" variant="secondary" className="mb-5 min-h-14 w-full bg-white !text-base">📷 Agregar fotos para mostrar</ButtonLink>
      <Suspense fallback={<PageLoading />}><Content /></Suspense>
    </div>
  );
}

async function Content() {
  await requireOwner();
  const visits = await getVisits();
  if (!visits.length) return <EmptyState title="Todavía no hay visitas" body="Cuando estés con un cliente, toca “Empezar una visita”." />;
  const open = visits.filter((v) => v.status === "abierta"), done = visits.filter((v) => v.status === "terminada");
  return (
    <div className="space-y-4">
      {open.length ? <Card><CardTitle>Sin terminar</CardTitle><VisitList visits={open} showClient /></Card> : null}
      {done.length ? <Card><CardTitle>Terminadas</CardTitle><VisitList visits={done} showClient /></Card> : null}
    </div>
  );
}
