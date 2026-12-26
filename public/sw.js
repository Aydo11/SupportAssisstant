// Service worker: keeps the app itself (pages, code, styles, icons, fonts) so Pathway opens with no signal.
// Never keeps /api/ answers, the voice tool's .wasm (stt.js: transformers.js keeps that and the model itself, so voice works
// offline), or Watch and try clips (/videos/: big, and the player works without them): residents' data for offline use is kept by the app in IndexedDB (offline.js), workers only.
const SHELL = "pathway-shell-v7"; // a new name clears copies kept by older versions (v5: pdf.js; v6: on-device voice; v7: reader, search, signature)
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(SHELL);
  await c.addAll(await (await fetch("/sw-files.json", { cache: "no-store" })).json());
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("pathway-shell") && k !== SHELL) await caches.delete(k); // never "transformers-cache": the voice tool (stt.js), 42 MB to get again
  await self.clients.claim();
})()));
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (FONTS.test(req.url)) return e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); return res; })));
  if (url.pathname.endsWith(".wasm")) return; // the voice tool keeps its own copy of its .wasm
  // Open-source parts (vendor.js): kept the first time they are used, then read from the phone. They change only with a new SHELL name.
  if (url.origin === location.origin && url.pathname.startsWith("/vendor/")) return e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); } return res; })));
  if (url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/videos/") || url.pathname === "/sw-files.json" || url.pathname.endsWith(".wasm")) return; // .wasm: the voice tool keeps its own copy
  if (req.mode === "navigate" && !["/", "/index.html"].includes(url.pathname)) return; // another page (My Week) must never be kept as, or swapped for, the staff app
  // The network first, so updates arrive; on a weak signal, the kept copy after 4 seconds (the network still refreshes it).
  e.respondWith((async () => {
    // A page of its own (support.html) is kept under its own name: kept as "/", it would replace the app.
    const c = await caches.open(SHELL), key = req.mode !== "navigate" ? req : url.pathname.endsWith(".html") ? url.pathname : "/";
    const net = fetch(req).then((res) => { if (res.ok) c.put(key, res.clone()); return res; });
    const slow = new Promise((ok) => setTimeout(ok, 4000));
    try {
      const res = await Promise.race([net, slow.then(() => c.match(key, { ignoreSearch: true }).then((hit) => hit || net))]);
      if (res) return res;
    } catch {}
    return (await c.match(key, { ignoreSearch: true })) || (req.mode === "navigate" ? c.match("/offline.html") : Response.error());
  })());
});
