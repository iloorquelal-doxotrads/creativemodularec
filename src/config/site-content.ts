/**
 * Textos del inicio, tomados de la página que hizo Ivanna para la empresa (dic 2026).
 * Las cifras son las que ella dio; la empresa empezó el 9 de enero de 2019. En electricidad hay experiencia, no una certificación confirmada: no decir "certificado".
 */
export const story = [
  "CreativeModularEC nació como un proyecto familiar impulsado por la creatividad, la experiencia práctica y la visión de transformar espacios ordinarios en ambientes modernos y funcionales.",
  "La empresa fue construida por una familia que unió conocimientos en diseño, fabricación, construcción e instalaciones eléctricas para crear soluciones integrales tanto para hogares como para espacios comerciales.",
  "Nuestro enfoque se basa en crear espacios visualmente impactantes que funcionen para la vida real: hogares que inspiran, oficinas funcionales y ambientes comerciales que destacan.",
] as const;

/** Textos elegidos por Ivanna (30 dic 2026). */
export const family = {
  title: "Un negocio familiar, hecho en Ecuador.",
  body: "Somos una familia ecuatoriana que diseña y fabrica muebles a tu medida.",
} as const;

export const paymentTerms =
  "Iniciamos tu proyecto con un anticipo del 50\u00a0% al aprobar la cotización. El 50\u00a0% restante se cancela contra entrega, en efectivo o transferencia bancaria.";

/**
 * Experiencia del EQUIPO, anterior a la empresa (que es de 2019): esas obras fueron para otras empresas.
 * No escribir que CreativeModularEC las hizo.
 */
export const electricExperience =
  "En CreativeModularEC, nuestro equipo tiene experiencia en instalaciones eléctricas desde 2014, en obras como el nuevo IESS de Manta, los muelles de Jaramijó y San Mateo y BanEcuador en Bahía, además de urbanizaciones, residencias y locales comerciales.";

export const serviceGroups = [
  { icon: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 17h6M17 14v6", title: "Mobiliario y diseño interior",
    body: "Diseñamos, fabricamos e instalamos muebles personalizados con acabados premium.",
    items: ["Closets a medida", "Cocinas integrales", "Dormitorios personalizados", "Oficinas funcionales", "Mobiliario comercial", "Muebles personalizados"] },
  { icon: "M13 3L5 14h6l-1 7 8-11h-6z", title: "Soluciones eléctricas",
    body: "Instalaciones eléctricas modernas y seguras. Nuestro equipo tiene experiencia desde 2014.",
    items: ["Instalaciones residenciales", "Instalaciones comerciales", "Iluminación LED arquitectónica", "Gestión de cableado oculto", "Instalación de TV y multimedia", "Remodelación eléctrica"] },
  { icon: "M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5", title: "Remodelaciones",
    body: "Transformamos cocinas, baños y espacios completos con visión contemporánea.",
    items: ["Renovaciones modernas integrales", "Optimización de espacios", "Transformaciones de interiores", "Soluciones de diseño funcional"] },
] as const;

export const processSteps = [
  { title: "Idea", body: "Nos reunimos contigo para entender tu visión, necesidades y presupuesto. Todo proyecto nace de una conversación." },
  { title: "Diseño 3D", body: "Tomamos las medidas reales y creamos renders y planos detallados, para que veas tu mueble antes de fabricarlo." },
  { title: "Fabricación", body: "Construimos cada elemento con precisión en nuestro taller, con controles de calidad." },
  { title: "Instalación", body: "Ejecutamos la instalación con profesionalismo, limpieza y atención a cada detalle de tu proyecto." },
] as const;

export const values = [
  { title: "Diseño", body: "Creemos que el buen diseño transforma vidas. Cada proyecto es una oportunidad de crear algo extraordinario." },
  { title: "Calidad", body: "Usamos buenos materiales y procesos rigurosos porque tu espacio merece lo mejor." },
  { title: "Innovación", body: "Combinamos tecnología 3D, técnicas modernas y visión arquitectónica en cada trabajo." },
] as const;

export const facts = [
  { value: "150", label: "Proyectos, aproximadamente" },
  { value: "2019", label: "Año en que empezamos" },
  { value: "100%", label: "Compromiso" },
  { value: "3D", label: "Visualización en cada proyecto" },
] as const;
