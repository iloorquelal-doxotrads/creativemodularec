import type { StudioModule } from "./types";

/**
 * Biblioteca de módulos de Modular Studio.
 *
 * Las medidas de cada plantilla son MEDIDAS DE REFERENCIA COMUNES para
 * empezar a dibujar, no estándares de CreativeModularEC. Todo se puede
 * cambiar en cada módulo. Kitim debe confirmar o ajustar estos valores.
 * No hay precios aquí: los precios vendrán del catálogo de Materiales.
 */

export type Construction =
  /** Caja con laterales, piso, techo completo, fondo y repisas. */
  | "caja"
  /** Caja de mueble bajo: arriba lleva 2 listones (va cubierto por el mesón). */
  | "caja_baja"
  /** Repisa suelta (un solo tablero). */
  | "repisa"
  /** Escritorio: tablero, 2 costados y faldón. */
  | "escritorio"
  /** Panel plano sobre la pared (decorativo, ranurado, para logo). */
  | "panel"
  /** Counter de recepción recto: frente ranurado + liso, base dorada y luz. */
  | "counter_recto"
  /** Counter de recepción en L. */
  | "counter_l"
  /** Mueble en L para una esquina (ver corner.ts). */
  | "esquinero"
  /** Tocador de peluquería: respaldo con espejo, repisa y cajones. */
  | "tocador"
  /** Decoración o equipo que se compra: se ve en el diseño, no se fabrica. */
  | "decoracion"
  /** Estructura metálica: no se calculan piezas de tablero. */
  | "metal";

export type ModuleTemplate = {
  code: string;
  label: string;
  group: (typeof libraryGroups)[number];
  construction: Construction;
  /** Lleva barra de colgar (closets). */
  rod?: boolean;
  /** Lleva fregadero / lavamanos: conviene un punto de agua detrás. */
  needsWater?: boolean;
  /** Lleva cubierta encima (mesón, mostrador): se dibuja con el color de frentes. */
  top?: boolean;
  /** Puertas de vidrio (se dibujan transparentes). */
  glass?: boolean;
  /** En los muebles abiertos, el fondo se pinta con el color de frentes. */
  backColor?: boolean;
  /** Muebles en L: por qué lado sale el segundo tramo. */
  corner?: "izquierda" | "derecha";
  /** En U: lleva un tercer tramo frente al de la pared. */
  uShape?: boolean;
  /** Muebles en L: fondo del tramo que sale, si es distinto. */
  armDepth?: number;
  /** Lleva un fregadero pequeño en el tramo que sale. */
  sink?: boolean;
  /** La luz LED va solo debajo del mueble, para alumbrar el mesón. */
  ledUnder?: boolean;
  /** Se camina por encima (alfombras): no choca con nada. */
  flat?: boolean;
  /** Dibujo para la biblioteca (decoración y equipos). */
  icon?: string;
  /** Colores y opciones con que se agrega (si no, copia los del último mueble). */
  preset?: Partial<StudioModule>;
  /** Breve ayuda para elegir. */
  hint: string;
  defaults: {
    width: number; height: number; depth: number; y: number;
    doors: number; drawers: number; shelves: number; divisions: number;
    /** Separación de la pared (góndolas al centro). */
    offset?: number;
  };
};

/** Espesor de melamina que usa el taller (confirmado por Ivanna, 10 dic 2026). */
export const DEFAULT_BOARD_MM = 15;
export const DEFAULT_BACK_MM = 4;
/** Límites que acepta la base de datos para el espesor del tablero. */
export const MIN_BOARD_MM = 3;
export const MAX_BOARD_MM = 60;

/** Espesor con que se agrega un mueble: el del taller, o el grueso de la repisa si es mayor. */
export function initialBoard(t: Pick<ModuleTemplate, "construction" | "defaults">): number {
  return t.construction === "repisa" ? Math.max(DEFAULT_BOARD_MM, t.defaults.height) : DEFAULT_BOARD_MM;
}

export const libraryGroups = ["Comercial", "Peluquería y uñas", "Decoración", "Cocina", "Closet", "Almacenaje", "Oficina", "Baño", "Metal"] as const;

export const moduleLibrary: readonly ModuleTemplate[] = [
  {
    code: "mostrador", top: true, label: "Mostrador / caja", group: "Comercial", construction: "caja",
    hint: "Mostrador de atención con puertas y repisa por dentro.",
    defaults: { width: 1200, height: 950, depth: 600, y: 100, doors: 2, drawers: 1, shelves: 1, divisions: 0 },
  },
  {
    code: "exhibidor_pared", label: "Exhibidor de pared", group: "Comercial", construction: "caja",
    hint: "Mueble alto abierto con repisas para mostrar productos.",
    defaults: { width: 900, height: 2200, depth: 400, y: 100, doors: 0, drawers: 0, shelves: 5, divisions: 0 },
  },
  {
    code: "exhibidor_bajo", top: true, label: "Exhibidor bajo con puertas", group: "Comercial", construction: "caja",
    hint: "Mueble bajo para exhibir encima y guardar abajo.",
    defaults: { width: 900, height: 800, depth: 450, y: 100, doors: 2, drawers: 0, shelves: 1, divisions: 0 },
  },
  {
    code: "gondola", top: true, label: "Góndola central", group: "Comercial", construction: "caja",
    hint: "Mueble de doble cara, separado de la pared (en el centro del local).",
    defaults: { width: 1200, height: 1400, depth: 700, y: 100, doors: 0, drawers: 0, shelves: 3, divisions: 0, offset: 1000 },
  },
  {
    code: "vitrina", label: "Vitrina", group: "Comercial", construction: "caja", glass: true,
    hint: "Mueble con puertas de vidrio para productos de valor.",
    defaults: { width: 1000, height: 1000, depth: 500, y: 100, doors: 2, drawers: 0, shelves: 1, divisions: 0 },
  },
  {
    code: "panel_decorativo", label: "Panel decorativo / logo", group: "Comercial", construction: "panel",
    hint: "Panel plano en la pared, para el logo, ranurado o como fondo de color.",
    defaults: { width: 1200, height: 1200, depth: 18, y: 1000, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
  },
  // --- Peluquería y nail bar ---------------------------------------------
  {
    code: "counter_recto", label: "Counter moderno ranurado", group: "Peluquería y uñas", construction: "counter_recto",
    hint: "Recepción de líneas rectas: listones, parte lisa para el logo, base dorada y luz. Por dentro: escritorio y cajones.",
    defaults: { width: 1600, height: 1100, depth: 750, y: 0, doors: 0, drawers: 4, shelves: 0, divisions: 0, offset: 900 },
    preset: { color: "#ffffff", frontColor: "#ffffff", topColor: "#ffffff", slats: true, led: true, handleless: true, handleColor: "dorado", material: "Melamina blanca" },
  },
  {
    code: "counter_l", label: "Counter en L con dorado", group: "Peluquería y uñas", construction: "counter_l",
    hint: "Recepción en L, recta, con tres listones dorados en la esquina.",
    defaults: { width: 1600, height: 1100, depth: 1300, y: 0, doors: 0, drawers: 4, shelves: 0, divisions: 0, offset: 0 },
    preset: { color: "#ffffff", frontColor: "#ffffff", topColor: "#ffffff", slats: true, led: false, handleless: true, handleColor: "dorado", material: "Melamina blanca" },
  },
  {
    code: "tocador_peluqueria", label: "Tocador con espejo", group: "Peluquería y uñas", construction: "tocador",
    hint: "Puesto de peluquería: respaldo con espejo y luz, repisa y cajones flotantes.",
    defaults: { width: 1000, height: 2000, depth: 350, y: 0, doors: 0, drawers: 2, shelves: 0, divisions: 0 },
    preset: { led: true, handleless: true },
  },
  {
    code: "mesa_manicure", label: "Mesa de manicure", group: "Peluquería y uñas", construction: "escritorio",
    hint: "Mesa angosta para uñas, con dos costados y faldón.",
    defaults: { width: 1000, height: 760, depth: 450, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0, offset: 600 },
  },
  {
    code: "exhibidor_esmaltes", label: "Exhibidor de esmaltes", group: "Peluquería y uñas", construction: "caja",
    hint: "Repisas poco profundas para colgar en la pared y mostrar los esmaltes.",
    defaults: { width: 900, height: 1000, depth: 100, y: 1100, doors: 0, drawers: 0, shelves: 7, divisions: 0 },
  },
  {
    code: "repisas_salon", backColor: true, ledUnder: true, label: "Repisas altas con fondo de color", group: "Peluquería y uñas", construction: "caja",
    hint: "Repisas abiertas para colgar: tintes, toallas y productos. El fondo va de otro color.",
    defaults: { width: 1200, height: 900, depth: 300, y: 1350, doors: 0, drawers: 0, shelves: 3, divisions: 0 },
    preset: { color: "#c8a27a", frontColor: "#1f1f21", material: "Melamina madera clara con fondo negro" },
  },
  {
    code: "bajo_salon", top: true, label: "Mueble bajo angosto", group: "Peluquería y uñas", construction: "caja",
    hint: "Para detrás del lavacabezas: puertas abajo y cubierta para los productos.",
    defaults: { width: 1200, height: 900, depth: 300, y: 0, doors: 2, drawers: 0, shelves: 1, divisions: 0 },
    preset: { color: "#c8a27a", frontColor: "#1f1f21", topColor: "#c8a27a", handleless: true, material: "Melamina madera clara con puertas negras" },
  },
  {
    code: "esquina_repisas_der", backColor: true, ledUnder: true, corner: "derecha", label: "Repisas altas en L (derecha)", group: "Peluquería y uñas", construction: "esquinero",
    hint: "En L: un tramo en la pared y otro que sale por la derecha. Cada tramo tiene 30 cm de fondo.",
    defaults: { width: 900, height: 900, depth: 900, y: 1350, doors: 0, drawers: 0, shelves: 3, divisions: 0 },
    preset: { color: "#c8a27a", frontColor: "#1f1f21", material: "Melamina madera clara con fondo negro" },
  },
  {
    code: "esquina_repisas_izq", backColor: true, ledUnder: true, corner: "izquierda", label: "Repisas altas en L (izquierda)", group: "Peluquería y uñas", construction: "esquinero",
    hint: "En L: un tramo en la pared y otro que sale por la izquierda. Cada tramo tiene 30 cm de fondo.",
    defaults: { width: 900, height: 900, depth: 900, y: 1350, doors: 0, drawers: 0, shelves: 3, divisions: 0 },
    preset: { color: "#c8a27a", frontColor: "#1f1f21", material: "Melamina madera clara con fondo negro" },
  },
  {
    code: "esquina_bajo_der", top: true, corner: "derecha", label: "Mueble bajo en L (derecha)", group: "Peluquería y uñas", construction: "esquinero",
    hint: "En L: un tramo en la pared y otro que sale por la derecha. Cada tramo tiene 30 cm de fondo.",
    defaults: { width: 900, height: 900, depth: 900, y: 0, doors: 4, drawers: 0, shelves: 1, divisions: 0 },
    preset: { color: "#c8a27a", frontColor: "#1f1f21", topColor: "#c8a27a", handleless: true, material: "Melamina madera clara con puertas negras" },
  },
  {
    code: "esquina_bajo_izq", top: true, corner: "izquierda", label: "Mueble bajo en L (izquierda)", group: "Peluquería y uñas", construction: "esquinero",
    hint: "En L: un tramo en la pared y otro que sale por la izquierda. Cada tramo tiene 30 cm de fondo.",
    defaults: { width: 900, height: 900, depth: 900, y: 0, doors: 4, drawers: 0, shelves: 1, divisions: 0 },
    preset: { color: "#c8a27a", frontColor: "#1f1f21", topColor: "#c8a27a", handleless: true, material: "Melamina madera clara con puertas negras" },
  },
  {
    code: "esquina_fregadero_der", top: true, sink: true, needsWater: true, armDepth: 500, corner: "derecha", label: "Mueble bajo en L con fregadero (derecha)", group: "Peluquería y uñas", construction: "esquinero",
    hint: "En L, con un fregadero pequeño en el tramo que sale (50 cm de fondo) para lavarse las manos y los utensilios.",
    defaults: { width: 1000, height: 900, depth: 1100, y: 0, doors: 4, drawers: 0, shelves: 1, divisions: 0 },
    preset: { color: "#ffffff", frontColor: "#ffffff", topColor: "#ffffff", handleless: true, material: "Melamina blanca" },
  },
  {
    code: "esquina_fregadero_izq", top: true, sink: true, needsWater: true, armDepth: 500, corner: "izquierda", label: "Mueble bajo en L con fregadero (izquierda)", group: "Peluquería y uñas", construction: "esquinero",
    hint: "En L, con un fregadero pequeño en el tramo que sale (50 cm de fondo) para lavarse las manos y los utensilios.",
    defaults: { width: 1000, height: 900, depth: 1100, y: 0, doors: 4, drawers: 0, shelves: 1, divisions: 0 },
    preset: { color: "#ffffff", frontColor: "#ffffff", topColor: "#ffffff", handleless: true, material: "Melamina blanca" },
  },
  {
    code: "u_fregadero", top: true, sink: true, needsWater: true, armDepth: 500, uShape: true, corner: "derecha", label: "Mueble bajo en U con fregadero", group: "Peluquería y uñas", construction: "esquinero",
    hint: "En U, para un rincón entre tres paredes. Se entra por la izquierda y el fregadero va al fondo de la U.",
    defaults: { width: 900, height: 900, depth: 1150, y: 0, doors: 4, drawers: 0, shelves: 1, divisions: 0 },
    preset: { color: "#ffffff", frontColor: "#ffffff", topColor: "#ffffff", handleless: true, material: "Melamina blanca" },
  },
  {
    code: "u_repisas", backColor: true, ledUnder: true, uShape: true, corner: "derecha", label: "Repisas altas en U", group: "Peluquería y uñas", construction: "esquinero",
    hint: "En U, para colgar en un rincón entre tres paredes. Se entra por la izquierda. Cada tramo tiene 30 cm de fondo.",
    defaults: { width: 900, height: 900, depth: 1150, y: 1350, doors: 0, drawers: 0, shelves: 3, divisions: 0 },
    preset: { color: "#ffffff", frontColor: "#ffffff", material: "Melamina blanca" },
  },
  {
    code: "lavacabezas", label: "Lavacabezas con sillón", group: "Peluquería y uñas", construction: "decoracion", icon: "💺", needsWater: true,
    hint: "Equipo que se compra. Necesita agua y desagüe. La cabeza queda hacia la pared.",
    defaults: { width: 650, height: 980, depth: 1250, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#1c1c1e", frontColor: "#1c1c1e" },
  },
  {
    code: "silla_peluqueria", label: "Silla de corte", group: "Peluquería y uñas", construction: "decoracion", icon: "💈",
    hint: "Equipo que se compra. Sirve para revisar el espacio frente al tocador.",
    defaults: { width: 620, height: 950, depth: 650, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0, offset: 500 },
    preset: { color: "#1c1c1e", frontColor: "#1c1c1e" },
  },
  {
    code: "camilla_pestanas", label: "Camilla de pestañas", group: "Peluquería y uñas", construction: "decoracion", icon: "🛏️",
    hint: "Equipo que se compra. Deja unos 50 cm libres en la cabecera (lado derecho) para trabajar sentada.",
    defaults: { width: 1850, height: 650, depth: 650, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#ffffff", frontColor: "#e7b9b7" },
  },
  {
    code: "sillon_pedicure", label: "Sillón de pedicure", group: "Peluquería y uñas", construction: "decoracion", icon: "🦶", needsWater: true,
    hint: "Equipo que se compra. Incluye la tina para los pies.",
    defaults: { width: 750, height: 1150, depth: 1300, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#e9ddd3", frontColor: "#e9ddd3" },
  },
  // --- Decoración (se compra, no se fabrica) ------------------------------
  {
    code: "deco_sofa", label: "Sofá", group: "Decoración", construction: "decoracion", icon: "🛋️",
    hint: "Sofá de dos o tres puestos.",
    defaults: { width: 1700, height: 780, depth: 800, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#5b5f63", frontColor: "#5b5f63" },
  },
  {
    code: "deco_sillon", label: "Sillón", group: "Decoración", construction: "decoracion", icon: "🪑",
    hint: "Sillón de un puesto con patas doradas.",
    defaults: { width: 750, height: 780, depth: 720, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#c98a80", frontColor: "#c98a80" },
  },
  {
    code: "deco_otomano", label: "Otomano cuadrado", group: "Decoración", construction: "decoracion", icon: "🟫",
    hint: "Puff cuadrado o rectangular.",
    defaults: { width: 600, height: 430, depth: 600, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0, offset: 600 },
    preset: { color: "#5b5f63", frontColor: "#5b5f63" },
  },
  {
    code: "deco_otomano_redondo", label: "Otomano redondo", group: "Decoración", construction: "decoracion", icon: "🟤",
    hint: "Puff redondo.",
    defaults: { width: 500, height: 430, depth: 500, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0, offset: 600 },
    preset: { color: "#d9b8a8", frontColor: "#d9b8a8" },
  },
  {
    code: "deco_mesa_centro", label: "Mesa de centro", group: "Decoración", construction: "decoracion", icon: "🔘",
    hint: "Mesa redonda con pata dorada.",
    defaults: { width: 600, height: 420, depth: 600, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0, offset: 900 },
    preset: { color: "#f4f1ec", frontColor: "#f4f1ec" },
  },
  {
    code: "deco_alfombra", label: "Alfombra", group: "Decoración", construction: "decoracion", icon: "🟦", flat: true,
    hint: "Se pueden poner muebles encima.",
    defaults: { width: 2000, height: 10, depth: 1400, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0, offset: 500 },
    preset: { color: "#e6ddd0", frontColor: "#e6ddd0" },
  },
  {
    code: "deco_planta", label: "Planta", group: "Decoración", construction: "decoracion", icon: "🪴",
    hint: "Planta de piso con maceta.",
    defaults: { width: 450, height: 1300, depth: 450, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#f3efe9", frontColor: "#f3efe9" },
  },
  {
    code: "deco_florero", label: "Florero", group: "Decoración", construction: "decoracion", icon: "💐",
    hint: "Para poner sobre un counter o una mesa.",
    defaults: { width: 200, height: 400, depth: 200, y: 1130, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#f3efe9", frontColor: "#e7c9b8" },
  },
  {
    code: "deco_espejo", label: "Espejo redondo", group: "Decoración", construction: "decoracion", icon: "🪞",
    hint: "Espejo de pared con marco dorado.",
    defaults: { width: 800, height: 800, depth: 30, y: 1100, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#c9a24a", frontColor: "#c9a24a" },
  },
  {
    code: "deco_cuadro", label: "Cuadro", group: "Decoración", construction: "decoracion", icon: "🖼️",
    hint: "Cuadro de pared. El color de la superficie es el del cuadro.",
    defaults: { width: 600, height: 800, depth: 30, y: 1200, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#c9a24a", frontColor: "#e8ddd3" },
  },
  {
    code: "deco_lampara", label: "Lámpara de pie", group: "Decoración", construction: "decoracion", icon: "💡",
    hint: "Lámpara de piso con pantalla.",
    defaults: { width: 400, height: 1600, depth: 400, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#c9a24a", frontColor: "#f6efe2", led: true },
  },
  {
    code: "cocina_bajo", top: true, label: "Bajo de cocina", group: "Cocina", construction: "caja_baja",
    hint: "Mueble bajo con puertas y una repisa. Va sobre patas, bajo el mesón.",
    defaults: { width: 600, height: 720, depth: 560, y: 100, doors: 2, drawers: 0, shelves: 1, divisions: 0 },
  },
  {
    code: "cocina_bajo_fregadero", top: true, label: "Bajo de fregadero", group: "Cocina", construction: "caja_baja", needsWater: true,
    hint: "Mueble bajo para el fregadero, sin repisa para dejar paso a las tuberías.",
    defaults: { width: 800, height: 720, depth: 560, y: 100, doors: 2, drawers: 0, shelves: 0, divisions: 0 },
  },
  {
    code: "cocina_cajonera", top: true, label: "Cajonera de cocina", group: "Cocina", construction: "caja_baja",
    hint: "Mueble bajo solo con cajones.",
    defaults: { width: 600, height: 720, depth: 560, y: 100, doors: 0, drawers: 3, shelves: 0, divisions: 0 },
  },
  {
    code: "cocina_alto", label: "Alto de cocina", group: "Cocina", construction: "caja",
    hint: "Mueble colgado en la pared, con puertas y repisas.",
    defaults: { width: 600, height: 700, depth: 330, y: 1450, doors: 2, drawers: 0, shelves: 1, divisions: 0 },
  },
  {
    code: "cocina_columna", label: "Columna / alacena", group: "Cocina", construction: "caja",
    hint: "Mueble alto de piso a casi techo (despensa u horno).",
    defaults: { width: 600, height: 2100, depth: 560, y: 100, doors: 2, drawers: 0, shelves: 4, divisions: 0 },
  },
  {
    code: "closet_puertas", label: "Closet con puertas", group: "Closet", construction: "caja", rod: true,
    hint: "Ropero con puertas batientes, barra de colgar y repisas.",
    defaults: { width: 1200, height: 2200, depth: 580, y: 0, doors: 2, drawers: 0, shelves: 1, divisions: 0 },
  },
  {
    code: "closet_abierto", label: "Closet abierto / vestidor", group: "Closet", construction: "caja", rod: true,
    hint: "Módulo de vestidor sin puertas, con barra y repisas.",
    defaults: { width: 900, height: 2200, depth: 550, y: 0, doors: 0, drawers: 0, shelves: 2, divisions: 0 },
  },
  {
    code: "closet_cajonera", label: "Cajonera de closet", group: "Closet", construction: "caja",
    hint: "Cajonera interior o independiente para ropa.",
    defaults: { width: 600, height: 800, depth: 500, y: 0, doors: 0, drawers: 4, shelves: 0, divisions: 0 },
  },
  {
    code: "librero", label: "Librero / repisas abiertas", group: "Almacenaje", construction: "caja",
    hint: "Mueble abierto con repisas, sin puertas.",
    defaults: { width: 800, height: 1800, depth: 300, y: 0, doors: 0, drawers: 0, shelves: 4, divisions: 0 },
  },
  {
    code: "mueble_bajo", top: true, label: "Mueble bajo / TV", group: "Almacenaje", construction: "caja",
    hint: "Mueble bajo de sala o almacenaje con puertas.",
    defaults: { width: 1600, height: 500, depth: 400, y: 100, doors: 2, drawers: 0, shelves: 0, divisions: 1 },
  },
  {
    code: "repisa_flotante", label: "Repisa flotante", group: "Almacenaje", construction: "repisa",
    hint: "Un tablero suelto fijado a la pared.",
    defaults: { width: 900, height: 18, depth: 250, y: 1200, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
  },
  {
    code: "escritorio", label: "Escritorio", group: "Oficina", construction: "escritorio",
    hint: "Tablero de trabajo con dos costados y faldón.",
    defaults: { width: 1200, height: 750, depth: 600, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
  },
  {
    code: "deco_inodoro", label: "Taza de baño (ya existe)", group: "Baño", construction: "decoracion", icon: "🚽",
    hint: "Solo para que se vea en el diseño. No se fabrica ni se cotiza.",
    defaults: { width: 380, height: 760, depth: 680, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#fbfbfa", frontColor: "#fbfbfa" },
  },
  {
    code: "deco_lavamanos", label: "Lavamanos con espejo (ya existe)", group: "Baño", construction: "decoracion", icon: "🚰",
    hint: "Mueble pequeño de baño que el cliente ya tiene. No se fabrica ni se cotiza.",
    defaults: { width: 500, height: 1850, depth: 400, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
    preset: { color: "#ffffff", frontColor: "#ffffff" },
  },
  {
    code: "bano_lavamanos", top: true, label: "Mueble de lavamanos", group: "Baño", construction: "caja", needsWater: true,
    hint: "Mueble de baño bajo el lavamanos (flotante o con patas).",
    defaults: { width: 800, height: 500, depth: 450, y: 350, doors: 2, drawers: 0, shelves: 0, divisions: 0 },
  },
  {
    code: "bano_alto", label: "Gabinete alto de baño", group: "Baño", construction: "caja",
    hint: "Gabinete colgado (sobre el inodoro o junto al espejo).",
    defaults: { width: 600, height: 700, depth: 200, y: 1400, doors: 2, drawers: 0, shelves: 2, divisions: 0 },
  },
  {
    code: "estructura_metalica", label: "Estructura metálica", group: "Metal", construction: "metal",
    hint: "Marco o estructura soldada. Las piezas de metal se definen aparte.",
    defaults: { width: 1000, height: 900, depth: 500, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
  },
];


export function findTemplate(code: string): ModuleTemplate | undefined {
  return moduleLibrary.find((t) => t.code === code);
}

/** ¿Lo fabrica el taller? (la decoración y los equipos se compran aparte). */
export const isMade = (m: Pick<StudioModule, "template">) => templateOf(m.template).construction !== "decoracion";
export const isCounter = (c: Construction) => c === "counter_recto" || c === "counter_l";

/** Plantilla o, si el código ya no existe, una caja genérica. */
export function templateOf(code: string): ModuleTemplate {
  return findTemplate(code) ?? {
    code, label: "Módulo", group: "Almacenaje", construction: "caja", hint: "",
    defaults: { width: 600, height: 700, depth: 400, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
  };
}
