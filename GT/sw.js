const C='gs-v112',F=['./','index.html','style.css?v=106','app.js?v=112','security.js?v=50','widget.js?v=54','service.js?v=109','home.js?v=94','annual.js?v=110','travel.js?v=112','engine.js?v=89','importer.js?v=55','payroll.js?v=89','pdf.min.js','pdf.worker.min.js','jspdf.umd.min.js','xlsx.mini.min.js','manifest.json?v=70','icon-192.png?v=70','icon-512.png?v=70','icon-180.png?v=70'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(C);
  await cache.addAll(F.map(path=>new Request(path,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim();
  const keys=await caches.keys();
  await Promise.all(keys.filter(x=>/^gs-v\d+$/.test(x)&&x!==C).map(x=>caches.delete(x)));
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  const scope=new URL(self.registration.scope);
  if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  const path=url.pathname.slice(scope.pathname.length);
  const home=request.mode==='navigate'&&(path===''||path==='index.html');
  event.respondWith((async()=>{
    const cache=await caches.open(C);
    if(home&&url.search){
      try{
        const response=await fetch(request);
        if(response.ok)return response;
        return await cache.match('index.html')||response;
      }catch(error){
        const offline=await cache.match('index.html');
        if(offline)return offline;
        throw error;
      }
    }
    return await cache.match(request)||fetch(request);
  })());
});
