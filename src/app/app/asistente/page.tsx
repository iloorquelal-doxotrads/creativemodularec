import { Suspense } from "react";
import { AssistantChat } from "@/components/app/AssistantChat";
import { PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";

export const metadata = { title: "Mi asistente" };

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Mi asistente" subtitle="Pregúntale por tus tareas, citas y clientes, o cuéntale algo para anotarlo." />
      <Suspense fallback={<PageLoading />}><Chat /></Suspense>
    </div>
  );
}

async function Chat() {
  const user = await requireOwner();
  return <AssistantChat userId={user.id} name={user.fullName.split(" ")[0]} />;
}
