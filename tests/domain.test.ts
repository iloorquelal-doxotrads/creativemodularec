import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  clientCategories, eventKinds, leadActivityKinds, leadSources, leadStages, priorities, projectStatuses, projectWorkflows,
  taskCommentKinds, taskKinds, taskRecurrences, taskStatuses,
} from "@/config/domain";
import { navigationFor } from "@/config/navigation";

const sql = readFileSync(new URL("../supabase/migrations/20261210024528_nucleo_creativeos.sql", import.meta.url), "utf8");

/** Valores del check "<column> ... in (...)" que siguen a una columna dentro de una tabla. */
function checkValues(table: string, column: string): string[] {
  const start = sql.indexOf(`create table public.${table} (`);
  const body = sql.slice(start, sql.indexOf("\n);", start));
  const re = new RegExp(`\\n\\s+${column}\\s[^\\n]*check \\(${column} in([\\s\\S]*?)\\)\\)`, "m");
  const m = re.exec(body);
  if (!m) throw new Error(`No encontré el check de ${table}.${column}`);
  return [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
}

describe("los valores de la interfaz coinciden con la base de datos", () => {
  const cases: [string, string, readonly string[]][] = [
    ["clients", "category", clientCategories.values],
    ["clients", "source", leadSources.values],
    ["leads", "stage", leadStages.values],
    ["leads", "source", leadSources.values],
    ["lead_activities", "kind", leadActivityKinds.values],
    ["projects", "status", projectStatuses.values],
    ["projects", "priority", priorities.values],
    ["projects", "workflow", projectWorkflows.values],
    ["tasks", "kind", taskKinds.values],
    ["tasks", "status", taskStatuses.values],
    ["tasks", "recurrence", taskRecurrences.values],
    ["task_comments", "kind", taskCommentKinds.values],
    ["calendar_events", "kind", eventKinds.values],
  ];
  it.each(cases)("%s.%s", (table, column, values) => {
    expect([...values].sort()).toEqual(checkValues(table, column).sort());
  });

  it("tiene las 9 etapas del embudo y los 17 estados de proyecto del documento maestro", () => {
    expect(leadStages.values).toHaveLength(9);
    expect(projectStatuses.values).toHaveLength(17);
    expect(taskStatuses.values).toHaveLength(7);
  });
});

describe("menú por rol", () => {
  it("la dueña ve los 25 módulos", () => {
    expect(navigationFor("owner")).toHaveLength(25);
  });
  it("Kitim (co-dueño) ve los módulos que ya funcionan, sin los de 'Próximamente'", () => {
    const slugs = navigationFor("kitim").map((i) => i.slug);
    expect(slugs).toEqual(["", "clientes", "prospectos", "visitas", "cotizaciones", "proyectos", "calendario", "tareas", "asistente", "registros", "ordenes-de-trabajo", "modular-studio", "materiales", "inventario", "compras", "proveedores", "transporte", "finanzas", "instalaciones", "control-de-calidad", "sitio-web", "posventa", "marketing", "reportes", "configuracion"]);
  });
  it("Luisao no ve clientes, prospectos ni finanzas", () => {
    const slugs = navigationFor("luisao").map((i) => i.slug);
    expect(slugs).toEqual(["", "proyectos", "calendario", "tareas", "ordenes-de-trabajo", "instalaciones", "control-de-calidad", "configuracion"]);
  });
  it("una cuenta sin rol no ve nada", () => {
    expect(navigationFor(null)).toEqual([]);
  });
});
