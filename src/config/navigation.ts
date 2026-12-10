import type { MessageKey } from "@/i18n";

/**
 * Módulos de CreativeOS (sección 7 del documento maestro).
 * `phase` indica en qué fase del plan se construye cada módulo.
 */
export type NavItem = {
  slug: string;
  labelKey: MessageKey;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
};

export const appNavigation: readonly NavItem[] = [
  { slug: "", labelKey: "nav.dashboard", phase: 1 },
  { slug: "clientes", labelKey: "nav.clientes", phase: 1 },
  { slug: "prospectos", labelKey: "nav.prospectos", phase: 1 },
  { slug: "cotizaciones", labelKey: "nav.cotizaciones", phase: 2 },
  { slug: "proyectos", labelKey: "nav.proyectos", phase: 1 },
  { slug: "calendario", labelKey: "nav.calendario", phase: 1 },
  { slug: "tareas", labelKey: "nav.tareas", phase: 1 },
  { slug: "ordenes-de-trabajo", labelKey: "nav.ordenes", phase: 3 },
  { slug: "modular-studio", labelKey: "nav.modularStudio", phase: 5 },
  { slug: "materiales", labelKey: "nav.materiales", phase: 2 },
  { slug: "inventario", labelKey: "nav.inventario", phase: 3 },
  { slug: "compras", labelKey: "nav.compras", phase: 3 },
  { slug: "proveedores", labelKey: "nav.proveedores", phase: 3 },
  { slug: "transporte", labelKey: "nav.transporte", phase: 3 },
  { slug: "finanzas", labelKey: "nav.finanzas", phase: 2 },
  { slug: "instalaciones", labelKey: "nav.instalaciones", phase: 3 },
  { slug: "control-de-calidad", labelKey: "nav.calidad", phase: 3 },
  { slug: "resenas", labelKey: "nav.resenas", phase: 4 },
  { slug: "posventa", labelKey: "nav.posventa", phase: 3 },
  { slug: "marketing", labelKey: "nav.marketing", phase: 6 },
  { slug: "reportes", labelKey: "nav.reportes", phase: 6 },
  { slug: "configuracion", labelKey: "nav.configuracion", phase: 1 },
] as const;

export function appHref(item: NavItem): string {
  return item.slug ? `/app/${item.slug}` : "/app";
}
