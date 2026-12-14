const C='gs-v51',F=['./','index.html','style.css?v=51','app.js?v=51','security.js?v=50','widget.js?v=51','service.js?v=38','engine.js','importer.js?v=47','payroll.js?v=51','pdf.min.js','pdf.worker.min.js','jspdf.umd.min.js','xlsx.mini.min.js','manifest.json','icon-192.png','icon-512.png','icon-180.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^gs-v\d+$/.test(x)&&x!==C).map(x=>caches.delete(x))))));
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))));
