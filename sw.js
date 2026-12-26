const CACHE_NAME = 'muzi-notes-shell-v1.1.0';
const INDEX_URL = new URL('./index.html', self.registration.scope).href;

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './assets/favicon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './src/app.js',
  './src/config.js',
  './src/icons.js',
  './src/store.js',
  './src/utils.js',
  './src/updater.js',
  './src/ai/assistant.js',
  './src/ai/deepseek.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    // 1.0.0 kannte den Updater noch nicht. Damit niemand nach dem Wechsel auf
    // 1.1.0 manuell zweimal neu laden muss, werden bestehende Fenster einmal
    // automatisch auf die neue App-Shell umgestellt. Spätere Updates laufen
    // über den sichtbaren Update-Hinweis.
    const legacyBootstrap = keys.includes('muzi-notes-shell-v1');
    await Promise.all(
      keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
    );
    await self.clients.claim();
    if (legacyBootstrap) {
      const windowClients = await self.clients.matchAll({ type: 'window' });
      await Promise.allSettled(windowClients.map((client) => client.navigate(client.url)));
    }
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Die Versionsdatei beschreibt das nächste Update und darf nie aus einem
  // alten App-Shell-Cache beantwortet werden.
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // Navigationen gehen zuerst ins Netz, damit Aktualisierungen ankommen.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy));
          return response;
        })
        .catch(() => caches.match(INDEX_URL))
    );
    return;
  }

  // Statische App-Dateien kommen aus der App-Shell. Ein neuer Service Worker
  // legt beim Installieren einen frischen Cache mit allen Dateien an.
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
