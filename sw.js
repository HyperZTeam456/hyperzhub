const CACHE_NAME = 'hyperzhub-pwa-v7';
const APP_SHELL = ['./', './index.html'];

function cachedShell(request) {
  return caches.match(request)
    .then(match => match || caches.match('./index.html'))
    .then(match => match || caches.match('./'));
}

function isShellUrl(raw) {
  try {
    const u = new URL(raw, self.location.href);
    return u.origin === self.location.origin && (u.pathname === '/' || u.pathname === '/index.html');
  } catch (err) {
    return false;
  }
}

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).catch(() => {}));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then(clients => Promise.all(clients.map(client => {
        try { return client.navigate(client.url).catch(() => null); } catch (err) { return null; }
      })))
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (isShellUrl(request.url) && response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy)).catch(() => {});
        }
        return response;
      }).catch(() => cachedShell(request))
    );
    return;
  }

  let requestUrl = null;
  try { requestUrl = new URL(request.url); } catch (err) { return; }
  if (requestUrl.origin !== self.location.origin) return;
  if (requestUrl.pathname === '/sw.js') return;

  event.respondWith(
    caches.match(request).then(match => match || fetch(request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
      }
      return response;
    }).catch(() => match))
  );
});
