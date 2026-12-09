// Chỉ lưu khung app để mở được khi mất mạng. Dữ liệu (Supabase) không đi qua đây.
const CACHE = 'solo-app-v3';
const SHELL = ['./', 'index.html', 'config.js?v=3', 'app.js?v=3', 'style.css?v=3', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // mạng trước (để luôn nhận bản mới), mất mạng thì dùng bản đã lưu
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && !u.search.includes('code=')) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: false }).then((r) => r || caches.match('index.html'))));
});
