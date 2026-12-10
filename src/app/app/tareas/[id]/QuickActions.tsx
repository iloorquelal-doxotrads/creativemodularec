"use client";

import { useState, useTransition } from "react";
import { ActionForm, FormFeedback } from "@/components/ui/ActionForm";
import { Select, TextArea } from "@/components/ui/Fields";
import type { FormState } from "@/lib/forms";
import { quickTaskStatus, reportTaskProblem } from "../actions";

const big =
  "flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl px-4 text-lg font-bold shadow-sm transition-colors disabled:opacity-50";

/**
 * Tres botones grandes para el teléfono: Empecé, Terminé, Tengo un problema.
 * Pensado para quien no usa mucho la tecnología: un toque y listo.
 */
export function QuickActions({ taskId, status }: { taskId: string; status: string }) {
  const [state, setState] = useState<FormState>({});
  const [pending, start] = useTransition();
  const [problem, setProblem] = useState(false);
  const done = status === "completada" || status === "cancelada";

  const set = (s: "en_progreso" | "completada") =>
    start(async () => setState(await quickTaskStatus(taskId, s)));

  if (done) {
    return <p className="rounded-2xl bg-emerald-50 px-4 py-4 text-center text-lg font-bold text-success">✓ Esta tarea ya está terminada</p>;
  }

  return (
    <div className="space-y-3">
      {status !== "en_progreso" ? (
        <button type="button" disabled={pending} onClick={() => set("en_progreso")} className={`${big} bg-brand-blue text-white hover:bg-blue-600`}>
          <span aria-hidden>▶</span> Empecé
        </button>
      ) : null}
      <button type="button" disabled={pending} onClick={() => set("completada")} className={`${big} bg-success text-white hover:opacity-90`}>
        <span aria-hidden>✓</span> Terminé
      </button>
      <button type="button" onClick={() => setProblem((v) => !v)} aria-expanded={problem} className={`${big} border-2 border-warning bg-amber-50 text-warning`}>
        <span aria-hidden>⚠</span> Tengo un problema
      </button>
      {pending ? <p className="text-center text-sm text-ink-muted">Guardando…</p> : <FormFeedback state={state} />}
      {problem ? (
        <div className="rounded-2xl border border-amber-200 bg-white p-4">
          <ActionForm action={reportTaskProblem.bind(null, taskId)} submitLabel="Enviar aviso" resetOnSuccess>
            <Select
              label="¿Qué pasa?"
              name="kind"
              defaultValue="problema"
              options={[
                { value: "problema", label: "Hay un problema" },
                { value: "material_necesario", label: "Falta material" },
              ]}
            />
            <TextArea label="Cuéntalo en pocas palabras" name="body" required maxLength={1000} placeholder="Ej.: falta 1 tablero blanco de 18 mm" />
          </ActionForm>
        </div>
      ) : null}
    </div>
  );
}
