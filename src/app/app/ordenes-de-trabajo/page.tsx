import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireStaff } from "@/lib/auth";
import { getWorkOrders } from "@/lib/operations/load";
import { WorkOrderList } from "./WorkOrderList";

export const metadata = { title: "Órdenes de trabajo" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const user = await requireStaff();
  const all = await getWorkOrders({ limit: 300 });
  const active = all.filter((w) => w.status === "en_produccion");
  const pending = all.filter((w) => w.status === "pendiente");
  const done = all.filter((w) => w.status === "terminada").slice(0, 20);
  return (
    <>
      <PageHeader title="Órdenes de trabajo" subtitle="Lo que se está fabricando en el taller y en qué paso va."
        actions={user.isOwner ? <ButtonLink href="/app/ordenes-de-trabajo/nueva" className="text-base">+ Nueva orden</ButtonLink> : null} />
      {!all.length ? (
        <EmptyState title="Todavía no hay órdenes de trabajo" body={user.isOwner ? "Crea una desde aquí o desde el proyecto cuando el cliente aprueba y paga el anticipo." : "Aquí verás lo que te toca fabricar."} />
      ) : (
        <div className="space-y-4">
          <Card><CardTitle>En producción ({active.length})</CardTitle>{active.length ? <WorkOrderList rows={active} /> : <p className="text-sm text-ink-muted">Nada en producción.</p>}</Card>
          <Card><CardTitle>Por empezar ({pending.length})</CardTitle>{pending.length ? <WorkOrderList rows={pending} /> : <p className="text-sm text-ink-muted">Nada en espera.</p>}</Card>
          {done.length ? <Card><CardTitle>Terminadas</CardTitle><WorkOrderList rows={done} /></Card> : null}
        </div>
      )}
    </>
  );
}
