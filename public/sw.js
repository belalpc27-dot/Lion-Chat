const STATIC_CACHE = 'lion-static-v1';
const MEDIA_CACHE = 'lion-media-cache';
const FONTS_CACHE = 'google-fonts-cache';
const MEDIA_PATH_RE = /^\/(?:gifts|entrances|vip|vip-royal|svga|audio|sounds|store|medals|emojis|alpha|staff-cosmetics|images|assets\/lucky_svga|assets\/aistudio|assets\/rockets|assets\/games)\//i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(['/', '/index.html', '/manifest.json']).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => ![STATIC_CACHE, MEDIA_CACHE, FONTS_CACHE].includes(k)).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/') || url.pathname.startsWith('/.well-known/')) {
      return;
    }
    if (req.mode === 'navigate') {
      event.respondWith(
        fetch(req).catch(() => caches.match('/index.html'))
      );
      return;
    }
    if (MEDIA_PATH_RE.test(url.pathname)) {
      event.respondWith(
        caches.open(MEDIA_CACHE).then(async (cache) => {
          const cached = await cache.match(req);
          if (cached) return cached;
          const res = await fetch(req);
          if (res && res.status === 200) cache.put(req, res.clone()).catch(() => {});
          return res;
        })
      );
      return;
    }
    if (url.pathname.startsWith('/assets/')) {
      event.respondWith(
        caches.open(STATIC_CACHE).then(async (cache) => {
          const cached = await cache.match(req);
          if (cached) return cached;
          const res = await fetch(req);
          if (res && res.status === 200) cache.put(req, res.clone()).catch(() => {});
          return res;
        })
      );
      return;
    }
  } else if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com' ||
    url.hostname === 'www.gstatic.com' ||
    url.hostname === 'esm.sh'
  ) {
    event.respondWith(
      caches.open(FONTS_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res && (res.status === 200 || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
        return res;
      })
    );
  }
});
