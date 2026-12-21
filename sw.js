/* Sumaiya Telecom PWA service worker — full offline app shell + reliable static & CDN asset caching. */
'use strict';
const CACHE_VERSION = 'sumaiya-telecom-v250-offline';
const APP_SHELL = [
  './',
  './index.html',
  './app.js',
  './brand-assets.js',
  './pin-crypto.js',
  './appcheck-init.js',
  './build-info.js',
  './features-v73.js',
  './features-v74.js',
  './features-v76.js',
  './features-v79.js',
  './features-v80.js',
  './features-v91.js',
  './features-v96.js',
  './features-v188.js',
  './features-v189.js',
  './features-v190.js',
  './features-v191.js',
  './features-v193.js',
  './features-v194.js',
  './features-v199.js',
  './features-v201.js',
  './features-v202.js',
  './features-v203.js',
  './features-v209.js',
  './features-v210.js',
  './features-v235.js',
  './features-v250.js',
  './styles.css',
  './manifest.json'
];
// Icons are best-effort: a missing icon must never stop the service worker from installing (which blocks PWA install).
const OPTIONAL_ASSETS = [
  './icons/icon-192x192.png',
  './icons/icon-512x512.png',
  './icons/icon-maskable-192x192.png',
  './icons/icon-maskable-512x512.png'
];
const CDN_PRECACHE = [
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check-compat.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  'https://accounts.google.com/gsi/client'
];
const STATIC_CDN_HOSTS = new Set([
  'www.gstatic.com',
  'cdnjs.cloudflare.com',
  'accounts.google.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    await Promise.all(APP_SHELL.map(async url => {
      const response = await fetch(url, { cache: 'no-cache' });
      if (!response.ok) throw new Error('Failed to pre-cache: ' + url);
      await cache.put(url, response);
    }));
    await Promise.allSettled(OPTIONAL_ASSETS.map(async url => {
      const response = await fetch(url, { cache: 'no-cache' });
      if (response.ok) await cache.put(url, response);
    }));
    // Best-effort CDN pre-cache so PDF export, Firebase & QR tools also work completely offline
    await Promise.allSettled(CDN_PRECACHE.map(async url => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(url, { mode: 'no-cors', cache: 'reload', signal: controller.signal });
        if (response && (response.ok || response.type === 'opaque')) await cache.put(url, response);
      } finally { clearTimeout(timer); }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('sumaiya-telecom-') && key !== CACHE_VERSION).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === 'opaque')) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true }) || (fallbackUrl ? await cache.match(fallbackUrl) : null);
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) {
    fetch(request).then(response => {
      if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
    }).catch(() => {});
    return cached;
  }
  return networkFirst(request);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') {
      event.respondWith(networkFirst(request, './index.html'));
      return;
    }
    if (/\.(?:js|css)$/i.test(url.pathname)) {
      event.respondWith(networkFirst(request));
      return;
    }
    if (/version\.json$/i.test(url.pathname)) {
      // Latest deploy status ke liye hamesha server se (cache nahi)
      event.respondWith(fetch(request, { cache: 'no-store' }).catch(() => caches.match(request)));
      return;
    }
    if (/\.(?:json|png|svg|ico|woff2?)$/i.test(url.pathname)) {
      event.respondWith(cacheFirst(request));
      return;
    }
    return;
  }
  if (STATIC_CDN_HOSTS.has(url.hostname)) {
    event.respondWith(cacheFirst(request));
  }
});
