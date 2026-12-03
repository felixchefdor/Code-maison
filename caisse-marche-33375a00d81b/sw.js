const CACHE='caisse-marche-33375a00d81b';
const FILES=['./','./index.html','./style.css','./app.js','./manifest.webmanifest','./icon-v2.svg','./icon-192-v2.png','./icon-512-v2.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;if(new URL(event.request.url).pathname.endsWith('/weather-bruz.json')){event.respondWith(fetch(event.request,{cache:'no-store'}));return}event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));return response}).catch(()=>caches.match('./index.html'))))});
