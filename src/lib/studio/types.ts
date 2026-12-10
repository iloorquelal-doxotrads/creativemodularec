/**
 * Modular Studio: tipos del diseño de un espacio.
 *
 * Todas las medidas se guardan en MILÍMETROS (números enteros). La pantalla
 * las muestra en centímetros para que sea más fácil para el equipo.
 *
 * Coordenadas de una pared vista de frente (alzado):
 *   x = distancia desde el borde IZQUIERDO de la pared
 *   y = distancia desde el PISO hacia arriba
 */

export const obstacleKinds = [
  { value: "puerta", label: "Puerta", blocks: true },
  { value: "ventana", label: "Ventana", blocks: true },
  { value: "columna", label: "Columna", blocks: true },
  { value: "viga", label: "Viga", blocks: true },
  { value: "enchufe", label: "Enchufe", blocks: false },
  { value: "interruptor", label: "Interruptor", blocks: false },
  { value: "punto_agua", label: "Punto de agua", blocks: false },
  { value: "desague", label: "Desagüe", blocks: false },
  { value: "gas", label: "Gas", blocks: false },
  { value: "otro", label: "Otro", blocks: false },
] as const;
export type ObstacleKind = (typeof obstacleKinds)[number]["value"];

export const roomTypes = [
  { value: "cocina", label: "Cocina" },
  { value: "closet", label: "Closet / vestidor" },
  { value: "dormitorio", label: "Dormitorio" },
  { value: "oficina", label: "Oficina / estudio" },
  { value: "bano", label: "Baño" },
  { value: "sala", label: "Sala / TV" },
  { value: "comercial", label: "Local comercial" },
  { value: "otro", label: "Otro" },
] as const;
export type RoomType = (typeof roomTypes)[number]["value"];

export const wallSides = [
  { value: "fondo", label: "Pared del fondo", hint: "Mírala desde adentro: se mide de izquierda a derecha." },
  { value: "izquierda", label: "Pared izquierda", hint: "Mirándola desde adentro, empieza en la esquina de la entrada." },
  { value: "derecha", label: "Pared derecha", hint: "Mirándola desde adentro, empieza en la esquina del fondo." },
  { value: "frente", label: "Pared de la entrada", hint: "Mirándola desde adentro, empieza en la esquina derecha." },
] as const;
export type WallSide = (typeof wallSides)[number]["value"];

export type Wall = {
  id: string;
  label: string;
  /** En qué lado del cuarto está (para la planta y el 3D). */
  side: WallSide;
  /** Ancho medido a media altura (obligatorio). */
  width: number;
  /** Ancho medido arriba y abajo, si la pared no es recta. Se usa el menor. */
  widthTop: number | null;
  widthBottom: number | null;
  /** Alto del piso al techo (lado izquierdo). */
  height: number;
  /** Alto en el lado derecho, si el techo o el piso no están a nivel. */
  heightRight: number | null;
  /** Profundidad disponible para muebles (null = sin límite). */
  depth: number | null;
  /** Desnivel del piso a lo largo de la pared (null = no medido). */
  floorUnevenness: number | null;
  notes: string | null;
};

export type Obstacle = {
  id: string;
  wallId: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Cuánto sobresale de la pared (columnas, vigas). null = no se dibuja en 3D. */
  depth: number | null;
  notes: string | null;
};

export type StudioModule = {
  id: string;
  wallId: string;
  /** Código de la plantilla de la biblioteca (ver library.ts). */
  template: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  /** Separación de la pared (0 = pegado). Sirve para góndolas o islas. */
  offset: number;
  /** Color del cuerpo y de los frentes (puertas/cajones), en #RRGGBB. */
  color: string;
  frontColor: string;
  /** Color de la cubierta (mostradores, islas, muebles bajos). null = igual a los frentes. */
  topColor: string | null;
  /** Espesor del tablero del cuerpo (laterales, piso, techo, repisas). */
  board: number;
  /** Espesor del fondo (0 = sin fondo). */
  back: number;
  doors: number;
  drawers: number;
  /** Repisas por cada espacio interior. */
  shelves: number;
  /** Divisiones verticales internas. */
  divisions: number;
  /** Lleva luz LED (cinta) bajo repisas o techo del mueble. */
  led: boolean;
  /** Frente con listones verticales (ranurado), en melamina. */
  slats: boolean;
  /** Sin jaladeras: puertas y cajones con apertura push (toque). */
  handleless: boolean;
  material: string | null;
  finish: string | null;
  hardwareNotes: string | null;
  notes: string | null;
};

export type SpaceStyle = { wallColor: string; floorColor: string };

export type Layout = {
  walls: Wall[];
  obstacles: Obstacle[];
  modules: StudioModule[];
};
