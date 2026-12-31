import type { RoomType } from "@/lib/studio/types";

/**
 * Fotos de REFERENCIA para dar ideas al cliente en las visitas (pedido de Ivanna,
 * 30 dic 2026). NO son trabajos de CreativeModularEC: siempre se rotulan así y
 * no se usan en el sitio público.
 * Regla: solo fuentes con licencia libre para uso comercial, con autor y enlace.
 * Archivos en public/referencias/<slug>.webp.
 */
export type ReferencePhoto = {
  /** Empieza con "ref-" para no confundirse con un trabajo propio. */
  slug: `ref-${string}`;
  room: Exclude<RoomType, "otro">;
  title: string;
  /** Estilo parecido (visitStyles). */
  style: string;
  author: string;
  source: "Unsplash" | "Pexels";
  url: string;
};

export const referencePhotos: readonly ReferencePhoto[] = [
  { slug: "ref-cocina-madera-negro", room: "cocina", title: "Madera con negro y luz bajo los muebles", style: "Moderno", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/wooden-cabinets-in-the-modern-kitchen-8143944/" },
  { slug: "ref-cocina-verde-isla", room: "cocina", title: "Verde suave con isla", style: "Moderno", author: "Pixcity Photographie", source: "Pexels", url: "https://www.pexels.com/photo/modern-kitchen-interior-with-green-cabinets-31264716/" },
  { slug: "ref-cocina-beige-isla", room: "cocina", title: "Beige hasta el techo, isla con listones", style: "Minimalista", author: "Artur Shtiman", source: "Pexels", url: "https://www.pexels.com/photo/modern-minimalist-kitchen-with-island-38525110/" },
  { slug: "ref-cocina-madera-clara", room: "cocina", title: "Madera clara con mesón blanco", style: "Cálido", author: "Curtis Adams", source: "Pexels", url: "https://www.pexels.com/photo/modern-kitchen-interior-with-wooden-cabinets-39404259/" },
  { slug: "ref-cocina-blanca-clasica", room: "cocina", title: "Blanca clásica con isla grande", style: "Clásico", author: "Mark McCammon", source: "Pexels", url: "https://www.pexels.com/photo/kitchen-and-dining-area-1080721/" },
  { slug: "ref-cocina-verde-oscuro", room: "cocina", title: "Verde oscuro con mesón claro", style: "Natural", author: "Vale Bocchi", source: "Pexels", url: "https://www.pexels.com/photo/interior-design-of-kitchen-28055253/" },
  { slug: "ref-cocina-oscura-vidrio", room: "cocina", title: "Tonos oscuros con puertas de vidrio", style: "Elegante", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/stylish-dark-kitchen-interior-in-modern-apartment-6969870/" },
  { slug: "ref-closet-gris-madera", room: "closet", title: "Gris con cajones y repisas de madera", style: "Moderno", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/modern-wardrobe-storage-6580395/" },
  { slug: "ref-closet-esquinero-luz", room: "closet", title: "Esquinero abierto con luz", style: "Elegante", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/wardrobe-interior-with-shelves-near-door-6585745/" },
  { slug: "ref-closet-claro-cajones", room: "closet", title: "Claro, con cajones y luz integrada", style: "Minimalista", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/house-interior-with-wardrobe-with-cabinets-and-shelves-6782465/" },
  { slug: "ref-closet-todo-madera", room: "closet", title: "Vestidor todo en madera", style: "Cálido", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/modern-wardrobe-interior-with-shelves-at-home-7045314/" },
  { slug: "ref-closet-vestidor-isla", room: "closet", title: "Vestidor con luz y mesa al centro", style: "Elegante", author: "Huy Quang Nguyễn", source: "Pexels", url: "https://www.pexels.com/photo/photo-of-walk-in-closet-6670657/" },
  { slug: "ref-dormitorio-closet-tocador", room: "dormitorio", title: "Closet con espejo y tocador", style: "Minimalista", author: "Mateusz Pielech", source: "Pexels", url: "https://www.pexels.com/photo/elegant-modern-bedroom-interior-with-wardrobe-33054900/" },
  { slug: "ref-dormitorio-panel-madera", room: "dormitorio", title: "Pared de paneles de madera y veladores flotantes", style: "Moderno", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/interior-of-modern-bedroom-with-soft-bed-and-wooden-walls-6284232/" },
  { slug: "ref-dormitorio-puertas-corredizas", room: "dormitorio", title: "Closet de puertas corredizas blancas", style: "Minimalista", author: "DOAN THANH BINH", source: "Pexels", url: "https://www.pexels.com/photo/modern-minimalist-bedroom-interior-design-36887757/" },
  { slug: "ref-dormitorio-espaldar-tablas", room: "dormitorio", title: "Espaldar de tablas y velador", style: "Cálido", author: "Andrea Davis", source: "Pexels", url: "https://www.pexels.com/photo/a-white-bed-with-a-wooden-headboard-and-nightstand-27469712/" },
  { slug: "ref-dormitorio-espaldar-espiga", room: "dormitorio", title: "Espaldar en espiga sobre pared azul", style: "Natural", author: "Rachel Claire", source: "Pexels", url: "https://www.pexels.com/photo/a-bedroom-with-a-dark-colored-wall-4993094/" },
  { slug: "ref-dormitorio-listones-velador", room: "dormitorio", title: "Listones de madera y velador", style: "Industrial", author: "#artdjartem", source: "Pexels", url: "https://www.pexels.com/photo/modern-bedroom-corner-with-wooden-nightstand-39364888/" },
  { slug: "ref-oficina-librero-negro", room: "oficina", title: "Escritorio con librero de pared a pared", style: "Clásico", author: "Curtis Adams", source: "Pexels", url: "https://www.pexels.com/photo/desk-and-shelves-in-room-in-house-24245782/" },
  { slug: "ref-oficina-librero-azul", room: "oficina", title: "Librero azul con cajones blancos", style: "Elegante", author: "Curtis Adams", source: "Pexels", url: "https://www.pexels.com/photo/stylish-home-office-with-blue-shelving-36777856/" },
  { slug: "ref-oficina-repisas-aereas", room: "oficina", title: "Muebles aéreos sobre el escritorio", style: "Nórdico", author: "Hakim Santoso", source: "Pexels", url: "https://www.pexels.com/photo/desk-with-shelves-hanging-on-wall-9646747/" },
  { slug: "ref-bano-negro-madera", room: "bano", title: "Negro con mesón de madera", style: "Moderno", author: "Alex Tyson", source: "Pexels", url: "https://www.pexels.com/photo/a-sink-in-a-bathroom-19980207/" },
  { slug: "ref-bano-mueble-flotante", room: "bano", title: "Mueble flotante con espejo alto", style: "Elegante", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/contemporary-bathroom-with-sink-and-mirror-6284228/" },
  { slug: "ref-bano-esquinero-madera", room: "bano", title: "Esquinero de madera oscura", style: "Moderno", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/bathroom-interior-with-cabinets-and-mirror-6636256/" },
  { slug: "ref-bano-doble-lavabo", room: "bano", title: "Doble lavabo en madera clara", style: "Natural", author: "hi room", source: "Pexels", url: "https://www.pexels.com/photo/interior-of-a-modern-bathroom-17069808/" },
  { slug: "ref-sala-tv-listones", room: "sala", title: "Panel con listones, luz y repisas", style: "Elegante", author: "shaza jocarlos", source: "Pexels", url: "https://www.pexels.com/photo/modern-living-room-with-sleek-tv-unit-41491654/" },
  { slug: "ref-sala-tv-madera-marmol", room: "sala", title: "Madera oscura con panel tipo mármol", style: "Moderno", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/interior-of-modern-living-room-with-tv-on-wall-6636297/" },
  { slug: "ref-sala-tv-flotante-blanco", room: "sala", title: "Mueble flotante blanco", style: "Minimalista", author: "Max Vakhtbovych", source: "Pexels", url: "https://www.pexels.com/photo/interior-of-modern-living-room-at-home-6186813/" },
  { slug: "ref-sala-tv-panel-gris", room: "sala", title: "Panel gris con luz y repisa vertical", style: "Moderno", author: "The Ghazi", source: "Pexels", url: "https://www.pexels.com/photo/modern-living-room-interior-with-led-lighting-32326321/" },
  { slug: "ref-comercial-mostrador-madera", room: "comercial", title: "Mostrador de madera con vitrina", style: "Cálido", author: "Daniel Maurício Bertoli", source: "Pexels", url: "https://www.pexels.com/photo/a-store-with-a-counter-and-a-display-of-food-27964948/" },
  { slug: "ref-comercial-caja-blanca", room: "comercial", title: "Caja blanca con repisas de madera", style: "Minimalista", author: "Polina Tankilevitch", source: "Pexels", url: "https://www.pexels.com/photo/shop-interior-3735183/" },
  { slug: "ref-comercial-estanterias", room: "comercial", title: "Estanterías de madera a la vista", style: "Natural", author: "Polina Tankilevitch", source: "Pexels", url: "https://www.pexels.com/photo/shop-interior-3735216/" },
  { slug: "ref-comercial-recepcion", room: "comercial", title: "Mostrador de recepción en madera", style: "Nórdico", author: "Skylar Kang", source: "Pexels", url: "https://www.pexels.com/photo/wooden-counter-in-stylish-clothes-store-6044226/" },
];

export const isReference = (slug: string) => slug.startsWith("ref-");
export const referenceImage = (slug: string) => `/referencias/${slug}.webp`;
