/* Copia della pagina per usarla senza internet.
   Prima prova la rete (così prendi sempre la versione nuova); se la rete non c'è, usa la copia. */
const CASSETTO = 'kiprim-v15-3-1';
const FILE = ['./', 'index.html', 'manifest.webmanifest', 'icona-192.png', 'icona-512.png',
  'font/IBMPlexSans-400.woff2', 'font/IBMPlexMono-500.woff2', 'font/IBMPlexMono-600.woff2',
  'font/Geist-400_700.woff2', 'font/GeistMono-500_600.woff2', 'font/Manrope-400_800.woff2',
  'font/TeXGyreHeros-regular.woff2', 'font/TeXGyreHeros-bold.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CASSETTO).then(c => c.addAll(FILE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(nomi => Promise.all(nomi.filter(n => n !== CASSETTO).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { if (r.ok) { const copia = r.clone(); caches.open(CASSETTO).then(c => c.put(e.request, copia)); } return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
