// Собрано tools/build.mjs — не править вручную
const VERSION = '5dcbbd1c796d750e';
const ASSETS = [
  "index.html",
  "manifest.webmanifest",
  "css/fonts.css",
  "css/style.css",
  "dist/miniPottering.bundle.js",
  "assets/icons/apple-touch-icon.png",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/fonts/jetbrains-mono-cyrillic-400.woff2",
  "assets/fonts/jetbrains-mono-cyrillic-500.woff2",
  "assets/fonts/jetbrains-mono-latin-400.woff2",
  "assets/fonts/jetbrains-mono-latin-500.woff2",
  "assets/fonts/manrope-cyrillic-400.woff2",
  "assets/fonts/manrope-cyrillic-500.woff2",
  "assets/fonts/manrope-cyrillic-600.woff2",
  "assets/fonts/manrope-cyrillic-700.woff2",
  "assets/fonts/manrope-latin-400.woff2",
  "assets/fonts/manrope-latin-500.woff2",
  "assets/fonts/manrope-latin-600.woff2",
  "assets/fonts/manrope-latin-700.woff2"
];

// Тот же домен github.io делят другие проекты: чужие кэши не трогаем.
const PREFIX = 'miniPottering:' + self.registration.scope + ':';
const CACHE = PREFIX + VERSION;
const urls = new Set(ASSETS.map((file) => new URL(file, self.registration.scope).href));
const INDEX = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll([...urls].map((url) => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = ''; url.hash = '';
  const key = url.href === self.registration.scope ? INDEX : url.href;
  if (!urls.has(key)) return;
  event.respondWith(caches.match(key, { cacheName: CACHE }).then((hit) => hit || fetch(request)));
});
