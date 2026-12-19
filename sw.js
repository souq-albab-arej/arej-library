/* عامل خدمة خفيف لمكتبة إلكترونية:
   يخزّن هيكل الموقع فقط (الصفحة والمانيفست والأيقونات)،
   ولا يخزّن ملفات PDF ولا ردود API.
   الصفحة: الشبكة أولاً حتى تصل التحديثات دائماً، والمخزّن احتياط عند انقطاع الاتصال. */
"use strict";

var CACHE = "arej-library-shell-v1";
var SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* لا نتدخل في الطلبات الخارجية (API المكتبة وغيره) */
  if (url.origin !== self.location.origin) return;

  /* لا نخزّن ملفات PDF أبداً */
  if (/\.pdf($|\?)/i.test(url.pathname)) return;

  var isPage = req.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("/index.html");

  if (isPage) {
    /* الشبكة أولاً: التحديثات تصل فوراً، والمخزّن عند غياب الاتصال */
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put("./index.html", copy);
          });
        }
        return res;
      }).catch(function () {
        return caches.match("./index.html").then(function (cached) {
          return cached || caches.match("./");
        });
      })
    );
    return;
  }

  /* بقية هيكل الموقع (مانيفست وأيقونات): المخزّن أولاً ثم الشبكة */
  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});
