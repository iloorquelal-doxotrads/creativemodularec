import { describe, expect, it } from "vitest";
import { agendaContext, cleanHistory, parseAnswer, plainAgenda, type AgendaData } from "@/lib/assistant/agenda";

const today = "2026-12-31";
const task = { status: "pendiente", due_date: null, starts_at: null, people: ["Ivanna"], mine: true, project: null, blocked_reason: null };
const data: AgendaData = {
  tasks: [
    { ...task, title: "Enviar cotización", due_date: "2026-12-29" },
    { ...task, title: "Cortar tableros", due_date: today, people: ["Kitim"], mine: false },
    { ...task, title: "Pedir canto", people: [], status: "bloqueada", blocked_reason: "sin proveedor" },
  ],
  // 03:00 UTC del 1 de enero todavía es 31 de diciembre, 22:00, en Ecuador
  events: [{ title: "Llamada", starts_at: "2027-01-01T03:00:00Z", location: null, project: null }, { title: "Medir cocina", starts_at: "2027-01-01T15:00:00Z", location: "Manta", project: "Cocina" }],
  leads: [{ client: "Génesis", title: "Estética", stage: "diseno", next_action: "Preparar cotización", next_action_at: "2027-01-04T14:00:00Z" }],
  projects: [{ name: "Cocina", client: "María", status: "armado", planned_delivery: "2027-03-01" }],
};

describe("asistente", () => {
  it("ordena lo pendiente por día en hora de Ecuador", () => {
    const c = agendaContext(data, today);
    const at = (s: string) => { const i = c.indexOf(s); expect(i, s).toBeGreaterThan(-1); return i; };
    const order = ["ATRASADO:", "Enviar cotización", "HOY, ", "22:00 Cita: Llamada", "Cortar tableros — Kitim", "MAÑANA, ", "10:00 Cita: Medir cocina en Manta [Cocina]", "09:00 Cliente Génesis: Preparar cotización", "MÁS ADELANTE:", "Entrega prometida: Cocina de María", "SIN FECHA:", "detenida: sin proveedor", "PROYECTOS EN CURSO:"].map(at);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
  it("sin IA, muestra lo atrasado, hoy y mañana de la persona", () => {
    const t = plainAgenda(data, today);
    expect(t).toContain("Atrasado:\n- Tarea: Enviar cotización");
    expect(t).not.toContain("Cortar tableros");
    expect(plainAgenda({ tasks: [], events: [], leads: [], projects: [] }, today)).toBe("Hoy: nada pendiente.\n\nMañana: nada pendiente.");
  });
  it("lee la respuesta de la IA y descarta lo que no sirve", () => {
    expect(parseAnswer({ type: "respuesta", reply: "**Hoy** tienes una cita" })).toEqual({ type: "respuesta", reply: "Hoy tienes una cita" });
    expect(parseAnswer('{"type":"registrar","reply":""}')).toEqual({ type: "registrar", reply: "" });
    expect(parseAnswer({ type: "respuesta", reply: " " })).toBeNull();
    expect(parseAnswer("hola")).toBeNull();
  });
  it("limpia el historial", () => {
    expect(cleanHistory("x")).toEqual([]);
    expect(cleanHistory([{ from: "system", text: "malo" }, null, ...Array.from({ length: 9 }, (_, i) => ({ from: "yo", text: `m${i}` }))])).toHaveLength(6);
  });
});
