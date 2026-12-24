/* Service worker школьного дневника.
 * Оболочка приложения — cache-first, data.json — network-first с офлайн-копией.
 * При изменении файлов оболочки увеличьте VERSION.
 */
'use strict';

const VERSION = 'v1.5.3';
const CACHE_NAME = `school-diary-${VERSION}`;
const SCOPE = self.registration.scope;

const SHELL_FETCH_TIMEOUT_MS = 5000;
const NAVIGATION_TIMEOUT_MS = 4000;
const DATA_FETCH_TIMEOUT_MS = 2500;

const url = (path) => new URL(path, SCOPE).href;

const INDEX_URL = url('./index.html');
const START_URL = url('./');
const DATA_URL = url('./data.json');
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icons/icon.svg',
  './icons/favicon-32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
].map(url);

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // cache: 'reload' — чтобы новая версия оболочки не набралась из HTTP-кеша браузера.
      // data.json сюда не входит: его обновление не должно задерживать установку SW.
      const results = await Promise.allSettled(
        APP_SHELL.map(async (assetUrl) => {
          const response = await fetchWithTimeout(
            new Request(assetUrl, { cache: 'reload' }),
            SHELL_FETCH_TIMEOUT_MS
          );
          if (!response || !response.ok) {
            throw new Error(`Не удалось загрузить ${assetUrl}: HTTP ${response ? response.status : 'error'}`);
          }
          await cache.put(assetUrl, response);
        })
      );
      const failed = results.filter((result) => result.status === 'rejected');
      if (failed.length) console.warn('Часть файлов оболочки не закэширована:', failed);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('school-diary-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;

  try {
    const response = await fetchWithTimeout(request, SHELL_FETCH_TIMEOUT_MS);
    if (response && response.ok && response.type === 'basic') {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

async function fetchWithTimeout(request, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function cacheFirstNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = (await cache.match(INDEX_URL)) || (await cache.match(START_URL));
  if (cached) return cached;
  try {
    const response = await fetchWithTimeout(request, NAVIGATION_TIMEOUT_MS);
    if (response && response.ok) {
      await cache.put(INDEX_URL, response.clone()).catch(() => {});
      return response;
    }
    throw new Error(`HTTP ${response ? response.status : 'error'}`);
  } catch (error) {
    return new Response('<!doctype html><meta charset="utf-8"><title>Нет сети</title><p>Дневник ещё не сохранён для офлайн-работы. Откройте его один раз с интернетом.</p>', {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
  }
}

async function networkFirstData(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetchWithTimeout(request, DATA_FETCH_TIMEOUT_MS);
    if (!response || !response.ok) {
      throw new Error(`HTTP ${response ? response.status : 'error'}`);
    }
    // Копию храним под каноническим URL без ?ts=..., чтобы офлайн-поиск всегда её находил.
    await cache.put(DATA_URL, response.clone()).catch(() => {});
    return response;
  } catch (error) {
    const cached = (await cache.match(DATA_URL)) || (await cache.match(request, { ignoreSearch: true }));
    if (cached) {
      // Помечаем ответ, чтобы страница показала статус «Офлайн · данные от …».
      const headers = new Headers(cached.headers);
      headers.set('X-School-Diary-Cache', 'fallback');
      return new Response(await cached.blob(), {
        status: cached.status,
        statusText: cached.statusText,
        headers
      });
    }
    return new Response(JSON.stringify({ error: 'data.json недоступен без сети' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(cacheFirstNavigation(request));
    return;
  }

  if (requestUrl.origin === new URL(DATA_URL).origin && requestUrl.pathname === new URL(DATA_URL).pathname) {
    event.respondWith(networkFirstData(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
