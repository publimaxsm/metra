const CACHE_VERSION = "metra-shell-v1";
const PRECACHE_URLS = [
  "/",
  "/seguimiento",
  "/datos-abiertos",
  "/acceso",
  "/manifest.webmanifest",
  "/icon-192.svg",
  "/icon-512.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Navigations: cache-first with background freshness check (offline-first-pwa)
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        const cached = await cache.match(request);

        if (cached) {
          // Read body synchronously before returning cached response
          const cachedTextPromise = cached.clone().text();
          event.waitUntil(
            (async () => {
              try {
                const fresh = await fetch(request);
                if (fresh.ok) {
                  const freshClone = fresh.clone();
                  const [oldBody, newBody] = await Promise.all([
                    cachedTextPromise,
                    fresh.text(),
                  ]);
                  await cache.put(request, freshClone);
                  if (oldBody !== newBody) {
                    const clients = await self.clients.matchAll({ type: "window" });
                    for (const client of clients) {
                      client.postMessage({ type: "METRA_CONTENT_UPDATED" });
                    }
                  }
                }
              } catch {
                // Offline or slow network: keep serving cache silently
              }
            })()
          );
          return cached;
        }

        try {
          const networkResponse = await fetch(request);
          if (networkResponse.ok) {
            await cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const fallback = await cache.match("/");
          return fallback || new Response("METRA Offline", { status: 503 });
        }
      })()
    );
    return;
  }

  // Static Next.js assets & icons: cache-first
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".webmanifest")
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_VERSION).then((c) => c.put(request, copy));
            }
            return res;
          })
      )
    );
  }
});
