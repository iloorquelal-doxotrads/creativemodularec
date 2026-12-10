import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageLoading } from "@/components/ui/Card";
import { requireStaff } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { loadNotes, loadSpace } from "../load";
import { StudioEditor } from "../StudioEditor";

export const metadata = { title: "Modular Studio" };

export default function Page({ params }: PageProps<"/app/modular-studio/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/app/modular-studio/[id]">["params"] }) {
  const user = await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [space, notes] = await Promise.all([loadSpace(id), loadNotes(id)]);
  if (!space) notFound();
  return <StudioEditor space={space} canEdit={user.isOwner} notes={notes} />;
}
