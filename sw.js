/* VIMS service worker – เก็บไฟล์แอปไว้ในเครื่องให้เปิดได้เร็วและเปิดได้แม้ไม่มีสัญญาณ
 * เมื่อแก้ไขไฟล์แอป ให้เปลี่ยนเลข CACHE เพื่อให้เครื่องผู้ใช้ดึงไฟล์ใหม่ */
const CACHE = "vims-v1.2.1";
const SHELL = ["./", "index.html", "app.js", "config.js", "manifest.webmanifest", "assets/logo.svg", "assets/icon-192.png", "assets/icon-512.png", "assets/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const host = new URL(req.url).hostname;
  // ฟอนต์ Sarabun จาก Google Fonts: เก็บไว้ในเครื่องหลังโหลดครั้งแรก (ใช้ได้แม้ออฟไลน์)
  if (host === "fonts.googleapis.com" || host === "fonts.gstatic.com") {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));
    return;
  }
  if (new URL(req.url).origin !== location.origin) return; // API calls go straight to network
  // network-first so updates arrive quickly; fall back to cache when offline
  e.respondWith(
    fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
      .catch(() => caches.match(req).then((r) => r || caches.match("index.html")))
  );
});
