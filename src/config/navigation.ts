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
};

const everyone = ["owner", "kitim", "luisao"] as const;

export const appNavigation: readonly NavItem[] = [
  { slug: "", roles: everyone, labelKey: "nav.dashboard", phase: 1 },
  { slug: "clientes", labelKey: "nav.clientes", phase: 1 },
  { slug: "prospectos", labelKey: "nav.prospectos", phase: 1 },
  { slug: "cotizaciones", labelKey: "nav.cotizaciones", phase: 2 },
  { slug: "proyectos", roles: everyone, labelKey: "nav.proyectos", phase: 1 },
  { slug: "calendario", roles: everyone, labelKey: "nav.calendario", phase: 1 },
  { slug: "tareas", roles: everyone, labelKey: "nav.tareas", phase: 1 },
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
  return appNavigation.filter((item) => item.phase === 1 && (role === "kitim" || item.roles?.includes(role)));
}

/** Módulos que aún no se construyen (se muestran como "Próximamente"). */
export const plannedModules = appNavigation.filter((item) => item.phase > 1);
