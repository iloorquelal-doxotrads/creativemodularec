/** Servicios (sección 3). Solo descripciones generales: sin proyectos ni cifras inventadas. */
export type Service = { slug: string; name: string; summary: string; icon: string };

export const services: readonly Service[] = [
  { slug: "cocinas", name: "Cocinas modulares", icon: "🍳", summary: "Alacenas altas y bajas, islas y despensas diseñadas con las medidas reales de tu cocina." },
  { slug: "closets", name: "Closets y walk-in closets", icon: "👔", summary: "Roperos y vestidores con cajones, maleteros y barras a la altura que necesitas." },
  { slug: "dormitorios", name: "Dormitorios", icon: "🛏️", summary: "Camas flotantes, veladores, cabeceras y muebles para aprovechar cada rincón." },
  { slug: "sala-tv", name: "Muebles de TV y sala", icon: "📺", summary: "Centros de entretenimiento, paneles y repisas con luces LED opcionales." },
  { slug: "home-office", name: "Home office y escritorios", icon: "💻", summary: "Escritorios y bibliotecas a medida para trabajar o estudiar en casa." },
  { slug: "banos", name: "Muebles de baño", icon: "🚿", summary: "Muebles para lavabo y gabinetes con tableros resistentes a la humedad." },
  { slug: "almacenamiento", name: "Repisas y almacenamiento", icon: "📚", summary: "Estanterías, despensas y soluciones para ordenar espacios pequeños." },
  { slug: "comercial", name: "Mobiliario comercial", icon: "🏬", summary: "Exhibidores, mostradores, recepciones y muebles para locales y oficinas." },
  { slug: "metalicas", name: "Estructuras metálicas", icon: "🔩", summary: "Bases, soportes y estructuras soldadas que combinan con la melamina." },
] as const;

/** Categorías internas (CRM, márgenes, proyectos). No cambiar: hay datos guardados con estos nombres. */
export const serviceCategories = [
  "Cocinas modulares",
  "Closets a medida",
  "Roperos",
  "Walk-in closets",
  "Dormitorios",
  "Camas flotantes",
  "Home office",
  "Escritorios",
  "Repisas y estanterías",
  "Muebles de baño",
  "Soluciones de almacenamiento",
  "Mobiliario comercial",
  "Recepciones",
  "Estructuras metálicas",
  "Proyectos de mobiliario personalizado",
] as const;
