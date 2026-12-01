// Service worker: πάντα πρώτα από το δίκτυο (για να είναι φρέσκες οι εφημερίες).
// Μόνο αν δεν υπάρχει ίντερνετ δίνει την τελευταία αποθηκευμένη έκδοση.
const CACHE = 'farmakeia-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // χάρτης, βιβλιοθήκες: όπως πάντα
  const key = url.origin + url.pathname; // χωρίς το ?t=… για να μη γεμίζει η μνήμη
  e.respondWith(
    fetch(req)
      .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); } return res; })
      .catch(() => caches.match(key).then((m) => m || Response.error()))
  );
});
