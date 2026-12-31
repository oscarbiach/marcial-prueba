// Entrega la app ya descifrada de la prueba compartida. Los datos van directo a la base de prueba, sin pasar por acá.
const APP='marcial-compartida-app',BASE=new URL('./',location.href);
const portada=()=>fetch(BASE,{cache:'no-store'});
async function app(req,url,navega){
  if(!await caches.has(APP))return navega?portada():fetch(req);
  const c=await caches.open(APP),r=url.pathname.slice(BASE.pathname.length)||'index.html';
  if(navega){// Versión nueva publicada: la portada la baja y vuelve a abrir la app.
    const [aca,alla]=await Promise.all([c.match(new URL('__version',BASE)).then(x=>x?.text()),fetch(new URL('acceso.json',BASE),{cache:'no-store',signal:AbortSignal.timeout(3000)}).then(x=>x.json()).then(x=>x.version,()=>null)]);
    if(!aca||alla&&alla!==aca)return portada();
  }
  const h=await c.match(new URL(r,BASE));if(!h)return navega?Response.redirect(BASE.href):new Response('',{status:404});
  const cab=new Headers(h.headers);cab.set('Date',new Date().toUTCString());cab.set('Cache-Control','no-store');
  return new Response(req.method==='HEAD'?null:h.body,{headers:cab});
}
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data==='reclamar')e.waitUntil(self.clients.claim())});
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);if(url.origin!==location.origin||!url.pathname.startsWith(BASE.pathname))return;
  if(['sw.js','acceso.json','paquete.bin'].includes(url.pathname.slice(BASE.pathname.length)))return;
  e.respondWith(app(req,url,req.mode==='navigate'));
});
