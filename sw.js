/*
  MindForge app helper (service worker).
  Keeps a copy of the MindForge screens so the app still opens on a weak connection.
  It always tries the internet first, so updates show right away.
  Sign-in, lessons and anything from other sites are never stored here.
*/
const CACHE = "mindforge-shell-v2";
const SHELL = ["./", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./favicon-32.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const base = new URL("./", self.location).pathname;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  if (url.pathname.endsWith("/mf-shield.js") || url.pathname.endsWith("/sw.js")) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put("./", copy)); }
        return res;
      }).catch(() => caches.match("./"))
    );
    return;
  }
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req))
  );
});
