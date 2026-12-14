// Keeps the whole app on the device so it works offline.
// VERSION must change whenever a file below changes; `npm test` checks it and prints the new value.
const VERSION = 'eeefb34c6dd3';
const PREFIX = 'math-quiz-'; // other apps share this origin: only touch our own caches
const CACHE = PREFIX + VERSION;
const FILES = [
  './',
  'manifest.webmanifest',
  'css/style.css',
  'js/app.js',
  'js/i18n.js',
  'js/number.js',
  'js/quiz.js',
  'js/render.js',
  'js/rng.js',
  'js/topics.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(event.request, { ignoreSearch: true }))
    .then((hit) => hit || fetch(event.request)));
});
