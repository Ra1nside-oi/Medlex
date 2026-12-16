const BUILD=8;
const PREFIX='medlex-35-';
const CACHE=PREFIX+'v8-local-first';
const base=new URL(self.registration.scope);
const url=f=>new URL(f,base).href;
const fresh=f=>{const u=new URL(f,base);u.searchParams.set('_medlex',Date.now());return u.href};
const marker=`<meta name="medlex-build" content="${BUILD}">`;
const valid=async r=>r&&r.ok&&(await r.clone().text()).includes(marker);
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const res=await fetch(fresh('index.html'),{cache:'no-store'});
  if(!await valid(res))throw Error('Release not ready');
  const c=await caches.open(CACHE);
  await c.put(url('index.html'),res);
  // Icons are optional; a missing icon must not block offline installation.
  await Promise.allSettled(['manifest.json','icon-192.png','icon-512.png'].map(async f=>{const r=await fetch(fresh(f),{cache:'no-store'});if(r.ok)await c.put(url(f),r)}));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  if(await valid(await c.match(url('index.html'))))await Promise.all((await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return;
  const relative=u.pathname.slice(base.pathname.length);
  // Explicit update/repair probes always reach the network; never return stale HTML.
  if(relative==='version.json'||relative==='repair.html'||relative==='sw.js'||u.searchParams.has('_medlex')){
    e.respondWith(fetch(e.request,{cache:'no-store'}));return;
  }
  if(e.request.mode==='navigate'&&(relative===''||relative==='index.html')){
    e.respondWith((async()=>{
      const c=await caches.open(CACHE);
      // Cache first: not even a network request on ordinary launch.
      const local=await c.match(url('index.html'));if(local)return local;
      const r=await fetch(e.request,{cache:'no-store'});
      if(await valid(r))await c.put(url('index.html'),r.clone());
      return r;
    })());return;
  }
  if(['manifest.json','icon-192.png','icon-512.png'].includes(relative))e.respondWith((async()=>{const c=await caches.open(CACHE);const cached=await c.match(url(relative));if(cached)return cached;const r=await fetch(e.request);if(r.ok)await c.put(url(relative),r.clone());return r})());
});
