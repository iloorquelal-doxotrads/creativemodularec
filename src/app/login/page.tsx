import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Entrar a CreativeOS",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-surface-muted px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Logo height={96} priority />
          <h1 className="text-2xl font-bold">CreativeOS</h1>
          <p className="text-sm text-ink-muted">Acceso solo para el equipo de CreativeModularEC.</p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-[var(--shadow-card)]">
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-4 text-center text-xs text-ink-muted">
          ¿Olvidaste tu contraseña? Pídele a la dueña que te la restablezca.
        </p>
        <p className="mt-2 text-center text-xs">
          <Link href="/" className="text-brand-blue hover:underline">Volver al sitio web</Link>
        </p>
      </div>
    </main>
  );
}
