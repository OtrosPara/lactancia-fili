// Arma la versión instalable (sin Claude) en pwa/: index.html, manifest, service worker.
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '..', 'pwa');
let html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const cabeza = '<link rel="manifest" href="manifest.webmanifest">\n<meta name="theme-color" content="#1B7A53">\n' +
  '<link rel="icon" href="icono-192.png">\n<link rel="apple-touch-icon" href="icono-180.png">\n' +
  '<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Lactancia Fili">\n</head>';
const pie = "<script>if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js');}" +
  "if(navigator.storage&&navigator.storage.persist){navigator.storage.persist();}</script>\n</body>";
const partes = [['</head>', cabeza], ['</body>', pie]];
// </head> y </body> aparecen también dentro del script: el real es el primero y el último, respectivamente
let i = html.indexOf('</head>'); html = html.slice(0, i) + cabeza + html.slice(i + 7);
i = html.lastIndexOf('</body>'); html = html.slice(0, i) + pie + html.slice(i + 7);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify({
  name: 'Lactancia Fili', short_name: 'Lactancia', lang: 'es-AR', start_url: './', scope: './', display: 'standalone',
  background_color: '#f0f4f8', theme_color: '#1B7A53',
  icons: [{ src: 'icono-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
}, null, 1));
const ver = require('crypto').createHash('md5').update(html).digest('hex').slice(0, 8);
fs.writeFileSync(path.join(out, 'sw.js'), `const C='lactancia-${ver}';
const A=['./','index.html','manifest.webmanifest','icono-192.png','icono-512.png','icono-180.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok&&new URL(e.request.url).origin===location.origin){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));}return r;})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));});
`);
console.log('pwa lista', ver);
