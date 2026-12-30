/* Copia della pagina per usarla senza internet.
   Prima prova la rete (così prendi sempre la versione nuova). Se la rete non c'è, o in 3 secondi non risponde, usa la copia:
   in officina il WiFi può esserci ma non andare, e la pagina restava bianca. La versione nuova intanto finisce di scaricarsi per la volta dopo. */
const CASSETTO = 'kiprim-v16-3', PAZIENZA_MS = 3000;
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
  const rete = fetch(e.request).then(r => {
    if (!r.ok) return r;
    const copia = r.clone();
    return caches.open(CASSETTO).then(c => c.put(e.request, copia)).then(() => r, () => r);
  });
  const copia = () => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
  const lenta = new Promise(fatto => setTimeout(fatto, PAZIENZA_MS));                 // finisce senza risposta
  e.respondWith(Promise.race([rete, lenta]).catch(() => undefined).then(r => r && r.ok ? r : copia().then(c => c || rete)));
  e.waitUntil(rete.catch(() => {}));
});
