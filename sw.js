/* fx-82ES PLUS web edition — service worker (versioned cache) */
'use strict';

const CACHE_PREFIX = 'fx82es-plus-cache-';
const VERSION = 'v3';
const CACHE_NAME = CACHE_PREFIX + VERSION;

/* Core app shell. Optional files (i18n, photo assets, icons) are allowed to 404:
   install uses allSettled and simply skips what is not available yet. */
const PRECACHE = [
  './',
  './index.html',
  './css/style.css',
  './js/engine.js',
  './js/natural.js',
  './js/keypad.js',
  './js/i18n.js',
  './js/app.js',
  './js/pwa.js',
  './manifest.webmanifest',
  './assets/calc-shell-photo.webp',
  './assets/calc-shell-photo.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(PRECACHE.map(async (url) => {
      try {
        const request = new Request(url, { cache: 'reload' });
        const response = await fetch(request);
        if (response && response.ok) await cache.put(request, response);
      } catch (err) {
        /* optional or temporarily unavailable asset — skip it */
      }
    }));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.allSettled(
      keys
        .filter((key) => key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (data && data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function matchShell(request) {
  try {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    return (await cache.match('./index.html', { ignoreSearch: true })) ||
      (await cache.match('./', { ignoreSearch: true })) ||
      null;
  } catch (err) {
    return null;
  }
}

function offlineResponse() {
  return new Response('Offline — open the calculator once online to cache it.', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

function handleNavigation(request) {
  return (async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response && response.ok) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (err) {
      const shell = await matchShell(request);
      return shell || offlineResponse();
    }
  })();
}

function staleWhileRevalidate(event, request) {
  const cachePromise = caches.open(CACHE_NAME);
  const networkPromise = fetch(request).then(async (response) => {
    if (response && response.ok) {
      const cache = await cachePromise;
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  }).catch(() => null);
  event.waitUntil(networkPromise);

  return (async () => {
    const cache = await cachePromise;
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await networkPromise;
    return response || offlineResponse();
  })();
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (!request || request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  /* Never intercept or cache cross-origin requests. */
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(event, request));
});
