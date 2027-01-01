// Satu cache per scope. Tunggu semua tab dengan worker lama selesai.
const prefix = 'kippu-web:'+self.registration.scope+'|';
const cacheName = prefix+'2.3.0-rc.14-70e5b9a03e3c';
const assets = ["./","KIPPU-03.svg","KIPPU-06.svg","access.css","access.js","app.css","backup.css","backup.js","bootstrap.js","brand.css","checklist.js","core.js","delight.css","departure.css","departure.js","dialog.js","export-session.js","extras.js","fonts/ibm-plex-mono-latin-400-normal.woff2","fonts/ibm-plex-mono-latin-500-normal.woff2","fonts/ibm-plex-mono-latin-600-normal.woff2","fonts/inter-latin-400-normal.woff2","fonts/inter-latin-500-normal.woff2","fonts/inter-latin-600-normal.woff2","fonts/plus-jakarta-sans-latin-600-normal.woff2","fonts/plus-jakarta-sans-latin-700-normal.woff2","fonts/ticket-jp.woff","forms.js","gear.js","group-dialog.js","group.js","icon-180.png","icon-192.png","icon-512.png","icon-maskable-512.png","index.html","integrity.js","licenses/ibm-plex-mono.txt","licenses/inter.txt","licenses/jsqr.txt","licenses/plus-jakarta-sans.txt","licenses/qrcode-generator.txt","licenses/ticket-jp.txt","links.js","maintenance.js","manifest.webmanifest","menu.js","merbabu.webp","pack-view.js","persistence.js","preview.js","rail.css","render.js","restore.js","scan.js","send.js","share.js","state.js","status.js","store.js","story.js","studio-archive.js","studio-model.js","studio-output.js","studio-paper.js","studio-render.js","studio-stats.js","studio.css","studio.js","theme.css","ticket.js","transfer.css","trip-cards.js","trip-picker.js","trip-transfer.js","trip.js","ui.js","v3.js","vendor/jsQR.js","vendor/qrcode.js"];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache = await caches.open(cacheName);
  await cache.addAll([...assets,'sw.js'].map(f=>new Request(f,{cache:'reload'})));
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys()) {
    const legacy = /^kippu-[a-f0-9]{10}$/.test(key) &&
      await (await caches.open(key)).match(new URL('index.html',self.registration.scope).href);
    if(legacy || (key.startsWith(prefix)&&key!==cacheName)) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
  e.respondWith(caches.open(cacheName).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
