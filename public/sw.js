/*
 * FabriQ offline support. Everything is calculated in the browser, so once
 * the app has loaded one time it can keep working with no signal.
 *  - pages: network first (always the latest deploy), cached copy when offline
 *  - hashed build files and section images: cache first (they never change)
 */
// Bump on every change to /sections/: the old cache (and its stale
// drawings) is deleted on activate. Drawing URLs also carry ?v=, so a new
// drawing is a new URL and can never be answered from an old copy.
const CACHE = "fabriq-v5";

/** the app's own pages: each opens without internet (only "/" did, and a quotation showed the home page) */
const PAGES = ["/", "/quote", "/studio"];
let warmed = false;

/** a page and the scripts and styles it names, so it opens offline even if it was never visited */
async function keepPage(path) {
  const res = await fetch(path, { credentials: "same-origin" });
  if (!res.ok || res.redirected) return;
  const cache = await caches.open(CACHE);
  const html = await res.clone().text();
  await cache.put(path, res);
  const files = [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+?\.(?:js|css)/g) || [])];
  await Promise.all(files.map(async (f) => {
    if (await cache.match(f)) return;
    const r = await fetch(f);
    if (r.ok) await cache.put(f, r);
  }));
}

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    // the other pages are fetched beside this one, never before it: a weak line is not held up
    if (!warmed) {
      warmed = true;
      event.waitUntil(Promise.all(PAGES.filter((p) => p !== url.pathname).map(async (p) => {
        if (!(await caches.match(p))) await keepPage(p).catch(() => undefined);
      })));
    }
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Only the app's own pages are kept for offline. A redirect (the /i
          // short link) or an error page stored as "/" broke the offline app.
          if (PAGES.includes(url.pathname) && res.ok && res.type === "basic" && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(() => caches.match(url.pathname).then((r) => r || caches.match("/")).then((r) => r || Response.error())),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/sections/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })),
    );
  }
});
