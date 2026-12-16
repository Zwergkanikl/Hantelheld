// Offline-Cache. Löscht nur eigene alte Caches (gym-…), weil Avanti Italiano unter derselben Adresse liegt.
const CACHE = 'gym-v0.6.1';
const DATEIEN = ['./', 'index.html', 'style.css', 'app.js', 'config.js', 'manifest.webmanifest',
  'daten/uebungen.js', 'daten/startplan.js', 'daten/muskelinfos.js', 'daten/bibliothek.js',
  'logik/speicher.js', 'logik/staerke.js', 'logik/training.js', 'logik/uebungen.js', 'logik/pause.js', 'logik/sync.js', 'logik/auswertung.js',
  'ansicht/dom.js', 'ansicht/heute.js', 'ansicht/feier.js', 'ansicht/training.js', 'ansicht/koerper.js', 'ansicht/figur.js', 'ansicht/kurve.js', 'ansicht/verlauf.js', 'ansicht/einstellungen.js', 'ansicht/suche.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('gym-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Netz zuerst (immer aktuell), ohne Netz aus dem Cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
