/**
 * Valores de finanzas. Deben coincidir con los "check" de la migración
 * 20261210090000_finanzas.sql (una prueba lo verifica).
 */
import { options } from "./options";

export const transactionKinds = options([
  { value: "cobro", label: "Cobro a cliente" },
  { value: "gasto", label: "Gasto del negocio" },
  { value: "retiro", label: "Retiro de dueños" },
  { value: "aporte", label: "Aporte de dueños" },
  { value: "otro_ingreso", label: "Otro ingreso" },
  { value: "saldo_inicial", label: "Saldo inicial de la cuenta" },
] as const);
export const incomeKinds: readonly string[] = ["cobro", "aporte", "otro_ingreso", "saldo_inicial"];

export const paymentStages = options([
  { value: "anticipo", label: "Anticipo" },
  { value: "abono", label: "Abono" },
  { value: "saldo", label: "Saldo final" },
] as const);

export const expenseCategories = options([
  { value: "materiales", label: "Materiales" },
  { value: "herrajes", label: "Herrajes" },
  { value: "mano_obra", label: "Mano de obra" },
  { value: "servicios_externos", label: "Servicios externos" },
  { value: "transporte", label: "Transporte" },
  { value: "instalacion", label: "Instalación" },
  { value: "equipos", label: "Equipos y herramientas" },
  { value: "mantenimiento", label: "Mantenimiento" },
  { value: "marketing", label: "Marketing" },
  { value: "administrativos", label: "Administrativos" },
  { value: "otros", label: "Otros" },
] as const);

export const paymentMethods = options([
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "cheque", label: "Cheque" },
  { value: "otro", label: "Otro" },
] as const);

export const accountKinds = options([
  { value: "efectivo", label: "Efectivo" },
  { value: "banco", label: "Banco" },
  { value: "otro", label: "Otro" },
] as const);
