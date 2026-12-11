import { Suspense } from "react";
import { PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { KindBoard } from "../ordenes-de-trabajo/KindBoard";

export const metadata = { title: "Transporte" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Transporte" subtitle="Traslados de muebles. Abre cada uno para elegir transportista, pedirlo por WhatsApp y registrar el pago." />
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireOwner();
  return <KindBoard kind="transporte" emptyBody="Los transportes salen de los pasos de las órdenes de trabajo (o crea una tarea de tipo Transporte)." />;
}
