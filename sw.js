// Service worker: guarda os arquivos do app para abrir sem internet.
// Se mudar algum arquivo, aumente a VERSAO (ex.: v2) para o celular baixar de novo.
const VERSAO = "financas-v28";
const ARQUIVOS = ["./", "index.html", "estilo.css", "app.js", "icones.js", "nuvem.js", "manifest.json", "icone.svg", "icone-192.png", "icone-512.png", "icone-180.png"];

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

// Tenta a internet primeiro; sem internet, usa a cópia guardada.
// Só mexe nos arquivos do próprio app e nas bibliotecas do Firebase (gstatic).
// A conversa com o banco (googleapis) passa direto, sem guardar nada.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  const doApp = url.origin === self.location.origin;
  const biblioteca = url.hostname === "www.gstatic.com";
  if (e.request.method !== "GET" || (!doApp && !biblioteca)) return;

  e.respondWith(
    fetch(e.request, doApp ? { cache: "no-cache" } : {}) // app: sempre confere se há versão nova
      .then((r) => {
        if (r.ok) {
          const copia = r.clone();
          caches.open(VERSAO).then((c) => c.put(e.request, copia));
        }
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
