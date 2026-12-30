"use client";

import { useActionState } from "react";
import { sendQuoteRequest, type QuoteFormState } from "./actions";

const control = "mt-1 block w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-ink focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-blue-200";

export function QuoteForm({ services, defaultService, whatsapp }: { services: string[]; defaultService?: string; whatsapp: string | null }) {
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(sendQuoteRequest, {});
  if (state.ok) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
        <svg viewBox="0 0 24 24" aria-hidden className="mx-auto h-12 w-12 text-success" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M7.5 12.5l3 3 6-6.5" /></svg>
        <p className="mt-3 font-heading text-2xl font-bold text-brand-deep">¡Gracias! Recibimos tu solicitud.</p>
        <p className="mt-2 text-ink">Te escribiremos por WhatsApp para conocer tu idea y coordinar las medidas.</p>
        {whatsapp ? <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-5 inline-block rounded-full bg-[#25D366] px-6 py-3 font-bold text-white">¿Tienes fotos? Mándalas por WhatsApp</a> : null}
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">Nombre <span className="text-danger">*</span>
          <input name="name" required maxLength={200} autoComplete="name" className={control} />
        </label>
        <label className="block text-sm font-semibold">WhatsApp <span className="text-danger">*</span>
          <input name="phone" required type="tel" inputMode="tel" maxLength={40} autoComplete="tel" placeholder="099 123 4567" className={control} />
        </label>
        <label className="block text-sm font-semibold">Correo (opcional)
          <input name="email" type="email" maxLength={150} autoComplete="email" className={control} />
        </label>
        <label className="block text-sm font-semibold">Ciudad
          <input name="city" maxLength={100} defaultValue="Manta" autoComplete="address-level2" className={control} />
        </label>
      </div>
      <label className="block text-sm font-semibold">¿Qué necesitas?
        <select name="service" defaultValue={defaultService ?? ""} className={control}>
          <option value="">Elige una opción</option>
          {services.map((s) => <option key={s} value={s}>{s}</option>)}
          <option value="Otro">Otro</option>
        </select>
      </label>
      <label className="block text-sm font-semibold">Cuéntanos tu idea (medidas aproximadas, colores, para cuándo)
        <textarea name="message" rows={5} maxLength={2000} className={control} placeholder="Por ejemplo: cocina en L de 3 m × 2 m, color blanco con madera, para marzo." />
      </label>
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>No llenar <input name="empresa_web" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {state.error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">{state.error}</p> : null}
      <button type="submit" disabled={pending} className="w-full rounded-full bg-brand-blue px-8 py-4 text-lg font-bold text-white hover:bg-blue-600 disabled:opacity-60 sm:w-auto">
        {pending ? "Enviando…" : "Enviar solicitud"}
      </button>
      <p className="text-xs text-ink-muted">Usamos tus datos solo para responder tu solicitud.</p>
    </form>
  );
}
