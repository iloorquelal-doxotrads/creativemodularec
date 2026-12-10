import type { Tone } from "./Card";

export function taskStatusTone(s: string): Tone {
  return ({ pendiente: "neutral", lista: "cyan", en_progreso: "blue", bloqueada: "red", en_revision: "amber", completada: "green", cancelada: "neutral" } as Record<string, Tone>)[s] ?? "neutral";
}

export function priorityTone(p: string): Tone {
  return ({ baja: "neutral", media: "blue", alta: "amber", urgente: "red" } as Record<string, Tone>)[p] ?? "neutral";
}

export function leadStageTone(s: string): Tone {
  return s === "ganado" ? "green" : s === "perdido" ? "neutral" : "blue";
}

export function projectStatusTone(s: string): Tone {
  if (s === "cancelado") return "neutral";
  if (["entregado", "posventa", "cerrado"].includes(s)) return "green";
  if (["prospecto", "diseno", "cotizacion", "esperando_aprobacion", "esperando_anticipo"].includes(s)) return "cyan";
  return "blue";
}

export function quoteStatusTone(s: string): Tone {
  return ({ borrador: "neutral", enviada: "cyan", aprobada: "green", rechazada: "amber", anulada: "neutral", reemplazada: "neutral" } as Record<string, Tone>)[s] ?? "neutral";
}
