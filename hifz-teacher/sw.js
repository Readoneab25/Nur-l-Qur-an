const CACHE_NAME="hifz-teacher-shell-v31";
const SHELL=["./","./index.html","./style.css","./names.js","./matcher.js","./script.js","./engine.js","./engine-worker.js","./ambience.js","./activity.js","./extras.js","./ptcalc.js","./prayer.js","./azkar.js","./azkar-en.json","./home.js","./platform.js","./native-speech.js","./permissions.js","./premium.js","./updates.js","./manifest.json","./icon.svg","./icon-192.png","./icon-512.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE_NAME).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("hifz-teacher-shell-")&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
/* Network first, so a fresh deploy is picked up right away; the cache is the offline fallback. */
function networkFirst(req,fallbackKey){
 return fetch(req).then(res=>{if(res&&res.ok){const copy=res.clone();caches.open(CACHE_NAME).then(c=>c.put(fallbackKey||req,copy))}return res}).catch(()=>caches.match(fallbackKey||req,{ignoreSearch:true}));
}
self.addEventListener("fetch",event=>{
 const req=event.request;if(req.method!=="GET")return;
 const url=new URL(req.url);
 if(url.origin===self.location.origin){
  if(url.pathname.endsWith("/sw.js"))return;
  if(req.mode==="navigate"){event.respondWith(networkFirst(req,"./index.html"));return;}
  event.respondWith(networkFirst(req));
  return;
 }
 if(url.hostname==="api.alquran.cloud"){event.respondWith(networkFirst(req));}
});
