/* MedQ offline support: always get the newest version from the internet first (so new questions and
   design changes show up straight away on phones and installed apps), and fall back to the saved copy when offline. */
const CACHE = "medq-202612041143";
const CORE = ["./", "index.html", "logo.svg", "icon.svg", "manifest.webmanifest",
  "banks/index.js", "banks/essays-MAN.js", "banks/past-MAN.js", "banks/questions-MAN.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, {cache: "reload"})).catch(()=>{})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if(req.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    // "no-cache" = always ask GitHub whether the file changed (skips the 10-minute browser cache), so updates show at once
    fetch(url.href, {cache: "no-cache", credentials: "same-origin"}).then(res => {
      if(res.ok){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(url.origin + url.pathname, copy)); }
      return res;
    }).catch(() => caches.match(url.origin + url.pathname).then(r => r || caches.match(req, {ignoreSearch: true})).then(r => r || caches.match("index.html")))
  );
});
