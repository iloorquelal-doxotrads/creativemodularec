// Avisos de CreativeOS en el teléfono. No guarda páginas ni datos.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { /* aviso sin texto */ }
  e.waitUntil(self.registration.showNotification(d.title || "CreativeOS", {
    body: d.body || "Toca para abrir.",
    icon: "/app-icon-192.png",
    tag: d.tag,
    data: { url: d.url },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const u = e.notification.data && e.notification.data.url;
  const url = typeof u === "string" && /^\/app(\/|$)/.test(u) ? u : "/app";
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: "window" });
    for (const c of open) {
      try { await c.navigate(url); return await c.focus(); } catch { /* prueba la siguiente */ }
    }
    return self.clients.openWindow(url);
  })());
});
