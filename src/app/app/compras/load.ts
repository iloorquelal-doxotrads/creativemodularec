import "server-only";

import { getOpenProjectOptions } from "@/lib/data";
import { getSuppliers } from "@/lib/operations/load";
import { getMaterials } from "@/lib/quotes/load";
import type { CatalogOption } from "./ItemsEditor";

export async function getPurchaseFormData() {
  const [suppliers, projects, materials] = await Promise.all([getSuppliers(), getOpenProjectOptions(), getMaterials()]);
  const catalog: CatalogOption[] = materials.map((m) => ({ id: m.id, name: m.name, unit: m.unit, supplierId: m.supplier_id ?? null }));
  return { suppliers, projects, catalog };
}
