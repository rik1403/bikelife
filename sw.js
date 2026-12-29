// Bewaart het hele spel op het apparaat, zodat het ook zonder internet start.
// Elk bestand staat onder een kenmerk van zijn inhoud in de voorraad: bij een nieuwe versie komt alleen binnen wat veranderd is,
// en de oude versie blijft heel tot je overstapt.
// Gemaakt door tools/app/maak.mjs; niet met de hand aanpassen.
const FILES = {
 "app.webmanifest": "69a2aed341",
 "assets/icoon-180.png": "66aa7a9faa",
 "assets/icoon-192.png": "4b8636f3db",
 "assets/icoon-512.png": "5b19a97037",
 "assets/icoon-masker-512.png": "8d6950161d",
 "assets/menu.mp3": "88f44ae4d0",
 "assets/menu.webp": "4807803a14",
 "assets/texturen.webp": "0b4dac7659",
 "buildings.json": "684df7019a",
 "css/hud.css": "4f6eab6648",
 "css/opties.css": "b029b6f62d",
 "css/schermen.css": "967a386818",
 "index.html": "23c8cd1cf8",
 "js/audio/worker.js": "2180555944",
 "js/main.js": "592dcc8d8e",
 "map.json": "1e0ddfe964",
 "vendor/letters/barlow-condensed-latin-500-normal.woff2": "e8cdddcef5",
 "vendor/letters/barlow-condensed-latin-600-normal.woff2": "1db1bfc7c7",
 "vendor/letters/barlow-condensed-latin-700-normal.woff2": "7b0a1a6437",
 "vendor/letters/barlow-condensed-latin-800-italic.woff2": "2a3e8ed1cd",
 "vendor/letters/barlow-latin-400-normal.woff2": "ecda3decec",
 "vendor/letters/barlow-latin-500-normal.woff2": "2bb52fb4fc",
 "vendor/letters/barlow-latin-600-normal.woff2": "87bea23eaa",
 "vendor/letters/letters.css": "094a34aa30"
}; // pad: kenmerk

const STORE = 'bikelife-obl',
  HOME = new URL('./', self.location),
  key = path => new URL(path, HOME).href + '?v=' + FILES[path];

self.addEventListener('install', e => e.waitUntil(fill()));
self.addEventListener('activate', e => e.waitUntil(tidy()));
self.addEventListener('message', e => e.data === 'nu' && self.skipWaiting());

async function fill() {
  const store = await caches.open(STORE),
    todo = [];
  for (const path in FILES) if (!(await store.match(key(path)))) todo.push(path);
  const work = async () => {
    for (let path; (path = todo.pop()); ) await store.put(key(path), await load(path));
  };
  await Promise.all([0, 1, 2, 3, 4, 5].map(work));
}
// Haalt een bestand op en kijkt of het echt de bedoelde versie is. Vlak na een nieuwe versie kan een tussenopslag nog het oude
// bestand geven; dan slaat de app deze keer over en probeert het later opnieuw, zodat oud en nieuw nooit door elkaar lopen.
async function load(path) {
  for (const extra of ['', '?v=' + FILES[path]]) {
    const r = await fetch(new URL(path + extra, HOME), { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    const data = await r.arrayBuffer(),
      hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), b => b.toString(16).padStart(2, '0')).join('');
    if (hash.startsWith(FILES[path])) return new Response(data, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } });
  }
  throw new Error(path + ' is nog niet de nieuwe versie');
}
async function tidy() {
  const store = await caches.open(STORE),
    keep = new Set(Object.keys(FILES).map(key));
  for (const r of await store.keys()) if (!keep.has(r.url)) await store.delete(r);
  await self.clients.claim();
}

self.addEventListener('fetch', e => {
  const { request } = e,
    url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== HOME.origin || !url.pathname.startsWith(HOME.pathname)) return;
  const path = decodeURIComponent(url.pathname.slice(HOME.pathname.length)) || 'index.html';
  if (path in FILES) e.respondWith(answer(request, path));
});
async function answer(request, path) {
  const r = await (await caches.open(STORE)).match(key(path));
  if (!r) return fetch(request);
  // Safari vraagt geluid in stukken op en speelt niets af als het dan toch alles krijgt
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!range) return r;
  const all = await r.blob(),
    from = +range[1],
    to = Math.min(range[2] ? +range[2] : all.size - 1, all.size - 1);
  return new Response(all.slice(from, to + 1), {
    status: 206,
    headers: { 'Content-Type': r.headers.get('Content-Type') || '', 'Content-Range': `bytes ${from}-${to}/${all.size}`, 'Content-Length': to - from + 1, 'Accept-Ranges': 'bytes' },
  });
}
