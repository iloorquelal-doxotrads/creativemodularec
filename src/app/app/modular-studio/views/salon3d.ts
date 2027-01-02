import * as THREE from "three";
import { COUNTER_BASE_MM, COUNTER_DRAWERS_W_MM, COUNTER_LEDGE_MM, COUNTER_TOP_MM, counterLeg, DESK_HEIGHT_MM, slattedWidth } from "@/lib/studio/counter";
import { SLAT_GAP_MM, SLAT_WIDTH_MM, slatCount } from "@/lib/studio/pieces";
import { GOLD_HEX, isLogoPanel } from "@/lib/studio/pvc";
import { handleColors, type StudioModule } from "@/lib/studio/types";
import { box, MM, shade, solidMaterial } from "./primitives";

/** Counters, tocadores, equipos de salón y decoración en 3D (z crece hacia el local). */

const put = (g: THREE.Group, o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
function metalBox(w: number, h: number, d: number, color: string = GOLD_HEX) {
  const b = box(w, h, d, color, { edges: false, rough: 0.28 });
  (b.material as THREE.MeshStandardMaterial).metalness = 0.55;
  return b;
}
const led = (w: number, h: number, d: number) => box(w, h, d, "#fff4c2", { edges: false, emissive: "#ffe8a3", glow: 2.2 });
function shadow<T extends THREE.Mesh>(m: T): T { m.castShadow = m.receiveShadow = true; return m; }
function cylinder(rTop: number, rBottom: number, h: number, color: string, opts: { metal?: boolean; rough?: number; open?: boolean } = {}) {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, h, 40, 1, opts.open ?? false);
  geo.translate(0, h / 2, 0);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? (opts.metal ? 0.28 : 0.6), metalness: opts.metal ? 0.85 : 0, side: opts.open ? THREE.DoubleSide : THREE.FrontSide });
  return shadow(new THREE.Mesh(geo, mat));
}
/** Cojín: caja con bordes redondeados. */
function cushion(w: number, h: number, d: number, color: string, r = 0.05) {
  const k = Math.min(r, w / 2.2, h / 2.2, d / 2.2);
  const s = new THREE.Shape();
  const x0 = k, y0 = k, x1 = w - k, y1 = d - k, c = k * 0.9;
  s.moveTo(x0 + c, y0); s.lineTo(x1 - c, y0); s.quadraticCurveTo(x1, y0, x1, y0 + c);
  s.lineTo(x1, y1 - c); s.quadraticCurveTo(x1, y1, x1 - c, y1); s.lineTo(x0 + c, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - c); s.lineTo(x0, y0 + c); s.quadraticCurveTo(x0, y0, x0 + c, y0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: h - 2 * k, bevelEnabled: true, bevelSize: k, bevelThickness: k, bevelSegments: 4, curveSegments: 6 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, h - k, 0);
  return shadow(new THREE.Mesh(geo, solidMaterial(geo, color, 0.85)));
}

function drawers(g: THREE.Group, m: StudioModule, x: number, y: number, w: number, h: number, d: number) {
  if (m.drawers <= 0) return;
  // Cajonera del lado de quien atiende (mira hacia la pared)
  put(g, box(w, h, d - 0.02, m.color), x, y, 0.02);
  const fh = h / m.drawers;
  for (let i = 0; i < m.drawers; i++) put(g, box(w - 0.006, fh - 0.012, 0.016, m.frontColor), x + 0.003, y + i * fh + 0.006, 0.002);
}

/** Logo del cliente dentro de un recuadro, sin deformarlo (la proporción se sabe cuando carga la imagen). */
function logoOn(g: THREE.Group, logo: THREE.Texture, r: { x: number; y: number; w: number; h: number; z: number }) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: logo, transparent: true, alphaTest: 0.05, roughness: 0.45 }));
  const fit = () => {
    const img = logo.image as HTMLImageElement, k = (img.naturalWidth || 1) / (img.naturalHeight || 1);
    const pw = Math.min(r.w, r.h * k);
    p.scale.set(pw, pw / k, 1);
  };
  fit();
  logo.userData.fits = [...((logo.userData.fits as (() => void)[] | undefined) ?? []).slice(-9), fit];
  put(g, p, r.x + r.w / 2, r.y + r.h / 2, r.z);
}

export function buildCounter(m: StudioModule, kind: "counter_recto" | "counter_l", logo: THREE.Texture | null = null): THREE.Group {
  const g = new THREE.Group();
  const w = m.width * MM, h = m.height * MM, d = m.depth * MM, t = Math.max(m.board, 15) * MM;
  const top = m.topColor ?? m.frontColor, topT = COUNTER_TOP_MM * MM, desk = Math.min(DESK_HEIGHT_MM * MM, h - 0.1);
  const accent = handleColors.find((c) => c.value === m.handleColor)?.hex ?? GOLD_HEX;
  const dw = Math.min(COUNTER_DRAWERS_W_MM * MM, w * 0.4);

  if (kind === "counter_recto") {
    const base = COUNTER_BASE_MM * MM, bodyH = h - base - topT, ledge = Math.min(COUNTER_LEDGE_MM * MM, d * 0.6);
    const fz = d - t - (m.slats ? 0.015 : 0);
    put(g, metalBox(w - 0.08, base, d - 0.1, accent), 0.04, 0, 0.04);
    put(g, box(w, bodyH, t, m.frontColor), 0, base, fz);
    put(g, box(t, bodyH, fz, m.color), 0, base, 0);
    put(g, box(t, bodyH, fz, m.color), w - t, base, 0);
    put(g, box(w - 2 * t, h - topT - desk, t, m.color, { edges: false }), t, desk, d - ledge);
    put(g, box(w + 0.04, topT, ledge + 0.02, top), -0.02, h - topT, d - ledge);
    put(g, box(w - 2 * t, t, fz, top), t, desk - t, 0);
    if (m.slats) {
      const sw = slattedWidth(m) * MM, n = slatCount(sw * 1000), a = SLAT_WIDTH_MM * MM, b = SLAT_GAP_MM * MM;
      put(g, box(sw, bodyH, 0.002, shade(m.frontColor, 0.72), { edges: false }), 0, base, fz + t);
      for (let i = 0; i < n; i++) put(g, box(a, bodyH, 0.015, m.frontColor), i * (a + b), base, fz + t);
      put(g, metalBox(0.018, bodyH, 0.02, accent), sw, base, fz + t);
    }
    if (logo && isLogoPanel(m)) {
      const x = m.slats ? slattedWidth(m) * MM + 0.018 : 0, lw = w - x;
      logoOn(g, logo, { x: x + lw * 0.1, y: base + bodyH * 0.14, w: lw * 0.8, h: bodyH * 0.72, z: fz + t + 0.004 });
    }
    if (m.led) {
      put(g, led(w - 0.02, 0.008, 0.008), 0.01, h - topT - 0.009, d - 0.004);
      put(g, led(w - 0.08, 0.008, 0.008), 0.04, base - 0.009, d - 0.05);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.1, 0.4), new THREE.MeshBasicMaterial({ color: "#fff1c9", transparent: true, opacity: 0.35, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2;
      put(g, pool, w / 2, 0.003, d + 0.1);
    }
    drawers(g, m, w - t - dw, 0.06, dw, desk - t - 0.06, d - 0.12);
    return g;
  }

  // En L: brazo del frente + brazo del costado izquierdo hasta la pared
  const leg = counterLeg(m) * MM, bodyH = h - topT;
  put(g, box(w, bodyH, t, m.frontColor), 0, 0, d - t);
  put(g, box(t, bodyH, d - t, m.frontColor), 0, 0, 0);
  put(g, box(t, bodyH, leg - t, m.color), w - t, 0, d - leg);
  put(g, box(w - leg, h - topT - desk, t, m.color, { edges: false }), leg, desk, d - leg * 0.6);
  put(g, box(w + 0.04, topT, leg + 0.02, top), -0.02, h - topT, d - leg);
  put(g, box(leg + 0.02, topT, d - leg, top), -0.02, h - topT, 0);
  put(g, box(w - leg, t, leg - t, top), leg - t, desk - t, d - leg);
  put(g, box(t, bodyH, d - leg, m.color), leg - t, 0, 0);
  if (m.slats) for (let i = 0; i < 3; i++) put(g, metalBox(0.04, bodyH, 0.012, accent), 0.05 + i * 0.075, 0, d);
  if (m.led) put(g, led(w - 0.02, 0.008, 0.008), 0.01, h - topT - 0.009, d + 0.004);
  if (m.drawers > 0) {
    const inner = new THREE.Group();
    drawers(inner, m, 0, 0.06, dw, desk - t - 0.06, leg - t);
    put(g, inner, w - t - dw, 0, d - leg);
  }
  return g;
}

/** Espejo con reflejo suave (sin calcular reflejos reales). */
const mirrorMaterial = () => new THREE.MeshStandardMaterial({ color: "#dfe8ee", emissive: "#a9bac6", emissiveIntensity: 0.45, metalness: 0.7, roughness: 0.08, envMapIntensity: 2.2 });

export function buildVanity(m: StudioModule): THREE.Group {
  const g = new THREE.Group();
  const w = m.width * MM, h = m.height * MM, d = m.depth * MM, t = Math.max(m.board, 15) * MM;
  put(g, box(w, h, t, m.color), 0, 0, 0);
  const uh = m.drawers > 0 ? Math.min(0.36, 0.18 * Math.max(1, m.drawers)) : 0.03;
  put(g, box(w, uh, d - t, m.color), 0, 0.75, t);
  if (m.drawers > 0) {
    // Con 2 cajones van uno al lado del otro; con más, apilados
    const cols = m.drawers === 2 ? 2 : 1, rows = m.drawers / cols;
    for (let i = 0; i < m.drawers; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      put(g, box(w / cols - 0.004, uh / rows - 0.004, 0.015, m.frontColor), (c * w) / cols + 0.002, 0.75 + (r * uh) / rows + 0.002, d);
    }
  }
  const mw = w * 0.7, mh = Math.max(0.2, h - 0.75 - uh - 0.15), my = 0.75 + uh + 0.07;
  if (m.led) put(g, led(mw + 0.03, mh + 0.03, 0.006), (w - mw) / 2 - 0.015, my - 0.015, t);
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mirrorMaterial());
  put(g, mirror, w / 2, my + mh / 2, t + 0.012);
  return g;
}

function seat(g: THREE.Group, w: number, h: number, d: number, color: string, opts: { legs?: boolean; arms?: boolean; seats?: number }) {
  const legH = opts.legs ? 0.16 : 0.03, arm = opts.arms ? Math.min(0.14, w * 0.16) : 0, back = Math.min(0.2, d * 0.28);
  const seatH = Math.max(0.12, Math.min(0.45, h * 0.58) - legH);
  if (opts.legs) for (const [x, z] of [[0.08, 0.08], [w - 0.08, 0.08], [0.08, d - 0.08], [w - 0.08, d - 0.08]]) put(g, cylinder(0.014, 0.009, legH, GOLD_HEX, { metal: true }), x, 0, z);
  put(g, cushion(w, h - legH, back, color), 0, legH, 0);
  const n = opts.seats ?? 1, sw = (w - 2 * arm) / n;
  for (let i = 0; i < n; i++) put(g, cushion(sw, seatH, d - back * 0.7, color), arm + i * sw, legH, back * 0.7);
  if (arm) for (const x of [0, w - arm]) put(g, cushion(arm, Math.min(h * 0.78, seatH + 0.2), d * 0.95, color), x, legH, 0);
}

export function buildDecor(m: StudioModule): THREE.Group {
  const g = new THREE.Group();
  const w = m.width * MM, h = m.height * MM, d = m.depth * MM, r = Math.min(w, d) / 2;
  const c = m.color, f = m.frontColor;
  switch (m.template) {
    case "deco_sofa": seat(g, w, h, d, f, { arms: true, seats: w > 2 ? 3 : 2 }); break;
    case "deco_sillon": seat(g, w, h, d, f, { arms: true, legs: true }); break;
    case "deco_otomano": put(g, cushion(w, h - 0.03, d, f), 0, 0.03, 0); break;
    case "deco_otomano_redondo":
      put(g, cylinder(r, r, h * 0.86, f, { rough: 0.85 }), w / 2, 0.03, d / 2);
      put(g, cylinder(r * 0.93, r, h * 0.14 - 0.03, f, { rough: 0.85 }), w / 2, 0.03 + h * 0.86, d / 2);
      put(g, cylinder(r * 0.94, r * 0.94, 0.03, GOLD_HEX, { metal: true }), w / 2, 0, d / 2);
      break;
    case "deco_mesa_centro":
      put(g, cylinder(r, r, 0.025, f, { rough: 0.25 }), w / 2, h - 0.025, d / 2);
      put(g, cylinder(0.025, 0.025, h - 0.025, GOLD_HEX, { metal: true }), w / 2, 0, d / 2);
      put(g, cylinder(r * 0.55, r * 0.6, 0.015, GOLD_HEX, { metal: true }), w / 2, 0, d / 2);
      break;
    case "deco_alfombra": put(g, box(w, Math.min(h, 0.02), d, f, { edges: false, rough: 0.95 }), 0, 0.001, 0); break;
    case "deco_planta": {
      const pot = Math.min(0.4, h * 0.3), leaf = (h - pot) * 0.62;
      put(g, cylinder(r * 0.62, r * 0.46, pot, c, { rough: 0.5 }), w / 2, 0, d / 2);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4, tilt = 0.18 + (i % 4) * 0.2, len = leaf * (0.75 + ((i * 7) % 5) * 0.08);
        const geo = new THREE.SphereGeometry(0.5, 10, 8);
        geo.scale(Math.min(0.13, r * 0.5), len, 0.012);
        geo.translate(0, len / 2, 0);
        const blade = shadow(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: i % 3 ? "#3f7a4a" : "#5c9a5f", roughness: 0.6 })));
        blade.rotation.set(tilt, a, 0, "YXZ");
        put(g, blade, w / 2, pot * 0.9 + (i % 4 === 0 ? (h - pot) * 0.3 : 0), d / 2);
      }
      break;
    }
    case "deco_florero": {
      const vh = h * 0.45;
      put(g, cylinder(r * 0.3, r * 0.5, vh, c, { rough: 0.25 }), w / 2, 0, d / 2);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, rr = r * 0.62 * Math.sqrt((i + 0.4) / 9), y = h - r * 0.3 - (rr / r) * h * 0.18;
        const s = shadow(new THREE.Mesh(new THREE.SphereGeometry(r * 0.27, 12, 10), new THREE.MeshStandardMaterial({ color: i % 3 ? f : "#ffffff", roughness: 0.9 })));
        put(g, s, w / 2 + Math.cos(a) * rr, y, d / 2 + Math.sin(a) * rr);
      }
      put(g, cylinder(r * 0.42, r * 0.12, h * 0.36, "#7d9a72", { rough: 0.9 }), w / 2, vh * 0.95, d / 2);
      break;
    }
    case "deco_espejo": {
      const disc = (k: number, z: number, mat: THREE.Material) => { const me = new THREE.Mesh(new THREE.CircleGeometry(0.5, 64), mat); me.scale.set(w * k, h * k, 1); put(g, me, w / 2, h / 2, z); };
      if (m.led) disc(1.12, 0.002, new THREE.MeshBasicMaterial({ color: "#ffe9b0", transparent: true, opacity: 0.5 }));
      disc(1, d, new THREE.MeshStandardMaterial({ color: c, metalness: 0.85, roughness: 0.3 }));
      disc(0.94, d + 0.002, mirrorMaterial());
      break;
    }
    case "deco_cuadro":
      put(g, metalBox(w, h, d, c), 0, 0, 0);
      put(g, box(w - 0.04, h - 0.04, 0.004, f, { edges: false, rough: 0.9 }), 0.02, 0.02, d);
      break;
    case "deco_lampara": {
      const sh = Math.min(0.32, h * 0.25);
      put(g, cylinder(r * 0.6, r * 0.6, 0.02, c, { metal: true }), w / 2, 0, d / 2);
      put(g, cylinder(0.012, 0.012, h - sh * 0.4, c, { metal: true }), w / 2, 0, d / 2);
      const shadeMesh = cylinder(r * 0.72, r, sh, f, { open: true, rough: 0.9 });
      if (m.led) {
        const mat = shadeMesh.material as THREE.MeshStandardMaterial;
        mat.emissive.set("#ffdf9e"); mat.emissiveIntensity = 0.55;
        const bulb = new THREE.PointLight("#ffe2a0", 0.6, 2.5, 1.6);
        put(g, bulb, w / 2, h - sh / 2, d / 2);
      }
      put(g, shadeMesh, w / 2, h - sh, d / 2);
      break;
    }
    case "deco_inodoro": {
      const tank = Math.min(0.18, d * 0.28), seatY = Math.min(0.4, h * 0.55), len = d - tank;
      put(g, cushion(w, h - seatY + 0.04, tank, c, 0.025), 0, seatY - 0.04, 0);
      put(g, metalBox(0.05, 0.008, 0.03, "#cfd4d8"), w / 2 - 0.025, h, tank / 2 - 0.015);
      const oval = (rt: number, rb: number, oh: number, y: number, k: number, color = c) => {
        const o = cylinder(rt, rb, oh, color, { rough: 0.15 });
        o.scale.set((w * k) / 2, 1, (len * k) / 2);
        put(g, o, w / 2, y, tank + len / 2);
      };
      oval(1, 0.62, seatY - 0.02, 0, 0.92);
      put(g, box(w * 0.5, seatY - 0.02, tank + len * 0.4, c, { edges: false, rough: 0.15 }), w * 0.25, 0, 0);
      oval(1, 1, 0.035, seatY - 0.02, 1, shade(c, 0.97));
      break;
    }
    case "deco_lavamanos": {
      const top = Math.min(0.85, h * 0.5), cy = top - 0.1;
      put(g, box(w, cy - 0.1, d - 0.03, c), 0, 0.1, 0);
      put(g, box(w - 0.04, 0.1, d - 0.08, shade(c, 0.7), { edges: false }), 0.02, 0, 0);
      for (const i of [0, 1]) put(g, box(w / 2 - 0.004, cy - 0.106, 0.016, f), (i * w) / 2 + 0.002, 0.103, d - 0.03);
      put(g, box(w + 0.01, 0.1, d, "#ffffff", { rough: 0.12 }), -0.005, cy, 0);
      const bowl = cylinder(0.5, 0.4, 0.006, "#d5dade", { rough: 0.1 });
      bowl.scale.set(w * 0.68, 1, d * 0.55);
      put(g, bowl, w / 2, top - 0.003, d * 0.54);
      put(g, cylinder(0.014, 0.016, 0.14, "#cfd4d8", { metal: true }), w / 2, top, 0.06);
      put(g, metalBox(0.022, 0.018, 0.12, "#cfd4d8"), w / 2 - 0.011, top + 0.13, 0.05);
      const mh = h - top - 0.25;
      if (mh > 0.1) {
        put(g, box(w, mh + 0.03, 0.02, c, { edges: false }), 0, top + 0.235, 0);
        put(g, new THREE.Mesh(new THREE.PlaneGeometry(w - 0.03, mh), mirrorMaterial()), w / 2, top + 0.25 + mh / 2, 0.022);
      }
      break;
    }
    case "lavacabezas": {
      // Tina hacia la pared, sillón hacia el local
      const bowlD = Math.min(0.5, d * 0.4), bowlR = Math.min(w * 0.42, bowlD / 2 + 0.03), by = h - 0.24;
      put(g, box(w * 0.42, by, bowlD * 0.7, shade("#3a3a3d", 1), { edges: false, rough: 0.35 }), w * 0.29, 0, 0.02);
      const pts = [[0.35, 0], [0.75, 0.05], [0.97, 0.14], [1, 0.24], [0.9, 0.24], [0.82, 0.13], [0.5, 0.07], [0, 0.06]].map(([x, y]) => new THREE.Vector2(x * bowlR, y));
      const bowl = shadow(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color: c, roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide })));
      put(g, bowl, w / 2, by, bowlR + 0.02);
      const tap = cylinder(0.013, 0.013, 0.16, "#cfd4d8", { metal: true });
      tap.rotation.x = 0.7;
      put(g, tap, w / 2, by + 0.2, 0.05);
      const z0 = bowlD + 0.02, sd = d - z0;
      const back = cushion(w * 0.76, 0.62, 0.12, f);
      back.rotation.x = -0.28;
      put(g, back, w * 0.12, 0.4, z0 + 0.14);
      put(g, cushion(w * 0.8, 0.13, sd * 0.72, f), w * 0.1, 0.36, z0 + 0.12);
      put(g, box(w * 0.5, 0.36, sd * 0.5, "#2b2b2e", { edges: false, rough: 0.4 }), w * 0.25, 0, z0 + 0.16);
      for (const x of [0.01, w - 0.05]) {
        put(g, metalBox(0.04, 0.04, sd * 0.7, "#cfd4d8"), x, 0.62, z0 + 0.12);
        put(g, metalBox(0.04, 0.62, 0.04, "#cfd4d8"), x, 0, z0 + 0.12 + sd * 0.7 - 0.04);
      }
      break;
    }
    case "camilla_pestanas": {
      // Cabecera a la derecha, donde se sienta quien trabaja
      const mat = Math.min(0.12, h * 0.25), by = h - mat - 0.06;
      for (const x of [w * 0.12, w * 0.88 - 0.04]) for (const z of [0.05, d - 0.09]) put(g, metalBox(0.04, by, 0.04), x, 0, z);
      put(g, box(w - 0.06, 0.05, d - 0.06, c), 0.03, by - 0.05, 0.03);
      put(g, cushion(w, mat, d, f), 0, by, 0);
      put(g, cushion(w * 0.17, 0.09, d * 0.62, "#ffffff", 0.04), w * 0.81, by + mat - 0.015, d * 0.19);
      put(g, cushion(w * 0.3, 0.035, d + 0.02, "#f6efe9", 0.015), w * 0.06, by + mat - 0.01, -0.01);
      break;
    }
    case "silla_peluqueria": {
      put(g, cylinder(r * 0.72, r * 0.75, 0.03, "#cfd4d8", { metal: true }), w / 2, 0, d / 2);
      put(g, cylinder(0.035, 0.035, 0.42, "#cfd4d8", { metal: true }), w / 2, 0, d / 2);
      // Mira hacia la pared (al espejo): el respaldo queda del lado del local
      put(g, cushion(w * 0.8, 0.13, d * 0.78, f), w * 0.1, 0.4, d * 0.06);
      put(g, cushion(w * 0.8, h - 0.5, 0.1, f), w * 0.1, 0.5, d * 0.8);
      for (const x of [0, w - 0.06]) { put(g, cushion(0.06, 0.05, d * 0.6, f, 0.02), x, 0.66, d * 0.2); put(g, metalBox(0.02, 0.2, 0.02, "#cfd4d8"), x + 0.02, 0.47, d * 0.5); }
      break;
    }
    case "sillon_pedicure": {
      const cd = d * 0.66;
      const chair = new THREE.Group();
      seat(chair, w, h, cd, f, { arms: true });
      put(g, box(w * 0.9, 0.2, cd, "#ffffff", { edges: false }), w * 0.05, 0, 0);
      put(g, chair, 0, 0.12, 0);
      const br = Math.min(w * 0.4, (d - cd) / 2 + 0.05);
      put(g, cylinder(br, br * 0.85, 0.3, "#ffffff", { rough: 0.2 }), w / 2, 0, d - br);
      put(g, cylinder(br * 0.85, br * 0.85, 0.004, "#bfe3ee", { rough: 0.05 }), w / 2, 0.3, d - br);
      break;
    }
    default: put(g, box(w, h, d, f), 0, 0, 0);
  }
  return g;
}
