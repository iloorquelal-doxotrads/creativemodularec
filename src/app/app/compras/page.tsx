import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireOwner } from "@/lib/auth";
import { getPurchases } from "@/lib/operations/load";
import { PurchaseList } from "./PurchaseList";

export const metadata = { title: "Compras" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Compras" subtitle="Lo que hace falta comprar, lo que ya se compró y cuánto costó."
        actions={<ButtonLink href="/app/compras/nueva" className="text-base">+ Pedir material</ButtonLink>} />
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireOwner();
  const all = await getPurchases({ limit: 300 });
  const pending = all.filter((p) => p.status === "pedida");
  const toBuy = all.filter((p) => p.status === "aprobada");
  const received = all.filter((p) => p.status === "recibida").slice(0, 30);
  const closed = all.filter((p) => ["rechazada", "anulada"].includes(p.status)).slice(0, 30);

  if (!all.length) {
    return <EmptyState title="Todavía no hay compras" body="Cuando falte material, tócalo en “Pedir material”. Queda anotado y se puede mandar al proveedor por WhatsApp." />;
  }
  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>Por aprobar ({pending.length})</CardTitle>
        {pending.length ? <PurchaseList rows={pending} /> : <p className="text-sm text-ink-muted">Nada pendiente.</p>}
      </Card>
      <Card>
        <CardTitle>Por comprar ({toBuy.length})</CardTitle>
        {toBuy.length ? <PurchaseList rows={toBuy} /> : <p className="text-sm text-ink-muted">Nada por comprar.</p>}
      </Card>
      {received.length ? (
        <Card>
          <CardTitle>Recibidas</CardTitle>
          <PurchaseList rows={received} />
        </Card>
      ) : null}
      {closed.length ? (
        <Card>
          <details>
            <summary className="cursor-pointer font-bold">No se compraron / anuladas ({closed.length})</summary>
            <div className="mt-2"><PurchaseList rows={closed} /></div>
          </details>
        </Card>
      ) : null}
    </div>
  );
}
