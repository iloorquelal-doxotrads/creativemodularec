"use client";

import { useState, useTransition } from "react";
import { quickTaskStatus } from "@/app/app/tareas/actions";

/** "Ya terminé" directo desde el inicio, sin abrir la tarea. */
export function DoneButton({ taskId, title }: { taskId: string; title: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button type="button" disabled={pending} aria-label={`Ya terminé: ${title}`}
        onClick={() => start(async () => setError((await quickTaskStatus(taskId, "completada")).error ?? null))}
        className="mt-2 min-h-12 w-full rounded-xl bg-success text-base font-bold text-white disabled:opacity-50">
        {pending ? "Guardando…" : "✓ Ya terminé"}
      </button>
      {error ? <p role="alert" className="mt-1 text-sm text-danger">{error}</p> : null}
    </>
  );
}
