const CACHE_NAME = 'hyperzhub-pwa-v2';
const APP_SHELL = ['./', './index.html'];


function withCrossOriginIsolation(response) {
  if (!response) return response;
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
  headers.delete('Content-Length');
  headers.delete('Content-Encoding');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: headers
  });
}

function cachedShell(request) {
  return caches.match(request)
    .then(match => match || caches.match('./index.html'))
    .then(match => match || caches.match('./'))
    .then(match => withCrossOriginIsolation(match));
}

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).catch(() => {}));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
        return withCrossOriginIsolation(response);
      }).catch(() => cachedShell(request))
    );
    return;
  }

  let requestUrl = null;
  try { requestUrl = new URL(request.url); } catch (err) { return; }
  if (requestUrl.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then(match => match || fetch(request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    }).catch(() => match))
  );
});
