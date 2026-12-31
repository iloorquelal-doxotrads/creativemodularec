import * as THREE from "three";
import { findImage } from "@/lib/studio/colorImages";
import type { ColorImage } from "@/lib/studio/types";

/** Piezas básicas del 3D: cajas, texturas dibujadas y fotos de planchas. */

export const MM = 0.001; // mm → metros

export type Surface = "liso" | "madera" | "marmol" | "piso";
export type BoxOpts = { opacity?: number; edges?: boolean; surface?: Surface; emissive?: string; glow?: number; rough?: number };

/** Texturas dibujadas en el navegador (sin archivos): veta de madera, mármol y porcelanato. */
const textureCache = new Map<string, THREE.Texture>();
export function shade(hex: string, f: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return `#${c.getHexString()}`;
}
function surfaceTexture(kind: Exclude<Surface, "liso">, color: string): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const key = `${kind}|${color}`;
  const hit = textureCache.get(key);
  if (hit) return hit;
  const size = 512;
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const g = cv.getContext("2d");
  if (!g) return null;
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (kind === "madera") {
    for (let i = 0; i < 70; i++) {
      const y = rnd() * size;
      g.strokeStyle = shade(color, 0.78 + rnd() * 0.12);
      g.globalAlpha = 0.35 + rnd() * 0.4;
      g.lineWidth = 0.6 + rnd() * 2.2;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) g.lineTo(x, y + Math.sin(x / 90 + i) * (2 + rnd() * 3));
      g.stroke();
    }
  } else if (kind === "marmol") {
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = i % 3 ? "#b9b4ad" : "#9e9890";
      g.globalAlpha = 0.18 + rnd() * 0.3;
      g.lineWidth = 0.5 + rnd() * 1.8;
      g.beginPath();
      let x = rnd() * size, y = 0;
      g.moveTo(x, y);
      while (y < size) { x += (rnd() - 0.5) * 60; y += 20 + rnd() * 30; g.lineTo(x, y); }
      g.stroke();
    }
  } else {
    // Porcelanato 60 × 60 con juntas finas (una baldosa por textura)
    g.strokeStyle = shade(color, 0.82);
    g.globalAlpha = 0.9;
    g.lineWidth = 3;
    g.strokeRect(0, 0, size, size);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}

/** Fotos disponibles en el diseño que se está dibujando. */
const photo: { images: readonly ColorImage[]; onReady: () => void } = { images: [], onReady: () => {} };
export function setPhotoColors(images: readonly ColorImage[] | undefined, onReady: () => void) {
  photo.images = images ?? [];
  photo.onReady = onReady;
}
const photoCache = new Map<string, THREE.Texture>();
/** Si el color es de una foto (plancha, ladrillo…), devuelve su textura y su tamaño real en metros. */
export function photoOf(color: string): { map: THREE.Texture; w: number; h: number } | null {
  const img = findImage(photo.images, color);
  if (!img || typeof document === "undefined") return null;
  let map = photoCache.get(img.url);
  if (!map) {
    map = new THREE.TextureLoader().load(img.url, () => photo.onReady());
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    photoCache.set(img.url, map);
  }
  return { map, w: img.width * MM, h: img.height * MM };
}

/** Multiplica las coordenadas de textura de unos vértices. */
export function scaleUv(geo: THREE.BufferGeometry, from: number, count: number, su: number, sv: number) {
  const uv = geo.attributes.uv;
  for (let i = from; i < from + count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
}

/** Material liso o con la foto, para formas que no son cajas (coordenadas en metros). */
export function solidMaterial(geo: THREE.BufferGeometry, color: string, rough = 0.55): THREE.MeshStandardMaterial {
  const p = photoOf(color);
  if (p) scaleUv(geo, 0, geo.attributes.uv.count, 1 / p.w, 1 / p.h);
  return new THREE.MeshStandardMaterial({ color: p ? "#ffffff" : color, map: p?.map ?? null, roughness: rough, metalness: 0 });
}

export function box(w: number, h: number, d: number, color: string, opts: BoxOpts = {}) {
  const geo = new THREE.BoxGeometry(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001));
  geo.translate(w / 2, h / 2, d / 2); // origen en la esquina
  const ph = photoOf(color);
  if (ph) {
    // Caras de la caja: ±x (fondo × alto), ±y (ancho × fondo), ±z (ancho × alto)
    const faces: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    faces.forEach(([fw, fh], i) => scaleUv(geo, i * 4, 4, fw / ph.w, fh / ph.h));
  }
  const map = ph ? ph.map : opts.surface && opts.surface !== "liso" ? surfaceTexture(opts.surface, color) : null;
  const mat = new THREE.MeshStandardMaterial({
    color: map ? "#ffffff" : color, map,
    roughness: opts.rough ?? (opts.surface === "marmol" ? 0.25 : 0.55), metalness: 0,
    transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? "#000000", emissiveIntensity: opts.glow ?? 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = opts.opacity === undefined;
  mesh.receiveShadow = true;
  if (opts.edges !== false) {
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x1f2937, transparent: true, opacity: 0.14 }));
    mesh.add(lines);
  }
  return mesh;
}

