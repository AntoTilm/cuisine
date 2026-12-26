// Lecture sans réseau : les pages principales et celles déjà ouvertes restent disponibles.
// Le réseau passe toujours en premier pour les pages, donc une recette corrigée s'affiche tout de suite.
const CACHE = 'carnet-v1';
const RACINE = new URL('./', self.location).href;
const PAGES = ['', 'accompagnements/', 'menu/', 'recevoir/', 'liste-de-courses/'].map((p) => RACINE + p);

const sansRequete = (url) => {
  const u = new URL(url);
  u.search = '';
  u.hash = '';
  return u.href;
};

/** Met en réserve une page et les fichiers dont elle a besoin (styles, scripts, polices). */
async function garder(url, vus = new Set()) {
  if (vus.has(url)) return;
  vus.add(url);
  const cache = await caches.open(CACHE);
  const fige = url.includes('/_astro/'); // nom unique par version : jamais périmé
  let rep = fige ? await cache.match(url) : null;
  if (!rep) {
    rep = await fetch(url);
    if (!rep.ok) return;
    await cache.put(url, rep.clone());
  }
  if (/\.(woff2?|png|svg)$/.test(url)) return;
  const texte = await rep.text();
  const liens = [
    ...[...texte.matchAll(/_astro\/[\w.\-@]+\.(?:js|css|woff2)/g)].map((m) => RACINE + m[0]),
    ...(fige ? [...texte.matchAll(/["']\.\/([\w.\-@]+\.js)["']/g)].map((m) => `${RACINE}_astro/${m[1]}`) : []),
  ];
  await Promise.all(liens.map((l) => garder(l, vus).catch(() => {})));
}

self.addEventListener('install', (ev) => {
  self.skipWaiting();
  ev.waitUntil(Promise.all(PAGES.map((p) => garder(p).catch(() => {}))));
});
self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c.startsWith('carnet-') && c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});
// La page ouverte au moment de l'installation demande à être gardée elle aussi.
self.addEventListener('message', (ev) => {
  if (ev.data?.garder?.startsWith(RACINE)) ev.waitUntil(garder(sansRequete(ev.data.garder)).catch(() => {}));
});

const ABSENTE = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pas de réseau</title>
<body style="font:18px Georgia,serif;background:#f3ebdc;color:#2b211c;padding:32px"><h1>Pas de réseau</h1>
<p>Cette page n’a pas encore été ouverte sur cet appareil. Les recettes déjà lues restent disponibles.</p>
<p><a href="${RACINE}" style="color:#7a1f2e">Retour au carnet</a></p>`;

self.addEventListener('fetch', (ev) => {
  const { request } = ev;
  if (request.method !== 'GET' || !request.url.startsWith(RACINE) || request.url.includes('/telecharger/')) return;
  const cle = sansRequete(request.url);
  ev.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (cle.includes('/_astro/')) {
        const garde = await cache.match(cle);
        if (garde) return garde;
      }
      try {
        const rep = await fetch(request);
        if (rep.ok && !rep.redirected) ev.waitUntil(cache.put(cle, rep.clone()));
        return rep;
      } catch (err) {
        const garde = await cache.match(cle);
        if (garde) return garde;
        if (request.mode === 'navigate') return new Response(ABSENTE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        throw err;
      }
    })(),
  );
});
