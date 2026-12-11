import { Suspense } from "react";
import { PageHeader, PageLoading } from "@/components/ui/Card";
import { requireStaff } from "@/lib/auth";
import { KindBoard } from "../ordenes-de-trabajo/KindBoard";

export const metadata = { title: "Instalaciones" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Instalaciones" subtitle="Instalaciones en casa del cliente, con su acta de entrega y fotos." />
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireStaff();
  return <KindBoard kind="instalacion" emptyBody="Las instalaciones salen de los pasos de las órdenes de trabajo (o crea una tarea de tipo Instalación)." />;
}
