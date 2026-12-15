const BUILD=6;
const PREFIX='medlex-35-';
const CACHE=PREFIX+'v6-local-examples';
const base=new URL(self.registration.scope);
const url=f=>new URL(f,base).href;
const fresh=f=>{const u=new URL(f,base);u.searchParams.set('_medlex',Date.now());return u.href};
const marker=`<meta name="medlex-build" content="${BUILD}">`;
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const res=await fetch(fresh('index.html'),{cache:'no-store'});
  if(!res.ok||!(await res.clone().text()).includes(marker))throw Error('Release not ready');
  const c=await caches.open(CACHE);
  await c.put(url('index.html'),res);
  await Promise.all(['manifest.json','icon-192.png','icon-512.png'].map(async f=>{const r=await fetch(fresh(f),{cache:'no-store'});if(r.ok)await c.put(url(f),r)}));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return;
  const relative=u.pathname.slice(base.pathname.length);
  // Version probes and the repair page must never be satisfied by an offline fallback.
  if(relative==='version.json'||relative==='repair.html'||relative==='sw.js'){e.respondWith(fetch(e.request,{cache:'no-store'}));return;}
  if(e.request.mode==='navigate'&&(relative===''||relative==='index.html')){
    e.respondWith((async()=>{try{const r=await fetch(e.request,{cache:'no-store'});if(!r.ok)throw Error('HTTP');return r;}catch(err){return (await caches.open(CACHE)).match(url('index.html')).then(r=>r||Response.error())}})());return;
  }
  if(['manifest.json','icon-192.png','icon-512.png'].includes(relative))e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(url(relative))||fetch(e.request)})());
});
