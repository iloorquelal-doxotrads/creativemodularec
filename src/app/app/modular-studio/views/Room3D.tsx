"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { templateOf } from "@/lib/studio/library";
import { roomOf } from "@/lib/studio/plan";
import type { Layout, Obstacle, SpaceStyle, StudioModule, Wall } from "@/lib/studio/types";
import { usableHeight } from "@/lib/studio/units";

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
};

const MM = 0.001; // mm → metros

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

function box(w: number, h: number, d: number, color: string, opts: { opacity?: number; edges?: boolean } = {}) {
  const geo = new THREE.BoxGeometry(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001));
  geo.translate(w / 2, h / 2, d / 2); // origen en la esquina
  const mat = new THREE.MeshStandardMaterial({
    color, roughness: 0.65, metalness: 0.02,
    transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  if (opts.edges !== false) {
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.55 }));
    mesh.add(lines);
  }
  return mesh;
}

function buildModule(m: StudioModule): THREE.Group {
  const g = new THREE.Group();
  const tpl = templateOf(m.template);
  const w = m.width * MM, h = m.height * MM, d = m.depth * MM;
  const t = Math.max(m.board, 12) * MM;
  const add = (mesh: THREE.Object3D, x: number, y: number, z: number) => { mesh.position.set(x, y, z); g.add(mesh); };

  if (tpl.construction === "metal") {
    const b = 0.03;
    for (const [x, z] of [[0, 0], [w - b, 0], [0, d - b], [w - b, d - b]]) add(box(b, h, b, "#334155"), x, 0, z);
    for (const y of [0, h - b]) {
      add(box(w, b, b, "#334155"), 0, y, 0); add(box(w, b, b, "#334155"), 0, y, d - b);
      add(box(b, b, d, "#334155"), 0, y, 0); add(box(b, b, d, "#334155"), w - b, y, 0);
    }
    return g;
  }
  if (tpl.construction === "panel" || tpl.construction === "repisa") {
    add(box(w, h, d, m.frontColor), 0, 0, 0);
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
  add(box(t, h, d, m.color), 0, 0, 0);
  add(box(t, h, d, m.color), w - t, 0, 0);
  add(box(w - 2 * t, t, d, m.color), t, 0, 0);
  add(box(w - 2 * t, t, d, m.color), t, h - t, 0);
  add(box(w - 2 * t, h - 2 * t, 0.006, m.color, { edges: false }), t, t, 0);
  const comp = m.divisions + 1;
  const innerW = w - 2 * t;
  const compW = (innerW - m.divisions * t) / comp;
  for (let i = 1; i <= m.divisions; i++) add(box(t, h - 2 * t, d - 0.01, m.color), t + i * compW + (i - 1) * t, t, 0);
  let drawerZone = 0;
  if (m.drawers > 0) drawerZone = (m.doors > 0 ? Math.min(m.drawers * 180, m.height - 200) : m.height) * MM;
  const openH = h - drawerZone;
  for (let s = 1; s <= m.shelves; s++) {
    for (let c = 0; c < comp; c++) add(box(compW, t, d - 0.03, m.color), t + c * (compW + t), (openH * s) / (m.shelves + 1) - t / 2, 0.006);
  }
  if (tpl.rod && m.doors === 0) {
    for (let c = 0; c < comp; c++) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, compW, 12), new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.8, roughness: 0.3 }));
      rod.rotation.z = Math.PI / 2;
      rod.position.set(t + c * (compW + t) + compW / 2, Math.min(openH - 0.08, (m.shelves > 0 ? openH * m.shelves / (m.shelves + 1) : openH) - 0.08), d / 2);
      g.add(rod);
    }
  }
  if (tpl.top) add(box(w + 0.02, 0.03, d + Math.max(m.board, 15) * MM + 0.01, m.topColor ?? m.frontColor), -0.01, h, 0);
  if (m.led) {
    // Cinta LED bajo el techo y bajo cada repisa
    const strip = (y: number) => {
      for (let c = 0; c < comp; c++) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(compW - 0.02, 0.006, 0.012), new THREE.MeshBasicMaterial({ color: "#fff4c2" }));
        led.position.set(t + c * (compW + t) + compW / 2, y, d - 0.03);
        g.add(led);
        const glow = new THREE.PointLight("#ffe9a8", 0.25, 0.9);
        glow.position.set(t + c * (compW + t) + compW / 2, y - 0.05, d - 0.05);
        g.add(glow);
      }
    };
    strip(h - t - 0.006);
    for (let s = 1; s <= m.shelves; s++) strip((openH * s) / (m.shelves + 1) - t / 2 - 0.006);
  }
  const gap = 0.003, ft = Math.max(m.board, 15) * MM;
  if (m.drawers > 0) {
    const fh = (drawerZone - gap * m.drawers) / m.drawers;
    for (let i = 0; i < m.drawers; i++) {
      const y = h - gap / 2 - (i + 1) * fh - i * gap;
      add(box(w - gap, fh, ft, m.frontColor), gap / 2, y, d);
      add(box(Math.min(0.2, w * 0.3), 0.012, 0.02, "#475569", { edges: false }), w / 2 - Math.min(0.1, w * 0.15), y + fh - Math.min(fh * 0.3, 0.05), d + ft);
    }
  }
  if (m.doors > 0) {
    const dz = h - drawerZone - gap;
    const dw = (w - gap * m.doors) / m.doors;
    for (let i = 0; i < m.doors; i++) {
      const x = gap / 2 + i * (dw + gap);
      add(box(dw, dz, tpl.glass ? 0.006 : ft, tpl.glass ? "#a5f3fc" : m.frontColor, { opacity: tpl.glass ? 0.3 : undefined }), x, gap / 2, d);
      const left = m.doors > 1 && i % 2 === 1;
      const hy = m.y >= 1000 ? gap / 2 + 0.03 : gap / 2 + dz - Math.min(0.2, dz * 0.3) - 0.03;
      add(box(0.012, Math.min(0.15, dz * 0.25), 0.02, "#475569", { edges: false }), left ? x + 0.03 : x + dw - 0.042, hy, d + ft);
    }
  }
  return g;
}

function buildObstacle(o: Obstacle): THREE.Object3D | null {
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
  g.position.set(o.x * MM, o.y * MM, 0.001);
  return g;
}

export function Room3D({ layout, style, selectedId, onSelect, className = "", onSnapshotReady }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: OrbitControls;
    content: THREE.Group; render: () => void; fittedKey: string;
  } | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);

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

    scene.add(new THREE.HemisphereLight(0xffffff, 0xc8ced8, 2.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(2, 5, 6);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffffff, 0.5);
    fill.position.set(-4, 3, -2);
    scene.add(fill);

    const content = new THREE.Group();
    scene.add(content);

    const render = () => renderer.render(scene, camera);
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

    stateRef.current = { renderer, scene, camera, controls, content, render, fittedKey: "" };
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

    const room = roomOf(layout);
    const W = room.width * MM, D = room.depth * MM;
    const H = Math.max(2.4, ...layout.walls.map((w) => usableHeight(w) * MM));

    const floor = box(W, 0.02, D, style.floorColor, { edges: false });
    floor.position.set(0, -0.02, 0);
    content.add(floor);

    for (const wall of layout.walls) {
      if (wall.side === "frente") continue; // se ve desde la entrada
      const f = wallFrame(wall, room);
      const g = new THREE.Group();
      g.position.copy(f.origin);
      g.rotation.y = f.angle;
      const len = (wall.side === "fondo" ? room.width : room.depth) * MM;
      const wh = usableHeight(wall) * MM;
      const wm = box(len, wh, 0.05, style.wallColor, { edges: false });
      wm.position.set(0, 0, -0.05);
      g.add(wm);
      // Zócalo / línea de piso
      const base = box(len, 0.01, 0.002, "#94a3b8", { edges: false });
      g.add(base);
      for (const o of layout.obstacles.filter((x) => x.wallId === wall.id)) {
        const ob = buildObstacle(o);
        if (ob) g.add(ob);
      }
      content.add(g);
    }
    // Obstáculos de la pared de entrada (columnas) sí se dibujan
    for (const wall of layout.walls.filter((w) => w.side === "frente")) {
      const f = wallFrame(wall, room);
      const g = new THREE.Group();
      g.position.copy(f.origin);
      g.rotation.y = f.angle;
      for (const o of layout.obstacles.filter((x) => x.wallId === wall.id && (x.kind === "columna" || x.kind === "viga"))) {
        const ob = buildObstacle(o);
        if (ob) g.add(ob);
      }
      content.add(g);
    }

    const wallById = new Map(layout.walls.map((w) => [w.id, w]));
    for (const m of layout.modules) {
      const wall = wallById.get(m.wallId);
      if (!wall) continue;
      const f = wallFrame(wall, room);
      const g = new THREE.Group();
      g.position.copy(f.origin);
      g.rotation.y = f.angle;
      const mg = buildModule(m);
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
    if (st.fittedKey !== key) {
      st.fittedKey = key;
      const dist = Math.max(W, D, H);
      controls.target.set(W / 2, H * 0.32, D * 0.45);
      camera.position.set(W * 0.42, H * 1.55, D + dist * 0.95);
      camera.updateProjectionMatrix();
      controls.update();
    }
    render();
  }, [layout, style, selectedId]);

  return <div ref={mountRef} className={`relative overflow-hidden rounded-xl bg-[#eef3f9] ${className}`} />;
}
