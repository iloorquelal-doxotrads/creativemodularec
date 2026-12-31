import { describe, expect, it } from "vitest";
import { checkItems, parseDraft, resolvePlan, type Draft, type PlanContext } from "@/lib/reports/plan";

const ivanna = "aaaaaaaa-0000-4000-8000-000000000001", kitim = "aaaaaaaa-0000-4000-8000-000000000002";
const client = "cccccccc-0000-4000-8000-000000000001", lead = "dddddddd-0000-4000-8000-000000000001";
const ctx: PlanContext = {
  today: "2026-12-30", authorId: ivanna, clients: [], leads: [], projectClientIds: [],
  team: [{ id: ivanna, full_name: "Ivanna Loor" }, { id: kitim, full_name: "Kitim Velásquez" }],
};
const item = (o: object) => ({ type: "tarea", title: "", kind: "", date: "", time: "", who: "", place: "", quantity: 0, unit: "", amount: 0, ...o });
const draft = (client: object, items: object[]) => parseDraft({ client: { name: "", phone: "", need: "", ...client }, items: items.map(item) }) as Draft;

// Como el primer audio real: visita pasada, medidas tomadas, falta diseño y cotización.
const visit = draft({ name: "Génesis Párraga", need: "Muebles para estética capilar" }, [
  { type: "historial", kind: "visita", title: "Se visitó el local y se tomaron medidas", date: "2026-12-15" },
  { title: "Hacer el diseño y la cotización", kind: "diseno" },
]);

describe("ubicar registros", () => {
  it("cliente nuevo: propone prospecto, historial y tarea; pide el WhatsApp", () => {
    const items = resolvePlan(visit, ctx);
    expect(items.map((i) => i.type)).toEqual(["prospecto", "historial", "tarea"]);
    expect(items[0]).toMatchObject({ client_id: null, name: "Génesis Párraga", next_action: "Hacer el diseño y la cotización", next_date: "2026-12-31" });
    expect(items[1]).toMatchObject({ lead_id: null, kind: "visita", date: "2026-12-15" });
    expect(items[2]).toMatchObject({ title: "Hacer el diseño y la cotización · Génesis Párraga", assignee: ivanna, due_date: null });
    expect(checkItems(items)).toMatchObject({ error: expect.stringContaining("WhatsApp de Génesis") });
    expect(checkItems([{ ...items[0], whatsapp: "099 123 4567" }, ...items.slice(1)])).toHaveProperty("items.length", 3);
    expect(checkItems(items.slice(1))).toMatchObject({ error: expect.stringContaining("Cliente nuevo") });
  });

  it("cliente con prospecto abierto: usa el mismo, sin duplicar (aunque falten tildes)", () => {
    const items = resolvePlan(visit, { ...ctx, clients: [{ id: client, full_name: "Genesis Párraga" }], leads: [{ id: lead, client_id: client }] });
    expect(items.map((i) => i.type)).toEqual(["historial", "tarea"]);
    expect(items[0]).toMatchObject({ lead_id: lead });
    expect(checkItems(items)).toHaveProperty("items.length", 2);
  });

  it("cliente con proyecto en curso no vuelve a ser prospecto; dos con el mismo nombre no se adivinan", () => {
    const one = { ...ctx, clients: [{ id: client, full_name: "Génesis Párraga" }] };
    expect(resolvePlan(visit, { ...one, projectClientIds: [client] }).map((i) => i.type)).toEqual(["tarea"]);
    expect(resolvePlan(visit, one)[0]).toMatchObject({ type: "prospecto", client_id: client });
    const two = [...one.clients, { id: lead, full_name: "Génesis Párraga Loor" }];
    expect(resolvePlan(visit, { ...ctx, clients: two })[0]).toMatchObject({ client_id: null });
  });

  it("materiales, citas, persona y gasto (el gasto nunca se guarda solo)", () => {
    const items = resolvePlan(draft({}, [
      { type: "material", title: "Bisagras", quantity: "4", unit: "par" }, { type: "material", title: "Pegamento", unit: "tarro" },
      { type: "cita", title: "Medir cocina", kind: "medicion", date: "2027-01-04", time: "10:00" }, { type: "cita", title: "Ver local" },
      { title: "Cortar tableros", who: "Kitim" }, { type: "gasto", title: "Tornillos", amount: 12.5 },
    ]), ctx);
    expect(items).toMatchObject([
      { quantity: 4, unit: "par" }, { quantity: 1, unit: "unidad" }, { type: "cita", time: "10:00" }, { type: "tarea", title: "Ver local" },
      { assignee: kitim }, { type: "gasto", amount: 12.5 },
    ]);
    expect(checkItems(items)).toHaveProperty("error");
    expect(checkItems(items.slice(0, 5))).toHaveProperty("items.length", 5);
  });

  it("tolera respuestas raras de la IA", () => {
    expect(parseDraft("no sé")).toBeNull();
    expect(parseDraft({})).toBeNull();
    expect(parseDraft('Aquí va: {"client":{},"items":[{"type":"borrar","title":"x"},{"type":"tarea","title":"Llamar","date":"2026-02-31","time":"99:99"}]}'))
      .toMatchObject({ client: { name: "" }, items: [{ title: "Llamar", date: null, time: null }] });
    expect(checkItems([])).toHaveProperty("error");
    expect(checkItems([null])).toHaveProperty("error");
  });
});
