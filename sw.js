// Só serve a página "sem internet". Não guarda o site nem o painel em cache.
const CACHE = 'offline-v4';
const ARQUIVOS = ['/offline.html', '/assets/css/erro.css', '/assets/js/emergencia.js', '/assets/fonts/inter.woff2', '/assets/fonts/bricolage.woff2',
    '/imagens/chaveiro-e-carimbos-em-santo-andre-logo-header-2x.webp', '/imagens/chaveiro-e-carimbos-em-santo-andre-logo-media.webp'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS))); self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
    const caminho = new URL(e.request.url).pathname;
    if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')));
    else if (ARQUIVOS.includes(caminho)) e.respondWith(fetch(e.request).catch(() => caches.match(caminho)));
});
