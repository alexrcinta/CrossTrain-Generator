// Service Worker para CrossTrain-Generator
// VERSIÓN v5: network-first para HTML + librerías locales (sin dependencia de unpkg).
// Siempre busca la versión más reciente del index.html antes de usar la caché,
// para que nunca se quede "pegada" una versión vieja.

const CACHE_NAME = 'crosstrain-v5';
const BASE_URL = '/CrossTrain-Generator/';

const ASSETS = [
  BASE_URL + 'manifest.json',
  BASE_URL + 'icon.png',
  BASE_URL + 'icon-512.png',
  BASE_URL + 'vendor/react.production.min.js',
  BASE_URL + 'vendor/react-dom.production.min.js',
  BASE_URL + 'vendor/babel.min.js'
];

// Instalación: cachea solo assets estáticos (NO el index.html)
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// Activación: borra TODOS los caches viejos
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Solo gestionar peticiones de nuestro propio dominio/carpeta
  if (!url.pathname.startsWith(BASE_URL)) {
    return;
  }

  // NETWORK-FIRST para navegación y para el propio index.html.
  // Siempre intenta descargar la versión más reciente ANTES de usar caché.
  if (e.request.mode === 'navigate' ||
      e.request.destination === 'document' ||
      url.pathname === BASE_URL ||
      url.pathname === BASE_URL + 'index.html') {
    e.respondWith(
      fetch(e.request)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
          return response;
        })
        .catch(() => {
          // Solo si NO hay red, usa la copia offline
          return caches.match(e.request).then(cached => {
            return cached || caches.match(BASE_URL);
          });
        })
    );
    return;
  }

  // CACHE-FIRST para el resto (librerías de vendor/, iconos, manifest)
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(response => {
        if (!response || response.status !== 200 || response.type === 'error') {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        return response;
      });
    })
  );
});
