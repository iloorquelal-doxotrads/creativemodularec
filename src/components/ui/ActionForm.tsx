"use client";

import { useActionState, type ReactNode } from "react";
import { buttonClasses } from "./Button";
import type { FormState } from "@/lib/forms";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
  /** Botón a todo el ancho en el teléfono. */
  fullWidthSubmit?: boolean;
};

/**
 * Formulario que llama a una acción del servidor, muestra "Guardando…",
 * los errores y los avisos. Funciona también con conexión lenta.
 */
export function ActionForm({
  action, children, submitLabel, pendingLabel = "Guardando…", variant = "primary", className = "", fullWidthSubmit = true,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);

  return (
    <form action={formAction} className={`space-y-4 ${className}`} noValidate={false}>
      {children}
      <FormFeedback state={state} />
      <button
        type="submit"
        disabled={pending}
        className={buttonClasses(variant, fullWidthSubmit ? "w-full sm:w-auto" : "")}
      >
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}

export function FormFeedback({ state }: { state: FormState }) {
  return (
    <div aria-live="polite" className="space-y-2">
      {state.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.ok && state.message ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-success">{state.message}</p>
      ) : null}
      {state.warnings?.length ? (
        <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-warning">
          {state.warnings.map((w) => (
            <li key={w}>⚠️ {w}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
