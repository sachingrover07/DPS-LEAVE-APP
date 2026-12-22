// Network first, so staff always get the newest form; the saved copy is used offline.
const CACHE='dps-leave-v11';
const FILES=['./','./index.html','./style.css?v=8','./app.js?v=10','./record.js?v=7','./manifest.webmanifest','./crest.png?v=4','./crest-group.png?v=4','./icon-192.png?v=4'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));});
// Only this app's old caches: other apps share the same github.io address.
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('dps-leave-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)));}return r;}).catch(()=>caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||Response.error())));
});
