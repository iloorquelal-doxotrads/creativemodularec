"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import dynamic from "next/dynamic";
import { DEFAULT_BACK_MM, initialBoard, isMade, type ModuleTemplate } from "@/lib/studio/library";
import { DEFAULT_HANDLE_COLOR, roomTypes, wallSides, type Layout, type Obstacle, type ObstacleKind, type SpaceStyle, type StudioModule, type Wall, type WallPart } from "@/lib/studio/types";
import type { ColorImage } from "@/lib/studio/types";
import { findImage } from "@/lib/studio/colorImages";
import { cm, usableHeight, usableWidth } from "@/lib/studio/units";
import { findFreeX, largestGap, moduleNumbers, validateLayout } from "@/lib/studio/validate";
import { archiveColorImage, duplicateSpace, saveSpace, setSpaceArchived } from "./actions";
import type { SpaceData, StudioNote } from "./load";
import { clearBackup, readBackup, writeBackup, type Backup } from "./editor/backup";
import { StudioNotes } from "./editor/StudioNotes";
import { ColorPhotosContext } from "./editor/Inputs";
import { Elevation } from "./views/Elevation";
import { PlanView } from "./views/PlanView";
import { LibraryPanel, ModulePanel, StylePanel, WallPanel, btnPrimary, btnSecondary, newObstacle, newPart, type PartKind } from "./editor/Panels";

const Room3D = dynamic(() => import("./views/Room3D").then((m) => m.Room3D), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-ink-muted">Cargando vista 3D…</div>,
});

type ItemKind = "module" | "obstacle" | "part";
type Selection = { kind: ItemKind; id: string } | null;
type View = "3d" | "planta" | string; // string = id de pared
type Panel = "agregar" | "mueble" | "pared" | "estilo";
type SaveState = "guardado" | "sin_guardar" | "guardando" | "error";

const SNAP = 10; // 1 cm
const EDGE_SNAP = 40; // imán a bordes: 4 cm

export function StudioEditor({ space, canEdit, offline = false, links, notes: requests }: {
  space: SpaceData;
  /** Pedidos y fotos del diseño (no se muestran en la vista de práctica). */
  notes?: StudioNote[];
  canEdit: boolean;
  /** Sin guardar en la base de datos (vista de práctica). */
  offline?: boolean;
  links?: { proposal: string; pieces: string; assembly?: string; sheets?: string };
}) {
  const [name, setName] = useState(space.name);
  const [notes, setNotes] = useState(space.notes);
  const [layout, setLayout] = useState<Layout>(space.layout);
  const [style, setStyle] = useState<SpaceStyle>(space.style);
  const [view, setView] = useState<View>("3d");
  const [panel, setPanel] = useState<Panel>(space.layout.modules.length ? "agregar" : "pared");
  const [sel, setSel] = useState<Selection>(null);
  const [targetWallId, setTargetWallId] = useState(space.layout.walls[0]?.id ?? "");
  const [saveState, setSaveState] = useState<SaveState>("guardado");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [history, setHistory] = useState<Layout[]>([]);
  const [, startTransition] = useTransition();
  const viewRef = useRef<HTMLDivElement>(null);
  const version = useRef(0);
  const savedVersion = useRef(0);
  const [backup, setBackup] = useState<Backup | null>(null);

  const numbers = useMemo(() => moduleNumbers(layout), [layout]);
  const issues = useMemo(() => validateLayout(layout), [layout]);
  const errorIds = useMemo(() => new Set(issues.filter((i) => i.level === "error" && i.moduleId).map((i) => i.moduleId!)), [issues]);
  const usedColors = useMemo(() => [...new Set(layout.modules.flatMap((m) => [m.color, m.frontColor, ...(m.topColor ? [m.topColor] : [])]))], [layout.modules]);
  const currentWall = layout.walls.find((w) => w.id === view) ?? null;
  const panelWall = currentWall ?? layout.walls.find((w) => w.id === targetWallId) ?? layout.walls[0];
  const selModule = sel?.kind === "module" ? layout.modules.find((m) => m.id === sel.id) ?? null : null;
  const selObstacle = sel?.kind === "obstacle" ? layout.obstacles.find((o) => o.id === sel.id) ?? null : null;

  const selPart = sel?.kind === "part" ? layout.parts?.find((p) => p.id === sel.id) ?? null : null;
  const wallColors = useMemo(() => [...new Set(["#ffffff", ...layout.walls.flatMap((w) => (w.color ? [w.color] : [])), ...(layout.parts ?? []).map((p) => p.color)])], [layout.walls, layout.parts]);

  const flash = (msg: string) => { setToast(msg); window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 4000); };

  /** Todo cambio pasa por aquí: guarda historial (deshacer) y marca "sin guardar". */
  const commit = useCallback((fn: (l: Layout) => Layout, opts: { history?: boolean } = {}) => {
    setLayout((prev) => {
      const next = fn(prev);
      if (next === prev) return prev;
      if (opts.history !== false) setHistory((h) => [...h.slice(-49), prev]);
      version.current += 1;
      setSaveState("sin_guardar");
      return next;
    });
  }, []);

  const touchMeta = () => { version.current += 1; setSaveState("sin_guardar"); };

  const undo = () => {
    setHistory((h) => {
      if (!h.length) return h;
      setLayout(h[h.length - 1]);
      version.current += 1;
      setSaveState("sin_guardar");
      return h.slice(0, -1);
    });
  };

  // Guardar
  const doSave = useCallback(async () => {
    if (!canEdit || offline) { savedVersion.current = version.current; setSaveState("guardado"); return true; }
    const v = version.current;
    setSaveState("guardando");
    const res = await saveSpace(space.id, { name, layout, style, notes })
      .catch(() => ({ ok: false, error: "No hay conexión con el sistema. Revisa el internet." }));
    if (res.ok) {
      savedVersion.current = Math.max(savedVersion.current, v);
      setSaveError(null);
      if (version.current === v) clearBackup(window.localStorage, space.id);
      setSaveState(version.current === v ? "guardado" : "sin_guardar");
      return true;
    }
    setSaveError(res.error ?? "No se pudo guardar.");
    setSaveState("error");
    return false;
  }, [canEdit, offline, space.id, name, layout, style, notes]);

  // Guardado automático 2,5 s después del último cambio
  useEffect(() => {
    if (saveState !== "sin_guardar" && saveState !== "error") return;
    // Si falló, se vuelve a intentar solo cada 15 segundos
    const t = window.setTimeout(() => { startTransition(() => { void doSave(); }); }, saveState === "error" ? 15000 : 2500);
    return () => window.clearTimeout(t);
  }, [saveState, doSave]);

  // Copia de respaldo en este equipo con cada cambio, hasta que el sistema confirme que guardó
  useEffect(() => {
    if (!canEdit || offline || version.current === savedVersion.current) return;
    const t = window.setTimeout(() => {
      if (version.current !== savedVersion.current) writeBackup(window.localStorage, space.id, { name, notes, layout, style });
    }, 300);
    return () => window.clearTimeout(t);
  }, [canEdit, offline, space.id, name, notes, layout, style]);

  // Al abrir: ¿quedó algo sin guardar la última vez?
  useEffect(() => {
    if (!canEdit || offline) return;
    const found = readBackup(window.localStorage, space.id);
    if (!found) return;
    const t = window.setTimeout(() => setBackup(found), 0);
    return () => window.clearTimeout(t);
  }, [canEdit, offline, space.id]);

  const restoreBackup = () => {
    if (!backup) return;
    commit(() => backup.layout);
    setName(backup.name);
    setNotes(backup.notes);
    setStyle((s) => ({ ...s, ...backup.style, images: s.images, logo: backup.style.logo === undefined ? s.logo : backup.style.logo }));
    setBackup(null);
  };

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (version.current !== savedVersion.current) { e.preventDefault(); }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // ---------------------------------------------------------------
  // Módulos
  // ---------------------------------------------------------------
  const addModule = (t: ModuleTemplate) => {
    const wall = layout.walls.find((w) => w.id === targetWallId) ?? layout.walls[0];
    if (!wall) return;
    const d = t.defaults;
    const last = layout.modules.filter(isMade).at(-1);
    const band = { y: d.y, height: d.height };
    let width = d.width;
    const gap = largestGap(wall, layout, band);
    let x = findFreeX(wall, layout, { ...band, width });
    if (x === null && gap.width >= 200) {
      width = Math.floor(gap.width / 10) * 10;
      x = gap.x;
      flash(`Lo ajusté a ${cm(width)} cm de ancho para que entre.`);
    } else if (x === null) {
      x = 0;
      flash("No hay espacio libre en esta pared: muévelo o hazlo más angosto.");
    }
    const height = Math.min(d.height, usableHeight(wall) - d.y);
    const m: StudioModule = {
      id: crypto.randomUUID(), wallId: wall.id, template: t.code, label: t.label,
      x, y: d.y, width, height: height > 0 ? height : d.height, depth: d.depth, offset: d.offset ?? 0,
      ...{ color: last?.color ?? "#ffffff", frontColor: last?.frontColor ?? "#ffffff", topColor: t.top ? last?.topColor ?? null : null,
      board: initialBoard(t),
      back: t.construction === "caja" || t.construction === "caja_baja" || t.construction === "esquinero" ? DEFAULT_BACK_MM : 0,
      doors: d.doors, drawers: d.drawers, shelves: d.shelves, divisions: d.divisions, led: false, slats: false, handleless: false, handleColor: last?.handleColor ?? DEFAULT_HANDLE_COLOR,
      material: last?.material ?? null, finish: last?.finish ?? null, hardwareNotes: null, notes: null },
      ...t.preset,
    };
    commit((l) => ({ ...l, modules: [...l.modules, m] }));
    setSel({ kind: "module", id: m.id });
    setPanel("mueble");
    if (view !== "3d" && view !== "planta" && view !== wall.id) setView(wall.id);
  };

  const patchModule = (id: string, change: Partial<StudioModule>, opts?: { history?: boolean }) => {
    let patch = change;
    // Al elegir la foto de una plancha, el material toma su nombre (así se cuenta aparte en "Planchas y cortes")
    const photo = change.color ? findImage(style.images, change.color) : undefined;
    const m = layout.modules.find((x) => x.id === id);
    if (photo?.id && m && (!m.material || /^melamina( blanca)?$/i.test(m.material) || style.images?.some((i) => i.name === m.material))) patch = { ...change, material: photo.name };
    commit((l) => ({ ...l, modules: l.modules.map((m) => (m.id === id ? { ...m, ...patch } : m)) }), opts);
  };

  const duplicateModule = (m: StudioModule) => {
    const wall = layout.walls.find((w) => w.id === m.wallId)!;
    const x = findFreeX(wall, layout, { y: m.y, width: m.width, height: m.height }) ?? Math.min(m.x + m.width, usableWidth(wall) - m.width);
    const copy = { ...m, id: crypto.randomUUID(), x };
    commit((l) => ({ ...l, modules: [...l.modules, copy] }));
    setSel({ kind: "module", id: copy.id });
  };

  const fillGap = (m: StudioModule) => {
    const wall = layout.walls.find((w) => w.id === m.wallId)!;
    const others = layout.modules.filter((o) => o.wallId === wall.id && o.id !== m.id && o.y < m.y + m.height && m.y < o.y + o.height && o.offset < m.offset + m.depth && m.offset < o.offset + o.depth);
    const left = Math.max(0, ...others.filter((o) => o.x + o.width <= m.x + 1).map((o) => o.x + o.width));
    const right = Math.min(usableWidth(wall), ...others.filter((o) => o.x >= m.x + m.width - 1).map((o) => o.x));
    patchModule(m.id, { x: left, width: Math.max(50, right - left) });
  };

  const snapModule = (m: StudioModule, dir: "left" | "right") => {
    const wall = layout.walls.find((w) => w.id === m.wallId)!;
    const others = layout.modules.filter((o) => o.wallId === wall.id && o.id !== m.id && o.y < m.y + m.height && m.y < o.y + o.height && o.offset < m.offset + m.depth && m.offset < o.offset + o.depth);
    if (dir === "left") {
      const left = Math.max(0, ...others.filter((o) => o.x + o.width <= m.x + 1).map((o) => o.x + o.width));
      patchModule(m.id, { x: left });
    } else {
      const right = Math.min(usableWidth(wall), ...others.filter((o) => o.x >= m.x + m.width - 1).map((o) => o.x));
      patchModule(m.id, { x: right - m.width });
    }
  };

  // ---------------------------------------------------------------
  // Paredes y obstáculos
  // ---------------------------------------------------------------
  const patchWall = (id: string, patch: Partial<Wall>) => commit((l) => ({ ...l, walls: l.walls.map((w) => (w.id === id ? { ...w, ...patch } : w)) }));
  const addWall = () => {
    const free = wallSides.find((s) => !layout.walls.some((w) => w.side === s.value));
    if (!free) { flash("Ya están las cuatro paredes."); return; }
    const ref = layout.walls[0];
    const opposite = layout.walls.find((w) => (free.value === "fondo" || free.value === "frente") === (w.side === "fondo" || w.side === "frente"));
    const w: Wall = {
      id: crypto.randomUUID(), label: free.label, side: free.value, width: opposite?.width ?? 3000, widthTop: null, widthBottom: null,
      height: ref?.height ?? 2400, heightRight: null, depth: null, floorUnevenness: null, notes: null,
    };
    commit((l) => ({ ...l, walls: [...l.walls, w] }));
    setView(w.id);
    setTargetWallId(w.id);
    setPanel("pared");
  };
  const deleteWall = (id: string) => {
    if (layout.walls.length <= 1) return;
    commit((l) => ({
      walls: l.walls.filter((w) => w.id !== id),
      obstacles: l.obstacles.filter((o) => o.wallId !== id),
      modules: l.modules.filter((m) => m.wallId !== id),
      parts: l.parts?.filter((p) => p.wallId !== id),
    }));
    setView("3d");
    setTargetWallId(layout.walls.find((w) => w.id !== id)!.id);
  };
  const addObstacle = (kind: ObstacleKind) => {
    const wall = panelWall;
    if (!wall) return;
    const o = newObstacle(kind, wall, usableWidth(wall), usableHeight(wall));
    commit((l) => ({ ...l, obstacles: [...l.obstacles, o] }));
    setSel({ kind: "obstacle", id: o.id });
    setView(wall.id);
  };
  const patchObstacle = (id: string, patch: Partial<Obstacle>, opts?: { history?: boolean }) =>
    commit((l) => ({ ...l, obstacles: l.obstacles.map((o) => (o.id === id ? { ...o, ...patch } : o)) }), opts);

  const addPart = (kind: PartKind) => {
    if (!panelWall) return;
    const p = newPart(kind, panelWall, usableWidth(panelWall), usableHeight(panelWall));
    commit((l) => ({ ...l, parts: [...(l.parts ?? []), p] }));
    setSel({ kind: "part", id: p.id });
  };
  const patchPart = (id: string, patch: Partial<WallPart>, opts?: { history?: boolean }) =>
    commit((l) => ({ ...l, parts: l.parts?.map((p) => (p.id === id ? { ...p, ...patch } : p)) }), opts);

  const colorPhotos = {
    images: style.images ?? [],
    onAdd: (i: ColorImage) => setStyle((s) => ({ ...s, images: [i, ...(s.images ?? [])] })),
    onArchive: (i: ColorImage) => {
      if (!i.id) return;
      void archiveColorImage(i.id).then((r) => {
        if (r.ok) setStyle((s) => ({ ...s, images: s.images?.map((x) => (x.id === i.id ? { ...x, archived: true } : x)) }));
        else flash(r.error);
      });
    },
  };

  // ---------------------------------------------------------------
  // Selección y arrastre en la vista de frente
  // ---------------------------------------------------------------
  const select = (kind: "module" | "obstacle" | "part", id: string) => {
    setSel({ kind, id });
    if (kind === "module") {
      setPanel("mueble");
      const m = layout.modules.find((x) => x.id === id);
      if (m) setTargetWallId(m.wallId);
    } else {
      setPanel("pared");
    }
  };

  const onPointerDownItem = (e: ReactPointerEvent<SVGGElement>, kind: "module" | "obstacle" | "part", id: string, svg: SVGSVGElement) => {
    if (!canEdit) { if (kind === "module") select(kind, id); return; }
    e.preventDefault();
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const toSvg = (cx: number, cy: number) => { const p = new DOMPoint(cx, cy).matrixTransform(inv); return { x: p.x, y: p.y }; };
    const start = toSvg(e.clientX, e.clientY);
    const item = kind === "module" ? layout.modules.find((m) => m.id === id) : kind === "part" ? layout.parts?.find((p) => p.id === id) : layout.obstacles.find((o) => o.id === id);
    if (!item) return;
    const wall = layout.walls.find((w) => w.id === item.wallId)!;
    const W = usableWidth(wall), H = usableHeight(wall);
    const edgesX = [0, W, ...layout.modules.filter((m) => m.wallId === wall.id && m.id !== id).flatMap((m) => [m.x, m.x + m.width])];
    const edgesY = [0, H, ...layout.modules.filter((m) => m.wallId === wall.id && m.id !== id).flatMap((m) => [m.y, m.y + m.height])];
    const snap = (v: number, size: number, edges: number[]) => {
      for (const e2 of edges) {
        if (Math.abs(v - e2) < EDGE_SNAP) return e2;
        if (Math.abs(v + size - e2) < EDGE_SNAP) return e2 - size;
      }
      return Math.round(v / SNAP) * SNAP;
    };
    let moved = false;
    const move = (ev: PointerEvent) => {
      const p = toSvg(ev.clientX, ev.clientY);
      const dx = p.x - start.x, dy = start.y - p.y; // y del SVG crece hacia abajo
      if (!moved && Math.hypot(dx, dy) < 15) return;
      if (!moved) { moved = true; setHistory((h) => [...h.slice(-49), layout]); }
      const x = snap(item.x + dx, item.width, edgesX);
      const y = Math.max(0, snap(item.y + dy, item.height, edgesY));
      if (kind === "module") patchModule(id, { x, y }, { history: false });
      else if (kind === "part") patchPart(id, { x, y }, { history: false });
      else patchObstacle(id, { x, y }, { history: false });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (!moved) select(kind, id);
      else setSel({ kind, id });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // Teclado: flechas mueven 1 cm (Shift = 10 cm), Supr quita, Ctrl+Z deshace
  useEffect(() => {
    if (!canEdit) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
      if (!selModule) return;
      const step = e.shiftKey ? 100 : 10;
      const moves: Record<string, Partial<StudioModule>> = {
        ArrowLeft: { x: selModule.x - step }, ArrowRight: { x: selModule.x + step },
        ArrowUp: { y: selModule.y + step }, ArrowDown: { y: Math.max(0, selModule.y - step) },
      };
      if (moves[e.key]) { e.preventDefault(); patchModule(selModule.id, moves[e.key]); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const fullscreen = () => {
    const el = viewRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  const goTo = async (href: string) => {
    if (version.current !== savedVersion.current || saveState === "error") {
      const ok = await doSave();
      if (!ok) return;
    }
    window.location.href = href;
  };

  const roomLabel = roomTypes.find((r) => r.value === space.roomType)?.label;
  const errors = issues.filter((i) => i.level === "error").length;
  const warnings = issues.filter((i) => i.level === "aviso").length;

  return (
    <div className="mx-auto max-w-[1500px]">
      {/* Encabezado */}
      <header className="mb-3 flex flex-wrap items-center gap-3">
        <Link href="/app/modular-studio" className="text-sm text-brand-blue hover:underline"
          onClick={(e) => { if (canEdit && version.current !== savedVersion.current) { e.preventDefault(); void goTo("/app/modular-studio"); } }}>← Diseños</Link>
        <div className="min-w-0 flex-1">
          {canEdit ? (
            <input
              value={name} aria-label="Nombre del diseño" maxLength={200}
              onChange={(e) => { setName(e.target.value); touchMeta(); }}
              className="w-full rounded-lg border border-transparent bg-transparent px-1 font-heading text-2xl font-bold text-brand-deep hover:border-line focus:border-brand-blue focus:bg-white focus:outline-none sm:text-3xl"
            />
          ) : <h1 className="text-2xl font-bold sm:text-3xl">{name}</h1>}
          <p className="px-1 text-sm text-ink-muted">
            {[roomLabel, space.client?.full_name, space.lead?.title, space.project?.code].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit ? (
            <>
              <SaveBadge state={saveState} />
              <button type="button" className={btnSecondary} onClick={undo} disabled={!history.length}>↶ Deshacer</button>
              <button type="button" className={btnPrimary} onClick={() => void doSave()} disabled={saveState === "guardando"}>Guardar</button>
            </>
          ) : null}
          <button type="button" className={btnPrimary} onClick={() => void goTo(links?.proposal ?? `/app/modular-studio/${space.id}/propuesta`)}>📄 Propuesta para el cliente</button>
          <button type="button" className={btnSecondary} onClick={() => void goTo(links?.pieces ?? `/app/modular-studio/${space.id}/piezas`)}>Lista de piezas</button>
          <button type="button" className={btnSecondary} onClick={() => void goTo(links?.sheets ?? `/app/modular-studio/${space.id}/planchas`)}>Planchas y cortes</button>
          {canEdit && !offline ? (
            <button type="button" className={btnSecondary} onClick={() => void goTo(`/app/cotizaciones/nueva?diseno=${space.id}`)}>💲 Cotizar</button>
          ) : null}
          <button type="button" className={btnSecondary} onClick={() => void goTo(links?.assembly ?? `/app/modular-studio/${space.id}/armado`)}>Manual de armado</button>
        </div>
      </header>
      {saveError ? (
        <div role="alert" className="sticky top-2 z-30 mb-3 flex flex-wrap items-center gap-3 rounded-xl border-2 border-danger bg-red-50 px-4 py-3 text-sm text-danger shadow-lg">
          <p className="min-w-0 flex-1"><strong>Tu diseño NO se está guardando.</strong> {saveError} Hay una copia en este equipo y se intentará otra vez solo. No borres los datos del navegador.</p>
          <button type="button" className={btnPrimary} onClick={() => void doSave()} disabled={saveState === "guardando"}>Intentar ahora</button>
        </div>
      ) : null}
      {backup ? (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border-2 border-brand-blue bg-blue-50 px-4 py-3 text-sm">
          <p className="min-w-0 flex-1">
            <strong className="text-brand-deep">Encontré cambios tuyos que no se habían guardado</strong> ({new Date(backup.at).toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" })}, {backup.layout.modules.length} {backup.layout.modules.length === 1 ? "mueble" : "muebles"}). ¿Los recuperamos?
          </p>
          <button type="button" className={btnPrimary} onClick={restoreBackup}>Sí, recuperar</button>
          <button type="button" className={btnSecondary} onClick={() => { clearBackup(window.localStorage, space.id); setBackup(null); }}>No, borrar esa copia</button>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* Vistas */}
        <section className="min-w-0">
          <nav className="mb-2 flex flex-wrap gap-1.5" aria-label="Vistas">
            <ViewButton active={view === "3d"} onClick={() => setView("3d")}>3D</ViewButton>
            <ViewButton active={view === "planta"} onClick={() => setView("planta")}>Planta</ViewButton>
            {layout.walls.map((w) => (
              <ViewButton key={w.id} active={view === w.id} onClick={() => { setView(w.id); setTargetWallId(w.id); }}>{w.label}</ViewButton>
            ))}
            {canEdit && layout.walls.length < 4 ? <ViewButton active={false} onClick={addWall}>+ Pared</ViewButton> : null}
          </nav>

          <div ref={viewRef} className="relative rounded-[var(--radius-card)] border border-line bg-white p-2 shadow-[var(--shadow-card)]">
            {view === "3d" ? (
              <Room3D
                layout={layout} style={style} selectedId={selModule?.id ?? null}
                onSelect={(id) => { if (id) select("module", id); else setSel(null); }}
                className="h-[58vh] min-h-[340px] w-full [:fullscreen_&]:h-full"
              />
            ) : view === "planta" ? (
              <PlanView layout={layout} numbers={numbers} floorColor={style.floorColor} selectedId={sel?.id} errorIds={errorIds} onSelect={select} className="max-h-[62vh]" />
            ) : currentWall ? (
              <Elevation
                wall={currentWall} layout={layout} numbers={numbers} wallColor={style.wallColor} logo={style.logo} images={style.images}
                selectedId={sel?.id} errorIds={errorIds} onSelect={canEdit ? undefined : select} onPointerDownItem={onPointerDownItem}
                className="max-h-[62vh]"
              />
            ) : null}
            <button type="button" onClick={fullscreen} className="absolute right-3 top-3 rounded-lg bg-white/90 px-3 py-1.5 text-xs font-semibold text-brand-deep shadow hover:bg-white">
              ⛶ Pantalla completa
            </button>
            {toast ? <p className="absolute bottom-3 left-3 right-3 rounded-lg bg-brand-deep px-3 py-2 text-sm text-white shadow-lg">{toast}</p> : null}
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            {view === "3d" ? "Gira con el dedo o el mouse. Toca un mueble para editarlo." : view === "planta" ? "Vista desde arriba. Los muebles colgados se ven con línea punteada." : canEdit ? "Arrastra los muebles para moverlos (se pegan a los bordes). Vista desde adentro del local." : "Vista desde adentro del local."}
          </p>

          {/* Revisión */}
          <div className="mt-3 rounded-[var(--radius-card)] border border-line bg-white p-3">
            <p className="text-sm font-bold">
              Revisión de medidas{" "}
              {errors ? <span className="text-danger">· {errors} por corregir</span> : <span className="text-success">· todo entra ✓</span>}
              {warnings ? <span className="text-warning"> · {warnings} avisos</span> : null}
            </p>
            {issues.length ? (
              <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm">
                {issues.map((i, k) => (
                  <li key={k}>
                    <button type="button" disabled={!i.moduleId}
                      onClick={() => { if (i.moduleId) { select("module", i.moduleId); setView(layout.modules.find((m) => m.id === i.moduleId)?.wallId ?? view); } }}
                      className={`w-full rounded-md px-2 py-1 text-left ${i.level === "error" ? "bg-red-50 text-danger" : i.level === "aviso" ? "bg-amber-50 text-warning" : "bg-slate-50 text-ink-muted"}`}>
                      {i.level === "error" ? "✖ " : i.level === "aviso" ? "⚠ " : "ℹ "}{i.message}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-2 text-xs text-ink-muted">Ayuda para planificar: confirma las medidas en sitio antes de fabricar.</p>
          </div>
          {requests && !offline ? (
            <StudioNotes spaceId={space.id} initial={requests} canEdit={canEdit}
              onUseAsLogo={canEdit ? (logo) => { setStyle((st) => ({ ...st, logo })); touchMeta(); flash("Logo del cliente actualizado. Se guarda solo en unos segundos."); } : undefined} />
          ) : null}
        </section>

        {/* Panel lateral */}
        {canEdit ? (
          <ColorPhotosContext value={colorPhotos}>
          <aside className="rounded-[var(--radius-card)] border border-line bg-white p-3 shadow-[var(--shadow-card)] lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
            <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl bg-blue-50 p-1 text-sm font-semibold">
              {([["agregar", "Agregar"], ["mueble", "Mueble"], ["pared", "Medidas"], ["estilo", "Colores"]] as const).map(([k, label]) => (
                <button key={k} type="button" onClick={() => setPanel(k)}
                  className={`min-h-10 rounded-lg ${panel === k ? "bg-white text-brand-deep shadow" : "text-brand-deep/70 hover:text-brand-deep"}`}>
                  {label}
                </button>
              ))}
            </div>
            {panel === "agregar" ? (
              <LibraryPanel walls={layout.walls} targetWallId={panelWall?.id ?? ""} onTargetWall={setTargetWallId} onAdd={addModule} />
            ) : panel === "mueble" ? (
              selModule ? (
                <ModulePanel
                  key={selModule.id} m={selModule} n={numbers.get(selModule.id) ?? 0} walls={layout.walls} parts={layout.parts} usedColors={usedColors}
                  onChange={(p) => patchModule(selModule.id, p)}
                  onDuplicate={() => duplicateModule(selModule)}
                  onDelete={() => { commit((l) => ({ ...l, modules: l.modules.filter((m) => m.id !== selModule.id) })); setSel(null); setPanel("agregar"); }}
                  onFill={() => fillGap(selModule)}
                  onSnap={(d) => snapModule(selModule, d)}
                  onAllHandles={(c) => commit((l) => ({ ...l, modules: l.modules.map((m) => ({ ...m, handleColor: c })) }))}
                />
              ) : <p className="rounded-lg bg-slate-50 p-4 text-sm text-ink-muted">Toca un mueble en cualquier vista para editarlo, o agrega uno nuevo.</p>
            ) : panel === "pared" ? (
              panelWall ? (
                <>
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {layout.walls.map((w) => (
                      <button key={w.id} type="button" onClick={() => { setTargetWallId(w.id); setView(w.id); }}
                        className={`rounded-full px-3 py-1.5 text-sm font-semibold ${panelWall.id === w.id ? "bg-brand-deep text-white" : "bg-blue-50 text-brand-deep"}`}>
                        {w.label}
                      </button>
                    ))}
                  </div>
                  <WallPanel
                    key={panelWall.id}
                    wall={panelWall} wallColor={style.wallColor} usedColors={wallColors}
                    parts={(layout.parts ?? []).filter((p) => p.wallId === panelWall.id)}
                    selectedPart={selPart && selPart.wallId === panelWall.id ? selPart : null}
                    onAddPart={addPart}
                    onSelectPart={(id) => select("part", id)}
                    onChangePart={(id, p) => patchPart(id, p)}
                    onDeletePart={(id) => { commit((l) => ({ ...l, parts: l.parts?.filter((p) => p.id !== id) })); setSel(null); }}
                    obstacles={layout.obstacles.filter((o) => o.wallId === panelWall.id)}
                    selectedObstacle={selObstacle && selObstacle.wallId === panelWall.id ? selObstacle : null}
                    usedSides={layout.walls.map((w) => w.side)}
                    canDelete={layout.walls.length > 1}
                    onChange={(p) => patchWall(panelWall.id, p)}
                    onAddObstacle={addObstacle}
                    onSelectObstacle={(id) => select("obstacle", id)}
                    onChangeObstacle={(id, p) => patchObstacle(id, p)}
                    onDeleteObstacle={(id) => { commit((l) => ({ ...l, obstacles: l.obstacles.filter((o) => o.id !== id) })); setSel(null); }}
                    onDeleteWall={() => deleteWall(panelWall.id)}
                  />
                </>
              ) : null
            ) : (
              <StylePanel style={style} onChange={(s) => { setStyle(s); touchMeta(); }} notes={notes} onNotes={(v) => { setNotes(v); touchMeta(); }} />
            )}

            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3 text-sm">
              <button type="button" className={btnSecondary} onClick={() => void (async () => { if (await doSave()) await duplicateSpace(space.id); })()}>
                Copiar como opción 2
              </button>
              <button type="button" className="px-2 text-ink-muted hover:text-danger" onClick={() => void setSpaceArchived(space.id, true)}>Archivar diseño</button>
            </div>
          </aside>
          </ColorPhotosContext>
        ) : (
          <aside className="rounded-[var(--radius-card)] border border-line bg-white p-4 text-sm text-ink-muted">
            Solo los dueños pueden cambiar este diseño. Puedes verlo y revisar la lista de piezas.
          </aside>
        )}
      </div>
    </div>
  );
}

function ViewButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${active ? "bg-brand-deep text-white" : "border border-line bg-white text-brand-deep hover:bg-blue-50"}`}>
      {children}
    </button>
  );
}

function SaveBadge({ state }: { state: SaveState }) {
  const map: Record<SaveState, [string, string]> = {
    guardado: ["Guardado ✓", "text-success"],
    sin_guardar: ["Cambios sin guardar", "text-warning"],
    guardando: ["Guardando…", "text-ink-muted"],
    error: ["No se guardó", "text-danger"],
  };
  const [label, cls] = map[state];
  return <span className={`text-sm font-medium ${cls}`} aria-live="polite">{label}</span>;
}
