/* 죽동 52 건물관리 - 서비스 워커 (Network-First + 오프라인 캐시)
 *
 * 원칙
 *  - 같은 사이트의 문서·스크립트·아이콘·Three.js 로컬 번들은 항상 네트워크에서 최신을 먼저 받고,
 *    오프라인일 때만 캐시로 폴백한다. (모든 자원이 로컬이라 외부 CDN 의존 없음)
 *  - 새 버전은 install 에서 skipWaiting(), activate 에서 이전 캐시 삭제 + clients.claim() 으로 즉시 자리를 잡는다.
 *  - 호실 데이터는 서비스 워커가 아니라 브라우저 localStorage 에만 있다 (캐시·전송 없음).
 */
'use strict';

var VERSION = 'v1.0.4';
var CACHE_NAME = 'jukdong52-' + VERSION;
var OFFLINE_FALLBACK = './index.html';

var PRECACHE = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './js/app.js',
  './js/building3d.js',
  './vendor/three.min.js',
  './vendor/OrbitControls.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(PRECACHE.map(function (u) {
          return new Request(u, { cache: 'reload' });
        }));
      })
      .catch(function () { /* 일부 파일을 못 받아도 설치는 계속 */ })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          if (k !== CACHE_NAME) return caches.delete(k);
          return null;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function putInCache(request, response) {
  if (!response || response.status !== 200 || response.type === 'opaque') return;
  var copy = response.clone();
  caches.open(CACHE_NAME).then(function (cache) {
    cache.put(request, copy).catch(function () {});
  }).catch(function () {});
}

function matchesCached(request) {
  return caches.match(request, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return caches.match(new Request(request.url.split('?')[0]), { ignoreSearch: true });
  });
}

/* 네트워크 우선 · 실패하면 캐시 */
function networkFirst(request, fallbackUrl) {
  return fetch(request)
    .then(function (response) {
      if (response && response.ok) putInCache(request, response);
      return response;
    })
    .catch(function () {
      return matchesCached(request).then(function (hit) {
        if (hit) return hit;
        if (fallbackUrl) return caches.match(fallbackUrl, { ignoreSearch: true });
        return new Response('오프라인 상태이며 저장된 사본이 없습니다.', {
          status: 503,
          statusText: 'Offline',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      });
    });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;   /* 외부 도메인은 손대지 않음 */

  var isDocument = request.mode === 'navigate' || request.destination === 'document';
  if (isDocument) {
    event.respondWith(networkFirst(request, OFFLINE_FALLBACK));
    return;
  }
  event.respondWith(networkFirst(request));
});

self.addEventListener('message', function (event) {
  if (event.data === 'skip-waiting' || (event.data && event.data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});
