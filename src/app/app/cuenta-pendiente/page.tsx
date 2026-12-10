import { Suspense } from "react";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageLoading } from "@/components/ui/Card";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { buttonClasses } from "@/components/ui/Button";

export const metadata = { title: "Cuenta pendiente" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireUser();
  if (user.role) redirect("/app");
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <EmptyState
        title={`Hola, ${user.fullName}`}
        body="Tu cuenta ya existe, pero la dueña todavía no te asignó un rol. Cuando lo haga, podrás ver tus proyectos y tareas aquí."
      />
      <form action={signOut} className="text-center">
        <button className={buttonClasses("secondary")}>Cerrar sesión</button>
      </form>
    </div>
  );
}
