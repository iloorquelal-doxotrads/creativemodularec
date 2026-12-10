"use client";

import { startTransition, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "./actions";
import { FormFeedback } from "@/components/ui/ActionForm";
import { Field } from "@/components/ui/Fields";
import { buttonClasses } from "@/components/ui/Button";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {});
  const next = useSearchParams().get("next") ?? "/app";

  return (
    <form
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-4"
    >
      <input type="hidden" name="next" value={next} />
      <Field label="Correo" name="email" type="email" autoComplete="email" inputMode="email" required />
      <Field label="Contraseña" name="password" type="password" autoComplete="current-password" required />
      <FormFeedback state={state} />
      <button type="submit" disabled={pending} className={buttonClasses("primary", "w-full")}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
