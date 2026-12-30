"use server";

import { submitQuoteRequest } from "@/lib/public/data";

export type QuoteFormState = { ok?: boolean; error?: string };

const field = (form: FormData, name: string, max: number) => {
  const v = form.get(name);
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
};

export async function sendQuoteRequest(_prev: QuoteFormState, form: FormData): Promise<QuoteFormState> {
  // Campo trampa: las personas no lo ven; los robots lo llenan.
  if (field(form, "empresa_web", 100)) return { ok: true };
  const name = field(form, "name", 200);
  const phone = field(form, "phone", 40);
  if (!name) return { error: "Escribe tu nombre." };
  if (!phone || phone.replace(/\D/g, "").length < 9) return { error: "Escribe tu número de WhatsApp (por ejemplo 099 123 4567)." };
  const error = await submitQuoteRequest({
    name, phone, email: field(form, "email", 150), city: field(form, "city", 100),
    service: field(form, "service", 100), message: field(form, "message", 2000),
  });
  if (error) {
    return { error: error.code === "P0001" && error.message ? error.message : "No se pudo enviar. Inténtalo otra vez o escríbenos por WhatsApp." };
  }
  return { ok: true };
}
