import { cornerRuns } from "./corner";
import { isCounter, isMade, templateOf } from "./library";
import { slattedWidth } from "./counter";
import { hingesPerDoor, modulePieces, slatCount, SLAT_GAP_MM, type HardwareItem, type Piece } from "./pieces";
import type { Layout, StudioModule } from "./types";
import { hasGoldTrim, hasHorizontalTrim, isLogoPanel, isPvcPanel, pvcGrid } from "./pvc";
import { cm } from "./units";
import { moduleNumbers } from "./validate";

/**
 * Manual de armado (guía GENERAL) para cada mueble del diseño.
 * Los pasos salen de cómo está construido el mueble (caja, panel, repisa…),
 * de sus puertas, cajones, repisas, luz LED, listones y si va sin jaladeras.
 * Cada taller tiene su método: es una guía para que nadie se salte un paso,
 * no reemplaza la experiencia de Kitim y Luisao.
 */

export type AssemblyGroup = {
  /** Números de los módulos iguales que usan estos mismos pasos. */
  numbers: number[];
  module: StudioModule;
  pieces: Piece[];
  hardware: HardwareItem[];
  steps: string[];
  /** Avisos importantes (seguridad o algo a confirmar). */
  warnings: string[];
};

export const generalTools = [
  "Flexómetro y escuadra",
  "Taladro atornillador con brocas de 3, 5 y 8 mm",
  "Broca de cazoleta de 35 mm (bisagras)",
  "Nivel de burbuja",
  "Prensas (sargentos)",
  "Tornillos para melamina (confirmat 7 × 50 mm o tornillo 4 × 40 mm)",
  "Tarugos (tacos) y tornillos para pared",
  "Plancha o pegadora de canto",
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function groupKey(m: StudioModule): string {
  return [m.template, m.width, m.height, m.depth, m.board, m.back, m.doors, m.drawers, m.shelves, m.divisions,
    m.led, m.slats, m.handleless, m.y >= 50 && m.y <= 200, m.y >= 1000, m.offset > 0, m.material ?? ""].join("|");
}

export function moduleSteps(m: StudioModule): { steps: string[]; warnings: string[] } {
  const tpl = templateOf(m.template);
  const steps: string[] = [];
  const warnings: string[] = [];
  const onFloor = m.y >= 50 && m.y <= 200;
  const hanging = m.y >= 1000;
  const tall = m.height >= 1500 && !hanging;

  steps.push("Revisa que estén todas las piezas de la lista y márcalas con lápiz con el número del mueble.");

  if (tpl.construction === "metal") {
    steps.push("Corta los perfiles según el plano y revisa escuadra antes de soldar.");
    steps.push("Suelda primero el marco de abajo y el de arriba; luego los parantes. Revisa que las diagonales midan igual.");
    steps.push("Pule las soldaduras, limpia y aplica fondo anticorrosivo y pintura.");
    warnings.push("Definir perfiles y espesores con Luisao antes de comprar.");
    return { steps, warnings };
  }

  if (tpl.construction === "esquinero") {
    const { back, arm, front, low } = cornerRuns(m);
    steps.push(front
      ? `Este mueble son tres cajas: el tramo de la pared (${cm(back.width)} cm), el tramo que sale (${cm(arm.width)} cm) y el de enfrente (${cm(front.width)} cm). Arma cada una por separado.`
      : `Este mueble son dos cajas: el tramo de la pared (${cm(back.width)} cm) y el tramo que sale (${cm(arm.width)} cm). Arma cada una por separado.`);
    steps.push(...moduleSteps(back).steps.slice(1, -1));
    steps.push(hanging
      ? "Fija en las paredes los colgadores a la altura marcada (con nivel). Cuelga primero el tramo de la pared, luego el que sale" + (front ? " y el de enfrente" : "") + ", y únelos con tornillos por dentro."
      : "En el local: coloca primero el tramo de la pared, luego el que sale" + (front ? " y el de enfrente" : "") + ", nivela y únelos con tornillos por dentro.");
    if (low) steps.push(front ? "Pon las tres cubiertas al final. Las dos esquinas de adentro quedan cerradas: ahí no se guarda nada." : "Pon las dos cubiertas al final. La esquina de adentro queda cerrada: ahí no se guarda nada.");
    if (tpl.sink) {
      steps.push("Marca el corte del fregadero con la plantilla que trae, córtalo en la cubierta del tramo que sale y sella el canto cortado con silicón antes de ponerlo. Deja sin repisa el espacio del sifón.");
      warnings.push("El fregadero necesita agua y desagüe: el plomero debe confirmar el recorrido y la caída del tubo antes de armar.");
    }
    warnings.push(front ? "Mide las tres paredes y revisa que las esquinas estén a escuadra antes de cortar." : "Mide las dos paredes y revisa que la esquina esté a escuadra antes de cortar.");
    return { steps, warnings };
  }

  if (isCounter(tpl.construction) || tpl.construction === "tocador") {
    steps.push("Pega canto en todos los bordes que quedan a la vista.");
    if (tpl.construction === "counter_recto") {
      if (m.slats) steps.push(`Marca en el frente la parte ranurada (${cm(slattedWidth(m))} cm) y fija por detrás los ${slatCount(slattedWidth(m))} listones, con ${cm(SLAT_GAP_MM)} cm entre cada uno. Usa un taco como plantilla.`);
      steps.push("Une el frente con los dos costados con escuadras y tornillos por dentro. Revisa que las diagonales midan igual.");
      steps.push("Pon el forro interior y la repisa alta (2 tableros pegados), dejando 2 cm de vuelo hacia afuera.");
      steps.push("Coloca el perfil dorado entre la parte ranurada y la lisa, y la base dorada metida hacia adentro.");
      if (isLogoPanel(m)) steps.push("Coloca el logo centrado en la parte lisa del frente, con plantilla y nivel.");
    } else if (tpl.construction === "counter_l") {
      steps.push("Une el frente con el costado largo formando la L y cierra los extremos. Revisa escuadra.");
      steps.push("Refuerza por dentro con escuadras cada 40 cm y coloca las cubiertas, dejando 2 cm de vuelo hacia afuera.");
      if (m.slats) steps.push("Pega los 3 perfiles decorativos en la esquina, a plomo y con la misma separación.");
    } else {
      steps.push("Fija el panel de respaldo a la pared con nivel, anclado con tarugos.");
      steps.push("Cuelga la repisa con cajones a 75 cm del piso, apoyada en escuadras ocultas, y pega el espejo encima.");
    }
    if (m.drawers > 0) steps.push(`Arma la cajonera de ${plural(m.drawers, "cajón", "cajones")}, prueba que corran suave y fíjala en su lugar.`);
    if (isCounter(tpl.construction)) steps.push("Coloca el escritorio interior a 75 cm del piso y deja un pasacables para la computadora.");
    if (m.led) {
      steps.push("Pega la cinta LED en perfil con difusor y prueba que encienda antes de cerrar.");
      warnings.push("Conectar el LED con la corriente cortada. La fuente debe quedar ventilada y fácil de alcanzar.");
    }
    if (isCounter(tpl.construction)) steps.push("En el local: nivela y fija el counter al piso o a la pared con escuadras ocultas.");
    return { steps, warnings };
  }

  if (tpl.construction === "panel" && isLogoPanel(m)) {
    steps.push(`Pide el logo en archivo vectorial (AI, PDF o SVG) e imprímelo a escala real: ${cm(m.width)} × ${cm(m.height)} cm.`);
    steps.push("Corta las letras en el tablero con CNC (o caladora siguiendo la plantilla). Lija y sella los cantos.");
    steps.push("Presenta las letras en la pared con la plantilla y marca con nivel dónde van los separadores.");
    if (m.led) steps.push("Pega la cinta LED por detrás de las letras, a 1 cm del borde, para que la luz salga como halo sobre la pared. Lleva el cable por un hueco detrás de una letra.");
    steps.push("Fija los separadores a la pared y luego las letras a los separadores (quedan a unos 3 cm de la pared).");
    warnings.push("El logo de la propuesta está reconstruido desde un render: para cortar hace falta el archivo original del cliente.");
    return { steps, warnings };
  }

  if (tpl.construction === "panel" && isPvcPanel(m)) {
    const g = pvcGrid(m.width, m.height);
    steps.push("Revisa que la pared esté limpia, seca y pareja. Si tiene huecos o desniveles, resánalos antes.");
    steps.push(`Marca con nivel el contorno del panel (${cm(m.width)} × ${cm(m.height)} cm)${g.xJoints.length ? ` y las uniones verticales a ${g.xJoints.map((x) => `${cm(x)} cm`).join(", ")} desde la izquierda` : ""}${g.yJoints.length ? ` y horizontales a ${g.yJoints.map((y) => `${cm(y)} cm`).join(", ")} desde abajo` : ""}.`);
    steps.push(`Corta ${g.sheets === 1 ? "la lámina" : `las ${g.sheets} láminas`} de 1,20 × 2,40 m a ${cm(g.pieceW)} × ${cm(g.pieceH)} cm con cuchilla o sierra de diente fino. Cuida que las vetas sigan la misma dirección.`);
    steps.push("Pega cada lámina con adhesivo para PVC en cordones verticales. Empieza por un lado y presiona con un rodillo o un paño, de arriba hacia abajo, para sacar el aire.");
    if (hasGoldTrim(m)) steps.push((hasHorizontalTrim(m) ? "Cuando el adhesivo seque, pega los apliques dorados sobre las uniones" : "Cuando el adhesivo seque, pega los apliques dorados solo sobre las uniones verticales (la unión horizontal queda sin aplique: sella con silicón blanco si se nota)") + ", rectos con el nivel. Corta las puntas a escuadra para que no se vean filos.");
    if (m.led) steps.push("Pega la cinta LED por detrás del contorno o en un perfil, y deja el cable hacia el punto de corriente más cercano.");
    steps.push("Retira el plástico protector de las láminas al final, cuando ya no haya trabajos de polvo cerca.");
    return { steps, warnings };
  }

  if (tpl.construction === "panel") {
    steps.push("Pega canto en los bordes que quedan a la vista.");
    if (m.slats) {
      steps.push(`Marca en el panel la posición de los ${slatCount(m.width)} listones, con ${cm(SLAT_GAP_MM)} cm entre cada uno. Usa un taco de ${cm(SLAT_GAP_MM)} cm como plantilla para que todos queden iguales.`);
      steps.push("Pega cada listón con cola y atorníllalo por detrás del panel (tornillo más corto que el espesor total, para que no salga al frente).");
    }
    if (m.led) steps.push("Pega la cinta LED por detrás, a 3 cm del borde, para que la luz salga de contorno. Deja el cable hacia el punto de corriente más cercano.");
    if (m.offset > 0) steps.push(`Este panel va separado ${cm(m.offset)} cm de la pared (forra una columna): fija primero listones de soporte a la columna y luego atornilla el panel a esos listones.`);
    else steps.push("Fija en la pared un listón de colgar (corte a 45°) bien nivelado y cuelga el panel. Asegura abajo con 2 tornillos ocultos.");
    return { steps, warnings };
  }

  if (tpl.construction === "repisa") {
    steps.push("Pega canto en los bordes a la vista.");
    steps.push(`Marca la altura en la pared con nivel (${cm(m.y)} cm desde el piso) y fija los soportes ocultos con tarugos.`);
    steps.push("Perfora el canto de atrás de la repisa a la medida de los soportes y deslízala hasta que quede pegada a la pared.");
    if (m.led) steps.push("Pega la cinta LED por debajo, cerca del borde de adelante, y lleva el cable pegado a la pared.");
    return { steps, warnings };
  }

  if (tpl.construction === "escritorio") {
    steps.push("Pega canto en los bordes a la vista.");
    steps.push("Une los dos costados al faldón con tornillos y revisa escuadra.");
    steps.push("Coloca el tablero encima y atorníllalo desde abajo con escuadras metálicas.");
    return { steps, warnings };
  }

  // Cajas
  steps.push("Pega canto en todos los bordes que quedan a la vista (frentes, repisas y bordes de adelante de la caja).");
  const drill: string[] = [];
  if (m.shelves > 0) drill.push("los huecos de los soportes de repisa en los laterales (5 mm)");
  if (m.doors > 0) drill.push(`las cazoletas de las bisagras en las puertas (35 mm, ${plural(hingesPerDoor(m.height), "bisagra", "bisagras")} por puerta aprox.)`);
  if (m.drawers > 0) drill.push("las líneas de las correderas en los laterales");
  if (drill.length) steps.push(`Antes de armar, perfora ${drill.join(", ")}. Es más fácil con las piezas sueltas.`);
  steps.push(tpl.construction === "caja_baja"
    ? "Une el piso y los 2 listones de arriba entre los dos laterales, con 3 tornillos por unión."
    : "Une el piso y el techo entre los dos laterales, con 3 tornillos por unión.");
  steps.push("Revisa escuadra: mide las dos diagonales de la caja; deben medir igual. Si no, empuja la esquina larga hasta igualarlas.");
  if (m.divisions > 0) steps.push(`Coloca ${plural(m.divisions, "la división", "las divisiones")} con tornillos desde el piso y el techo.`);
  if (m.back > 0) steps.push("Clava o grapa el fondo atrás, empezando por una esquina. El fondo mantiene la caja a escuadra.");
  if (m.led && !tpl.ledUnder) steps.push("Antes de poner las repisas, pasa el cable del LED por una perforación de 8 mm en el fondo. Usa perfil de aluminio con difusor para que la luz se vea pareja.");
  if (m.shelves > 0) steps.push(`Pon los soportes y ${plural(m.shelves * (m.divisions + 1), "la repisa", "las repisas")}.`);
  if (m.led && tpl.ledUnder) steps.push("Pega la cinta LED debajo del piso del mueble, cerca del borde de adelante, en perfil con difusor. Prueba que encienda antes de colgarlo.");
  else if (m.led) steps.push("Pega la cinta LED bajo el techo y bajo cada repisa, cerca del borde de adelante. Prueba que encienda antes de instalar.");
  if (onFloor) steps.push(`Atornilla las patas regulables debajo de la caja${m.led ? " y pega la cinta LED en la parte de abajo del zócalo, mirando al piso" : ""}. El zócalo se pone al final con clips, metido 5 cm hacia atrás.`);
  if (m.drawers > 0) {
    steps.push(`Arma ${plural(m.drawers, "el cajón", "los cajones")} (laterales, frente y trasera interior, fondo) y revisa escuadra.`);
    steps.push("Atornilla las correderas a la caja y al cajón. Mete el cajón y prueba que corra suave.");
    steps.push("Coloca el frente de cada cajón dejando 3 mm de luz entre frentes. Regula con los tornillos de la corredera.");
  }
  if (m.doors > 0) steps.push("Coloca las bisagras en las puertas, cuelga las puertas y regúlalas hasta que la luz de 3 mm quede pareja.");
  if (m.slats) {
    steps.push(`Pega y atornilla por detrás los ${slatCount(m.width)} listones del frente, con ${cm(SLAT_GAP_MM)} cm de separación (usa un taco como plantilla).`);
    if (m.doors + m.drawers === 0) steps.push("Si no lleva puertas al frente, primero atornilla el frente fijo a la caja y luego los listones encima.");
  }
  if (m.doors + m.drawers > 0) {
    steps.push(m.handleless
      ? "Coloca los expulsores push (uno por puerta o cajón) y regúlalos para que abran con un toque y cierren al ras."
      : "Coloca los tiradores a la misma altura en todos los muebles (usa una plantilla).");
  }
  if (tpl.top) steps.push(`Coloca la cubierta encima: fíjala desde dentro con escuadras y tornillos cortos.${/m[aá]rmol/i.test(m.material ?? "") ? " Protege la cara de la cubierta con cartón mientras trabajas." : ""}`);
  if (m.offset > 0 && onFloor) steps.push(`Este mueble va suelto en el local, a ${cm(m.offset)} cm de la pared. Nivélalo con las patas y fíjalo al piso con 2 escuadras ocultas para que no se mueva.`);
  else if (hanging) steps.push("Fija en la pared los colgadores a la altura marcada (con nivel). Cuelga el mueble y aprieta los tornillos de regulación.");
  else steps.push("En el local: nivela con las patas, une con tornillos los muebles vecinos y ancla el mueble a la pared.");
  if (tall) warnings.push("Mueble alto: anclarlo SIEMPRE a la pared para que no se vuelque.");
  if (m.led) warnings.push("Conectar el LED con la corriente cortada. La fuente debe quedar ventilada y fácil de alcanzar.");
  return { steps, warnings };
}

export function assemblyGroups(layout: Layout): AssemblyGroup[] {
  const nums = moduleNumbers(layout);
  const sorted = layout.modules.filter(isMade).sort((a, b) => (nums.get(a.id) ?? 0) - (nums.get(b.id) ?? 0));
  const groups = new Map<string, AssemblyGroup>();
  for (const m of sorted) {
    const n = nums.get(m.id) ?? 0;
    const key = groupKey(m);
    const g = groups.get(key);
    if (g) { g.numbers.push(n); continue; }
    const { pieces, hardware } = modulePieces(m, n);
    const { steps, warnings } = moduleSteps(m);
    groups.set(key, { numbers: [n], module: m, pieces, hardware, steps, warnings });
  }
  return [...groups.values()];
}

/** Orden recomendado para instalar todo en el local. */
export const installOrder = [
  "Marca en el piso y las paredes dónde va cada mueble (usa la planta). Revisa tomacorrientes y luces existentes: no se mueven.",
  "Instala primero los muebles de piso pegados a la pared: nivelados, unidos entre sí y anclados.",
  "Luego las torres y muebles altos, siempre anclados a la pared.",
  "Después los nichos y muebles colgados, con nivel.",
  "Paneles, forros de columna y repisas flotantes.",
  "Al final la isla o mostrador del centro, revisando que queden los pasos libres de la planta.",
  "Conecta las luces LED (con la corriente cortada), pon los zócalos y limpia todo.",
];
