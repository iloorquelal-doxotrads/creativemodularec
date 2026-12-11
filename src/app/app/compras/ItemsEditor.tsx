"use client";

import { useState } from "react";
import { materialUnits } from "@/config/quotes";

export type CatalogOption = { id: string; name: string; unit: string; supplierId: string | null };
type Row = { key: number; materialId: string; description: string; quantity: string; unit: string };

const control =
  "block w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2.5 text-base text-ink focus:border-brand-blue focus:outline-none sm:text-sm";

/**
 * Lista de lo que se pide. Cada fila: un material del catálogo (o escrito a
 * mano), la cantidad y la unidad. Se envía como item_material, item_desc,
 * item_qty e item_unit (en el mismo orden).
 */
export function ItemsEditor({ catalog, initial = [] }: {
  catalog: CatalogOption[];
  initial?: { materialId: string | null; description: string; quantity: number; unit: string }[];
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    initial.length
      ? initial.map((r, i) => ({ key: i, materialId: r.materialId ?? "", description: r.description, quantity: String(r.quantity).replace(".", ","), unit: r.unit }))
      : [{ key: 0, materialId: "", description: "", quantity: "1", unit: "unidad" }],
  );
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-ink">Qué hace falta <span className="text-danger">*</span></legend>
      {rows.map((r, i) => (
        <div key={r.key} className="space-y-2 rounded-xl border border-line bg-slate-50/60 p-3">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>{i + 1}.</span>
            {rows.length > 1 ? (
              <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="text-danger">Quitar</button>
            ) : null}
          </div>
          <input type="hidden" name="item_material" value={r.materialId} />
          <select aria-label="Material" className={control} value={r.materialId}
            onChange={(e) => {
              const m = byId.get(e.target.value);
              update(r.key, m ? { materialId: m.id, description: m.name, unit: m.unit } : { materialId: "", description: "" });
            }}>
            <option value="">✏️ Otro (escribirlo)</option>
            {catalog.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          {r.materialId ? <input type="hidden" name="item_desc" value={r.description} /> : (
            <input name="item_desc" aria-label="Qué es" placeholder="Por ejemplo: Lija 120" maxLength={200} className={control}
              value={r.description} onChange={(e) => update(r.key, { description: e.target.value })} />
          )}
          <div className="grid grid-cols-2 gap-2">
            <input name="item_qty" aria-label="Cantidad" inputMode="decimal" className={`${control} text-lg font-semibold`}
              value={r.quantity} onChange={(e) => update(r.key, { quantity: e.target.value })} />
            <select name="item_unit" aria-label="Unidad" className={control} value={r.unit} onChange={(e) => update(r.key, { unit: e.target.value })}>
              {materialUnits.list.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
            </select>
          </div>
        </div>
      ))}
      <button type="button"
        onClick={() => setRows((rs) => [...rs, { key: Math.max(...rs.map((x) => x.key)) + 1, materialId: "", description: "", quantity: "1", unit: "unidad" }])}
        className="w-full rounded-xl border-2 border-dashed border-brand-blue/50 py-3 text-base font-semibold text-brand-blue hover:bg-blue-50">
        + Agregar otra cosa
      </button>
    </fieldset>
  );
}
