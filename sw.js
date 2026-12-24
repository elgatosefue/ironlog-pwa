/* IronLog service worker: cache the whole app, then serve it from the cache. */
const VERSION = "5854493310"; // the build script replaces this whenever a file changes
const CACHE = "ironlog-" + VERSION;
const FILES = [
  "./", "./index.html", "./styles.css", "./app.js", "./manifest.json",
  "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png",
  "./fonts/opensans.woff", "./fonts/sourcesans.woff", "./fonts/lora.woff",
  "./fonts/dmsans.woff", "./fonts/montserrat.woff", "./fonts/roboto.woff", "./fonts/firasans.woff", "./fonts/firasansbold.woff", "./fonts/bitter.woff", "./fonts/manga.woff", "./fonts/mangabold.woff",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});

// A new version takes over once every IronLog window has been closed,
// so the app never changes under you in the middle of a workout.
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("ironlog-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Tapping the rest notification brings the app back to the front.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true })
    .then((list) => (list.length ? list[0].focus() : self.clients.openWindow("./"))));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(request.mode === "navigate" ? "./index.html" : request, { ignoreSearch: true });
    return hit || fetch(request);
  }));
});
