// Pages come from the network when it is reachable, so updates show on the next visit.
// The saved copy is used offline, or when the network takes more than four seconds.
const CACHE='tehillim-shell-v5';
const FILES=['./','./index.html','./manifest.webmanifest','./icons/icon.svg','./fonts/frank-ruhl-hebrew.woff2','./fonts/frank-ruhl-latin.woff2'];
self.addEventListener('install',e=>{
 self.skipWaiting();
 e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))));
});
self.addEventListener('activate',e=>e.waitUntil(
 caches.keys()
  .then(keys=>Promise.all(keys.filter(k=>k.startsWith('tehillim-shell-')&&k!==CACHE).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim())
));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const isPage=e.request.mode==='navigate';
 const saved=()=>caches.match(isPage?'./index.html':e.request);
 let stored=Promise.resolve();
 const network=fetch(e.request,{cache:'no-cache'}).then(r=>{
  if(r.ok){const copy=r.clone();stored=caches.open(CACHE).then(c=>c.put(isPage?'./index.html':e.request,copy))}
  return r;
 });
 e.waitUntil(network.then(()=>stored).catch(()=>{}));
 const slow=new Promise(resolve=>setTimeout(resolve,4000)).then(saved);
 e.respondWith(Promise.race([network,slow.then(r=>r||network)]).catch(()=>saved().then(r=>r||Response.error())));
});
