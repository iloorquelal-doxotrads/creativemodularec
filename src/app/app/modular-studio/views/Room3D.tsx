"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { cornerRuns } from "@/lib/studio/corner";
import { templateOf } from "@/lib/studio/library";
import { GOLD_HEX, GOLD_TRIM_MM, hasGoldTrim, hasHorizontalTrim, isLogoPanel, isPvcPanel, PVC_COLOR, PVC_SHEET_H, PVC_SHEET_W, pvcGrid } from "@/lib/studio/pvc";
import { PLINTH_SETBACK_MM, SLAT_GAP_MM, SLAT_WIDTH_MM, slatCount } from "@/lib/studio/pieces";
import { roomOf } from "@/lib/studio/plan";
import { isClosedRoom, obstacleFace, solidParts, SOLID_MM } from "@/lib/studio/surroundings";
import { handleColors, type Layout, type Obstacle, type SpaceStyle, type StudioModule, type Wall, type WallPart } from "@/lib/studio/types";
import { usableHeight } from "@/lib/studio/units";
import { buildCounter, buildDecor, buildVanity } from "./salon3d";
import { box, MM, photoOf, scaleUv, shade, setPhotoColors, type Surface } from "./primitives";

/**
 * Vista 3D sencilla del espacio (cajas con colores reales y medidas reales).
 * Es una visualización para el cliente, no un programa de diseño (CAD).
 * Se gira con el dedo o el mouse.
 */

type Props = {
  layout: Layout;
  style: SpaceStyle;
  selectedId?: string | null;
  onSelect?: (moduleId: string | null) => void;
  className?: string;
  /** Recibe una función que devuelve una foto (PNG) de la vista actual. */
  onSnapshotReady?: (snap: () => string) => void;
  /** Muestra los botones de vistas (entrada, arriba, lados…). */
  showViews?: boolean;
};

/** Vistas rápidas para mostrar el espacio al cliente (por ejemplo en videollamada). */
export const cameraViews = [
  { id: "general", label: "General" },
  { id: "entrada", label: "Desde la entrada" },
  { id: "izquierda", label: "Lado izquierdo" },
  { id: "derecha", label: "Lado derecho" },
  { id: "fondo", label: "Fondo" },
  { id: "hacia_entrada", label: "Hacia la entrada" },
  { id: "arriba", label: "Desde arriba" },
] as const;
export type CameraView = (typeof cameraViews)[number]["id"];

function placeCamera(view: CameraView, camera: THREE.PerspectiveCamera, controls: OrbitControls, { W, D, H, back }: { W: number; D: number; H: number; back: number }) {
  const dist = Math.max(W, D, H);
  const eye = Math.min(1.6, H * 0.62);
  const set = (fov: number, pos: [number, number, number], target: [number, number, number]) => {
    camera.fov = fov;
    camera.position.set(...pos);
    controls.target.set(...target);
  };
  switch (view) {
    case "entrada": set(62, [W / 2, eye, D + Math.max(0.9, D * 0.3)], [W / 2, H * 0.42, D * 0.2]); break;
    case "izquierda": set(50, [W * 0.72, eye, D + 0.15], [0, H * 0.4, D * 0.38]); break;
    case "derecha": set(50, [W * 0.28, eye, D + 0.15], [W, H * 0.4, D * 0.38]); break;
    case "fondo": set(60, [W * 0.55, eye + 0.1, D * 0.98], [W / 2, H * 0.4, 0]); break;
    case "hacia_entrada": set(68, [W * 0.5, eye, back > 0 ? Math.min(back + 0.2, D * 0.6) : Math.min(0.5, D * 0.12)], [W / 2, H * 0.45, D]); break;
    case "arriba": set(50, [W / 2, H + dist * 1.35, D / 2 + 0.01], [W / 2, 0, D / 2]); break;
    default: set(50, [W * 0.42, H * 1.55, D + dist * 0.95], [W / 2, H * 0.32, D * 0.45]);
  }
  camera.updateProjectionMatrix();
  controls.update();
}

/** Marco de cada pared: dónde empieza y hacia dónde crece x. */
function wallFrame(wall: Wall, room: { width: number; depth: number }) {
  const W = room.width * MM, D = room.depth * MM;
  switch (wall.side) {
    case "fondo": return { origin: new THREE.Vector3(0, 0, 0), angle: 0 };
    case "izquierda": return { origin: new THREE.Vector3(0, 0, D), angle: Math.PI / 2 };
    case "derecha": return { origin: new THREE.Vector3(W, 0, 0), angle: -Math.PI / 2 };
    case "frente": return { origin: new THREE.Vector3(W, 0, D), angle: Math.PI };
  }
}

const isWood = (m: StudioModule) => /madera|roble|nogal|encino|cedro/i.test(m.material ?? "");
const isMarbleTop = (m: StudioModule) => /m[aá]rmol|marmoleado/i.test(m.material ?? "");

/** Listones verticales (frente ranurado) sobre un frente de ancho w y alto h. */
function slats(g: THREE.Group, w: number, h: number, z: number, color: string, surface: Surface) {
  const n = slatCount(w * 1000);
  const sw = SLAT_WIDTH_MM * MM, gapM = SLAT_GAP_MM * MM;
  const total = n * sw + (n - 1) * gapM;
  const x0 = (w - total) / 2;
  for (let i = 0; i < n; i++) {
    const b = box(sw, h, 0.018, color, { surface, edges: false });
    b.position.set(x0 + i * (sw + gapM), 0, z);
    g.add(b);
  }
}

/** Textura del logo (se carga una vez por imagen). */
const logoCache = new Map<string, THREE.Texture>();
function logoTexture(data: string | null | undefined, onReady: () => void): THREE.Texture | null {
  if (!data || typeof document === "undefined") return null;
  const hit = logoCache.get(data);
  if (hit) return hit;
  const img = new Image();
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  img.onload = () => { tex.needsUpdate = true; (tex.userData.fits as (() => void)[] | undefined)?.forEach((f) => f()); onReady(); };
  img.src = data;
  logoCache.set(data, tex);
  return tex;
}

/** Mueble en L (dos cajas) o en U (tres) y, abajo, las esquinas cerradas con su cubierta. */
function buildCorner(m: StudioModule): THREE.Group {
  const g = new THREE.Group();
  const { back, arm, front, leg, armD, side, low } = cornerRuns(m);
  const right = side === "derecha", L = leg * MM, S = armD * MM, w = m.width * MM, d = m.depth * MM;
  const a = buildModule(back);
  a.position.x = right || !low ? 0 : S;
  g.add(a);
  const b = buildModule(arm);
  b.rotation.y = right ? -Math.PI / 2 : Math.PI / 2;
  b.position.set(right ? w : 0, 0, right ? L : d - (front ? L : 0));
  g.add(b);
  if (front) {
    // Tercer tramo: mira hacia el de la pared
    const c = buildModule(front), fw = front.width * MM;
    c.rotation.y = Math.PI;
    c.position.set(right ? fw : w, 0, d);
    g.add(c);
  }
  if (low) {
    const s: Surface = isWood(m) ? "madera" : "liso", x = right ? w - S : 0;
    for (const far of front ? [false, true] : [false]) {
      const post = box(S, m.height * MM, L, m.color, { surface: s, edges: false });
      const top = box(S, 0.03, L + 0.03, m.topColor ?? m.frontColor, { surface: s, edges: false });
      post.position.set(x, 0, far ? d - L : 0); top.position.set(x, m.height * MM, far ? d - L - 0.03 : 0);
      g.add(post, top);
    }
  }
  if (templateOf(m.template).sink) {
    // Fregadero en la mitad del tramo que sale, con la llave hacia la pared
    const y = m.height * MM + 0.03, sw = Math.min(0.4, arm.width * MM * 0.6), sd = Math.min(0.34, S * 0.7), x0 = (arm.width * MM - sw) / 2, z0 = S - sd - 0.04;
    const put = (o: THREE.Object3D, px: number, py: number, pz: number) => { o.position.set(px, py, pz); b.add(o); };
    const steel = (bw: number, bh: number, bd: number, c = "#c3c9ce") => { const s = box(bw, bh, bd, c, { edges: false, rough: 0.3 }); (s.material as THREE.MeshStandardMaterial).metalness = 0.35; return s; };
    put(steel(sw, 0.008, sd), x0, y, z0);
    put(steel(sw - 0.04, 0.002, sd - 0.04, "#7d858c"), x0 + 0.02, y + 0.008, z0 + 0.02);
    put(steel(0.04, 0.002, 0.04, "#3f464c"), x0 + sw / 2 - 0.02, y + 0.0105, z0 + sd / 2 - 0.02);
    put(steel(0.024, 0.26, 0.024), x0 + sw / 2 - 0.012, y, z0 - 0.045);
    put(steel(0.02, 0.02, 0.17), x0 + sw / 2 - 0.01, y + 0.25, z0 - 0.04);
  }
  return g;
}

function buildModule(m: StudioModule, logo: THREE.Texture | null = null): THREE.Group {
  const g = new THREE.Group();
  const tpl = templateOf(m.template);
  const w = m.width * MM, h = m.height * MM, d = m.depth * MM;
  const t = Math.max(m.board, 12) * MM;
  const add = (mesh: THREE.Object3D, x: number, y: number, z: number) => { mesh.position.set(x, y, z); g.add(mesh); };
  const body: Surface = isWood(m) ? "madera" : "liso";
  const front: Surface = isWood(m) && m.frontColor === m.color ? "madera" : "liso";
  const ledStrip = (len: number) => box(len, 0.006, 0.012, "#fff4c2", { edges: false, emissive: "#ffe8a3", glow: 2.2 });

  if (tpl.construction === "counter_recto" || tpl.construction === "counter_l") return buildCounter(m, tpl.construction, logo);
  if (tpl.construction === "tocador") return buildVanity(m);
  if (tpl.construction === "esquinero") return buildCorner(m);
  if (tpl.construction === "decoracion") return buildDecor(m);
  if (tpl.construction === "metal") {
    const b = 0.03;
    for (const [x, z] of [[0, 0], [w - b, 0], [0, d - b], [w - b, d - b]]) add(box(b, h, b, "#334155"), x, 0, z);
    for (const y of [0, h - b]) {
      add(box(w, b, b, "#334155"), 0, y, 0); add(box(w, b, b, "#334155"), 0, y, d - b);
      add(box(b, b, d, "#334155"), 0, y, 0); add(box(b, b, d, "#334155"), w - b, y, 0);
    }
    return g;
  }
  if (tpl.construction === "panel" && isLogoPanel(m) && logo) {
    // Letras corpóreas: el logo recortado, con grosor y luz de halo opcional
    const letters = (z: number, color: string, opacity = 1) => {
      const mat = new THREE.MeshStandardMaterial({ map: logo, color, transparent: true, alphaTest: 0.4, opacity, roughness: 0.5 });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      p.position.set(w / 2, h / 2, z);
      g.add(p);
    };
    if (m.led) {
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.04, h * 1.04), new THREE.MeshBasicMaterial({ map: logo, color: "#ffd98a", transparent: true, opacity: 0.55, depthWrite: false }));
      halo.position.set(w / 2, h / 2, 0.002);
      g.add(halo);
    }
    for (let i = 0; i < 6; i++) letters(d * 0.3 + (i * d) / 10, "#6b7280");
    letters(d * 0.3 + d * 0.6 + 0.001, "#ffffff");
    return g;
  }
  if (tpl.construction === "panel" && isPvcPanel(m)) {
    const gr = pvcGrid(m.width, m.height);
    const sheet = box(w, h, Math.min(d, 0.006), PVC_COLOR, { surface: "marmol", edges: false, rough: 0.18 });
    const sm = sheet.material as THREE.MeshStandardMaterial;
    if (sm.map) { sm.map = sm.map.clone(); sm.map.repeat.set(w / (PVC_SHEET_W * MM), h / (PVC_SHEET_H * MM) * 2); sm.map.needsUpdate = true; }
    add(sheet, 0, 0, 0);
    if (hasGoldTrim(m)) {
      const gold = (gw: number, gh: number) => {
        const b = box(gw, gh, 0.004, GOLD_HEX, { edges: false, rough: 0.28 });
        (b.material as THREE.MeshStandardMaterial).metalness = 0.9;
        return b;
      };
      const tw = GOLD_TRIM_MM * MM;
      for (const x of gr.xJoints) add(gold(tw, h), x * MM - tw / 2, 0, 0.006);
      if (hasHorizontalTrim(m)) for (const y of gr.yJoints) add(gold(w, tw), 0, y * MM - tw / 2, 0.006);
    }
    if (m.led) {
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.12, h + 0.12), new THREE.MeshBasicMaterial({ color: "#ffe9b0", transparent: true, opacity: 0.35 }));
      halo.position.set(w / 2, h / 2, 0.001);
      g.add(halo);
    }
    return g;
  }
  if (tpl.construction === "panel" || tpl.construction === "repisa") {
    if (m.slats && tpl.construction === "panel") {
      add(box(w, h, Math.min(d, 0.012), shade(m.frontColor, 0.7), { edges: false }), 0, 0, 0);
      slats(g, w, h, Math.min(d, 0.012), m.frontColor, front);
    } else {
      add(box(w, h, d, m.frontColor, { surface: front }), 0, 0, 0);
    }
    if (m.led) {
      // Luz de contorno detrás del panel / bajo la repisa
      if (tpl.construction === "repisa") add(ledStrip(w - 0.04), 0.02, -0.007, d - 0.03);
      else {
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.12, h + 0.12), new THREE.MeshBasicMaterial({ color: "#ffe9b0", transparent: true, opacity: 0.35 }));
        halo.position.set(w / 2, h / 2, 0.002);
        g.add(halo);
      }
    }
    return g;
  }
  if (tpl.construction === "escritorio") {
    add(box(w, t * 1.5, d, m.frontColor), 0, h - t * 1.5, 0);
    add(box(t * 1.5, h - t * 1.5, d, m.color), 0, 0, 0);
    add(box(t * 1.5, h - t * 1.5, d, m.color), w - t * 1.5, 0, 0);
    add(box(w - t * 3, 0.3, t, m.color), t * 1.5, h - t * 1.5 - 0.3, d * 0.15);
    return g;
  }

  // Caja
  add(box(t, h, d, m.color, { surface: body }), 0, 0, 0);
  add(box(t, h, d, m.color, { surface: body }), w - t, 0, 0);
  add(box(w - 2 * t, t, d, m.color, { surface: body }), t, 0, 0);
  add(box(w - 2 * t, t, d, m.color, { surface: body }), t, h - t, 0);
  // Fondo: si lleva LED se ve iluminado (efecto de nicho retroiluminado)
  add(box(w - 2 * t, h - 2 * t, 0.006, tpl.backColor ? m.frontColor : m.color, { edges: false, surface: tpl.backColor ? front : body, emissive: m.led && !tpl.ledUnder ? "#ffe2a0" : undefined, glow: m.led && !tpl.ledUnder ? 0.18 : 0 }), t, t, 0);
  const comp = m.divisions + 1;
  const innerW = w - 2 * t;
  const compW = (innerW - m.divisions * t) / comp;
  for (let i = 1; i <= m.divisions; i++) add(box(t, h - 2 * t, d - 0.01, m.color, { surface: body }), t + i * compW + (i - 1) * t, t, 0);
  let drawerZone = 0;
  if (m.drawers > 0) drawerZone = (m.doors > 0 ? Math.min(m.drawers * 180, m.height - 200) : m.height) * MM;
  const openH = h - drawerZone;
  for (let s = 1; s <= m.shelves; s++) {
    for (let c = 0; c < comp; c++) add(box(compW, t, d - 0.03, m.color, { surface: body }), t + c * (compW + t), (openH * s) / (m.shelves + 1) - t / 2, 0.006);
  }
  if (tpl.rod && m.doors === 0) {
    for (let c = 0; c < comp; c++) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, compW, 12), new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.8, roughness: 0.3 }));
      rod.rotation.z = Math.PI / 2;
      rod.position.set(t + c * (compW + t) + compW / 2, Math.min(openH - 0.08, (m.shelves > 0 ? openH * m.shelves / (m.shelves + 1) : openH) - 0.08), d / 2);
      g.add(rod);
    }
  }
  const frontDepth = (m.slats ? 0.018 : 0) + Math.max(m.board, 15) * MM;
  if (tpl.top) {
    const topColor = m.topColor ?? m.frontColor;
    add(box(w + 0.02, 0.03, d + frontDepth + 0.01, topColor, { surface: isMarbleTop(m) ? "marmol" : isWood(m) ? "madera" : "liso" }), -0.01, h, 0);
  }
  // Zócalo metido hacia atrás (muebles de piso) con luz LED opcional
  const lift = m.y * MM;
  if (lift >= 0.05 && lift <= 0.2) {
    add(box(w - 0.01, lift, d - PLINTH_SETBACK_MM * MM, shade(m.color, 0.55), { edges: false }), 0.005, -lift, 0);
    if (m.led) {
      add(ledStrip(w - 0.04), 0.02, -lift + 0.004, d - PLINTH_SETBACK_MM * MM);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.35), new THREE.MeshBasicMaterial({ color: "#fff1c9", transparent: true, opacity: 0.28, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(w / 2, -lift + 0.002, d - PLINTH_SETBACK_MM * MM + 0.15);
      g.add(pool);
    }
  }
  if (m.led && tpl.ledUnder) {
    add(ledStrip(w - 0.04), 0.02, -0.007, d - 0.05);
    // Solo hacia abajo: alumbra el mesón y la pared, no las repisas
    const glow = new THREE.SpotLight("#ffe2a0", 1.1, 1.2, 1.35, 0.6, 1.4);
    add(glow, w / 2, -0.01, d - 0.05);
    add(glow.target, w / 2, -0.5, d * 0.35);
  } else if (m.led && openH > 0.15) {
    // Cinta LED bajo el techo y bajo cada repisa (una luz suave por espacio)
    const strip = (y: number) => {
      for (let c = 0; c < comp; c++) add(ledStrip(compW - 0.02), t + c * (compW + t) + 0.01, y, d - 0.03);
    };
    strip(h - t - 0.006);
    for (let s = 1; s <= m.shelves; s++) strip((openH * s) / (m.shelves + 1) - t / 2 - 0.006);
    for (let c = 0; c < comp; c++) {
      const glow = new THREE.PointLight("#ffe2a0", 0.5, 1.6, 1.6);
      glow.position.set(t + c * (compW + t) + compW / 2, openH * 0.6, d * 0.7);
      g.add(glow);
    }
  }
  const gap = 0.003, ft = Math.max(m.board, 15) * MM;
  const handle = !m.handleless && !m.slats;
  const hc = handleColors.find((c) => c.value === m.handleColor) ?? handleColors[0];
  const handleBox = (w: number, h: number) => {
    const b = box(w, h, 0.02, hc.hex, { edges: false, rough: hc.rough });
    (b.material as THREE.MeshStandardMaterial).metalness = hc.metal;
    return b;
  };
  if (m.drawers > 0) {
    const fh = (drawerZone - gap * m.drawers) / m.drawers;
    for (let i = 0; i < m.drawers; i++) {
      const y = h - gap / 2 - (i + 1) * fh - i * gap;
      add(box(w - gap, fh, ft, m.frontColor, { surface: front }), gap / 2, y, d);
      if (handle) add(handleBox(Math.min(0.2, w * 0.3), 0.012), w / 2 - Math.min(0.1, w * 0.15), y + fh - Math.min(fh * 0.3, 0.05), d + ft);
      else if (!m.slats) add(box(w - gap - 0.02, 0.004, 0.002, shade(m.frontColor, 0.6), { edges: false }), gap / 2 + 0.01, y + fh - 0.004, d + ft);
    }
  }
  if (m.doors > 0) {
    const dz = h - drawerZone - gap;
    const dw = (w - gap * m.doors) / m.doors;
    for (let i = 0; i < m.doors; i++) {
      const x = gap / 2 + i * (dw + gap);
      add(box(dw, dz, tpl.glass ? 0.006 : ft, tpl.glass ? "#a5f3fc" : m.frontColor, { opacity: tpl.glass ? 0.3 : undefined, surface: tpl.glass ? undefined : front }), x, gap / 2, d);
      const left = m.doors > 1 && i % 2 === 1;
      const hy = m.y >= 1000 ? gap / 2 + 0.03 : gap / 2 + dz - Math.min(0.2, dz * 0.3) - 0.03;
      if (handle) add(handleBox(0.012, Math.min(0.15, dz * 0.25)), left ? x + 0.03 : x + dw - 0.042, hy, d + ft);
    }
  }
  if (m.slats) {
    if (m.doors + m.drawers === 0) add(box(w, h, ft, shade(m.frontColor, 0.7), { edges: false }), 0, 0, d);
    const fg = new THREE.Group();
    slats(fg, w, h - gap, 0, m.frontColor, front);
    fg.position.set(0, gap / 2, d + ft);
    g.add(fg);
  }
  return g;
}

/** Plano visible solo desde adentro del local (desde afuera no tapa la vista). */
function inwardPlane(w: number, h: number, color: string) {
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(w / 2, h / 2, 0);
  const p = photoOf(color);
  if (p) scaleUv(geo, 0, 4, w / p.w, h / p.h);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: p ? "#ffffff" : color, map: p?.map ?? null, roughness: 0.9 }));
  mesh.receiveShadow = true;
  return mesh;
}

/** Muro interior o parte de la pared con otro acabado. */
function buildPart(p: WallPart, side: Wall["side"]): THREE.Object3D {
  const thin = p.depth < SOLID_MM;
  const mesh = side === "frente" && thin
    ? inwardPlane(p.width * MM, p.height * MM, p.color)
    : box(p.width * MM, p.height * MM, p.depth * MM, p.color, { edges: !thin, rough: 0.9 });
  mesh.position.set(p.x * MM, p.y * MM, (p.offset + (side === "frente" && thin ? p.depth : 0)) * MM + 0.0005);
  if (isClosedRoom(p)) {
    const name = textPlane(p.label, p.width * MM * 0.8, p.depth * MM * 0.5);
    name.rotation.x = -Math.PI / 2;
    name.position.set((p.width * MM) / 2, p.height * MM + 0.006, (p.depth * MM) / 2);
    mesh.add(name);
  }
  return mesh;
}

/** Texto plano que cabe en un recuadro (nombre de un cuarto, letrero de una puerta). */
function textPlane(text: string, maxW: number, maxH: number): THREE.Mesh {
  const c = document.createElement("canvas"), font = "600 120px Inter, Arial, sans-serif";
  let ctx = c.getContext("2d")!;
  ctx.font = font;
  c.width = Math.ceil(ctx.measureText(text).width) + 20;
  c.height = 160;
  ctx = c.getContext("2d")!;
  ctx.font = font; ctx.fillStyle = "#3f3f46"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, c.width / 2, 84);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const h = Math.min(maxH, (maxW * c.height) / c.width);
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  mat.addEventListener("dispose", () => map.dispose());
  return new THREE.Mesh(new THREE.PlaneGeometry((h * c.width) / c.height, h), mat);
}

/** Puerta o ventana vista desde adentro, para la pared de la entrada. */
function buildFrontOpening(o: Obstacle, face: number): THREE.Object3D {
  const g = new THREE.Group();
  const w = o.width * MM, h = o.height * MM;
  g.add(inwardPlane(w, h, "#e5e7eb"));
  const glass = inwardPlane(w - 0.1, h - 0.1, o.kind === "ventana" ? "#bae6fd" : "#64748b");
  glass.position.set(0.05, 0.05, 0.002);
  g.add(glass);
  g.position.set(o.x * MM, o.y * MM, face * MM + 0.004);
  return g;
}

function buildObstacle(o: Obstacle, face = 0): THREE.Object3D | null {
  const w = o.width * MM, h = o.height * MM;
  const g = new THREE.Group();
  if (o.kind === "columna" || o.kind === "viga") {
    const b = box(w, h, (o.depth ?? 20) * MM, "#cbd5e1");
    g.add(b);
  } else if (o.kind === "ventana") {
    const b = box(w, h, 0.02, "#bae6fd", { opacity: 0.75 });
    g.add(b);
  } else if (o.kind === "puerta") {
    g.add(box(w, h, 0.02, "#94a3b8"));
  } else {
    const s = Math.max(0.06, Math.min(w, h));
    const color = o.kind === "punto_agua" || o.kind === "desague" ? "#0284c7" : o.kind === "gas" ? "#c2410c" : "#7c3aed";
    const b = box(s, s, 0.01, color, { edges: false });
    b.position.set((w - s) / 2, (h - s) / 2, 0);
    g.add(b);
  }
  g.position.set(o.x * MM, o.y * MM, face * MM + 0.002);
  return g;
}

export function Room3D({ layout, style, selectedId, onSelect, className = "", onSnapshotReady, showViews = true }: Props) {
  const [view, setView] = useState<CameraView>("general");
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: OrbitControls;
    content: THREE.Group; render: () => void; fittedKey: string; sun: THREE.DirectionalLight;
    room: { W: number; D: number; H: number; back: number };
  } | null>(null);
  const onSelectRef = useRef(onSelect);
  const onPhotosRef = useRef(onSnapshotReady);
  useEffect(() => { onSelectRef.current = onSelect; onPhotosRef.current = onSnapshotReady; }, [onSelect, onSnapshotReady]);

  // Crear la escena una sola vez
  useEffect(() => {
    const mount = mountRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      mount.innerHTML = '<p style="padding:1rem;font-size:14px">Este equipo no puede mostrar la vista 3D. Usa la planta y las vistas de frente.</p>';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#eef3f9");
    const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.495;

    // Luz ambiente "de estudio" (reflejos suaves) + luz principal con sombras suaves
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    scene.environmentIntensity = 0.35;
    envScene.dispose();
    pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xfffaf0, 0xb8b2a8, 0.7));
    const sun = new THREE.DirectionalLight(0xfff6e8, 1.3);
    sun.position.set(1.2, 6, 5.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    scene.add(sun);
    // Relleno suave a los lados: las paredes blancas laterales se ven blancas
    for (const x of [-6, 6]) {
      const fill = new THREE.DirectionalLight(0xfffaf2, 0.75);
      fill.position.set(x, 1.5, 2);
      scene.add(fill);
    }
    scene.add(sun.target);

    const content = new THREE.Group();
    scene.add(content);

    const render = () => {
      // Lo que sobresale de la pared de la entrada se oculta al mirar desde afuera
      const D = stateRef.current?.room.D ?? Infinity;
      for (const o of content.children) if (o.userData.front) o.visible = camera.position.z < D;
      renderer.render(scene, camera);
    };
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      if (controls.update()) render();
    };
    controls.addEventListener("change", render);
    loop();

    const resize = () => {
      const w = mount.clientWidth || 600;
      const h = mount.clientHeight || 400;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    // Tocar un módulo lo selecciona (si no se arrastró)
    const ray = new THREE.Raycaster();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hit = ray.intersectObjects(content.children, true).find((h) => h.object.type === "Mesh");
      let o: THREE.Object3D | null = hit?.object ?? null;
      while (o && !o.userData.moduleId) o = o.parent;
      onSelectRef.current?.((o?.userData.moduleId as string) ?? null);
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    stateRef.current = { renderer, scene, camera, controls, content, render, fittedKey: "", sun, room: { W: 3, D: 3, H: 2.4, back: 0 } };
    onSnapshotReady?.(() => { render(); return renderer.domElement.toDataURL("image/png"); });

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.dispose();
      mount.innerHTML = "";
      stateRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconstruir el contenido cuando cambia el diseño
  useEffect(() => {
    const st = stateRef.current;
    if (!st) return;
    const { content, camera, controls, render } = st;
    content.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }
    });
    content.clear();
    // Al llegar una foto de plancha se vuelve a dibujar y se actualiza la imagen de la propuesta
    setPhotoColors(style.images, () => {
      const cur = stateRef.current;
      if (!cur) return;
      cur.render();
      onPhotosRef.current?.(() => { cur.render(); return cur.renderer.domElement.toDataURL("image/png"); });
    });

    const room = roomOf(layout);
    const W = room.width * MM, D = room.depth * MM;
    const H = Math.max(2.4, ...layout.walls.map((w) => usableHeight(w) * MM));

    const floor = box(W, 0.02, D, style.floorColor, { edges: false, surface: "piso", rough: 0.35 });
    const fm = floor.material as THREE.MeshStandardMaterial;
    if (fm.map && !photoOf(style.floorColor)) { fm.map = fm.map.clone(); fm.map.repeat.set(W / 0.6, D / 0.6); fm.map.needsUpdate = true; }
    floor.position.set(0, -0.02, 0);
    content.add(floor);
    // Sombras: la luz principal cubre todo el cuarto
    const sc = st.sun.shadow.camera;
    st.sun.target.position.set(W / 2, 0, D / 2);
    st.sun.position.set(W / 2 + 1.2, H + 3.5, D + 2.5);
    sc.left = -Math.max(W, D); sc.right = Math.max(W, D); sc.top = Math.max(W, D); sc.bottom = -Math.max(W, D);
    sc.near = 0.5; sc.far = 20;
    sc.updateProjectionMatrix();

    for (const wall of layout.walls) {
      if (wall.side === "frente") continue; // se ve desde la entrada
      const f = wallFrame(wall, room);
      const g = new THREE.Group();
      g.position.copy(f.origin);
      g.rotation.y = f.angle;
      const len = (wall.side === "fondo" ? room.width : room.depth) * MM;
      const wh = usableHeight(wall) * MM;
      const wm = box(len, wh, 0.05, wall.color ?? style.wallColor, { edges: false, rough: 0.9 });
      wm.castShadow = false;
      wm.position.set(0, 0, -0.05);
      g.add(wm);
      // Zócalo / línea de piso
      const base = box(len, 0.01, 0.002, "#94a3b8", { edges: false });
      g.add(base);
      for (const p of (layout.parts ?? []).filter((x) => x.wallId === wall.id)) g.add(buildPart(p, wall.side));
      for (const o of layout.obstacles.filter((x) => x.wallId === wall.id)) {
        const ob = buildObstacle(o, obstacleFace(layout, o));
        if (ob) g.add(ob);
        if (o.kind === "puerta" && /^ba[ñn]o$/i.test(o.notes?.trim() ?? "")) {
          const sign = textPlane("Baño", o.width * MM * 0.6, 0.16);
          sign.position.set((o.x + o.width / 2) * MM, (o.y + o.height * 0.72) * MM, obstacleFace(layout, o) * MM + 0.04);
          g.add(sign);
        }
      }
      content.add(g);
    }
    // Pared de la entrada: se ve solo desde adentro, para no tapar las otras vistas
    for (const wall of layout.walls.filter((w) => w.side === "frente")) {
      const f = wallFrame(wall, room);
      const g = new THREE.Group();
      g.position.copy(f.origin);
      g.rotation.y = f.angle;
      g.userData.front = true;
      g.add(inwardPlane(room.width * MM, usableHeight(wall) * MM, wall.color ?? style.wallColor));
      for (const p of (layout.parts ?? []).filter((x) => x.wallId === wall.id)) g.add(buildPart(p, wall.side));
      for (const o of layout.obstacles.filter((x) => x.wallId === wall.id)) {
        const face = obstacleFace(layout, o);
        const ob = o.kind === "puerta" || o.kind === "ventana" ? buildFrontOpening(o, face) : buildObstacle(o, face);
        if (ob) g.add(ob);
      }
      content.add(g);
    }

    // Techo: mira hacia abajo, así desde arriba se sigue viendo el local
    if (style.ceilingColor) {
      const ceil = inwardPlane(W, D, style.ceilingColor);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(0, H, 0);
      content.add(ceil);
    }

    const logoTex = logoTexture(style.logo, () => stateRef.current?.render());
    const wallById = new Map(layout.walls.map((w) => [w.id, w]));
    for (const m of layout.modules) {
      const wall = wallById.get(m.wallId);
      if (!wall) continue;
      const f = wallFrame(wall, room);
      const g = new THREE.Group();
      g.position.copy(f.origin);
      g.rotation.y = f.angle;
      const mg = buildModule(m, logoTex);
      mg.position.set(m.x * MM, m.y * MM, m.offset * MM);
      mg.userData.moduleId = m.id;
      if (m.id === selectedId) {
        const outline = new THREE.Box3Helper(new THREE.Box3(new THREE.Vector3(-0.01, -0.01, -0.01), new THREE.Vector3(m.width * MM + 0.01, m.height * MM + 0.01, m.depth * MM + 0.03)), 0x006ebd);
        mg.add(outline);
      }
      g.add(mg);
      content.add(g);
    }

    // Encuadre inicial (y cuando cambian las medidas del cuarto)
    const key = `${Math.round(W * 100)}x${Math.round(D * 100)}x${Math.round(H * 100)}`;
    // Hasta dónde llegan los muros del fondo: la cámara no puede quedar detrás de ellos
    const back = Math.max(0, ...layout.walls.filter((w) => w.side === "fondo").flatMap((w) => solidParts(layout, w.id)).map((p) => (p.offset + p.depth) * MM));
    st.room = { W, D, H, back };
    if (st.fittedKey !== key) {
      st.fittedKey = key;
      placeCamera(view, camera, controls, st.room);
    }
    render();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, style, selectedId]);

  const goTo = (v: CameraView) => {
    setView(v);
    const st = stateRef.current;
    if (!st) return;
    placeCamera(v, st.camera, st.controls, st.room);
    st.render();
  };

  return (
    <div className={`relative ${className}`}>
      <div ref={mountRef} className="absolute inset-0 overflow-hidden rounded-xl bg-[#eef3f9]" />
      {showViews ? (
        <div className="absolute bottom-2 left-2 right-2 flex flex-wrap gap-1.5 print:hidden" role="group" aria-label="Vistas">
          {cameraViews.filter((v) => v.id !== "hacia_entrada" || layout.walls.some((w) => w.side === "frente")).map((v) => (
            <button key={v.id} type="button" onClick={() => goTo(v.id)} aria-pressed={view === v.id}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold shadow-sm ${view === v.id ? "bg-brand-blue text-white" : "bg-white/90 text-ink hover:bg-white"}`}>
              {v.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
