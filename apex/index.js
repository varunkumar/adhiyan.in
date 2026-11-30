// Temporary Worker for adhiyan.in until the new site takes these hosts.
const TARGET = '2015.adhiyan.in';

// Replaces the old service worker: delete its caches, remove it, reload pages.
const CLEANUP = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
    const pages = await self.clients.matchAll({ type: 'window' });
    await self.registration.unregister();
    await Promise.all(pages.map((page) => page.navigate(page.url)));
  })());
});
`;

export default {
  fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/sw.js') {
      return new Response(CLEANUP, {
        headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }
      });
    }
    if (url.pathname === '/robots.txt') {
      return new Response('User-agent: *\nAllow: /\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
    // Set only the origin parts, so that a path cannot change the host.
    url.protocol = 'https:';
    url.hostname = TARGET;
    url.port = '';
    return Response.redirect(url.href, 302);
  }
};
