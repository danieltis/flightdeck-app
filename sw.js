const files=["balance.js", "index.html", "day.css", "performance.js", "sync.js", "app.js", "manifest.webmanifest", "apple.png", "icon.png", "small.png", "config.js", "boot.js", "aircraft.json", "models.json", "checklists.json", "performance.json"],cacheName='flightdeck-10-6fa07522eecf8373'
self.addEventListener('install',e=>e.waitUntil((async()=>{let c=await caches.open(cacheName);await c.addAll(files.map(x=>new Request(new URL(x,self.registration.scope),{cache:'reload'})));await self.skipWaiting()})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return
e.respondWith(caches.open(cacheName).then(async c=>await c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreSearch:true})||fetch(e.request)))
})

self.addEventListener('message',e=>{
 if(e.data==='verify')e.waitUntil((async()=>{
 const c=await caches.open(cacheName)
 const results=await Promise.all(files.map(x=>c.match(x)))
 e.ports[0].postMessage(results.every(Boolean))
 })())
})
