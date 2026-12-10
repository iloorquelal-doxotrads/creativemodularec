// Configuración del adaptador de Cloudflare (OpenNext).
// Usamos la caché de archivos estáticos para no necesitar servicios de pago (R2).
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
