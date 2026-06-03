// Hyperdict service worker — app shell + last-data cache with stale indicator.
// Strategy:
//   - App shell (HTML, CSS, JS, fonts, icons): cache-first, fallback network
//   - HL API JSON (api.hyperliquid.xyz/info): network-first with cache fallback;
//     cached responses are tagged with sw-cached-at header so client can show "stale"
//   - Order endpoint /api/order: network-only, never cached

const VERSION = "v3";
const SHELL_CACHE = `hd-shell-${VERSION}`;
const DATA_CACHE = `hd-data-${VERSION}`;

// Pages we want available offline (we don't precache page HTML — Next.js paths
// are served by SSR. We rely on runtime cache.)
const SHELL_PATHS = [
  "/",
  "/markets",
  "/portfolio",
  "/settings",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          SHELL_PATHS.map((p) => cache.add(p).catch(() => {}))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== DATA_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" && !isHlInfo(req)) return;

  const url = new URL(req.url);

  // Order placement: never cache, never intercept (let it network-only)
  if (url.pathname.startsWith("/api/order")) return;

  // Hyperliquid info endpoint (POST JSON) — network-first, cache fallback
  if (isHlInfo(req)) {
    event.respondWith(networkFirstHl(req));
    return;
  }

  // Same-origin GET: stale-while-revalidate for assets, network-first for HTML
  if (url.origin === self.location.origin) {
    if (req.headers.get("accept")?.includes("text/html")) {
      event.respondWith(networkFirstHtml(req));
    } else {
      event.respondWith(staleWhileRevalidate(req));
    }
  }
});

function isHlInfo(req) {
  return (
    req.method === "POST" &&
    req.url.startsWith("https://api.hyperliquid.xyz/info")
  );
}

async function networkFirstHl(req) {
  try {
    const fresh = await fetch(req.clone());
    if (fresh.ok) {
      const cache = await caches.open(DATA_CACHE);
      const stamped = await stamp(fresh.clone());
      cache.put(cacheKeyForPost(req), stamped).catch(() => {});
    }
    return fresh;
  } catch {
    const cache = await caches.open(DATA_CACHE);
    const cached = await cache.match(cacheKeyForPost(req));
    if (cached) return cached;
    throw new Error("offline");
  }
}

async function networkFirstHtml(req) {
  try {
    const fresh = await fetch(req);
    if (fresh.ok) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put(req, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch {
    const cache = await caches.open(SHELL_CACHE);
    return (
      (await cache.match(req)) ||
      (await cache.match("/")) ||
      new Response("offline", { status: 503 })
    );
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(req);
  const fetchPromise = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    })
    .catch(() => null);
  return cached || (await fetchPromise) || new Response("offline", { status: 503 });
}

// Use POST body hash as cache key (Cache API only supports GET natively).
async function cacheKeyForPost(req) {
  const clone = req.clone();
  const body = await clone.text();
  const url = new URL(req.url);
  url.searchParams.set("__sw_body", btoa(unescape(encodeURIComponent(body))));
  return new Request(url.toString(), { method: "GET" });
}

async function stamp(res) {
  const headers = new Headers(res.headers);
  headers.set("sw-cached-at", String(Date.now()));
  const body = await res.blob();
  return new Response(body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}
