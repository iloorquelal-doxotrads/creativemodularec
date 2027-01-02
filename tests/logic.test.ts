import { describe, expect, it } from "vitest";
import {
  addDays, daysBetween, formatTime, fromDateTimeInput, isoDateInEcuador, mondayOf, parseDateInput, toDateTimeInput, todayInEcuador,
} from "@/lib/dates";
import { hoursByPerson, isProjectLate, isTaskOverdue, projectProgress, projectRiskReasons } from "@/lib/metrics";
import { normalizePhone, whatsappLink } from "@/lib/phone";
import { dbErrorMessage } from "@/lib/forms";
import { passwordProblem } from "@/lib/password";
import { buildCalendarItems, daysCovered } from "@/app/app/calendario/items";

describe("fechas en hora de Ecuador", () => {
  it("convierte entre el formulario y la base de datos sin correr la hora", () => {
    const iso = fromDateTimeInput("2026-12-10T08:30");
    expect(iso).toBe("2026-12-10T08:30:00-05:00");
    expect(toDateTimeInput("2026-12-10T13:30:00Z")).toBe("2026-12-10T08:30");
    expect(formatTime("2026-12-10T13:30:00Z")).toBe("08:30");
    expect(fromDateTimeInput("10/12/2026")).toBeNull();
  });
  it("calcula el día en Ecuador aunque en UTC ya sea mañana", () => {
    expect(isoDateInEcuador("2026-12-11T03:00:00Z")).toBe("2026-12-10");
    expect(todayInEcuador(new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-10");
  });
  it("lunes de la semana y suma de días", () => {
    expect(mondayOf("2026-12-10")).toBe("2026-12-07"); // jueves → lunes
    expect(mondayOf("2026-12-13")).toBe("2026-12-07"); // domingo
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-12-01", "2026-12-10")).toBe(9);
    expect(parseDateInput("2026-02-30x")).toBeNull();
  });
});

describe("teléfonos", () => {
  it("normaliza igual que la base de datos", () => {
    expect(normalizePhone("099 123 4567")).toBe("593991234567");
    expect(normalizePhone("+593 99 123 4567")).toBe("593991234567");
    expect(normalizePhone("")).toBeNull();
    expect(whatsappLink("0991234567")).toBe("https://wa.me/593991234567");
    expect(whatsappLink("0991234567", "¡Hola! ¿Qué tal?")).toBe(`https://wa.me/593991234567?text=${encodeURIComponent("¡Hola! ¿Qué tal?")}`);
  });
});

describe("alertas de proyectos y tareas", () => {
  const today = "2026-12-10";
  const now = new Date("2026-12-10T15:00:00Z"); // 10:00 en Ecuador
  it("proyecto atrasado solo si no está terminado", () => {
    expect(isProjectLate({ status: "fabricacion", planned_delivery: "2026-12-09" }, today)).toBe(true);
    expect(isProjectLate({ status: "entregado", planned_delivery: "2026-12-09" }, today)).toBe(false);
    expect(isProjectLate({ status: "fabricacion", planned_delivery: null }, today)).toBe(false);
  });
  it("en riesgo: entrega cercana sin pasar control de calidad, o tareas bloqueadas/atrasadas", () => {
    expect(projectRiskReasons({ status: "fabricacion", planned_delivery: "2026-12-14" }, [], today, now)).toHaveLength(1);
    expect(projectRiskReasons({ status: "control_calidad", planned_delivery: "2026-12-14" }, [], today, now)).toHaveLength(0);
    expect(projectRiskReasons({ status: "fabricacion", planned_delivery: "2027-02-01" }, [], today, now)).toHaveLength(0);
    const tasks = [
      { project_id: "p1", status: "bloqueada", due_date: null, ends_at: null },
      { project_id: "p1", status: "pendiente", due_date: "2026-12-01", ends_at: null },
      { project_id: "p2", status: "bloqueada", due_date: null, ends_at: null },
    ];
    expect(projectRiskReasons({ id: "p1", status: "armado", planned_delivery: null }, tasks, today, now)).toEqual(["1 tarea bloqueada", "1 tarea atrasada"]);
  });
  it("tarea atrasada por fecha límite o por fin de horario", () => {
    expect(isTaskOverdue({ status: "pendiente", due_date: "2026-12-09", ends_at: null }, today, now)).toBe(true);
    expect(isTaskOverdue({ status: "pendiente", due_date: "2026-12-10", ends_at: null }, today, now)).toBe(false);
    expect(isTaskOverdue({ status: "en_progreso", due_date: null, ends_at: "2026-12-10T14:00:00Z" }, today, now)).toBe(true);
    expect(isTaskOverdue({ status: "completada", due_date: "2026-12-01", ends_at: null }, today, now)).toBe(false);
  });
  it("avance del proyecto según tareas", () => {
    expect(projectProgress([])).toBeNull();
    expect(projectProgress([{ status: "completada" }, { status: "en_progreso", progress: 50 }, { status: "cancelada" }])).toBe(75);
  });
  it("horas por persona dentro de la semana", () => {
    const h = hoursByPerson(
      [
        { profile_id: "k", starts_at: "2026-12-07T13:00:00Z", ends_at: "2026-12-07T17:00:00Z" },
        { profile_id: "k", starts_at: "2026-12-06T23:00:00Z", ends_at: "2026-12-07T07:00:00Z" }, // empieza antes del lunes 05:00Z
      ],
      new Date("2026-12-07T05:00:00Z"),
      new Date("2026-12-14T05:00:00Z"),
    );
    expect(h.get("k")).toBe(6);
  });
});

describe("calendario", () => {
  it("un trabajo de varios días aparece en cada día", () => {
    expect(daysCovered("2026-12-07T13:00:00Z", "2026-12-09T22:00:00Z")).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
    expect(daysCovered("2026-12-07T13:00:00Z", "2026-12-08T05:00:00Z")).toEqual(["2026-12-07"]); // termina a medianoche
  });
  it("filtra por persona y oculta entregas de proyecto en vista personal", () => {
    const base = { number: 1, kind: "instalacion", status: "pendiente", due_date: null, projects: null };
    const input = {
      scheduled: [
        { ...base, id: "a", title: "Instalar", starts_at: "2026-12-07T14:00:00Z", ends_at: "2026-12-07T18:00:00Z", task_assignees: [{ profile_id: "k" }, { profile_id: "l" }] },
        { ...base, id: "b", title: "Soldar", starts_at: "2026-12-08T14:00:00Z", ends_at: "2026-12-08T18:00:00Z", task_assignees: [{ profile_id: "l" }] },
      ],
      dueOnly: [],
      events: [],
      projects: [{ id: "p", code: "CM-2026-0001", name: "X", planned_delivery: "2026-12-09", delivery_confirmed: false }],
    };
    expect(buildCalendarItems(input)).toHaveLength(3);
    const kitim = buildCalendarItems({ ...input, person: "k" });
    expect(kitim.map((i) => i.title)).toEqual(["Instalar"]);
  });
});

describe("mensajes de error en español", () => {
  it("traduce duplicados y reglas", () => {
    expect(dbErrorMessage({ code: "23505", message: 'duplicate key value violates unique constraint "clients_whatsapp_unique"' })).toMatch(/WhatsApp/);
    expect(dbErrorMessage({ code: "23514", message: 'new row violates check constraint "leads_next_action_required"' })).toMatch(/próxima acción/);
    expect(dbErrorMessage({ code: "42501", message: "permission denied for table clients" })).toBe("No tienes permiso para hacer esto.");
    expect(dbErrorMessage({ code: "42501", message: "Solo la dueña puede cancelar tareas." })).toBe("Solo la dueña puede cancelar tareas.");
  });
  it("contraseñas seguras", () => {
    expect(passwordProblem("corta")).not.toBeNull();
    expect(passwordProblem("sinmayusculas123")).not.toBeNull();
    expect(passwordProblem("Creative2026Modular")).toBeNull();
  });
});
