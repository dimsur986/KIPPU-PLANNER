const CACHE = 'kippu-v2a3';
const HOSTS = ['cdn.tailwindcss.com', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('kippu-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), own = u.origin === location.origin;
  if (r.method !== 'GET' || r.headers.has('authorization') || (!own && !HOSTS.includes(u.hostname))) return;
  if (own && u.search) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    try {
      const res = await fetch(r);
      if (res.ok || res.type === 'opaque') await c.put(r, res.clone());
      return res;
    } catch (err) {
      const hit = await c.match(r);
      if (hit) return hit;
      throw err;
    }
  }));
});
