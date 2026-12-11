import { Suspense } from "react";
import { PageHeader, PageLoading } from "@/components/ui/Card";
import { requireStaff } from "@/lib/auth";
import { KindBoard } from "../ordenes-de-trabajo/KindBoard";

export const metadata = { title: "Control de calidad" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Control de calidad" subtitle="Revisiones antes de que el mueble salga del taller. La lista es obligatoria y queda guardada con fotos." />
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireStaff();
  return <KindBoard kind="control_calidad" emptyBody="Las revisiones salen de los pasos de las órdenes de trabajo (o crea una tarea de tipo Control de calidad)." />;
}
