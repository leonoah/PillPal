/* PillPal service worker: shows dose reminders sent through Firebase Cloud Messaging. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { data: { title: "PillPal", body: event.data ? event.data.text() : "" } };
  }
  const d = payload.data || payload.notification || {};
  const title = d.title || "PillPal";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: d.body || "",
      tag: d.tag || undefined,
      renotify: Boolean(d.tag),
      requireInteraction: d.urgent === "1",
      icon: "/apple-icon.png",
      badge: "/apple-icon.png",
      dir: "rtl",
      lang: "he",
      data: { link: d.link || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).pathname.startsWith(new URL(link, self.location.origin).pathname) && "focus" in w) {
          w.navigate(link);
          return w.focus();
        }
      }
      return self.clients.openWindow(link);
    }),
  );
});
