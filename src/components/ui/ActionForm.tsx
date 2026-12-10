"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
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
  /** Vaciar el formulario después de guardar bien (por ejemplo, comentarios). */
  resetOnSuccess?: boolean;
};

/**
 * Formulario que llama a una acción del servidor, muestra "Guardando…",
 * los errores y los avisos. Funciona también con conexión lenta.
 */
export function ActionForm({
  action, children, submitLabel, pendingLabel = "Guardando…", variant = "primary", className = "", fullWidthSubmit = true,
  resetOnSuccess = false,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={ref}
      action={formAction}
      // Envío manual: así, si hay un error, lo escrito NO se borra.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className={`space-y-4 ${className}`}
    >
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
