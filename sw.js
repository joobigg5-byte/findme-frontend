/* find-me: phone alerts, and opening without internet.
   Always asks the network first, so a new version shows at once; the saved
   copy is used only when there is no connection. */
const CACHE = 'find-me-v2';
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(k){ return Promise.all(k.filter(function(n){ return n !== CACHE; }).map(function(n){ return caches.delete(n); })); }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  const r = e.request, u = new URL(r.url);
  if (r.method === 'POST' && u.origin === self.location.origin && u.pathname === '/share-in'){ // a picture or link another app shared with find-me; it stays on this phone
    e.respondWith((async function(){
      try{
        const f = await r.formData(), pic = f.get('picture'), text = [f.get('url'), f.get('text'), f.get('title')].filter(Boolean).join(' '), c = await caches.open(CACHE);
        if (pic && pic.size) await c.put('/shared-picture', new Response(pic)); if (text) await c.put('/shared-text', new Response(text));
      }catch(x){}
      return Response.redirect('/?in=1', 303);
    })());
    return;
  }
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.endsWith('/sw.js')) return; // the server's answers are never saved
  const key = r.mode === 'navigate' ? '/' : u.pathname;
  e.respondWith(fetch(r).then(function(res){
    if (res.ok && res.type === 'basic'){ const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(function(c){ return c.put(key, copy); })); }
    return res;
  }).catch(function(err){ return caches.match(key).then(function(hit){ if (hit) return hit; throw err; }); }));
});
self.addEventListener('push', function(e){
  let d = {}; try{ d = e.data.json(); }catch(x){}
  e.waitUntil(self.registration.showNotification(d.title || 'find-me', { body:d.body || '', icon:'icon-192.png', badge:'badge.png', tag:d.tag || undefined, renotify:!!d.tag, requireInteraction:!!d.urgent, vibrate:d.urgent ? [300, 120, 300, 120, 300] : [120], data:{ url:d.url || '/' } }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || '/', self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(function(l){
    for (const c of l) if ('navigate' in c) return c.focus().then(function(w){ return w.navigate(url.href); }).catch(function(){ return self.clients.openWindow(url.href); });
    return self.clients.openWindow(url.href);
  }));
});
