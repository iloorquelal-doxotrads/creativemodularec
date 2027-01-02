"use client";

import { useState } from "react";
import { buttonClasses } from "@/components/ui/Button";

export function CopyText({ text }: { text: string }) {
  const [state, setState] = useState<"" | "ok" | "error">("");
  return (
    <button type="button" className={buttonClasses("secondary", "w-full sm:w-auto")}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setState("ok"); } catch { setState("error"); }
        setTimeout(() => setState(""), 2500);
      }}>
      {state === "ok" ? "✓ Texto copiado" : state === "error" ? "No se pudo: mantén presionado el texto" : "📋 Copiar texto"}
    </button>
  );
}
