// =====================================================
//  NUVEM — login e sincronização entre celulares (Firebase)
//
//  Como funciona:
//  - Cada pessoa entra com o próprio e-mail e senha.
//  - As finanças ficam numa "casa". Quem cria a casa recebe um
//    código; a outra pessoa digita o código para entrar na mesma casa.
//  - Os dados continuam salvos no celular também (funciona offline)
//    e são enviados/recebidos quando há internet.
//
//  Estrutura no banco (Firestore):
//    usuarios/{uid}              → { casa }
//    convites/{codigo}           → { casa, dono }
//    casas/{casa}                → { dono, membros: [uid...], codigo }
//    casas/{casa}/lancamentos/{id}
//    casas/{casa}/metas/{id}
//    casas/{casa}/dados/compartilhado → { categorias, fixas, orcamento }
// =====================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, updateDoc, collection, onSnapshot, writeBatch, arrayUnion
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Configuração do projeto no Firebase (não é senha: é o "endereço" do banco)
const firebaseConfig = {
  apiKey: "AIzaSyC2LiSd3icxVnh4iWPr7X-n2joywFoGoIA",
  authDomain: "financas-d7b0d.firebaseapp.com",
  projectId: "financas-d7b0d",
  storageBucket: "financas-d7b0d.firebasestorage.app",
  messagingSenderId: "458400070236",
  appId: "1:458400070236:web:7faf8b5e0fe9901266c499"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// Cache local do banco: permite usar sem internet e sincronizar depois
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

const $ = (id) => document.getElementById(id);
const CHAVE_SYNC = "financas-sincronizado"; // o que já está igual na nuvem

let usuario = null;     // usuário logado
let casaId = null;      // casa atual
let ouvintes = [];      // escutas do banco (para desligar ao sair)
let pronto = false;     // só envia depois de ligar a casa

// ----- O que já foi sincronizado (para mandar só as diferenças) -----
function lerSync() {
  try { return JSON.parse(localStorage.getItem(CHAVE_SYNC)) || { casa: null, lanc: {}, metas: {}, comp: "" }; }
  catch { return { casa: null, lanc: {}, metas: {}, comp: "" }; }
}
function gravarSync(s) { localStorage.setItem(CHAVE_SYNC, JSON.stringify(s)); }
// O Firestore não aceita "undefined": limpa o objeto
const limpo = (o) => JSON.parse(JSON.stringify(o));

// =====================================================
//  ENVIAR (chamado pelo app.js sempre que algo é salvo)
// =====================================================
let agendado = null;
function enviar() {
  if (!pronto) return;
  clearTimeout(agendado);
  agendado = setTimeout(enviarAgora, 300); // junta várias mudanças seguidas
}
async function enviarAgora() {
  if (!pronto || !casaId) return;
  const estado = obterEstado();
  const sync = lerSync();
  const ops = []; // [tipo, caminho, dados]

  // Lançamentos e metas: novos/alterados e apagados
  [["lanc", "lancamentos", estado.lancamentos], ["metas", "metas", estado.metas]].forEach(([chave, colecao, lista]) => {
    const atuais = {};
    lista.forEach((item) => {
      const id = String(item.id);
      const json = JSON.stringify(item);
      atuais[id] = json;
      if (sync[chave][id] !== json) ops.push(["set", `casas/${casaId}/${colecao}/${id}`, limpo(item)]);
    });
    Object.keys(sync[chave]).forEach((id) => {
      if (!(id in atuais)) ops.push(["del", `casas/${casaId}/${colecao}/${id}`]);
    });
    sync[chave] = atuais;
  });

  // Configurações compartilhadas
  const comp = JSON.stringify(estado.comp);
  if (sync.comp !== comp) ops.push(["set", `casas/${casaId}/dados/compartilhado`, limpo(estado.comp)]);
  sync.comp = comp;

  if (!ops.length) return;
  // O banco aceita até 500 operações por vez
  for (let i = 0; i < ops.length; i += 450) {
    const lote = writeBatch(db);
    ops.slice(i, i + 450).forEach(([tipo, caminho, dados]) => {
      if (tipo === "set") lote.set(doc(db, caminho), dados);
      else lote.delete(doc(db, caminho));
    });
    lote.commit().catch((e) => console.warn("Falha ao enviar (tenta de novo depois):", e.code));
  }
  sync.casa = casaId;
  gravarSync(sync);
  mostrarStatus();
}

// =====================================================
//  RECEBER (escuta o banco e atualiza a tela)
// =====================================================
function escutarCasa() {
  pararEscuta();
  const sync = lerSync();
  let recebidos = { lanc: null, metas: null, comp: null };

  const aplicar = () => {
    // Espera as três partes chegarem na primeira vez
    if (recebidos.lanc === null || recebidos.metas === null || recebidos.comp === null) return;
    const s = lerSync();
    s.casa = casaId;
    s.lanc = Object.fromEntries(recebidos.lanc.map((l) => [String(l.id), JSON.stringify(l)]));
    s.metas = Object.fromEntries(recebidos.metas.map((m) => [String(m.id), JSON.stringify(m)]));
    if (recebidos.comp !== false) s.comp = JSON.stringify(recebidos.comp);
    gravarSync(s);
    aplicarDaNuvem({
      lancamentos: recebidos.lanc,
      metas: recebidos.metas,
      comp: recebidos.comp || null
    });
    mostrarStatus();
  };

  ouvintes.push(onSnapshot(collection(db, `casas/${casaId}/lancamentos`), (snap) => {
    recebidos.lanc = snap.docs.map((d) => d.data()).sort((a, b) => a.id - b.id);
    aplicar();
  }, erroEscuta));
  ouvintes.push(onSnapshot(collection(db, `casas/${casaId}/metas`), (snap) => {
    recebidos.metas = snap.docs.map((d) => d.data()).sort((a, b) => a.id - b.id);
    aplicar();
  }, erroEscuta));
  ouvintes.push(onSnapshot(doc(db, `casas/${casaId}/dados/compartilhado`), (snap) => {
    recebidos.comp = snap.exists() ? snap.data() : false;
    aplicar();
  }, erroEscuta));
}
function pararEscuta() { ouvintes.forEach((parar) => parar()); ouvintes = []; }
function erroEscuta(e) {
  console.warn("Erro ao receber da nuvem:", e.code);
  if (e.code === "permission-denied") $("contaSync").textContent = "Sem permissão no banco. Confira as regras do Firestore.";
}

// Liga a casa: primeiro manda o que mudou offline, depois escuta
async function ligarCasa(id) {
  casaId = id;
  const sync = lerSync();
  // Se o celular estava ligado a OUTRA casa, começa do zero
  if (sync.casa && sync.casa !== id) gravarSync({ casa: id, lanc: {}, metas: {}, comp: "" });
  pronto = true;
  await enviarAgora();
  escutarCasa();
  $("telaLogin").hidden = true;
  mostrarConta();
}

// =====================================================
//  LOGIN
// =====================================================
const MENSAGENS = {
  "auth/invalid-email": "E-mail inválido.",
  "auth/missing-password": "Digite a senha.",
  "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
  "auth/email-already-in-use": "Esse e-mail já tem conta. Toque em Entrar.",
  "auth/invalid-credential": "E-mail ou senha errados.",
  "auth/wrong-password": "E-mail ou senha errados.",
  "auth/user-not-found": "Não existe conta com esse e-mail. Toque em Criar conta.",
  "auth/too-many-requests": "Muitas tentativas. Espere um pouco e tente de novo.",
  "auth/network-request-failed": "Sem internet. Conecte e tente de novo.",
  "permission-denied": "Sem permissão no banco. Confira as regras do Firestore."
};
function erro(e) {
  $("loginErro").textContent = MENSAGENS[e.code] || MENSAGENS[e] || ("Erro: " + (e.code || e.message || e));
}
function carregando(sim) {
  document.querySelectorAll("#telaLogin button").forEach((b) => (b.disabled = sim));
  $("telaLogin").classList.toggle("carregando", sim);
}

$("formLogin").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginErro").textContent = "";
  carregando(true);
  try { await signInWithEmailAndPassword(auth, $("loginEmail").value.trim(), $("loginSenha").value); }
  catch (x) { erro(x); }
  carregando(false);
});
$("botaoCriarConta").addEventListener("click", async () => {
  $("loginErro").textContent = "";
  if (!$("formLogin").reportValidity()) return;
  carregando(true);
  try { await createUserWithEmailAndPassword(auth, $("loginEmail").value.trim(), $("loginSenha").value); }
  catch (x) { erro(x); }
  carregando(false);
});
$("botaoEsqueci").addEventListener("click", async () => {
  const email = $("loginEmail").value.trim();
  if (!email) return ($("loginErro").textContent = "Digite seu e-mail acima e toque de novo em Esqueci a senha.");
  try {
    await sendPasswordResetEmail(auth, email);
    $("loginErro").textContent = "Enviamos um e-mail para trocar a senha (veja também o spam).";
  } catch (x) { erro(x); }
});

// =====================================================
//  CASA: criar ou entrar com código
// =====================================================
function gerarCodigo() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O e 1/I para não confundir
  let c = "";
  const aleatorio = crypto.getRandomValues(new Uint32Array(6));
  for (const n of aleatorio) c += letras[n % letras.length];
  return c;
}

$("botaoCriarCasa").addEventListener("click", async () => {
  $("loginErro").textContent = "";
  carregando(true);
  try {
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
    const codigo = gerarCodigo();
    await setDoc(doc(db, "casas", id), { dono: usuario.uid, membros: [usuario.uid], codigo });
    await setDoc(doc(db, "convites", codigo), { casa: id, dono: usuario.uid });
    await setDoc(doc(db, "usuarios", usuario.uid), { casa: id });
    // Os dados que já estão neste celular sobem para a casa nova
    gravarSync({ casa: id, lanc: {}, metas: {}, comp: "" });
    await ligarCasa(id);
    aviso("Casa criada! Seus dados foram para a nuvem.", "check");
  } catch (x) { erro(x); }
  carregando(false);
});

$("formEntrarCasa").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginErro").textContent = "";
  const codigo = $("codigoCasa").value.trim().toUpperCase();
  carregando(true);
  try {
    const convite = await getDoc(doc(db, "convites", codigo));
    if (!convite.exists()) { carregando(false); return ($("loginErro").textContent = "Código não encontrado. Confira as letras."); }
    const id = convite.data().casa;
    await updateDoc(doc(db, "casas", id), { membros: arrayUnion(usuario.uid) });
    await setDoc(doc(db, "usuarios", usuario.uid), { casa: id });

    // Dados que já estavam neste celular: juntar com a casa ou descartar?
    const temDados = obterEstado().lancamentos.length > 0;
    let juntar = false;
    if (temDados) {
      $("telaLogin").hidden = true;
      juntar = await confirmar("Este celular já tem lançamentos.\nJuntar com os dados da casa?\n(Cancelar = usar só os dados da casa)", "Juntar");
    }
    if (!juntar) limparDadosLocais();
    gravarSync({ casa: id, lanc: {}, metas: {}, comp: juntar ? "" : JSON.stringify(obterEstado().comp) });
    await ligarCasa(id);
    aviso("Você entrou na casa!", "check");
  } catch (x) { erro(x); }
  carregando(false);
});

$("botaoSairLogin").addEventListener("click", () => signOut(auth));

// =====================================================
//  AJUSTES: conta, código, sair
// =====================================================
async function mostrarConta() {
  $("contaEmail").textContent = usuario ? usuario.email : "—";
  if (!casaId) return;
  try {
    const casa = await getDoc(doc(db, "casas", casaId));
    if (casa.exists()) {
      $("contaCodigo").textContent = casa.data().codigo;
      const n = casa.data().membros.length;
      $("contaMembros").textContent = n > 1 ? `Hoje ${n} pessoas usam esta casa.` : "Por enquanto só você usa esta casa.";
    }
  } catch { /* sem internet: mostra depois */ }
}
function mostrarStatus() {
  $("contaSync").textContent = navigator.onLine ? "Sincronizado com a nuvem." : "Sem internet: as mudanças serão enviadas quando conectar.";
}
window.addEventListener("online", () => { mostrarStatus(); enviar(); });
window.addEventListener("offline", mostrarStatus);

$("compartilharCodigo").addEventListener("click", async () => {
  const codigo = $("contaCodigo").textContent;
  const texto = `Entre na minha casa no app Minhas Finanças: ${location.origin + location.pathname}\nCódigo: ${codigo}`;
  if (navigator.share) { try { await navigator.share({ text: texto }); } catch { /* cancelou */ } }
  else { await navigator.clipboard.writeText(texto); aviso("Código copiado!", "check"); }
});

$("sairConta").addEventListener("click", async () => {
  if (!await confirmar("Sair da conta?\nOs dados saem deste celular, mas continuam salvos na nuvem.", "Sair", true)) return;
  await enviarAgora();
  pronto = false;
  pararEscuta();
  casaId = null;
  localStorage.removeItem(CHAVE_SYNC);
  limparDadosLocais();
  await signOut(auth);
});

// =====================================================
//  QUANDO O LOGIN MUDA
// =====================================================
onAuthStateChanged(auth, async (u) => {
  usuario = u;
  $("loginErro").textContent = "";
  if (!u) {
    // Ninguém logado: mostra a tela de login
    pronto = false; pararEscuta(); casaId = null;
    $("formLogin").hidden = false;
    $("passoCasa").hidden = true;
    $("telaLogin").hidden = false;
    return;
  }
  // Logado: procura a casa (funciona offline pelo cache, se já entrou antes)
  const sync = lerSync();
  try {
    const perfil = await getDoc(doc(db, "usuarios", u.uid));
    const casa = perfil.exists() ? perfil.data().casa : null;
    if (casa) return ligarCasa(casa);
  } catch (x) {
    // Sem internet e sem cache: usa a última casa conhecida deste celular
    if (sync.casa) return ligarCasa(sync.casa);
    erro(x);
  }
  // Ainda não tem casa: mostra o passo de criar/entrar
  $("formLogin").hidden = true;
  $("passoCasa").hidden = false;
  $("telaLogin").hidden = false;
});

// Deixa o app.js chamar o envio
window.nuvem = { enviar };
