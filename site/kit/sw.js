// Keeps the whole site for use offline. scripts/site_build.py fills in the name, the version (from the files themselves) and the list.
const CACHE = "__NAME__-__VERSION__", FILES = __FILES__;
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith("__NAME__-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, {ignoreSearch: true})).then((hit) => hit || fetch(e.request)));
});
