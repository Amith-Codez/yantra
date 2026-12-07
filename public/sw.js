const CACHE = "yantra-shell-v1";
const ASSETS = ["/", "/index.html", "/manifest.webmanifest", "/icons/icon.svg", "/i18n/en.json",
  "/styles/tokens.css", "/styles/base.css", "/styles/layout.css", "/styles/components.css", "/styles/motion.css", "/styles/print.css",
  "/js/app.js", "/js/api.js", "/js/store.js", "/js/i18n.js", "/js/voice.js", "/js/format.js", "/js/plausibility.js"];

self.addEventListener("install", (ev) => ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener("activate", (ev) => ev.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

async function netFirst(req) {
  try {
    const r = await fetch(req);
    if (r.ok && req.method === "GET") (await caches.open(CACHE)).put(req, r.clone());
    return r;
  } catch { return (await caches.match(req)) || new Response(JSON.stringify({ error: { code: "offline", message: "Offline" } }), { status: 503 }); }
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) (await caches.open(CACHE)).put(req, r.clone());
  return r;
}

self.addEventListener("fetch", (ev) => {
  const u = new URL(ev.request.url);
  if (u.origin !== self.location.origin || ev.request.method !== "GET") return;
  ev.respondWith(u.pathname.startsWith("/api/") || ev.request.mode === "navigate" || u.pathname === "/" ? netFirst(ev.request) : cacheFirst(ev.request));
});
