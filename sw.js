// Entrega la app ya descifrada y le pasa los pedidos de datos al motor de la prueba. No llama a ningún servicio real.
const APP='marcial-prueba-app',PIEZAS='marcial-prueba-piezas-f8f4096ee347',BASE=new URL('./',location.href),canal=new BroadcastChannel('marcial-prueba-motor'),pendientes=new Map();
canal.onmessage=({data:m})=>{
  if(m.t==='arranca'){// Cambió el motor: lo que nadie tomó se vuelve a pedir; lo tomado por el anterior queda sin respuesta.
    for(const [id,p] of pendientes)if(p.tomado){pendientes.delete(id);p.mal()}else canal.postMessage(p.m);return;
  }
  const p=pendientes.get(m.id);if(!p)return;
  if(m.t==='tomado')p.tomado=true;
  if(m.t==='dar'){pendientes.delete(m.id);p.ok(new Response([101,204,205,304].includes(m.estado)?null:m.cuerpo,{status:m.estado,headers:m.cab}))}
};
async function motor(req,url){
  const m={t:'pedir',id:crypto.randomUUID(),metodo:req.method,ruta:url.pathname+url.search,cab:Object.fromEntries(req.headers),cuerpo:['GET','HEAD'].includes(req.method)?null:await req.arrayBuffer()};
  return new Promise(ok=>{const mal=()=>ok(Response.error());pendientes.set(m.id,{m,ok,mal});setTimeout(()=>{if(pendientes.delete(m.id))mal()},120000);canal.postMessage(m)});
}
async function pieza(req){
  const c=await caches.open(PIEZAS),h=await c.match(req.url);if(h)return h;
  const r=await fetch(req.url);if(r.ok)await c.put(req.url,r.clone());return r;
}
async function app(req,url,navega){
  if(!await caches.has(APP))return navega?fetch(new URL('./',BASE),{cache:'no-store'}):fetch(req);
  const c=await caches.open(APP),r=url.pathname.slice(BASE.pathname.length)||'index.html';
  if(navega){
    // Versión nueva publicada: la portada la baja y vuelve a abrir la app.
    const [aca,alla]=await Promise.all([c.match(new URL('__version',BASE)).then(x=>x?.text()),fetch(new URL('acceso.json',BASE),{cache:'no-store',signal:AbortSignal.timeout(3000)}).then(x=>x.json()).then(x=>x.version,()=>null)]);
    if(!aca||alla&&alla!==aca)return fetch(new URL('./',BASE),{cache:'no-store'});
  }
  const h=await c.match(new URL(r,BASE));if(!h)return navega?Response.redirect(BASE.href):new Response('',{status:404});
  const cab=new Headers(h.headers);cab.set('Date',new Date().toUTCString());cab.set('Cache-Control','no-store');
  return new Response(req.method==='HEAD'?null:h.body,{headers:cab});
}
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const n of await caches.keys())if(n.startsWith('marcial-prueba-piezas-')&&n!==PIEZAS)await caches.delete(n);await self.clients.claim()})()));
self.addEventListener('message',e=>{if(e.data==='reclamar')e.waitUntil(self.clients.claim())});
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);if(url.origin!==location.origin)return;
  if(/^\/((rest|auth|storage|functions)\/v1|__prueba)\//.test(url.pathname))return e.respondWith(motor(req,url));
  if(!url.pathname.startsWith(BASE.pathname))return;
  const r=url.pathname.slice(BASE.pathname.length);
  if(['sw.js','acceso.json','paquete.bin'].includes(r))return;
  if(/^(publico|vendor)\//.test(r))return e.respondWith(pieza(req));
  e.respondWith(app(req,url,req.mode==='navigate'));
});
