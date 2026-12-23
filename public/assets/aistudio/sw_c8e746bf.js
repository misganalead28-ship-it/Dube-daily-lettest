const V="dube-daily-v2",SHELL=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
 const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
 const same=u.origin===location.origin,font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);if(!same&&!font)return;
 // pages, scripts and the manifest: always try the network first so installed apps never stay stale
 const fresh=same&&(r.mode==="navigate"||/\.(html|js|webmanifest)$/.test(u.pathname)||u.pathname.endsWith("/"));
 e.respondWith(caches.open(V).then(async c=>{
  if(fresh){
   try{const res=await fetch(new Request(r.url,{cache:"no-cache",credentials:"same-origin"}));if(res.ok)c.put(r,res.clone());return res}
   catch(_){return(await c.match(r,{ignoreSearch:true}))||(await c.match("index.html"))||Response.error()}
  }
  const hit=await c.match(r,{ignoreSearch:true});
  const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==="opaque"))c.put(r,res.clone());return res}).catch(()=>null);
  return hit||(await net)||Response.error();
 }));
});
