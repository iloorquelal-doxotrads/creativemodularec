/**
 * Valores de proveedores, compras y bodega. Deben coincidir con los "check"
 * de la migración 20261211010000_compras_inventario.sql (una prueba lo verifica).
 */
import { options } from "./options";
import type { Tone } from "@/components/ui/Card";

export const supplierKinds = options([
  { value: "materiales", label: "Materiales" },
  { value: "herrajes", label: "Herrajes y accesorios" },
  { value: "servicio", label: "Servicio externo (corte, vidrio, pintura…)" },
  { value: "transporte", label: "Transporte" },
  { value: "otro", label: "Otro" },
] as const);

export const purchaseStatuses = options([
  { value: "pedida", label: "Por aprobar" },
  { value: "aprobada", label: "Por comprar" },
  { value: "recibida", label: "Recibida" },
  { value: "rechazada", label: "No se compró" },
  { value: "anulada", label: "Anulada" },
] as const);

export const purchaseStatusTone: Record<string, Tone> = {
  pedida: "amber", aprobada: "blue", recibida: "green", rechazada: "neutral", anulada: "neutral",
};

export const inventoryKinds = options([
  { value: "compra", label: "Entró por compra" },
  { value: "sobrante", label: "Sobrante que volvió" },
  { value: "salida", label: "Salió para un proyecto" },
  { value: "ajuste", label: "Ajuste por conteo" },
] as const);

export const workOrderStatuses = options([
  { value: "pendiente", label: "Por empezar" },
  { value: "en_produccion", label: "En producción" },
  { value: "terminada", label: "Terminada" },
  { value: "cancelada", label: "Cancelada" },
] as const);

export const workOrderStatusTone: Record<string, Tone> = {
  pendiente: "neutral", en_produccion: "blue", terminada: "green", cancelada: "neutral",
};

/** Pasos que se ofrecen al crear una orden de trabajo (cada uno será una tarea). */
export const workOrderSteps = [
  { kind: "compra", title: "Comprar material", default: false },
  { kind: "fabricacion", title: "Corte y canto", default: true },
  { kind: "armado", title: "Armado", default: true },
  { kind: "control_calidad", title: "Revisión de calidad", default: true },
  { kind: "transporte", title: "Transporte", default: false },
  { kind: "instalacion", title: "Instalación", default: true },
] as const;

/** Listas de revisión obligatorias (se pueden ajustar aquí). */
export const qualityChecklists = {
  taller: [
    "Medidas iguales al plano u orden de trabajo",
    "Escuadra: el mueble no está chueco",
    "Canto bien pegado, sin despegues ni filos",
    "Sin rayones, golpes ni manchas en la melamina",
    "Puertas alineadas y cierran bien",
    "Cajones corren suave y cierran completos",
    "Jaladeras y herrajes firmes",
    "Luces LED y cables funcionando (si lleva)",
    "Limpio y protegido para el transporte",
  ],
  entrega: [
    "Instalado nivelado y bien fijado a la pared",
    "Puertas y cajones ajustados en el sitio",
    "Luces y tomacorrientes funcionando (si lleva)",
    "Sin daños del transporte ni de la instalación",
    "Área limpia, retirados los desechos",
    "El cliente revisó el trabajo",
    "Se explicó el cuidado y la garantía",
  ],
} as const;

export const qualityResults = options([
  { value: "aprobado", label: "Todo bien" },
  { value: "con_observaciones", label: "Con observaciones" },
  { value: "rechazado", label: "No pasa: hay que corregir" },
] as const);

/** Qué lista usa cada tipo de tarea. */
export function checklistStageFor(kind: string): "taller" | "entrega" | null {
  if (kind === "control_calidad") return "taller";
  if (kind === "instalacion") return "entrega";
  return null;
}
