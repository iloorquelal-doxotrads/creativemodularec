"use client";

export function PrintButton({ label = "Descargar PDF / Imprimir" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-blue px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 print:hidden">
      ⬇ {label}
    </button>
  );
}
