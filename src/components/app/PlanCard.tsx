"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fileReport, planReport, type Filed, type PlanResult } from "@/app/app/registros/actions";
import { formatDate } from "@/lib/dates";
import type { PlanItem } from "@/lib/reports/plan";

const control = "mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base text-ink";

function Input({ label, ...props }: { label: string } & React.ComponentProps<"input">) {
  return <label className="block text-sm font-medium">{label}<input className={control} {...props} /></label>;
}

export function FiledLinks({ filed }: { filed: Filed[] }) {
  return (
    <div className="rounded-xl bg-emerald-50 p-3">
      <p className="font-bold text-success">✓ Quedó guardado en:</p>
      <ul className="mt-1 space-y-1">
        {filed.map((f, i) => <li key={i}><Link href={f.href} className="inline-block py-1 text-base font-semibold text-brand-deep underline">{f.label}</Link></li>)}
      </ul>
    </div>
  );
}

const expenseHref = (detail: string, amount: number | null, project: string | null) =>
  `/app/finanzas/nuevo?tipo=gasto${project ? `&proyecto=${project}` : ""}&detalle=${encodeURIComponent(amount ? `${detail} ($${amount})` : detail)}`;

/** Muestra dónde va lo que se contó. Un toque en "Sí, guardar" lo deja en su área. */
export function PlanCard({ reportId, auto = false, onFiled }: { reportId: string; auto?: boolean; onFiled?: () => void }) {
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());
  const [editing, setEditing] = useState<number | null>(null);
  const [state, setState] = useState<"espera" | "pensando" | "listo" | "guardando">(auto ? "pensando" : "espera");
  const [error, setError] = useState<string | null>(null);
  const [filed, setFiled] = useState<Filed[] | null>(null);
  const asked = useRef(false);

  async function load() {
    const res = await planReport(reportId).catch((): PlanResult => ({ items: [], projectId: null, team: [], error: "No hay señal para ordenarlo. Tu registro sí quedó guardado." }));
    setPlan(res);
    setItems(res.items);
    setError(res.error ?? null);
    // Si falta el WhatsApp de un cliente nuevo, se abre ese cuadro de una vez.
    const missing = res.items.findIndex((i) => i.type === "prospecto" && !i.client_id && !i.whatsapp);
    setEditing(missing >= 0 ? missing : null);
    setState("listo");
  }

  useEffect(() => {
    if (!auto || asked.current) return;
    asked.current = true;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (filed) return <FiledLinks filed={filed} />;
  if (state === "espera") {
    return <button type="button" onClick={() => { setState("pensando"); void load(); }} className="min-h-12 w-full rounded-xl border border-brand-blue bg-blue-50 px-4 text-base font-bold text-brand-deep">✨ Ver dónde guardarlo</button>;
  }
  if (state === "pensando") return <p className="animate-pulse rounded-xl bg-white p-3 text-base font-semibold text-brand-deep" aria-live="polite">Viendo dónde va…</p>;

  const expenses = items.filter((i) => i.type === "gasto");
  const rows = items.map((item, n) => ({ item, n })).filter(({ item }) => item.type !== "gasto");
  if (!rows.length && !expenses.length) {
    return error ? <p role="alert" className="text-base text-ink-muted">{error}</p> : auto ? null : <p className="text-base text-ink-muted">No encontré nada para mover a otra área. Puedes marcarlo como listo.</p>;
  }

  const set = (n: number, change: object) => setItems((list) => list.map((x, k) => (k === n ? ({ ...x, ...change } as PlanItem) : x)));
  const leadOff = items.some((i, n) => i.type === "prospecto" && off.has(n));
  const isOff = (item: PlanItem, n: number) => off.has(n) || (item.type === "historial" && !item.lead_id && leadOff);
  const chosen = rows.filter(({ item, n }) => !isOff(item, n)).map(({ item }) => item);

  async function save() {
    setState("guardando");
    setError(null);
    const res = await fileReport(reportId, plan?.projectId ?? null, chosen)
      .catch((): { filed?: Filed[]; error?: string } => ({ error: "No hay señal. Toca “Sí, guardar” otra vez: no se va a repetir." }));
    if (res.filed) { setFiled(res.filed); onFiled?.(); } else setError(res.error ?? "No se pudo guardar. Inténtalo otra vez.");
    setState("listo");
  }

  const person = (id: string | null) => plan?.team.find((t) => t.id === id)?.full_name.split(" ")[0] ?? "Sin asignar";
  const view = (i: PlanItem, n: number): { icon: string; area: string; main: string; extra: string; form: ReactNode } => {
    switch (i.type) {
      case "prospecto": return {
        icon: "👤", area: i.client_id ? "Trabajo nuevo de un cliente" : "Cliente nuevo", main: `${i.name}: ${i.title}`,
        extra: `Sigue: ${i.next_action} · ${formatDate(i.next_date)}`,
        form: <>
          {i.client_id ? null : <>
            <Input label="Nombre" value={i.name} maxLength={200} onChange={(e) => set(n, { name: e.target.value })} />
            <Input label="WhatsApp" type="tel" inputMode="tel" value={i.whatsapp} maxLength={40} placeholder="099 123 4567" onChange={(e) => set(n, { whatsapp: e.target.value })} />
          </>}
          <Input label="Qué necesita" value={i.title} maxLength={200} onChange={(e) => set(n, { title: e.target.value })} />
          <Input label="Qué sigue" value={i.next_action} maxLength={300} onChange={(e) => set(n, { next_action: e.target.value })} />
          <Input label="Para cuándo" type="date" value={i.next_date} onChange={(e) => set(n, { next_date: e.target.value })} />
        </>,
      };
      case "historial": return {
        icon: "🗒️", area: `Historial de ${i.name}`, main: i.body, extra: formatDate(i.date),
        form: <>
          <label className="block text-sm font-medium">Qué pasó<textarea rows={3} maxLength={1000} className={control} value={i.body} onChange={(e) => set(n, { body: e.target.value })} /></label>
          <Input label="Fecha" type="date" value={i.date} onChange={(e) => set(n, { date: e.target.value })} />
        </>,
      };
      case "tarea": return {
        icon: "✅", area: "Tarea", main: i.title, extra: `${person(i.assignee)}${i.due_date ? ` · hasta ${formatDate(i.due_date)}` : " · sin fecha"}`,
        form: <>
          <Input label="Qué hay que hacer" value={i.title} maxLength={200} onChange={(e) => set(n, { title: e.target.value })} />
          <label className="block text-sm font-medium">Quién
            <select className={control} value={i.assignee ?? ""} onChange={(e) => set(n, { assignee: e.target.value || null })}>
              <option value="">Sin asignar</option>
              {plan?.team.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </select>
          </label>
          <Input label="Para cuándo" type="date" value={i.due_date ?? ""} onChange={(e) => set(n, { due_date: e.target.value || null })} />
        </>,
      };
      case "cita": return {
        icon: "📅", area: "Calendario", main: i.title, extra: `${formatDate(i.date)}, ${i.time}${i.location ? ` · ${i.location}` : ""}`,
        form: <>
          <Input label="Título" value={i.title} maxLength={200} onChange={(e) => set(n, { title: e.target.value })} />
          <Input label="Fecha" type="date" value={i.date} onChange={(e) => set(n, { date: e.target.value })} />
          <Input label="Hora" type="time" value={i.time} onChange={(e) => set(n, { time: e.target.value })} />
          <Input label="Lugar" value={i.location} maxLength={300} onChange={(e) => set(n, { location: e.target.value })} />
        </>,
      };
      case "material": return {
        icon: "📦", area: "Pedido de material", main: `${i.quantity} ${i.unit} · ${i.description}`, extra: "",
        form: <>
          <Input label="Material" value={i.description} maxLength={200} onChange={(e) => set(n, { description: e.target.value })} />
          <Input label="Cantidad" type="number" min="0" step="any" inputMode="decimal" value={i.quantity} onChange={(e) => set(n, { quantity: e.target.value })} />
        </>,
      };
      default: return { icon: "", area: "", main: "", extra: "", form: null };
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-brand-blue bg-white p-4">
      <p className="text-lg font-bold text-brand-deep">{rows.length ? "Esto entendí. ¿Lo guardo así?" : "Parece un gasto"}</p>
      {rows.length ? (
        <ul className="space-y-2">
          {rows.map(({ item, n }) => {
            const v = view(item, n), hidden = isOff(item, n);
            return (
              <li key={n} className={`rounded-xl border border-line p-3 ${hidden ? "opacity-50" : ""}`}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" checked={!hidden} aria-label={`Guardar: ${v.area}`} className="mt-1 h-6 w-6 shrink-0 accent-[var(--color-brand-blue)]"
                    onChange={() => setOff((s) => { const t = new Set(s); if (!t.delete(n)) t.add(n); return t; })} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink-muted"><span aria-hidden>{v.icon}</span> {v.area}</p>
                    <p className="break-words text-base font-semibold">{v.main}</p>
                    {v.extra ? <p className="text-sm text-ink-muted">{v.extra}</p> : null}
                  </div>
                  <button type="button" aria-expanded={editing === n} onClick={() => setEditing(editing === n ? null : n)} className="min-h-11 px-2 text-sm font-semibold text-brand-blue">{editing === n ? "Cerrar" : "Corregir"}</button>
                </div>
                {editing === n && !hidden ? <div className="mt-3 space-y-2 border-t border-line pt-3">{v.form}</div> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-base text-danger">{error}</p> : null}
      {rows.length ? (
        <button type="button" disabled={state === "guardando" || !chosen.length} onClick={save} className="min-h-14 w-full rounded-2xl bg-success text-lg font-bold text-white disabled:opacity-50">
          {state === "guardando" ? "Guardando…" : "Sí, guardar"}
        </button>
      ) : null}
      {expenses.map((e, k) => e.type === "gasto" ? (
        <p key={k} className="text-base">🛒 {e.detail}{e.amount ? ` ($${e.amount})` : ""}. <Link className="font-semibold text-brand-deep underline" href={expenseHref(e.detail, e.amount, plan?.projectId ?? null)}>Registrar el gasto</Link></p>
      ) : null)}
    </div>
  );
}
