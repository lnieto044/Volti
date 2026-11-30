// Service worker de VOLTI: recibe los recordatorios (Web Push) aunque la app esté cerrada
// y, al tocar el aviso, abre la pantalla donde se resuelve. No guarda la app en caché.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { cuerpo: e.data ? e.data.text() : "" };
  }
  e.waitUntil(
    self.registration.showNotification(d.titulo || "VOLTI", {
      body: d.cuerpo || "Tienes un aviso nuevo en VOLTI.",
      icon: "/icono-192.png",
      badge: "/icono-192.png",
      tag: d.etiqueta || "volti",
      renotify: true,
      lang: "es",
      data: { url: d.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const destino = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const v of ventanas) {
        if (new URL(v.url).origin !== self.location.origin) continue;
        await v.focus();
        if ("navigate" in v) await v.navigate(destino);
        return;
      }
      await self.clients.openWindow(destino);
    })(),
  );
});
