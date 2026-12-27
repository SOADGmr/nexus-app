/* App da Nexus — service worker
   Cache-first do shell (index, manifest, ícones) com atualização em segundo plano.
   Nunca cacheia respostas da API (dados da planilha): elas vão direto à rede
   e o app guarda dados/fila no localStorage. */
var CACHE = 'nexus-shell-v1';
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  var url = new URL(req.url);
  // API (Apps Script) e qualquer POST: rede direto, nunca cache de dados.
  if (req.method !== 'GET' || url.hostname.indexOf('script.google.com') > -1 ||
      url.hostname.indexOf('script.googleusercontent.com') > -1) {
    return;
  }
  // Só o shell do próprio site entra no cache.
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      var rede = fetch(req).then(function (resp) {
        if (resp && resp.ok) {
          var copia = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copia); });
        }
        return resp;
      }).catch(function () { return cached; });
      // Cache-first: abre offline na hora; a rede atualiza em segundo plano.
      return cached || rede;
    })
  );
});
