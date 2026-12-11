// Service worker — AutoSepakat Workshop · Copyright © SRISP 2026
const CACHE = 'autosepakat-v2.3.0';
const SHELL = [
  './', './index.html', './booking.html', './style.css', './app.js', './db.js', './util.js', './pwa.js',
  './booking.js', './firebase-config.js', './theme.js', './receipt.js', './kwitansi.html', './kwitansi.js',
  './lib-jspdf.js', './lib-zip.js', './version.js', './xlsx.js', './pdfreport.js', './lib-qrcode.js', './lib-barcode.js', './logo.png', './logo-dark.png', './logo-light.png', './icon-192.png', './icon-512.png', './manifest.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Library Firebase & font: cache-first (jarang berubah)
  if (url.hostname === 'www.gstatic.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // File aplikasi sendiri: network-first agar update dari GitHub langsung terpakai
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html')))
    );
  }
  // Permintaan lain (Firestore, Auth) tidak disentuh
});
