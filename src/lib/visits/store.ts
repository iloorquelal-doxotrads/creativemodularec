import type { SaveVisitResult } from "@/app/app/visitas/actions";
import type { VisitData } from "./data";

/**
 * Guarda la visita mientras se llena, pensado para mala señal:
 * cada cambio queda primero en el teléfono y luego se manda. Si no hay
 * señal, reintenta solo. Si otra persona cambió la misma visita, pregunta.
 */

export type Upload = {
  key: string; bucket: "fotos" | "audios"; path: string; blob: Blob; type: string; preview: string | null;
  /** Qué hacer cuando ya subió. */
  attach: (d: VisitData) => VisitData;
  done?: (path: string) => void;
};
export type Snapshot = {
  data: VisitData;
  save: "guardado" | "pendiente" | "guardando" | "sin_senal" | "cerrada";
  /** Lo que guardó otro teléfono, cuando hay que elegir. */
  conflict: { version: number; data: VisitData } | null;
  uploads: Upload[];
  uploading: boolean;
};
type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;
type Deps = {
  id: string; version: number; data: VisitData; device: string;
  save: (id: string, version: number, data: VisitData) => Promise<SaveVisitResult>;
  /** Devuelve true si el archivo ya está arriba. */
  upload: (u: Upload) => Promise<boolean>;
  storage: Storage | null;
  delay?: number; retry?: number;
};

export class VisitStore {
  private snap: Snapshot;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | null = null;
  private uploadingNow: Promise<void> | null = null;
  private uploadTimer: ReturnType<typeof setTimeout> | undefined;
  private dirty = false;
  version: number;

  constructor(private deps: Deps) {
    this.version = deps.version;
    this.snap = { data: deps.data, save: "guardado", conflict: null, uploads: [], uploading: false };
    const draft = this.readDraft();
    if (draft) {
      if (draft.version === deps.version || deps.data.device === deps.device) {
        this.dirty = true;
        this.snap = { ...this.snap, data: draft.data, save: "pendiente" };
      } else {
        this.dirty = true;
        this.snap = { ...this.snap, data: draft.data, save: "pendiente", conflict: { version: deps.version, data: deps.data } };
      }
    }
  }

  get = () => this.snap;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    if (this.dirty && !this.snap.conflict) this.schedule(0);
    if (this.snap.uploads.length) void this.runUploads();
    return () => { this.listeners.delete(fn); };
  };

  update = (fn: (d: VisitData) => VisitData) => {
    if (this.snap.save === "cerrada") return;
    this.dirty = true;
    this.set({ data: { ...fn(this.snap.data), device: this.deps.device }, save: this.running ? "guardando" : "pendiente" });
    this.writeDraft();
    this.schedule(this.deps.delay ?? 1200);
  };

  addUpload = (u: Upload) => {
    this.set({ uploads: [...this.snap.uploads, u] });
    void this.runUploads();
  };
  dropUpload = (key: string) => this.set({ uploads: this.snap.uploads.filter((u) => u.key !== key) });

  /** Volvió la señal (o tocó "Intentar otra vez"). */
  retryNow = () => { void this.runUploads(); void this.flush(); };

  resolve = (keep: "mine" | "theirs") => {
    const c = this.snap.conflict;
    if (!c) return;
    this.version = c.version;
    if (keep === "theirs") {
      this.dirty = false;
      this.clearDraft();
      this.set({ data: c.data, conflict: null, save: "guardado" });
    } else {
      this.set({ conflict: null, save: "pendiente" });
      this.writeDraft();
      this.schedule(0);
    }
  };

  /** Guarda ya. true = todo quedó guardado. */
  flush = async (): Promise<boolean> => {
    clearTimeout(this.timer);
    for (let i = 0; i < 5 && this.dirty && !this.snap.conflict; i++) {
      await (this.running ??= this.saveOnce().finally(() => { this.running = null; }));
      if (this.snap.save === "sin_senal" || this.snap.save === "cerrada") break;
    }
    return !this.dirty;
  };

  private async saveOnce() {
    const sent = this.snap.data;
    this.dirty = false;
    this.set({ save: "guardando" });
    let r: SaveVisitResult;
    try {
      r = await this.deps.save(this.deps.id, this.version, sent);
      // El guardado anterior sí llegó pero se cortó la respuesta: es de este mismo teléfono.
      if (!r.ok && r.reason === "changed" && r.data.device === this.deps.device) {
        this.version = r.version;
        r = await this.deps.save(this.deps.id, this.version, sent);
      }
    } catch {
      r = { ok: false, reason: "error" };
    }
    if (r.ok) {
      this.version = r.version;
      if (this.dirty) this.writeDraft(); else this.clearDraft();
      this.set({ save: this.dirty ? "pendiente" : "guardado" });
      if (this.dirty) this.schedule(this.deps.delay ?? 1200);
      return;
    }
    this.dirty = true;
    if (r.reason === "changed") this.set({ save: "pendiente", conflict: { version: r.version, data: r.data } });
    else if (r.reason === "closed") this.set({ save: "cerrada" });
    else { this.set({ save: "sin_senal" }); this.schedule(this.deps.retry ?? 8000); }
  }

  private schedule(ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  private runUploads() {
    clearTimeout(this.uploadTimer);
    if (!this.snap.uploads.length) return Promise.resolve();
    return (this.uploadingNow ??= (async () => {
      this.set({ uploading: true });
      const failed = new Set<string>();
      for (let u; (u = this.snap.uploads.find((x) => !failed.has(x.key)));) {
        const up = u;
        const ok = await this.deps.upload(up).catch(() => false);
        if (!ok) { failed.add(up.key); continue; }
        // Si la quitó mientras subía, ya no se agrega.
        if (this.snap.uploads.some((x) => x.key === up.key)) {
          this.dropUpload(up.key);
          this.update(up.attach);
          up.done?.(up.path);
        }
      }
      this.uploadingNow = null;
      this.set({ uploading: false });
      if (this.snap.uploads.length) this.uploadTimer = setTimeout(() => void this.runUploads(), this.deps.retry ?? 8000);
    })());
  }

  private set(part: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...part };
    this.listeners.forEach((l) => l());
  }

  private get draftKey() { return `visita:${this.deps.id}`; }
  private readDraft(): { version: number; data: VisitData } | null {
    try {
      const raw = this.deps.storage?.getItem(this.draftKey);
      const d = raw ? JSON.parse(raw) : null;
      return d && typeof d.version === "number" && d.data?.wants && Array.isArray(d.data.walls) ? d : null;
    } catch { return null; }
  }
  private writeDraft() {
    try { this.deps.storage?.setItem(this.draftKey, JSON.stringify({ version: this.version, data: this.snap.data })); } catch { /* memoria llena: igual se manda */ }
  }
  private clearDraft() {
    try { this.deps.storage?.removeItem(this.draftKey); } catch { /* nada */ }
  }
}
