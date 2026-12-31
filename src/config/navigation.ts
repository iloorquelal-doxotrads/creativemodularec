import type { MessageKey } from "@/i18n";
import type { Role } from "@/config/domain";

/**
 * Módulos de CreativeOS (sección 7 del documento maestro).
 * `phase` indica en qué fase del plan se construye cada módulo.
 */
export type NavItem = {
  slug: string;
  labelKey: MessageKey;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  /** Quién ve el módulo en el menú. Sin valor: solo la dueña. */
  roles?: readonly Role[];
  /** Ya funciona aunque su fase del plan sea posterior (se adelantó). */
  ready?: boolean;
};

const everyone = ["owner", "kitim", "luisao"] as const;

export const appNavigation: readonly NavItem[] = [
  { slug: "", roles: everyone, labelKey: "nav.dashboard", phase: 1 },
  { slug: "clientes", labelKey: "nav.clientes", phase: 1 },
  { slug: "prospectos", labelKey: "nav.prospectos", phase: 1 },
  // Pedido de Ivanna (30 dic 2026): para usar en el celular donde el cliente.
  { slug: "visitas", labelKey: "nav.visitas", phase: 2, ready: true },
  { slug: "cotizaciones", labelKey: "nav.cotizaciones", phase: 2, ready: true },
  { slug: "proyectos", roles: everyone, labelKey: "nav.proyectos", phase: 1 },
  { slug: "calendario", roles: everyone, labelKey: "nav.calendario", phase: 1 },
  { slug: "tareas", roles: everyone, labelKey: "nav.tareas", phase: 1 },
  // Pedido de Ivanna (31 dic 2026): un asistente por persona que conversa.
  { slug: "asistente", labelKey: "nav.asistente", phase: 3, ready: true },
  // Pedido de Ivanna (30 dic 2026): lo que el equipo cuenta por audio, foto o texto.
  { slug: "registros", labelKey: "nav.registros", phase: 3, ready: true },
  { slug: "ordenes-de-trabajo", roles: everyone, labelKey: "nav.ordenes", phase: 3, ready: true },
  // Adelantado a pedido de la dueña (dic 2026) para mostrar diseños a clientes.
  { slug: "modular-studio", labelKey: "nav.modularStudio", phase: 5, ready: true },
  { slug: "materiales", labelKey: "nav.materiales", phase: 2, ready: true },
  { slug: "inventario", labelKey: "nav.inventario", phase: 3, ready: true },
  { slug: "compras", labelKey: "nav.compras", phase: 3, ready: true },
  { slug: "proveedores", labelKey: "nav.proveedores", phase: 3, ready: true },
  { slug: "transporte", labelKey: "nav.transporte", phase: 3, ready: true },
  { slug: "finanzas", labelKey: "nav.finanzas", phase: 2, ready: true },
  { slug: "instalaciones", roles: everyone, labelKey: "nav.instalaciones", phase: 3, ready: true },
  { slug: "control-de-calidad", roles: everyone, labelKey: "nav.calidad", phase: 3, ready: true },
  { slug: "sitio-web", labelKey: "nav.sitioWeb", phase: 4, ready: true },
  { slug: "posventa", labelKey: "nav.posventa", phase: 3, ready: true },
  { slug: "marketing", labelKey: "nav.marketing", phase: 6, ready: true },
  { slug: "reportes", labelKey: "nav.reportes", phase: 6, ready: true },
  { slug: "configuracion", roles: everyone, labelKey: "nav.configuracion", phase: 1 },
] as const;

export function appHref(item: NavItem): string {
  return item.slug ? `/app/${item.slug}` : "/app";
}

/**
 * Módulos visibles en el menú para un rol. Cuenta pendiente: ninguno.
 * La Dueña ve todo (también lo que está en construcción). Kitim (co-dueño) ve
 * todos los módulos que ya funcionan. Luisao, solo los suyos. A Kitim y Luisao
 * no se les muestran módulos "Próximamente", para que el menú sea simple.
 */
export function navigationFor(role: Role | null): NavItem[] {
  if (!role) return [];
  if (role === "owner") return [...appNavigation];
  return appNavigation.filter((item) => isReady(item) && (role === "kitim" || item.roles?.includes(role)));
}

export function isReady(item: NavItem): boolean {
  return item.phase === 1 || item.ready === true;
}

/** Módulos que aún no se construyen (se muestran como "Próximamente"). */
export const plannedModules = appNavigation.filter((item) => !isReady(item));
