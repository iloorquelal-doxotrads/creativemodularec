import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageLoading } from "@/components/ui/Card";
import { requireStaff } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { loadSpace } from "../../load";
import { AssemblyDocument } from "../../AssemblyDocument";

export const metadata = { title: "Manual de armado" };

export default function Page({ params }: PageProps<"/app/modular-studio/[id]/armado">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={params} />
    </Suspense>
  );
}


async function Content({ params }: { params: PageProps<"/app/modular-studio/[id]/armado">["params"] }) {
  await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const s = await loadSpace(id);
  if (!s) notFound();
  return <AssemblyDocument s={s} />;
}
