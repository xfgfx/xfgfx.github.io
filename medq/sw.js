/* MedQ offline support: always get the newest version from the internet first (so new questions and
   design changes show up straight away on phones and installed apps), and fall back to the saved copy when offline. */
const CACHE = "medq-202612222220";
const CORE = ["./", "index.html", "logo.svg", "icon.svg", "manifest.webmanifest",
  "banks/index.js", "banks/essays-MAN.js", "banks/ospe-MAN.js", "banks/past-MAN.js", "banks/questions-MAN.js"];

// picture files (OSPE): saved once in their own cache, kept through updates, replaced only when their hash changes
const PICS = ["banks/ospe-img-MAN.js?h=e7748b5969"];
const PIC_CACHE = "medq-pictures";
const picKey = path => { const p = PICS.find(x => new URL(x, location.href).pathname === path); return p && new URL(p, location.href).href; };
async function getPic(key){
  const c = await caches.open(PIC_CACHE), hit = await c.match(key); if(hit) return hit;
  const res = await fetch(key); if(res.ok) await c.put(key, res.clone()); return res;
}
async function tidyPics(){
  const c = await caches.open(PIC_CACHE), keep = PICS.map(p => new URL(p, location.href).href);
  for(const r of await c.keys()) if(!keep.includes(r.url)) await c.delete(r);
}

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, {cache: "reload"})).catch(()=>{})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== PIC_CACHE).map(k => caches.delete(k)))).then(() => tidyPics()).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if(req.method !== "GET" || url.origin !== location.origin) return;
  const pic = picKey(url.pathname);
  if(pic) return e.respondWith(getPic(pic));
  e.respondWith(
    // "no-cache" = always ask GitHub whether the file changed (skips the 10-minute browser cache), so updates show at once
    fetch(url.href, {cache: "no-cache", credentials: "same-origin"}).then(res => {
      if(res.ok){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(url.origin + url.pathname, copy)); }
      return res;
    }).catch(() => caches.match(url.origin + url.pathname).then(r => r || caches.match(req, {ignoreSearch: true})).then(r => r || caches.match("index.html")))
  );
});
