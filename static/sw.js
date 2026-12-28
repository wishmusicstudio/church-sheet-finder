const SHELL_CACHE = "iseeu-shell-v14";
const DATA_CACHE = "iseeu-data-v12";
const SHEET_CACHE = "iseeu-sheets-v12";

const SHELL_URLS = [
  "/",
  "/sb-search.js",
  "/manifest.json",
  "/icon-180.png",
  "/icon-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const keep = new Set([SHELL_CACHE, DATA_CACHE, SHEET_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const resp = await fetch(request, { cache: "no-store" });
    if (resp && resp.ok) {
      cache.put(request, resp.clone()).catch(() => {});
    }
    return resp;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirstSheet(request) {
  const cache = await caches.open(SHEET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const resp = await fetch(request);
  if (resp && resp.ok) {
    cache.put(request, resp.clone()).catch(() => {});
  }
  return resp;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Cache viewed sheet images/PDFs (skip download=1 attachments)
  if (url.origin === self.location.origin && url.pathname === "/api/proxy-file" && url.searchParams.get("download") !== "1") {
    event.respondWith(cacheFirstSheet(req));
    return;
  }

  // Cache Supabase song index for offline/weak-signal church basement use
  if (url.hostname.endsWith(".supabase.co") && url.pathname.startsWith("/rest/v1/sheet_scores")) {
    event.respondWith(networkFirst(req, DATA_CACHE));
    return;
  }

  // App shell: network-first so updates land immediately, with offline fallback
  if (url.origin === self.location.origin && (url.pathname === "/" || SHELL_URLS.includes(url.pathname))) {
    event.respondWith(networkFirst(req, SHELL_CACHE));
  }
});
