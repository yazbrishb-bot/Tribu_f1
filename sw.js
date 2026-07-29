// ══════════════ TRIBU 💜 — Service Worker v3 ══════════════
// Cachea el cascarón de la app y muestra notificaciones push.
const VERSION = 'tribu-v16';
const ARCHIVOS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',
  './icon-512-maskable.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      // Cachear archivo por archivo: si uno falla, la instalación NO se cancela
      .then(c => Promise.allSettled(ARCHIVOS.map(a => c.add(a))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(claves =>
      Promise.all(claves.filter(k => k !== VERSION).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  // No interceptar socket.io ni la API
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('/socket.io/') || e.request.url.includes('/api/')) return;
  e.respondWith(
    fetch(e.request)
      .then(resp => {
        const copia = resp.clone();
        caches.open(VERSION).then(c => c.put(e.request, copia));
        return resp;
      })
      .catch(() => caches.match(e.request))
  );
});

// ---------- Notificaciones push ----------
self.addEventListener('push', e => {
  let datos = { titulo: 'Tribu 💜', cuerpo: 'Tienes algo nuevo', icono: '/icon-192.png' };
  try { datos = { ...datos, ...e.data.json() }; } catch (err) {}
  e.waitUntil(
    self.registration.showNotification(datos.titulo, {
      body: datos.cuerpo,
      icon: datos.icono,
      badge: datos.icono,
      vibrate: [80, 40, 80],
      tag: 'tribu'
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
      for (const c of lista) if ('focus' in c) return c.focus();
      if (clients.openWindow) return clients.openWindow('/');
    })
  );
});
