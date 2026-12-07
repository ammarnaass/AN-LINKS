// AN LINKS - Progressive Web App Service Worker (RFC PWA / Mobile Cache)
const CACHE_NAME = "an-links-cache-v1";
const PRECACHE_ASSETS = [
  "/manifest.webmanifest",
  "/favicon.svg",
  "/logo-icon.svg",
  "/og-image.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (!event.request.url.startsWith("http")) return;

  // Cache-first strategy for static icons and webmanifest
  if (
    event.request.url.includes("/favicon.svg") ||
    event.request.url.includes("/logo-icon.svg") ||
    event.request.url.includes("/manifest.webmanifest")
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        return (
          cached ||
          fetch(event.request).then((response) => {
            if (response && response.status === 200) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
            }
            return response;
          })
        );
      })
    );
    return;
  }

  // Network-first with cache fallback for other requests
  event.respondWith(
    fetch(event.request).catch(() =>
      caches
        .match(event.request)
        .then((cached) => cached || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } }))
    )
  );
});

// Web Push Notification & Click Handlers 2026
self.addEventListener("push", (event) => {
  if (!event.data) return;

  try {
    const payload = event.data.json();
    const title = payload.title || "AN LINKS";
    const options = {
      body: payload.body || "لديك إشعار تجاري جديد من AN LINKS",
      icon: payload.icon || "/favicon.svg",
      badge: "/favicon.svg",
      tag: payload.tag || "anlinks-alert",
      renotify: true,
      data: {
        url: payload.url || "/dashboard",
      },
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification("AN LINKS", {
        body: text,
        icon: "/favicon.svg",
      })
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || "/dashboard";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(urlToOpen) && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen);
      }
    })
  );
});
