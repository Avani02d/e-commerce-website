const CACHE_VERSION = "shopwise-static-v4";
const SHELL_ASSETS = [
  "/offline.html",
  "/manifest.webmanifest",
  "/robots.txt",
  "/icons/icon-192.png",
  "/icons/icon-512.png"
];

/**
 * Security boundary: strictly deny caching for private API responses,
 * auth/reset flows, admin screens, uploads, cross-origin services, and mutations.
 */
function isForbiddenToCache(request, url) {
  if (request.method !== "GET") return true;
  if (url.origin !== self.location.origin) return true;
  if (url.pathname.startsWith("/api/")) return true;
  if (url.pathname.startsWith("/uploads/")) return true;
  if (url.pathname.startsWith("/admin")) return true;
  if (url.pathname.startsWith("/orders")) return true;
  if (url.pathname.startsWith("/reset-password")) return true;
  if (url.pathname.startsWith("/checkout")) return true;
  if (url.search.includes("token=") || url.search.includes("code=")) return true;
  return false;
}

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/robots.txt" ||
    url.pathname === "/offline.html"
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL_ASSETS))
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
            .filter((key) => key.startsWith("shopwise-") && key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // NEVER intercept or cache non-GET, API, private routes, tokens, uploads, or cross-origin traffic.
  if (isForbiddenToCache(request, url)) {
    return;
  }

  // Navigation: network-first, fall back ONLY to static offline.html (no stale prices/inventory).
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/offline.html"))
    );
    return;
  }

  // Versioned static assets: cache-first with safe content-type check.
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          const contentType = response.headers.get("content-type") || "";
          if (
            response.ok &&
            response.type === "basic" &&
            !contentType.includes("application/pdf") &&
            !contentType.includes("text/csv") &&
            !contentType.includes("application/json")
          ) {
            const copy = response.clone();
            // Keep the worker alive until the copy is stored.
            event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => {}));
          }
          return response;
        });
      })
    );
  }
});
