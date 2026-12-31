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

export const libraryGroups = ["Comercial", "Cocina", "Closet", "Almacenaje", "Oficina", "Baño", "Metal"] as const;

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

/** Plantilla o, si el código ya no existe, una caja genérica. */
export function templateOf(code: string): ModuleTemplate {
  return findTemplate(code) ?? {
    code, label: "Módulo", group: "Almacenaje", construction: "caja", hint: "",
    defaults: { width: 600, height: 700, depth: 400, y: 0, doors: 0, drawers: 0, shelves: 0, divisions: 0 },
  };
}
