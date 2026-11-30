// Service worker: guarda os arquivos do app para abrir sem internet.
// Se mudar algum arquivo, aumente a VERSAO (ex.: v2) para o celular baixar de novo.
const VERSAO = "financas-v10";
const ARQUIVOS = ["./", "index.html", "estilo.css", "app.js", "icones.js", "manifest.json", "icone.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)));
  self.skipWaiting();
});

// Apaga caches de versões antigas
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((chaves) => Promise.all(chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// Tenta a internet primeiro; sem internet, usa a cópia guardada
self.addEventListener("fetch", (e) => {
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }) // sempre confere se há versão nova
      .then((r) => {
        const copia = r.clone();
        caches.open(VERSAO).then((c) => c.put(e.request, copia));
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
