import { Suspense } from "react";
import { PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { getOwnPhotos } from "../load";
import { PhotoManager } from "./PhotoManager";

export const metadata = { title: "Fotos para mostrar" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ href: "/app/visitas", label: "Visitas" }} title="Fotos para mostrar" subtitle="Salen en Ideas cuando estás con el cliente. No se publican en la página web." />
      <Suspense fallback={<PageLoading />}><Content /></Suspense>
    </div>
  );
}

async function Content() {
  await requireOwner();
  return <PhotoManager photos={await getOwnPhotos()} />;
}
