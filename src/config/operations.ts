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
