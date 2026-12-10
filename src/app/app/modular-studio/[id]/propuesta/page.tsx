import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageLoading } from "@/components/ui/Card";
import { requireStaff } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { loadSpace } from "../../load";
import { ProposalDocument } from "../../ProposalDocument";

export const metadata = { title: "Propuesta de diseño" };

export default function Page({ params }: PageProps<"/app/modular-studio/[id]/propuesta">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/app/modular-studio/[id]/propuesta">["params"] }) {
  await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const s = await loadSpace(id);
  if (!s) notFound();
  return <ProposalDocument s={s} />;
}
