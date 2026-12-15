// Chỉ lưu khung app để mở được khi mất mạng. Dữ liệu (Supabase) không đi qua đây.
const CACHE = 'solo-app-v11';
const SHELL = ['./', 'index.html', 'config.js?v=7', 'app.js?v=8', 'style.css?v=7', 'album-app.js?v=9', 'album-app.css?v=10', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
// cache: 'reload' / 'no-cache': GitHub Pages cho trình duyệt giữ tệp 10 phút; luôn hỏi lại máy chủ để nhận bản mới ngay.
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Thông báo nhắc lịch do dịch vụ nhac-lich gửi
self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch { m = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Solo Studio', {
    body: m.body || '', tag: m.tag, renotify: !!m.tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: new URL(m.url || './', self.registration.scope).href },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => x.url.startsWith(self.registration.scope));
    if (c) return c.navigate(url).then((w) => (w || c).focus()).catch(() => c.focus());
    return self.clients.openWindow(url);
  }));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // mạng trước (để luôn nhận bản mới), mất mạng thì dùng bản đã lưu
  const net = e.request.mode === 'navigate' ? fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(e.request, { cache: 'no-cache' });
  e.respondWith(net.then((r) => {
    if (r.ok && !u.search.includes('code=')) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: false }).then((r) => r || caches.match('index.html'))));
});
