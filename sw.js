/* Mes livres lus — service worker.
   Met la page, le manifeste et les icônes en cache pour un démarrage
   rapide, et sert la copie en cache si le réseau est absent.
   Les recherches de livres (Google Books, Open Library, couvertures)
   passent toujours par le réseau : jamais de résultat périmé. */
"use strict";

var CACHE = "mes-livres-lus-github-v3";
var PRECACHE = ["./","./index.html","./manifest.json","./icon.svg"];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        PRECACHE.map(function (url) {
          return cache.add(url).catch(function () { /* un fichier absent ne bloque pas l'installation */ });
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; /* API livres, couvertures, polices : réseau direct */

  if (req.mode === "navigate") {
    /* Page : réseau d'abord (toujours la dernière version), cache en secours hors-ligne. */
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("../", copy); });
        return res;
      }).catch(function () {
        return caches.match("../").then(function (cached) {
          return cached || caches.match(req);
        });
      })
    );
    return;
  }

  /* Fichiers de l'application (icônes, manifeste) : cache d'abord, rafraîchi en arrière-plan. */
  event.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
