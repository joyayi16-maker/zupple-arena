const CACHE = "zupple-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function save(request, response) {
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") {
    // Halaman: utamakan versi terbaru, pakai simpanan bila offline.
    event.respondWith(fetch(request).then((r) => save("/", r)).catch(() => caches.match("/")));
  } else if (url.pathname.startsWith("/_expo/") || url.pathname.startsWith("/assets/")) {
    // Berkas bernama hash (termasuk model 3D): pakai simpanan dulu.
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((r) => save(request, r))));
  }
});
