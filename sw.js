/* Teman Belajar service worker: keeps the book and its videos on the device so it runs with no internet. */
const SHELL = 'shell-v1';          // bump when index.html / offline.js change
const MEDIA = 'media-v1';          // videos: kept across app updates, so they are not downloaded twice
const SHELL_FILES = ['./', './index.html', './offline.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== MEDIA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (/\/Videos\/[^/]+\.mp4$/i.test(url.pathname)) { e.respondWith(video(req, url)); return; }
  if (req.mode === 'navigate') { e.respondWith(shell(req, './index.html')); return; }
  e.respondWith(shell(req));
});

/* cache first (instant, offline), refresh the copy in the background when online */
async function shell(req, key){
  const cache = await caches.open(SHELL);
  const hit = await cache.match(key || req, { ignoreSearch: true });
  const net = fetch(req.mode === 'navigate' ? new Request(key, { cache: 'no-cache' }) : req)
    .then(r => { if (r.ok) cache.put(key || req, r.clone()); return r; }).catch(() => null);
  if (hit) { net.catch(() => {}); return hit; }
  return (await net) || new Response('Offline', { status: 503 });
}

/* videos: answer byte-range requests from the saved copy (Safari needs 206 replies to play) */
async function video(req, url){
  const key = url.origin + url.pathname;
  const hit = await (await caches.open(MEDIA)).match(key);
  if (!hit) return fetch(req);
  const range = req.headers.get('range');
  if (!range) return hit;
  const blob = await hit.blob(), size = blob.size;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let start, end;
  if (!m || (m[1] === '' && m[2] === '')) { start = 0; end = size - 1; }
  else if (m[1] === '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers: {
    'Content-Type': 'video/mp4', 'Content-Length': String(end - start + 1),
    'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes' } });
}
