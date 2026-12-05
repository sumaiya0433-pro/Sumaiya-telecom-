/* Sumaiya Telecom PWA service worker — offline app shell + safe static asset caching. */
'use strict';
const CACHE_VERSION = 'sumaiya-telecom-v134-v109-shell';
const APP_SHELL = [
  './',
  './index.html',
  './app.js',
  './features-v73.js',
  './features-v74.js',
  './features-v76.js',
  './features-v79.js',
  './features-v80.js',
  './features-v91.js',
  './features-v96.js',
  './styles.css',
  './manifest.json',
  './icons/icon-192x192.png',
  './icons/icon-512x512.png'
];
const CDN_PRECACHE = [
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics-compat.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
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
    await Promise.all(APP_SHELL.map(url => fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(url); return cache.put(url, r); })));
    // Best-effort CDN pre-cache: failures must not prevent the app shell from installing.
    await Promise.allSettled(CDN_PRECACHE.map(async url => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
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
    await Promise.all(keys.filter(key => key.startsWith('sumaiya-telecom-v134-') && key !== CACHE_VERSION).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone()).catch(() => {});
    return response;
  } catch (error) {
    const cached = await cache.match(request) || (fallbackUrl ? await cache.match(fallbackUrl) : null);
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request);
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
    // App code and styles: network-first so every phone gets the latest deploy (cache only when offline)
    if (/\.(?:js|css)$/i.test(url.pathname)) {
      event.respondWith(networkFirst(request));
      return;
    }
    if (/\.(?:json|png|svg|woff2?)$/i.test(url.pathname)) {
      event.respondWith(cacheFirst(request));
      return;
    }
    return;
  }
  if ((STATIC_CDN_HOSTS.has(url.hostname) && /\.(?:js|css)(?:$|\?)/i.test(url.href)) || (url.hostname === 'accounts.google.com' && url.pathname === '/gsi/client')) {
    event.respondWith(cacheFirst(request));
  }
});
