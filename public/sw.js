// Terima notifikasi produk baru. Tiada cache laman di sini, supaya produk dan harga sentiasa terkini.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let note = {};
  try { note = e.data.json(); } catch { /* guna teks lalai */ }
  e.waitUntil(self.registration.showNotification(note.title || 'Produk baru di Testpaper', {
    body: note.body || 'Tekan untuk lihat.', icon: 'assets/app-192.png', badge: 'assets/badge.png', tag: 'produk', renotify: true, lang: 'ms', data: note.url || '/?susun=new',
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data, self.location.origin).href;
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    try { if (open) { await open.focus(); await open.navigate(url); return; } } catch { /* buka tetingkap baru */ }
    await self.clients.openWindow(url);
  })());
});
