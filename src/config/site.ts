/**
 * Información confirmada de la empresa.
 * Regla: aquí solo va información real confirmada por la dueña.
 * Lo que aún no está confirmado queda en `null` y la interfaz lo oculta.
 */
export const site = {
  name: "CreativeModularEC",
  slogan: "Diseño a medida, calidad sin límites.",
  city: "Manta",
  province: "Manabí",
  country: "Ecuador",
  /** Dominio previsto; aún no conectado. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  /** Pendiente de confirmar por la dueña. */
  whatsapp: null as string | null,
  /** Pendiente de confirmar por la dueña. */
  email: null as string | null,
} as const;
