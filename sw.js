const VERSION = 'arbeitszeit-v18';
const SHELL = ['./lido.css', './lido.js', './manifest.webmanifest', './fonts/figtree.woff2', './fonts/gabarito.woff2', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];
const ROOT = new URL('./', location).pathname;

const lade = async u => {
  const r = await fetch(u + '?' + VERSION, { cache: 'reload' });
  if (!r.ok) throw Error(u);
  return r;
};

self.addEventListener('install', e => e.waitUntil((async () => {
  const seite = await lade('./');
  if (!(await seite.clone().text()).includes(`<meta name="fassung" content="${VERSION}">`)) throw Error('Die Seite gehört zu einer anderen Fassung');
  const rest = await Promise.all(SHELL.map(u => lade(u)));
  const c = await caches.open(VERSION);
  await Promise.all([c.put('./', seite), ...SHELL.map((u, i) => c.put(u, rest[i]))]);
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('arbeitszeit-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const app = req.mode === 'navigate' && (url.pathname === ROOT || url.pathname === ROOT + 'index.html');
  e.respondWith(caches.open(VERSION)
    .then(c => c.match(app ? './' : req, { ignoreSearch: true }))
    .then(r => r || fetch(req)));
});
