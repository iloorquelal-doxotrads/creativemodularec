import { Suspense } from "react";
import { PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { getShowContent } from "../show-content";
import { Viewer } from "./Viewer";

export const metadata = { title: "Ideas para mostrar" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ href: "/app/visitas", label: "Visitas" }} title="Ideas para mostrar" subtitle="Para enseñar cuando quieras. Para que quede guardado lo que le gusta a un cliente, ábrelo desde su visita." />
      <Suspense fallback={<PageLoading />}><Content /></Suspense>
    </div>
  );
}

async function Content() {
  await requireOwner();
  return <Viewer content={await getShowContent()} />;
}
