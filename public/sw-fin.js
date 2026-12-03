// Service worker do Financeiro: só mostra os avisos (Web Push) e abre o site ao tocar.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "Financeiro ai.go", body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Financeiro ai.go", {
    body: d.body || "", icon: "/icone-fin-192.png", badge: "/icone-fin-192.png", data: { url: d.url || "/" }, tag: "fin-aviso",
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => {
    const aberta = l.find(c => "focus" in c);
    return aberta ? aberta.focus() : self.clients.openWindow(url);
  }));
});
