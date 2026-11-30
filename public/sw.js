// Change CACHE when you change a file in public/.
const CACHE = 'adhiyan-2015-v1';
const SHELL = [
  '/',
  '/manifest.webmanifest',
  '/assets/css/bootstrap.min.css',
  '/assets/css/app.css',
  '/assets/css/font-awesome.min.css',
  '/assets/fonts/fontawesome-webfont.woff2?v=4.4.0',
  '/assets/js/vendor/jquery.min.js',
  '/assets/js/vendor/bootstrap.min.js',
  '/assets/js/vendor/jquery.easing.min.js',
  '/assets/js/classie.js',
  '/assets/js/cbpAnimatedHeader.js',
  '/assets/js/jqBootstrapValidation.js',
  '/assets/js/contactme.js',
  '/assets/js/app.js',
  '/assets/js/sw-register.js',
  '/assets/img/profile.jpg',
  '/assets/img/divvya.jpg',
  '/assets/img/varun.jpg',
  '/assets/img/wallpaper.jpg',
  '/assets/favicons/favicon-32x32.png',
  '/assets/favicons/android-icon-192x192.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') event.respondWith(page(event));
  else if (request.headers.has('range')) event.respondWith(range(event));
  else event.respondWith(asset(event));
});

// Fetch from the network and keep a copy of each good response.
async function update(event, request, key) {
  const response = await fetch(request);
  if (response.status === 200 && !response.redirected) {
    const copy = response.clone();
    event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)));
  }
  return response;
}

// Pages: network first, then cache.
async function page(event) {
  const url = new URL(event.request.url);
  try {
    return await update(event, event.request, url.origin + url.pathname);
  } catch (error) {
    const cache = await caches.open(CACHE);
    const found = await cache.match(url.href, { ignoreSearch: true }) ||
      await cache.match(url.pathname.replace(/\/?$/, '/')) ||
      await cache.match('/');
    if (found) return found;
    throw error;
  }
}

// Other files: serve from the cache, then update the cache.
async function asset(event) {
  const cache = await caches.open(CACHE);
  const found = await cache.match(event.request.url);
  const fresh = update(event, event.request, event.request.url);
  if (!found) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return found;
}

// One download per file, shared by all range requests that wait for it.
const downloads = new Map();

function download(event, url) {
  if (!downloads.has(url)) {
    const full = update(event, url, url).then(async (response) => ({
      status: response.status,
      headers: response.headers,
      body: await response.arrayBuffer()
    }));
    downloads.set(url, full.finally(() => downloads.delete(url)));
  }
  return downloads.get(url);
}

// Media players ask for parts of a file, and Safari needs a 206 answer.
// A server can ignore Range, so always cut the part from the full file.
// A cached media file stays until CACHE changes.
async function range(event) {
  const { url, headers } = event.request;
  const cache = await caches.open(CACHE);
  let found = await cache.match(url);
  if (!found) {
    const full = await download(event, url);
    found = new Response(full.body, { status: full.status, headers: full.headers });
    if (full.status !== 200) return found;
  }
  const body = await found.arrayBuffer();
  const size = body.byteLength;
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(headers.get('range')) || [];
  const start = from ? Number(from) : Math.max(size - Number(to), 0);
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  if (!(from || to) || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  const partial = new Headers(found.headers);
  partial.set('Content-Range', `bytes ${start}-${end}/${size}`);
  partial.set('Content-Length', String(end - start + 1));
  return new Response(body.slice(start, end + 1), { status: 206, headers: partial });
}
