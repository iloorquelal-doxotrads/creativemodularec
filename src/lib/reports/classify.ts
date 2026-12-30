import type { ReportKind } from "@/config/reports";

export function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

// En orden: gana la primera que coincide. "Falta" va antes que "terminé" para
// que "se terminó el pegamento" no cuente como un trabajo terminado.
const rules: [ReportKind, RegExp][] = [
  ["problema", /\b(problemas?|dan(o|ada|ado|aron|e)|romp(io|i|ieron)|rot[oa]s?|mal cortad[oa]s?|no (cuadra|entra|funciona|sirve|prende)n?|se cayo|golpead[oa]s?)\b/],
  ["compra", /\b(compr(e|o|amos|aron|ado|ando)|pague|pagamos|factura|recibo|me costo|costaron)\b/],
  ["material", /\b(falt(a|an|o|aron|aria)|necesit(o|amos|a)|se (acabo|acabaron|termino|terminaron|esta acabando)|no (hay|tengo|tenemos)|hay que comprar)\b/],
  ["terminado", /\b(termin(e|amos|ado|ada|ados|adas)|acab(e|amos)|ya (quedo|esta (listo|lista|hecho|instalado|armado))|instale|instalamos|entregue|entregamos|quedo list[oa])\b/],
  ["avance", /\b(voy|vamos|estoy|estamos|avan(ce|zamos|zando)|cort(e|amos|ando)|arm(e|amos|ando)|lij(e|amos|ando)|pint(e|amos|ando)|sold(e|amos|ando)|empece|empezamos)\b/],
];

/** Adivina de qué se trata lo que contó la persona. Se puede corregir con un toque. */
export function classifyReport(text: string | null | undefined): ReportKind {
  const t = normalize(text ?? "");
  return rules.find(([, re]) => re.test(t))?.[0] ?? "nota";
}

const generic = new Set([
  "mueble", "muebles", "cocina", "closet", "bano", "sala", "local", "comercial", "casa", "oficina", "para", "proyecto",
  "cliente", "senor", "senora", "puerta", "puertas", "cajon", "cajones", "dormitorio", "repisa", "escritorio", "medida",
  "modular", "nuevo", "nueva", "diseno", "melamina", "trabajo", "instalacion", "blanco", "negro", "madera", "del", "con",
]);

export type ProjectHint = { id: string; name: string; client: string | null };

/** Proyecto que se menciona en el texto. Solo si hay uno claramente mejor. */
export function guessProject(text: string | null | undefined, projects: readonly ProjectHint[]): string | null {
  const words = new Set(normalize(text ?? "").split(" "));
  const scored = projects.map((p) => {
    const keys = new Set(normalize(`${p.name} ${p.client ?? ""}`).split(" ").filter((w) => w.length >= 4 && !generic.has(w)));
    return { id: p.id, score: [...keys].filter((k) => words.has(k)).length };
  }).sort((a, b) => b.score - a.score);
  if (!scored.length || scored[0].score === 0) return null;
  return scored[1]?.score === scored[0].score ? null : scored[0].id;
}
