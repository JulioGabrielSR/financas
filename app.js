// =====================================================
//  MINHAS FINANÇAS — lógica do app
//  Os dados ficam salvos no próprio celular (localStorage).
// =====================================================

// ----- CATEGORIAS INICIAIS -----
// Usadas só na primeira vez. Depois, edite as categorias em Ajustes, dentro do app.
// "i:nome" = ícone desenhado (lista em icones.js). Também aceita um emoji.
const CATEGORIAS_PADRAO = {
  saida: [
    { nome: "Alimentação", icone: "i:comida" },
    { nome: "Mercado",     icone: "i:carrinho" },
    { nome: "Transporte",  icone: "i:onibus" },
    { nome: "Casa",        icone: "i:casa" },
    { nome: "Contas",      icone: "i:raio" },
    { nome: "Saúde",       icone: "i:saude" },
    { nome: "Lazer",       icone: "i:controle" },
    { nome: "Compras",     icone: "i:sacola" },
    { nome: "Educação",    icone: "i:livro" },
    { nome: "Assinaturas", icone: "i:tv" },
    { nome: "Outros",      icone: "i:caixa" }
  ],
  entrada: [
    { nome: "Salário",     icone: "i:dinheiro" },
    { nome: "Freelance",   icone: "i:maleta" },
    { nome: "Canal/Lives", icone: "i:camera" },
    { nome: "Presente",    icone: "i:presente" },
    { nome: "Outros",      icone: "i:caixa" }
  ]
};

// Categoria especial usada quando você guarda/retira dinheiro de uma meta
const CAT_META = "Metas";
// Categoria antiga da aba Recebidos (mantida para lançamentos antigos)
const CAT_RECEB = "Recebimento";
// Categorias que aparecem na aba Recebidos ("i:nome" = ícone do arquivo icones.js)
const CATS_RECEB = [
  { nome: "Incentive", icone: "i:megafone" },
  { nome: "Cinefy",    icone: "i:filme" },
  { nome: "YouTube",   icone: "i:play" },
  { nome: "Twitch",    icone: "i:chat" },
  { nome: "Outros",    icone: "i:caixa" }
];

// Cores para gráficos e barras
const CORES = ["#ef4444", "#3b82f6", "#f59e0b", "#a855f7", "#14b8a6", "#ec4899", "#84cc16", "#f97316", "#06b6d4", "#6366f1", "#94a3b8"];

// Nomes usados para salvar no celular
const CHAVE = "financas-lancamentos";
const CHAVE_METAS = "financas-metas";
const CHAVE_CONFIG = "financas-config";

// ----- ESTADO -----
let lancamentos = carregar(CHAVE, []);     // { id, tipo, valor, descricao, categoria, data, grupo?, meta? }
let metas = carregar(CHAVE_METAS, []);     // { id, nome, alvo, guardado }
let config = Object.assign(
  { tema: "auto", oculto: false, pin: null, categorias: CATEGORIAS_PADRAO, fixas: [], orcamento: [] },
  carregar(CHAVE_CONFIG, {})
);
let mesVisto = new Date();   // mês mostrado na tela
mesVisto.setDate(1);
let editandoId = null;       // id do lançamento sendo editado (null = novo)

// Atalho para pegar elementos
const $ = (id) => document.getElementById(id);

// ----- SALVAR / CARREGAR -----
function carregar(chave, padrao) {
  try { return JSON.parse(localStorage.getItem(chave)) || padrao; }
  catch { return padrao; }
}
// Salva no celular e (se estiver logado) envia as mudanças para a nuvem
function salvar() {
  salvarLocal();
  if (window.nuvem) window.nuvem.enviar();
}
function salvarLocal() {
  localStorage.setItem(CHAVE, JSON.stringify(lancamentos));
  localStorage.setItem(CHAVE_METAS, JSON.stringify(metas));
  localStorage.setItem(CHAVE_CONFIG, JSON.stringify(config));
}

// ----- PONTE COM A NUVEM (usada pelo nuvem.js) -----
// Parte das configurações que é compartilhada com a casa
// (tema, cor, PIN e olho continuam só neste celular)
function obterEstado() {
  return {
    lancamentos, metas,
    comp: { categorias: config.categorias, fixas: config.fixas, orcamento: config.orcamento, cartoes: config.cartoes }
  };
}
// Recebe os dados que vieram da nuvem e redesenha a tela
function aplicarDaNuvem(dados) {
  if (dados.lancamentos) lancamentos = dados.lancamentos;
  if (dados.metas) metas = dados.metas;
  migrarGastos();
  if (dados.comp) {
    if (dados.comp.categorias && dados.comp.categorias.saida) config.categorias = dados.comp.categorias;
    if (Array.isArray(dados.comp.fixas)) config.fixas = dados.comp.fixas;
    if (Array.isArray(dados.comp.orcamento)) config.orcamento = dados.comp.orcamento;
    if (Array.isArray(dados.comp.cartoes)) config.cartoes = dados.comp.cartoes;
    migrarIcones();
    garantirCatReceb();
  }
  salvarLocal();
  desenharEditorCategorias();
  atualizar();
}
// Ao sair da conta: limpa os dados deste celular (eles continuam na nuvem)
function limparDadosLocais() {
  lancamentos = [];
  metas = [];
  config.categorias = JSON.parse(JSON.stringify(CATEGORIAS_PADRAO));
  config.fixas = [];
  config.orcamento = [];
  config.cartoes = JSON.parse(JSON.stringify(CARTOES_PADRAO));
  garantirCatReceb();
  salvarLocal();
  desenharEditorCategorias();
  atualizar();
}

// ----- FORMATAÇÃO -----
// Mostra dinheiro. Se o olho estiver fechado, esconde o valor.
function dinheiro(n) {
  if (config.oculto) return "R$ •••••";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
// Converte uma data em "AAAA-MM-DD"
function paraISO(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function hojeISO() { return paraISO(new Date()); }
// Chave do mês, ex.: "2026-11"
function chaveMes(d) { return paraISO(d).slice(0, 7); }
// Soma meses numa data "AAAA-MM-DD" (31/01 + 1 mês = 28/02)
function somarMeses(iso, n) {
  const [a, m, d] = iso.split("-").map(Number);
  const ultimoDia = new Date(a, m - 1 + n + 1, 0).getDate();
  return paraISO(new Date(a, m - 1 + n, Math.min(d, ultimoDia)));
}
// Converte "1.234,56" ou "12.5" em número
function lerValor(texto) {
  let t = String(texto || "").trim().replace(/\s|R\$/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ""); // "4.000" = quatro mil
  return parseFloat(t);
}
// Primeira letra maiúscula: "novembro de 2026" → "Novembro de 2026"
function maiuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
// Nome do mês, ex.: "outubro"
function nomeMes(d) { return d.toLocaleDateString("pt-BR", { month: "long" }); }
function iconeBruto(tipo, categoria) {
  if (categoria === CAT_META) return "i:porco";
  const c = (config.categorias[tipo] || []).find((c) => c.nome === categoria);
  return c ? c.icone : "i:caixa";
}
// Ícone colorido da categoria (HTML)
function iconeDe(tipo, categoria) {
  return desenharIcone(iconeBruto(tipo, categoria), corPorNome(categoria));
}
function desenharIcone(icone, cor) {
  if (String(icone).startsWith("i:")) return `<span class="ci" style="--c:${cor}">${svg(icone.slice(2))}</span>`;
  return `<span class="ci emoji">${seguro(icone)}</span>`;
}
// Para caixinhas de seleção (só aceitam texto): emoji ou nada
function iconeTexto(tipo, categoria) {
  const ic = iconeBruto(tipo, categoria);
  return String(ic).startsWith("i:") ? "" : ic + " ";
}
// Troca os emojis das categorias conhecidas pelos ícones desenhados
function migrarIcones() {
  ["saida", "entrada"].forEach((tipo) => config.categorias[tipo].forEach((c) => {
    if (!String(c.icone).startsWith("i:") && MAPA_CATEGORIAS[c.nome]) c.icone = "i:" + MAPA_CATEGORIAS[c.nome];
  }));
}
// Evita que textos digitados quebrem o HTML
function seguro(t) {
  return String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
// Soma o total gasto por categoria numa lista de lançamentos
// (dinheiro guardado em metas não conta como gasto)
function gastosPorCategoria(lista) {
  const r = {};
  lista.filter((l) => l.tipo === "saida" && l.categoria !== CAT_META).forEach((l) => (r[l.categoria] = (r[l.categoria] || 0) + l.valor));
  return r;
}

// =====================================================
//  TEMA CLARO / ESCURO
// =====================================================
const midiaEscura = window.matchMedia("(prefers-color-scheme: dark)");
function aplicarTema() {
  // Visual novo (dez/2026): passa todo mundo para o Neon escuro uma vez só
  if (config.visual !== 2) { config.visual = 2; config.cor = "neon"; config.tema = "escuro"; }
  const escuro = config.tema === "escuro" || (config.tema === "auto" && midiaEscura.matches);
  document.documentElement.dataset.tema = escuro ? "escuro" : "claro";
  document.querySelector('meta[name="theme-color"]').content = escuro ? "#0d0b1f" : "#f3f2fa";
  $("tema").value = config.tema;

  // Cor principal (degradê do cartão, botões e destaques)
  const cor = CORES_TEMA.find((c) => c.id === config.cor) || CORES_TEMA[0];
  const raiz = document.documentElement.style;
  raiz.setProperty("--grad1", cor.a);
  raiz.setProperty("--grad2", cor.b);
  raiz.setProperty("--destaque", cor.a);
  $("cores").innerHTML = CORES_TEMA.map((c) => `
    <button type="button" class="cor ${c === cor ? "ativo" : ""}" data-cor="${c.id}" aria-label="${c.nome}">
      <span style="background:linear-gradient(135deg, ${c.a}, ${c.b})">${c === cor ? svg("check") : ""}</span>
      <small>${c.nome}</small>
    </button>`).join("");
}
midiaEscura.addEventListener("change", aplicarTema);
$("tema").addEventListener("change", (e) => { config.tema = e.target.value; salvar(); aplicarTema(); });

// Opções de cor principal (a = início do degradê, b = fim). Pode adicionar mais.
const CORES_TEMA = [
  { id: "neon",    nome: "Neon",    a: "#6d3df2", b: "#9b5cff" },
  { id: "roxo",    nome: "Roxo",    a: "#6366f1", b: "#a855f7" },
  { id: "twitch",  nome: "Twitch",  a: "#7c3aed", b: "#9146ff" },
  { id: "azul",    nome: "Azul",    a: "#2563eb", b: "#06b6d4" },
  { id: "verde",   nome: "Verde",   a: "#059669", b: "#14b8a6" },
  { id: "rosa",    nome: "Rosa",    a: "#db2777", b: "#f472b6" },
  { id: "laranja", nome: "Laranja", a: "#ea580c", b: "#f59e0b" },
  { id: "vermelho",nome: "Vermelho",a: "#dc2626", b: "#f43f5e" },
  { id: "grafite", nome: "Grafite", a: "#334155", b: "#64748b" }
];
$("cores").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cor]");
  if (!b) return;
  config.cor = b.dataset.cor;
  salvar(); aplicarTema();
});

// =====================================================
//  DESENHAR A TELA
// =====================================================
function atualizar() {
  const mes = chaveMes(mesVisto);
  // Cria as contas fixas do mês na tela e do mês atual (se ainda não existem)
  if (gerarFixas(mes) | gerarFixas(chaveMes(new Date())) | sincronizarFaturas()) salvar();
  const doMes = lancamentos.filter((l) => l.data.startsWith(mes));

  // Nome do mês e olho
  $("mesAtual").textContent = maiuscula(mesVisto.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }));
  $("olho").innerHTML = svg(config.oculto ? "olhoFechado" : "olho");

  // Totais
  let entradas = 0, saidas = 0;
  // Quadro do topo: só os GASTOS da aba Gastos (incluindo compras no cartão).
  // Contas e faturas não entram aqui (elas ficam na aba Contas).
  doMes.forEach((l) => {
    if (l.tipo === "entrada" && l.categoria !== CAT_META) entradas += l.valor;
    else if (entraNosGastos(l)) saidas += l.valor;
  });
  const saldo = entradas - saidas;
  contar($("totalEntradas"), entradas);
  contar($("totalSaidas"), saidas);
  contar($("saldo"), saldo);
  $("saldo").classList.toggle("negativo", saldo < 0 && !config.oculto);

  // Quanto ainda falta pagar no mês
  const contasMes = doMes.filter(ehConta);
  const falta = contasMes.filter((l) => !l.pago).reduce((s, l) => s + l.valor, 0);
  $("faltaPagar").innerHTML = falta > 0 ? `${svg("relogio")} Falta pagar: ${dinheiro(falta)}` : contasMes.length ? `${svg("check")} Todas as contas pagas` : "";

  desenharAlertaVenc();
  desenharLista(doMes);
  desenharContas(doMes);
  desenharParcelas();
  desenharFixas();
  desenharRecebidos(doMes);
  desenharMedia();
  desenharPlataformas();
  desenharMetas();
  desenharCartoes();
  animarAba(document.querySelector(".aba.ativa"));
}

// =====================================================
//  ANIMAÇÕES
// =====================================================
// Número "rolando" do valor antigo até o novo
function contar(el, alvo) {
  const de = Number(el.dataset.v || 0);
  el.dataset.v = alvo;
  cancelAnimationFrame(el._anim);
  if (config.oculto || de === alvo) { el.textContent = dinheiro(alvo); return; }
  const inicio = performance.now(), duracao = 600;
  const passo = (agora) => {
    const t = Math.min(1, (agora - inicio) / duracao);
    const suave = 1 - Math.pow(1 - t, 3); // começa rápido e freia no fim
    el.textContent = dinheiro(de + (alvo - de) * suave);
    if (t < 1) el._anim = requestAnimationFrame(passo);
  };
  el._anim = requestAnimationFrame(passo);
}

// Faz as barras crescerem do zero e a pizza girar ao abrir a aba
function animarAba(aba) {
  if (!aba) return;
  const barras = aba.querySelectorAll("[data-w]");
  const colunas = aba.querySelectorAll("[data-h]"); // barras em pé (resumo do ano)
  barras.forEach((b) => (b.style.width = "0"));
  colunas.forEach((b) => (b.style.height = "0"));
  requestAnimationFrame(() => requestAnimationFrame(() => {
    barras.forEach((b) => (b.style.width = b.dataset.w + "%"));
    colunas.forEach((b) => (b.style.height = b.dataset.h + "%"));
  }));
  const pizza = aba.querySelector(".pizza");
  if (pizza) { pizza.classList.remove("girar"); void pizza.offsetWidth; pizza.classList.add("girar"); }
}

// Aviso que aparece no topo e some sozinho (no lugar do alert)
function aviso(texto, icone) {
  const el = $("aviso");
  el.innerHTML = (icone ? svg(icone) : "") + `<span>${seguro(texto)}</span>`;
  el.classList.add("mostrar");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("mostrar"), 2600);
}

// =====================================================
//  JANELA DE PERGUNTA DO APP
//  Substitui as caixas confirm()/prompt() do navegador, que alguns
//  celulares bloqueiam (aí o botão parecia "não fazer nada").
// =====================================================
// botoes: [{ texto, valor, classe }]. Devolve o valor do botão tocado
// (ou null se fechar). Com "campo", devolve o texto digitado ao tocar
// num botão de valor true.
function perguntar(texto, botoes, campo) {
  return new Promise((resolver) => {
    const janela = $("pergunta"), input = $("perguntaCampo");
    $("perguntaTexto").textContent = texto;
    input.hidden = !campo;
    if (campo) {
      input.value = campo.padrao || "";
      input.inputMode = campo.modo || "text";
      input.maxLength = campo.max || 60;
    }
    const terminar = (valor) => {
      janela.onclose = null;
      janela.close();
      resolver(campo && valor === true ? input.value : valor);
    };
    $("perguntaBotoes").innerHTML = "";
    $("perguntaBotoes").onclick = null;
    botoes.forEach((b) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "botao " + (b.classe || "");
      el.textContent = b.texto;
      el.onclick = () => terminar(b.valor);
      $("perguntaBotoes").appendChild(el);
    });
    input.onkeydown = (e) => { if (e.key === "Enter") terminar(true); };
    // fechou pelo "voltar" do celular. Se a janela já está aberta de novo
    // (ex.: "digite o PIN de novo"), é o aviso atrasado da janela anterior: ignora.
    janela.onclose = () => { if (!janela.open) resolver(null); };
    janela.showModal();
    if (campo) setTimeout(() => input.focus(), 50);
  });
}
// Sim/Não. perigo = botão vermelho
async function confirmar(texto, textoOk = "Confirmar", perigo = false) {
  return (await perguntar(texto, [
    { texto: textoOk, valor: true, classe: perigo ? "perigo" : "" },
    { texto: "Cancelar", valor: false, classe: "secundario" }
  ])) === true;
}
// Pede um texto. Devolve null se cancelar.
function pedir(texto, padrao = "", modo = "text", max = 60) {
  return perguntar(texto, [
    { texto: "OK", valor: true },
    { texto: "Cancelar", valor: null, classe: "secundario" }
  ], { padrao, modo, max });
}

// Onda que sai do ponto tocado nos botões
const BOTOES_COM_ONDA = ".botao, .chip, .menu button, .fab, .botao-mini, .check, .segmento button, .teclado button, .mes button, .botao-icone, .grade-icones button, .tipo span";
document.addEventListener("pointerdown", (e) => {
  const b = e.target.closest(BOTOES_COM_ONDA);
  if (!b || b.disabled) return;
  const r = b.getBoundingClientRect();
  const tamanho = Math.max(r.width, r.height) * 2.2;
  const onda = document.createElement("span");
  onda.className = "onda";
  onda.style.width = onda.style.height = tamanho + "px";
  onda.style.left = e.clientX - r.left - tamanho / 2 + "px";
  onda.style.top = e.clientY - r.top - tamanho / 2 + "px";
  b.appendChild(onda);
  setTimeout(() => onda.remove(), 650);
});

// Vibração curtinha (só funciona em celulares Android)
function vibrar(ms) { if (navigator.vibrate) navigator.vibrate(ms); }

// Chuva de confete quando uma meta é concluída
function confete() {
  const cores = ["#6366f1", "#a855f7", "#22c55e", "#f59e0b", "#f43f5e", "#06b6d4"];
  for (let i = 0; i < 80; i++) {
    const c = document.createElement("i");
    c.className = "confete";
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = cores[i % cores.length];
    c.style.animationDuration = 1.8 + Math.random() * 1.6 + "s";
    c.style.animationDelay = Math.random() * 0.4 + "s";
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }
  vibrar([30, 50, 30]);
}

// ----- LISTA (com busca e filtro) -----
function desenharLista(doMes) {
  const gastosMes = doMes.filter(entraNosGastos);
  $("gastosTitulo").textContent = "Gastos de " + nomeMes(mesVisto);
  const noCartao = gastosMes.filter((l) => l.cartao).reduce((s, l) => s + l.valor, 0);
  $("gastosQtd").textContent = (gastosMes.length ? `${gastosMes.length} gasto${gastosMes.length > 1 ? "s" : ""}` : "") +
    (noCartao ? ` · ${dinheiro(noCartao)} no cartão` : "");
  contar($("gastosTotal"), gastosMes.reduce((s, l) => s + l.valor, 0));
  const termo = $("busca").value.trim().toLowerCase();
  const filtro = $("filtroCat").value;
  const buscando = termo || filtro;

  // Só os gastos do dia a dia. Buscando: procura em TODOS os meses.
  let lista = (buscando ? lancamentos : doMes).filter(entraNosGastos);
  if (termo) lista = lista.filter((l) => (l.descricao + " " + l.categoria).toLowerCase().includes(termo));
  if (filtro) lista = lista.filter((l) => l.categoria === filtro);
  // Mais recentes primeiro (igual extrato de banco)
  lista = [...lista].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  const hoje = hojeISO();
  const ontem = paraISO(new Date(Date.now() - 864e5));

  // Resumo da busca
  if (buscando) {
    const total = lista.reduce((s, l) => s + (l.tipo === "saida" ? l.valor : 0), 0);
    $("infoBusca").textContent = `${lista.length} resultado(s) em todos os meses · total: ${dinheiro(total)}`;
  }
  $("infoBusca").hidden = !buscando;

  // Agrupa por dia
  let html = "", diaAnterior = "";
  lista.forEach((l, n) => {
    if (l.data !== diaAnterior) {
      const d = new Date(l.data + "T12:00");
      const opcoes = { weekday: "long", day: "2-digit", month: "short" };
      if (buscando) opcoes.year = "numeric";
      const nomeDia = l.data === hoje ? "Hoje" : l.data === ontem ? "Ontem" : maiuscula(d.toLocaleDateString("pt-BR", opcoes));
      html += `<li class="dia">${nomeDia}</li>`;
      diaAnterior = l.data;
    }
    html += itemHTML(l, n, l.categoria + (l.cartao ? " · " + nomeCartao(l.cartao) : "") + (ehConta(l) ? " · conta paga" : ""));
  });
  $("lista").innerHTML = html;
  $("vazio").innerHTML = buscando ? "Nada encontrado." : "Nenhum gasto neste mês.<br>Toque no <b>+</b> quando gastar algo.";
  $("vazio").style.display = lista.length ? "none" : "block";
}

// HTML de um lançamento na lista (usado no Extrato e em Recebidos)
// "detalhe" é o texto pequeno embaixo do nome
function itemHTML(l, n, detalhe) {
  const sinal = l.tipo === "entrada" ? "+" : "−";
  const sit = situacao(l);
  // Etiqueta "A pagar"/"Atrasada": tocar nela marca como paga
  const etiqueta = sit && sit !== "paga"
    ? `<span class="pill ${sit}" data-acao="pagar">${TEXTO_SITUACAO[sit]}</span>` : "";
  return `
    <li class="item ${l.tipo} ${sit}" data-id="${l.id}" style="--i:${Math.min(n, 12)}">
      <span class="icone" style="--c:${corPorNome(l.categoria)}">${iconeDe(l.tipo, l.categoria)}</span>
      <span class="info"><b>${seguro(l.descricao || l.categoria)}</b><small>${seguro(detalhe)} ${etiqueta}</small></span>
      <span class="valor ${l.tipo === "entrada" ? "verde" : "vermelho"}">${sinal} ${dinheiro(l.valor)}</span>
    </li>`;
}

// =====================================================
//  ABA RECEBIDOS
//  Cada recebimento vira uma ENTRADA na categoria "Recebimento".
// =====================================================
// Garante que as categorias de Recebidos existam nas categorias de entrada
// e preenche a caixinha de categoria da aba
function garantirCatReceb() {
  CATS_RECEB.forEach((c) => {
    if (!config.categorias.entrada.some((x) => x.nome === c.nome)) config.categorias.entrada.push({ ...c });
  });
  const atual = $("recebCat").value;
  $("recebCat").innerHTML = CATS_RECEB
    .map((c) => `<option value="${seguro(c.nome)}">${iconeTexto("entrada", c.nome)}${seguro(c.nome)}</option>`)
    .join("");
  if (atual) $("recebCat").value = atual;
}
// Diz se um lançamento foi feito pela aba Recebidos
function ehRecebimento(l) {
  return l.tipo === "entrada" && (l.categoria === CAT_RECEB || CATS_RECEB.some((c) => c.nome === l.categoria));
}

function desenharRecebidos(doMes) {
  // Todas as entradas do mês (menos dinheiro retirado de metas)
  const recebidos = doMes
    .filter((l) => l.tipo === "entrada" && l.categoria !== CAT_META)
    .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  const total = recebidos.reduce((s, l) => s + l.valor, 0);

  // Comparação com o mês passado
  const anterior = new Date(mesVisto); anterior.setMonth(anterior.getMonth() - 1);
  const totalAnt = lancamentos
    .filter((l) => l.tipo === "entrada" && l.categoria !== CAT_META && l.data.startsWith(chaveMes(anterior)))
    .reduce((s, l) => s + l.valor, 0);
  let info = `${recebidos.length} recebimento(s)`;
  if (totalAnt && total) {
    const p = Math.round(((total - totalAnt) / totalAnt) * 100);
    if (p) info += ` · ${p > 0 ? "▲" : "▼"} ${Math.abs(p)}% vs ${nomeMes(anterior)}`;
  }

  $("recebMes").textContent = "Recebido em " + mesVisto.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  contar($("recebTotal"), total);
  $("recebInfo").textContent = info;

  $("listaReceb").innerHTML = recebidos.map((l, n) => {
    const data = new Date(l.data + "T12:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
    return itemHTML(l, n, maiuscula(data) + " · " + l.categoria);
  }).join("");
  $("vazioReceb").style.display = recebidos.length ? "none" : "block";

  // Nomes mais usados viram botões rápidos (lembram a última categoria usada)
  const contagem = {};
  lancamentos.filter((l) => ehRecebimento(l) && l.descricao)
    .sort((a, b) => a.id - b.id)
    .forEach((l) => {
      const c = contagem[l.descricao] || { vezes: 0 };
      c.vezes++; c.categoria = l.categoria;
      contagem[l.descricao] = c;
    });
  $("recebRapidos").innerHTML = Object.entries(contagem)
    .sort((a, b) => b[1].vezes - a[1].vezes).slice(0, 6)
    .map(([nome, c]) => `<button type="button" class="chip" data-nome="${seguro(nome)}" data-cat="${seguro(c.categoria)}">${iconeDe("entrada", c.categoria)} ${seguro(nome)}</button>`)
    .join("");
}

$("recebRapidos").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  $("recebNome").value = chip.dataset.nome;
  if (CATS_RECEB.some((c) => c.nome === chip.dataset.cat)) $("recebCat").value = chip.dataset.cat;
  $("recebValor").focus();
});

$("formReceb").addEventListener("submit", (e) => {
  e.preventDefault();
  const valor = lerValor($("recebValor").value);
  if (!(valor > 0)) {
    $("recebValor").classList.remove("erro"); void $("recebValor").offsetWidth;
    $("recebValor").classList.add("erro");
    vibrar(200);
    return aviso("Digite um valor válido.");
  }
  garantirCatReceb();
  const data = $("recebData").value;
  lancamentos.push({
    id: Date.now(), tipo: "entrada", valor: Math.round(valor * 100) / 100,
    descricao: $("recebNome").value.trim(), categoria: $("recebCat").value, data
  });
  salvar();
  vibrar(15);
  aviso(`${dinheiro(valor)} recebido!`, "check");
  $("recebNome").value = $("recebValor").value = "";
  // Mostra o mês do recebimento
  mesVisto = new Date(data + "T12:00"); mesVisto.setDate(1);
  desenharEditorCategorias();
  atualizar();
});

// Tocar num recebimento abre para editar/excluir
$("listaReceb").addEventListener("click", (e) => {
  const item = e.target.closest(".item");
  if (item) abrirForm(lancamentos.find((l) => l.id === Number(item.dataset.id)));
});

// Opções do filtro de categoria
function preencherFiltro() {
  const atual = $("filtroCat").value;
  const nomes = new Set([...config.categorias.saida, ...config.categorias.entrada].map((c) => c.nome));
  nomes.add(CAT_META);
  $("filtroCat").innerHTML = '<option value="">Todas</option>' +
    [...nomes].map((n) => `<option value="${seguro(n)}">${seguro(n)}</option>`).join("");
  $("filtroCat").value = nomes.has(atual) ? atual : "";
}
$("busca").addEventListener("input", atualizar);
$("filtroCat").addEventListener("change", atualizar);

// =====================================================
//  METAS DE ECONOMIA
// =====================================================
function desenharMetas() {
  $("listaMetas").innerHTML = metas.map((m, i) => {
    const pct = Math.min(100, Math.round((m.guardado / m.alvo) * 100));
    const falta = Math.max(0, m.alvo - m.guardado);
    return `
      <li class="meta ${pct >= 100 ? "concluida" : ""}" data-id="${m.id}" style="--i:${i}">
        <div class="cabeca"><b>${desenharIcone("i:alvo", "var(--destaque)")} ${seguro(m.nome)}</b><button class="botao-mini" data-acao="apagar" aria-label="Apagar meta">${svg("lixeira")}</button></div>
        <div class="trilho"><div class="cheio" data-w="${pct}"></div></div>
        <div class="numeros"><span>${dinheiro(m.guardado)} de ${dinheiro(m.alvo)}</span><span>${pct >= 100 ? svg("check", "verde") + " Concluída!" : pct + "%"}</span></div>
        ${pct < 100 ? `<p class="dica" style="margin:4px 0 0">Faltam ${dinheiro(falta)}</p>` : ""}
        <div class="botoes">
          <button class="botao" data-acao="guardar">+ Guardar</button>
          <button class="botao secundario" data-acao="retirar">− Retirar</button>
        </div>
      </li>`;
  }).join("");
  $("vazioMetas").style.display = metas.length ? "none" : "block";
}

$("formMeta").addEventListener("submit", (e) => {
  e.preventDefault();
  const alvo = lerValor($("metaAlvo").value);
  if (!(alvo > 0)) return aviso("Digite um valor válido para a meta.");
  metas.push({ id: Date.now(), nome: $("metaNome").value.trim(), alvo, guardado: 0 });
  $("metaNome").value = $("metaAlvo").value = "";
  salvar(); atualizar();
});

$("listaMetas").addEventListener("click", async (e) => {
  const botao = e.target.closest("button");
  if (!botao) return;
  const meta = metas.find((m) => m.id === Number(botao.closest(".meta").dataset.id));
  const acao = botao.dataset.acao;

  if (acao === "apagar") {
    if (!await confirmar(`Apagar a meta "${meta.nome}"?\nOs lançamentos já feitos continuam.`, "Apagar meta", true)) return;
    metas = metas.filter((m) => m !== meta);
  } else {
    const guardar = acao === "guardar";
    const valor = lerValor(await pedir(guardar ? `Quanto guardar em "${meta.nome}"?` : `Quanto retirar de "${meta.nome}"?`, "", "decimal", 15));
    if (!(valor > 0)) return;
    if (!guardar && valor > meta.guardado) return aviso("Valor maior do que o guardado.");
    const antes = meta.guardado;
    meta.guardado = Math.round((meta.guardado + (guardar ? valor : -valor)) * 100) / 100;
    if (antes < meta.alvo && meta.guardado >= meta.alvo) {
      setTimeout(confete, 300);
      aviso(`Meta "${meta.nome}" concluída!`, "festa");
    } else {
      aviso(guardar ? `${dinheiro(valor)} guardado` : `${dinheiro(valor)} retirado`, "porco");
    }
    // Registra no extrato: guardar = saída, retirar = entrada
    lancamentos.push({
      id: Date.now(), tipo: guardar ? "saida" : "entrada", valor: Math.round(valor * 100) / 100,
      descricao: (guardar ? "Guardado: " : "Retirado: ") + meta.nome,
      categoria: CAT_META, data: hojeISO(), meta: meta.id
    });
  }
  salvar(); atualizar();
});

// Quanto um lançamento de meta mexe no valor guardado
function efeitoNaMeta(l) { return l.tipo === "saida" ? l.valor : -l.valor; }
function ajustarMeta(l, sinal) {
  const meta = l.meta && metas.find((m) => m.id === l.meta);
  if (meta) meta.guardado = Math.max(0, Math.round((meta.guardado + sinal * efeitoNaMeta(l)) * 100) / 100);
}

// =====================================================
//  FORMULÁRIO DE LANÇAMENTO
// =====================================================
// O formulário tem 3 opções: "gasto", "conta" ou "entrada"
function modoMarcado() { return document.querySelector('input[name="tipo"]:checked').value; }
// Tipo de lançamento: gasto e conta são "saida"
function tipoMarcado() { return modoMarcado() === "entrada" ? "entrada" : "saida"; }

function preencherCategorias(tipo, escolhida) {
  const lista = [...config.categorias[tipo]];
  // Se o lançamento usa uma categoria que não existe mais, mostra ela também
  if (escolhida && !lista.some((c) => c.nome === escolhida)) lista.push({ nome: escolhida, icone: iconeDe(tipo, escolhida) });
  $("categoria").innerHTML = lista
    .map((c) => `<option value="${seguro(c.nome)}" ${c.nome === escolhida ? "selected" : ""}>${String(c.icone).startsWith("i:") ? "" : c.icone + " "}${seguro(c.nome)}</option>`)
    .join("");
}

// Botões rápidos: as 6 descrições mais usadas desse tipo
let rapidos = [];
function preencherRapidos(modo) {
  const tipo = modo === "entrada" ? "entrada" : "saida";
  const contagem = {};
  lancamentos
    .filter((l) => l.tipo === tipo && l.descricao && !l.grupo && !l.meta &&
      (modo === "entrada" || !!l.gasto === (modo === "gasto")))
    .sort((a, b) => a.id - b.id)
    .forEach((l) => {
      const c = contagem[l.descricao] || { descricao: l.descricao, vezes: 0 };
      c.vezes++; c.valor = l.valor; c.categoria = l.categoria; // guarda o último valor usado
      contagem[l.descricao] = c;
    });
  rapidos = Object.values(contagem).sort((a, b) => b.vezes - a.vezes).slice(0, 6);
  $("rapidos").innerHTML = editandoId ? "" : rapidos
    .map((r, i) => `<button type="button" class="chip" data-i="${i}">${iconeDe(tipo, r.categoria)} ${seguro(r.descricao)}</button>`)
    .join("");
}
$("rapidos").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  const r = rapidos[chip.dataset.i];
  $("valor").value = r.valor.toFixed(2).replace(".", ",");
  $("descricao").value = r.descricao;
  preencherCategorias(tipoMarcado(), r.categoria);
});

// Parcelas só aparecem em saídas novas
function mostrarParcelas() {
  const modo = modoMarcado();
  // "Já está pago" só em contas; "Pagamento" só em gastos
  $("campoPago").style.display = modo === "conta" ? "" : "none";
  $("campoPagamento").style.display = modo === "gasto" ? "" : "none";
  // Parcelas: em contas, ou em gasto no cartão
  const parcelavel = modo === "conta" || (modo === "gasto" && $("pagamento").value);
  $("campoParcelas").style.display = !editandoId && parcelavel ? "" : "none";
  if ($("campoParcelas").style.display === "none") $("parcelas").value = 1;
  atualizarDicaParcelas();
}
function atualizarDicaParcelas() {
  const n = parseInt($("parcelas").value) || 1;
  const v = lerValor($("valor").value);
  $("dicaParcelas").hidden = n <= 1;
  if (n > 1) $("dicaParcelas").textContent = `${n}x de ${v > 0 ? dinheiro(v) : "R$ ?"} = ${v > 0 ? dinheiro(v * n) : "?"} (o valor é de cada parcela)`;
}
$("parcelas").addEventListener("input", atualizarDicaParcelas);
$("valor").addEventListener("input", atualizarDicaParcelas);

// preset (opcional): { titulo, categoria, descricao, cartao } — usado pela aba Cartões
function abrirForm(lanc, preset) {
  editandoId = lanc ? lanc.id : null;
  $("tituloForm").textContent = lanc ? "Editar lançamento" : preset ? preset.titulo : "Novo lançamento";
  $("excluir").hidden = !lanc;
  const tipo = lanc ? lanc.tipo : "saida";
  // Novo lançamento: na aba Contas já vem "Conta"; nas outras, "Gasto"
  const modo = lanc ? (lanc.tipo === "entrada" ? "entrada" : lanc.gasto ? "gasto" : "conta")
    : (document.querySelector(".aba.ativa")?.id === "abaContas" ? "conta" : "gasto");
  document.querySelector(`input[name="tipo"][value="${modo}"]`).checked = true;
  preencherCategorias(tipo, lanc ? lanc.categoria : preset && preset.categoria);
  preencherRapidos(modo);
  if (preset) $("rapidos").innerHTML = "";
  $("valor").value = lanc ? lanc.valor.toFixed(2).replace(".", ",") : "";
  $("descricao").value = lanc ? lanc.descricao : preset ? preset.descricao : "";
  if (preset) setTimeout(() => $("valor").focus(), 100);
  preencherPagamento(lanc ? lanc.cartao : preset && preset.cartao);
  $("data").value = lanc ? lanc.data : hojeISO();
  $("parcelas").value = 1;
  $("pago").checked = lanc ? !!lanc.pago : $("data").value <= hojeISO();
  pagoTocado = false;
  mostrarParcelas();
  $("janela").showModal();
}

// "Já está pago": em lançamento novo, acompanha a data (hoje/passado = pago)
let pagoTocado = false;
$("pago").addEventListener("change", () => (pagoTocado = true));
$("data").addEventListener("change", () => {
  if (!editandoId && !pagoTocado) $("pago").checked = $("data").value <= hojeISO();
});

// Trocar Entrada/Saída muda categorias, rápidos e parcelas
document.querySelectorAll('input[name="tipo"]').forEach((r) =>
  r.addEventListener("change", () => {
    preencherCategorias(tipoMarcado());
    preencherRapidos(modoMarcado());
    mostrarParcelas();
  })
);

$("form").addEventListener("submit", (e) => {
  const valor = lerValor($("valor").value);
  if (!(valor > 0)) {
    e.preventDefault();
    // Campo de valor treme e fica vermelho
    $("valor").classList.remove("erro");
    void $("valor").offsetWidth;
    $("valor").classList.add("erro");
    $("valor").focus();
    vibrar(200);
    return;
  }
  const dados = {
    tipo: tipoMarcado(),
    valor: Math.round(valor * 100) / 100,
    descricao: $("descricao").value.trim(),
    categoria: $("categoria").value,
    data: $("data").value
  };
  if (dados.tipo === "saida") {
    dados.gasto = modoMarcado() === "gasto";
    dados.pago = dados.gasto ? true : $("pago").checked; // gasto do dia a dia já está pago
    // Gasto no cartão: vai para a fatura daquele cartão
    dados.cartao = dados.gasto && $("pagamento").value ? Number($("pagamento").value) : null;
  }

  if (editandoId) {
    const lanc = lancamentos.find((l) => l.id === editandoId);
    ajustarMeta(lanc, -1);          // desfaz o efeito antigo na meta
    Object.assign(lanc, dados);
    ajustarMeta(lanc, +1);          // aplica o novo
  } else {
    const n = Math.min(72, parseInt($("parcelas").value) || 1);
    if (n > 1) {
      // Espalha as parcelas pelos próximos meses
      const grupo = Date.now();
      for (let i = 0; i < n; i++) {
        lancamentos.push({
          ...dados, id: grupo + i, grupo,
          pago: i === 0 || dados.cartao ? dados.pago : false, // parcelas futuras ficam "a pagar"
          descricao: `${dados.descricao || dados.categoria} (${i + 1}/${n})`,
          data: somarMeses(dados.data, i)
        });
      }
    } else {
      lancamentos.push({ id: Date.now(), ...dados });
    }
  }
  salvar();
  vibrar(15);
  aviso(editandoId ? "Lançamento atualizado" : modoMarcado() === "gasto" ? "Gasto salvo" : "Lançamento salvo", "check");
  // Vai para o mês do lançamento salvo
  mesVisto = new Date(dados.data + "T12:00");
  mesVisto.setDate(1);
  atualizar();
});

$("cancelar").addEventListener("click", () => $("janela").close());

$("excluir").addEventListener("click", async () => {
  const lanc = lancamentos.find((l) => l.id === editandoId);
  let apagar = [lanc];
  if (lanc.grupo) {
    const irmas = lancamentos.filter((l) => l.grupo === lanc.grupo);
    const escolha = await perguntar(`Este lançamento tem ${irmas.length} parcelas.\nO que deseja excluir?`, [
      { texto: "Só esta parcela", valor: "uma", classe: "perigo" },
      { texto: `Todas as ${irmas.length} parcelas`, valor: "todas", classe: "perigo" },
      { texto: "Cancelar", valor: null, classe: "secundario" }
    ]);
    if (!escolha) return;
    if (escolha === "todas") apagar = irmas;
  } else if (!await confirmar(`Excluir "${lanc.descricao || lanc.categoria}"?`, "Excluir", true)) return;

  apagar.forEach((l) => ajustarMeta(l, -1));
  lancamentos = lancamentos.filter((l) => !apagar.includes(l));
  salvar();
  aviso(apagar.length > 1 ? `${apagar.length} parcelas excluídas` : "Lançamento excluído", "lixeira");
  $("janela").close();
  atualizar();
});

$("abrirForm").addEventListener("click", () => abrirForm());

// Tocar num item abre para editar; tocar na etiqueta/círculo marca como pago
function cliqueNaLista(e) {
  const item = e.target.closest(".item");
  if (!item) return;
  const id = Number(item.dataset.id);
  if (e.target.closest('[data-acao="pagar"]')) return alternarPago(id);
  abrirForm(lancamentos.find((l) => l.id === id));
}
$("lista").addEventListener("click", cliqueNaLista);
$("listaContas").addEventListener("click", cliqueNaLista);

// =====================================================
//  NAVEGAÇÃO
// =====================================================
$("mesAnterior").addEventListener("click", () => { mesVisto.setMonth(mesVisto.getMonth() - 1); atualizar(); });
$("mesSeguinte").addEventListener("click", () => { mesVisto.setMonth(mesVisto.getMonth() + 1); atualizar(); });

// Olho: esconde/mostra os valores
$("olho").addEventListener("click", () => { config.oculto = !config.oculto; salvar(); atualizar(); });

// Mostra uma aba (pelo id da <section>)
function mostrarAba(id) {
  document.querySelectorAll(".menu button").forEach((x) => x.classList.toggle("ativo", x.dataset.aba === id));
  document.querySelectorAll(".aba").forEach((x) => x.classList.remove("ativa"));
  $(id).classList.add("ativa");
  $("abrirAjustes").classList.toggle("ativo", id === "abaAjustes");
  animarAba($(id));
  window.scrollTo({ top: 0, behavior: "smooth" });
  // O botão "+" aparece em Gastos e em Contas
  $("abrirForm").style.display = id === "abaLista" || id === "abaContas" ? "" : "none";
}
document.querySelectorAll(".menu button").forEach((b) =>
  b.addEventListener("click", () => mostrarAba(b.dataset.aba))
);
// Engrenagem do topo abre os Ajustes
$("abrirAjustes").addEventListener("click", () => mostrarAba("abaAjustes"));

// =====================================================
//  EDITOR DE CATEGORIAS (Ajustes)
// =====================================================
function desenharEditorCategorias() {
  ["saida", "entrada"].forEach((tipo) => {
    const id = tipo === "saida" ? "catsSaida" : "catsEntrada";
    $(id).innerHTML = config.categorias[tipo].map((c, i) => `
      <li data-tipo="${tipo}" data-i="${i}">
        <span>${desenharIcone(c.icone, corPorNome(c.nome))} ${seguro(c.nome)}</span>
        <button class="botao-mini" data-acao="editar" aria-label="Editar">${svg("lapis")}</button>
        <button class="botao-mini" data-acao="apagar" aria-label="Apagar">${svg("lixeira")}</button>
      </li>`).join("");
  });
  preencherFiltro();
}

document.querySelectorAll(".cats").forEach((ul) =>
  ul.addEventListener("click", async (e) => {
    const botao = e.target.closest("button");
    if (!botao) return;
    const li = botao.closest("li");
    const tipo = li.dataset.tipo;
    const lista = config.categorias[tipo];
    const cat = lista[li.dataset.i];

    if (botao.dataset.acao === "apagar") {
      if (lista.length <= 1) return aviso("Precisa ter pelo menos uma categoria.");
      if (!await confirmar(`Apagar a categoria "${cat.nome}"?\nOs lançamentos antigos continuam com esse nome.`, "Apagar", true)) return;
      lista.splice(li.dataset.i, 1);
    } else {
      const novoNome = await pedir("Nome da categoria:", cat.nome, "text", 25);
      if (novoNome === null || !novoNome.trim()) return;
      const novoIcone = await escolherIcone(String(cat.icone).startsWith("i:") ? cat.icone.slice(2) : "");
      const nome = novoNome.trim();
      if (nome !== cat.nome && lista.some((c) => c.nome === nome)) return aviso("Já existe uma categoria com esse nome.");
      // Renomeia também nos lançamentos antigos
      lancamentos.forEach((l) => { if (l.tipo === tipo && l.categoria === cat.nome) l.categoria = nome; });
      cat.nome = nome;
      if (novoIcone) cat.icone = "i:" + novoIcone;
    }
    salvar(); desenharEditorCategorias(); atualizar();
  })
);

// Botão de escolher o ícone da categoria nova
$("catIcone").addEventListener("click", async () => {
  const k = await escolherIcone($("catIcone").dataset.valor);
  if (!k) return;
  $("catIcone").dataset.valor = k;
  $("catIcone").innerHTML = svg(k);
});

// Janela com a grade de ícones. Devolve o nome do ícone (ou null)
function escolherIcone(atual) {
  return new Promise((resolver) => {
    const janela = $("pergunta"), caixa = $("perguntaBotoes");
    $("perguntaTexto").textContent = "Escolha um ícone";
    $("perguntaCampo").hidden = true;
    caixa.innerHTML = `<div class="grade-icones">${ICONES_CATEGORIA.map((k) =>
      `<button type="button" class="${k === atual ? "ativo" : ""}" data-k="${k}" aria-label="${k}">${svg(k)}</button>`).join("")}</div>
      <button type="button" class="botao secundario" data-k="">Cancelar</button>`;
    const terminar = (v) => { janela.onclose = null; caixa.onclick = null; janela.close(); resolver(v); };
    caixa.onclick = (e) => {
      const b = e.target.closest("[data-k]");
      if (b) terminar(b.dataset.k || null);
    };
    janela.onclose = () => { caixa.onclick = null; resolver(null); };
    janela.showModal();
  });
}

$("formCat").addEventListener("submit", (e) => {
  e.preventDefault();
  const tipo = $("catTipo").value;
  const nome = $("catNome").value.trim();
  if (nome === CAT_META || config.categorias[tipo].some((c) => c.nome === nome)) return aviso("Já existe uma categoria com esse nome.");
  config.categorias[tipo].push({ nome, icone: "i:" + $("catIcone").dataset.valor });
  $("catNome").value = "";
  salvar(); desenharEditorCategorias();
});

// =====================================================
//  PIN DE ACESSO
//  Obs.: protege contra curiosos; não é criptografia de verdade.
// =====================================================
// Transforma o PIN num código para não salvar o número direto
function codigoPin(pin) {
  let h = 5381;
  for (const ch of "financas:" + pin) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

let digitado = "";
function montarTeclado() {
  const teclas = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
  $("teclado").innerHTML = teclas
    .map((t) => `<button type="button" class="${t ? "" : "vazio-tecla"}" data-t="${t}">${t === "⌫" ? svg("apagar") : t}</button>`)
    .join("");
  desenharPontos();
}
function desenharPontos() {
  $("pontos").innerHTML = [0, 1, 2, 3].map((i) => `<i class="${i < digitado.length ? "cheio" : ""}"></i>`).join("");
}
$("teclado").addEventListener("click", (e) => {
  const t = e.target.closest("button")?.dataset.t;
  if (t === undefined || t === "") return;
  digitado = t === "⌫" ? digitado.slice(0, -1) : (digitado + t).slice(0, 4);
  desenharPontos();
  if (digitado.length === 4) {
    if (codigoPin(digitado) === config.pin) {
      desbloquear();
    } else {
      $("pontos").classList.remove("erro");
      void $("pontos").offsetWidth; // reinicia a animação
      $("pontos").classList.add("erro");
      vibrar(200);
    }
    digitado = "";
    setTimeout(desenharPontos, 250);
  }
});
function desbloquear() {
  // Some com a tela de bloqueio suavemente
  $("bloqueio").classList.add("saindo");
  setTimeout(() => { $("bloqueio").hidden = true; $("bloqueio").classList.remove("saindo"); }, 350);
}
function bloquear() {
  if (!config.pin) return;
  digitado = "";
  desenharPontos();
  if ($("janela").open) $("janela").close();
  $("bloqueio").hidden = false;
  $("usarDigital").hidden = !digitalLigada();
  if (digitalLigada()) pedirDigital();   // já abre o sensor sozinho
}
// Bloqueia de novo se o app ficar mais de 1 minuto em segundo plano
let saiuEm = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saiuEm = Date.now();
  else if (saiuEm && Date.now() - saiuEm > 60000) bloquear();
});

function atualizarBotoesPin() {
  $("definirPin").textContent = config.pin ? "Trocar PIN" : "Definir PIN";
  $("removerPin").hidden = !config.pin;
  // O botão da digital aparece sempre; sem PIN, ele pede para criar um antes
  $("ligarDigital").hidden = false;
  $("ligarDigital").textContent = digitalLigada() ? "Desligar digital" : "Destravar com digital";
  $("dicaDigital").hidden = false;
  $("dicaDigital").textContent = digitalLigada()
    ? "Digital ligada neste celular. Se ela falhar, use o PIN."
    : "Use a digital no lugar do PIN. Vale só para este celular (o PIN fica de reserva).";
}

// =====================================================
//  DIGITAL (WebAuthn): o próprio celular confere a digital
//  e só avisa o app "é o dono". A digital nunca sai do celular.
//  Fica guardada só NESTE aparelho (não vai para a nuvem).
// =====================================================
const CHAVE_DIGITAL = "financas-digital";
function digitalLigada() { return !!localStorage.getItem(CHAVE_DIGITAL); }
// Números aleatórios que o sensor pede (não precisam ser guardados)
function aleatorio(n) { return crypto.getRandomValues(new Uint8Array(n)); }
function paraTexto(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))); }
function deTexto(txt) { return Uint8Array.from(atob(txt), (c) => c.charCodeAt(0)); }

async function ligarDigital() {
  const tem = window.PublicKeyCredential &&
    await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);
  if (!tem) return aviso("Este celular não tem digital disponível para o app.");
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: aleatorio(32),
      rp: { name: "Cofrinho" },
      user: { id: aleatorio(16), name: "Cofrinho", displayName: "Cofrinho" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: 60000,
    } });
    localStorage.setItem(CHAVE_DIGITAL, paraTexto(cred.rawId));
    atualizarBotoesPin();
    aviso("Digital ligada! Ela será pedida ao abrir o app.");
  } catch (e) {
    aviso("Não deu para ligar a digital.");
  }
}

let pedindoDigital = false;
async function pedirDigital() {
  if (pedindoDigital || !digitalLigada()) return;
  pedindoDigital = true;
  try {
    await navigator.credentials.get({ publicKey: {
      challenge: aleatorio(32),
      allowCredentials: [{ type: "public-key", id: deTexto(localStorage.getItem(CHAVE_DIGITAL)) }],
      userVerification: "required",
      timeout: 60000,
    } });
    desbloquear();
  } catch (e) {
    // Cancelou ou falhou: continua na tela, dá para tocar em "Usar digital" ou digitar o PIN
  }
  pedindoDigital = false;
}
$("usarDigital").addEventListener("click", pedirDigital);
$("ligarDigital").addEventListener("click", () => {
  if (digitalLigada()) {
    localStorage.removeItem(CHAVE_DIGITAL);
    atualizarBotoesPin();
    aviso("Digital desligada. Agora só o PIN.");
  } else if (!config.pin) {
    // Sem PIN: cria o PIN primeiro (ele é o plano B se a digital falhar)
    aviso("Primeiro crie um PIN de reserva.");
    setTimeout(async () => { if (await definirPin()) ligarDigital(); }, 600);
  } else ligarDigital();
});
$("definirPin").addEventListener("click", () => definirPin());
async function definirPin() {
  const pin = await pedir("Digite um PIN de 4 números:", "", "numeric", 4);
  if (pin === null) return;
  if (!/^\d{4}$/.test(pin)) return aviso("O PIN precisa ter exatamente 4 números.");
  if (await pedir("Digite o PIN de novo para confirmar:", "", "numeric", 4) !== pin) return aviso("Os PINs não são iguais.");
  config.pin = codigoPin(pin);
  salvar(); atualizarBotoesPin();
  aviso("PIN definido! Ele será pedido ao abrir o app.");
  return true;
}
$("removerPin").addEventListener("click", async () => {
  const pin = await pedir("Digite o PIN atual para remover:", "", "numeric", 4);
  if (pin === null) return;
  if (codigoPin(pin) !== config.pin) return aviso("PIN errado.");
  config.pin = null;
  localStorage.removeItem(CHAVE_DIGITAL);   // sem PIN, a digital também sai
  salvar(); atualizarBotoesPin();
});

// =====================================================
//  BACKUP
// =====================================================
$("exportar").addEventListener("click", () => {
  const conteudo = { lancamentos, metas, categorias: config.categorias, fixas: config.fixas, orcamento: config.orcamento, cartoes: config.cartoes };
  const arquivo = new Blob([JSON.stringify(conteudo, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(arquivo);
  link.download = "financas-backup-" + hojeISO() + ".json";
  link.click();
});

$("importar").addEventListener("change", async (e) => {
  const arq = e.target.files[0];
  if (!arq) return;
  try {
    const dados = JSON.parse(await arq.text());
    if (!Array.isArray(dados.lancamentos)) throw new Error();
    const n = dados.lancamentos.length;
    e.target.value = "";

    const modo = await perguntar(`O arquivo tem ${n} lançamentos.\nComo deseja importar?`, [
      { texto: "Juntar com os dados atuais", valor: "juntar" },
      { texto: "Substituir tudo", valor: "substituir", classe: "perigo" },
      { texto: "Cancelar", valor: null, classe: "secundario" }
    ]);
    if (modo === "juntar") {
      // Juntar: só adiciona o que ainda não existe (pelo id)
      const ids = new Set(lancamentos.map((l) => l.id));
      const novos = dados.lancamentos.filter((l) => !ids.has(l.id));
      lancamentos.push(...novos);
      if (Array.isArray(dados.metas)) {
        const idsMetas = new Set(metas.map((m) => m.id));
        metas.push(...dados.metas.filter((m) => !idsMetas.has(m.id)));
      }
      // Categorias novas do arquivo entram na lista
      if (dados.categorias) ["saida", "entrada"].forEach((tipo) => {
        (dados.categorias[tipo] || []).forEach((c) => {
          if (!config.categorias[tipo].some((x) => x.nome === c.nome)) config.categorias[tipo].push(c);
        });
      });
      // Contas fixas novas do arquivo
      if (Array.isArray(dados.fixas)) {
        const idsFixas = new Set(config.fixas.map((f) => f.id));
        config.fixas.push(...dados.fixas.filter((f) => !idsFixas.has(f.id)));
      }
      // Gastos previstos novos do arquivo (pelo nome)
      if (Array.isArray(dados.orcamento)) {
        dados.orcamento.forEach((o) => {
          if (!config.orcamento.some((x) => x.nome === o.nome)) config.orcamento.push(o);
        });
      }
      // Lançamentos que o arquivo manda remover (ex.: previstos lançados por engano)
      if (Array.isArray(dados.remover)) {
        const tirar = new Set(dados.remover);
        lancamentos = lancamentos.filter((l) => !tirar.has(l.id));
      }
      aviso(`${novos.length} lançamentos adicionados`, "check");
    } else if (modo === "substituir" && await confirmar("Os dados atuais serão APAGADOS e trocados pelos do arquivo. Continuar?", "Substituir", true)) {
      lancamentos = dados.lancamentos;
      if (Array.isArray(dados.metas)) metas = dados.metas;
      if (dados.categorias && dados.categorias.saida) config.categorias = dados.categorias;
      if (Array.isArray(dados.fixas)) config.fixas = dados.fixas;
      if (Array.isArray(dados.orcamento)) config.orcamento = dados.orcamento;
      if (Array.isArray(dados.cartoes)) config.cartoes = dados.cartoes;
      aviso("Backup importado!");
    } else return;

    migrarPago();
    migrarGastos();
    migrarIcones();
    salvar(); desenharEditorCategorias(); atualizar();
  } catch {
    aviso("Arquivo de backup inválido.");
    e.target.value = "";
  }
});

$("apagarTudo").addEventListener("click", async () => {
  if (!await confirmar("Apagar TODOS os lançamentos e metas?\nIsso não pode ser desfeito.", "Apagar tudo", true)) return;
  lancamentos = [];
  metas = [];
  salvar(); atualizar();
});

// =====================================================
//  CONTAS: PAGO / A PAGAR / ATRASADA
// =====================================================
const TEXTO_SITUACAO = { apagar: "A pagar", hoje: "Vence hoje", atrasada: "Atrasada", paga: "Paga" };

// Conta = qualquer saída (menos dinheiro guardado em metas)
function ehConta(l) { return l.tipo === "saida" && l.categoria !== CAT_META && !l.gasto; }
// Gasto = saída do dia a dia (posto, mercado, lanche...), lançada na aba Gastos
function ehGasto(l) { return l.tipo === "saida" && l.gasto === true; }
// O que soma no quadro do topo e aparece na aba Gastos:
// os gastos + as contas que você marcou como PAGAS (✓).
// A fatura do cartão fica de fora: as compras dela já contaram como gasto.
function entraNosGastos(l) { return ehGasto(l) || (ehConta(l) && l.pago && !l.fatura); }

// Lançamentos antigos sem a marcação: contas fixas, parcelas e as contas
// importadas do arquivo viram "conta"; o resto vira "gasto"
function migrarGastos() {
  corrigirSofa();
  lancamentos.forEach((l) => {
    if (l.tipo !== "saida" || typeof l.gasto === "boolean") return;
    l.gasto = !(l.fixa || l.grupo || l.meta || l.categoria === CAT_META || String(l.id).length < 13);
  });
}

// Correção: as parcelas do Sofá e do Pai Julio TERMINAM em dezembro/2026.
// Tira as parcelas que ficaram a mais depois de dezembro.
function corrigirSofa() {
  const dez = lancamentos.find((l) => l.id === 202612000008);
  if (dez && dez.descricao === "Parcela Sofá (11/12)") dez.descricao = "Parcela Sofá (12/12)";
  const acabaEmDezembro = (l) =>
    l.tipo === "saida" && l.data > "2026-12-31" &&
    /^(parcela sof[aá]|pai julio)/i.test(l.descricao || "");
  lancamentos = lancamentos.filter((l) => l.id !== 202612000009 && !acabaEmDezembro(l));
}

// Situação de uma conta: "paga", "hoje", "atrasada" ou "apagar" ("" se não for conta)
function situacao(l) {
  if (!ehConta(l)) return "";
  if (l.pago) return "paga";
  const h = hojeISO();
  if (l.data < h) return "atrasada";
  if (l.data === h) return "hoje";
  return "apagar";
}

// Lançamentos antigos (sem a marcação) : passado = pago, futuro = a pagar
function migrarPago() {
  const h = hojeISO();
  lancamentos.forEach((l) => {
    if (l.tipo === "saida" && typeof l.pago !== "boolean") l.pago = l.data < h;
  });
}

function alternarPago(id) {
  const l = lancamentos.find((x) => x.id === id);
  if (!l) return;
  l.pago = !l.pago;
  salvar();
  vibrar(15);
  aviso(l.pago ? `${l.descricao || l.categoria} paga!` : `${l.descricao || l.categoria} voltou para "a pagar"`, l.pago ? "check" : "relogio");
  atualizar();
}

// Aviso no topo: atrasadas, vence hoje e próximos 7 dias
function desenharAlertaVenc() {
  const h = hojeISO();
  const daqui7 = new Date(); daqui7.setDate(daqui7.getDate() + 7);
  const lim = paraISO(daqui7);
  const abertas = lancamentos.filter((l) => ehConta(l) && !l.pago);
  const atrasadas = abertas.filter((l) => l.data < h);
  const hoje = abertas.filter((l) => l.data === h);
  const semana = abertas.filter((l) => l.data > h && l.data <= lim);

  const linhas = [];
  if (atrasadas.length) {
    const soma = atrasadas.reduce((s, l) => s + l.valor, 0);
    linhas.push(`${svg("alerta")} ${atrasadas.length} conta${atrasadas.length > 1 ? "s atrasadas" : " atrasada"} · ${dinheiro(soma)}`);
  }
  if (hoje.length) linhas.push(`${svg("calendario")} Vence hoje: ${hoje.map((l) => seguro(l.descricao || l.categoria)).join(", ")}`);
  if (semana.length) linhas.push(`${svg("sino")} ${semana.length} conta${semana.length > 1 ? "s vencem" : " vence"} nos próximos 7 dias`);

  $("alertaVenc").hidden = !linhas.length;
  $("alertaVenc").classList.toggle("perigo", atrasadas.length > 0);
  $("alertaVenc").innerHTML = linhas.map((t) => `<span>${t}</span>`).join("") + `<em>Ver contas ›</em>`;
}
$("alertaVenc").addEventListener("click", () => {
  mesVisto = new Date(); mesVisto.setDate(1);
  irParaAba("abaContas");
  atualizar();
});

// Lista "por ordem de vencimento" do mês na tela
function desenharContas(doMes) {
  let contas = doMes.filter(ehConta);
  // No mês atual, mostra também as atrasadas de meses anteriores
  const atual = chaveMes(new Date());
  if (chaveMes(mesVisto) === atual) {
    contas = contas.concat(lancamentos.filter((l) => ehConta(l) && !l.pago && l.data < atual + "-01"));
  }
  contas.sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id);

  const pago = contas.filter((l) => l.pago).reduce((s, l) => s + l.valor, 0);
  const total = contas.reduce((s, l) => s + l.valor, 0);
  const pct = total ? Math.round((pago / total) * 100) : 0;
  $("contasTitulo").textContent = "Contas de " + nomeMes(mesVisto);
  $("contasPct").textContent = pct + "% pago";
  $("contasBarra").dataset.w = pct;
  contar($("contasPago"), pago);
  contar($("contasFalta"), total - pago);

  $("listaContas").innerHTML = contas.map((l, n) => {
    const sit = situacao(l);
    const d = new Date(l.data + "T12:00");
    const quando = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    return `
      <li class="item saida conta ${sit}" data-id="${l.id}" style="--i:${Math.min(n, 12)}">
        <button class="check" data-acao="pagar" aria-label="Marcar como paga">${l.pago ? svg("check") : ""}</button>
        <span class="info"><b>${iconeDe("saida", l.categoria)} ${seguro(l.descricao || l.categoria)}</b>
          <small>Vence ${quando} · <span class="pill ${sit}">${TEXTO_SITUACAO[sit]}</span></small></span>
        <span class="valor">${dinheiro(l.valor)}</span>
      </li>`;
  }).join("");
  $("vazioContas").style.display = contas.length ? "none" : "block";
}

// =====================================================
//  CONTAS FIXAS (entram sozinhas todo mês)
//  { id, nome, valor, dia, categoria, inicio: "AAAA-MM", gerados: ["AAAA-MM", ...] }
// =====================================================
function novoId() {
  let id = Date.now();
  while (lancamentos.some((l) => l.id === id)) id++;
  return id;
}

// Cria os lançamentos das fixas no mês indicado. Devolve true se criou algo.
function gerarFixas(mes) {
  let criou = false;
  config.fixas.forEach((f) => {
    if (mes < f.inicio || f.gerados.includes(mes)) return;
    const [a, m] = mes.split("-").map(Number);
    const ultimoDia = new Date(a, m, 0).getDate();
    lancamentos.push({
      id: novoId(), tipo: "saida", valor: f.valor, descricao: f.nome, categoria: f.categoria,
      data: `${mes}-${String(Math.min(f.dia, ultimoDia)).padStart(2, "0")}`, pago: false, gasto: false, fixa: f.id
    });
    f.gerados.push(mes);
    criou = true;
  });
  return criou;
}

function desenharFixas() {
  const lista = [...config.fixas].sort((a, b) => a.dia - b.dia);
  $("listaFixas").innerHTML = lista.map((f) => `
    <li data-id="${f.id}">
      <span>${iconeDe("saida", f.categoria)} ${seguro(f.nome)} <small class="dica">· dia ${f.dia}</small></span>
      <b>${dinheiro(f.valor)}</b>
      <button class="botao-mini" data-acao="editar" aria-label="Editar">${svg("lapis")}</button>
      <button class="botao-mini" data-acao="apagar" aria-label="Apagar">${svg("lixeira")}</button>
    </li>`).join("");
  // Categorias de saída para a caixinha
  const atual = $("fixaCat").value;
  $("fixaCat").innerHTML = config.categorias.saida
    .map((c) => `<option value="${seguro(c.nome)}">${iconeTexto("saida", c.nome)}${seguro(c.nome)}</option>`).join("");
  if (atual) $("fixaCat").value = atual;
  if (!$("fixaCat").value) $("fixaCat").value = "Contas";
}

$("formFixa").addEventListener("submit", (e) => {
  e.preventDefault();
  const valor = lerValor($("fixaValor").value);
  const dia = parseInt($("fixaDia").value);
  if (!(valor > 0)) return aviso("Digite um valor válido.");
  if (!(dia >= 1 && dia <= 31)) return aviso("O dia precisa ser de 1 a 31.");
  config.fixas.push({
    id: novoId(), nome: $("fixaNome").value.trim(), valor: Math.round(valor * 100) / 100, dia,
    categoria: $("fixaCat").value, inicio: chaveMes(new Date()), gerados: []
  });
  $("fixaNome").value = $("fixaValor").value = $("fixaDia").value = "";
  salvar();
  aviso("Conta fixa adicionada", "check");
  atualizar();
});

$("listaFixas").addEventListener("click", async (e) => {
  const botao = e.target.closest("button");
  if (!botao) return;
  const f = config.fixas.find((x) => x.id === Number(botao.closest("li").dataset.id));
  if (botao.dataset.acao === "apagar") {
    if (!await confirmar(`Parar de lançar "${f.nome}" todo mês?\nOs lançamentos já criados continuam.`, "Remover", true)) return;
    config.fixas = config.fixas.filter((x) => x !== f);
  } else {
    const valor = await pedir(`Novo valor de "${f.nome}":`, f.valor.toFixed(2).replace(".", ","), "decimal", 15);
    if (valor === null) return;
    const v = lerValor(valor);
    if (!(v > 0)) return aviso("Valor inválido.");
    const dia = parseInt(await pedir("Dia do vencimento:", String(f.dia), "numeric", 2));
    if (!(dia >= 1 && dia <= 31)) return aviso("Dia inválido.");
    f.valor = Math.round(v * 100) / 100;
    f.dia = dia;
    // Atualiza também os lançamentos dessa fixa que ainda não foram pagos
    lancamentos.filter((l) => l.fixa === f.id && !l.pago && l.data >= hojeISO().slice(0, 7)).forEach((l) => {
      l.valor = f.valor;
      const [a, m] = l.data.split("-").map(Number);
      l.data = `${l.data.slice(0, 7)}-${String(Math.min(dia, new Date(a, m, 0).getDate())).padStart(2, "0")}`;
    });
    aviso("Conta fixa atualizada", "check");
  }
  salvar(); atualizar();
});

// =====================================================
//  PARCELAS EM ANDAMENTO
// =====================================================
function desenharParcelas() {
  const grupos = {};
  lancamentos.filter((l) => l.grupo && l.tipo === "saida").forEach((l) => (grupos[l.grupo] = grupos[l.grupo] || []).push(l));

  let faltaTudo = 0;
  const cartoes = Object.values(grupos)
    .filter((g) => g.some((l) => !l.pago))
    .map((g) => {
      g.sort((a, b) => a.data.localeCompare(b.data));
      const abertas = g.filter((l) => !l.pago);
      // Total de parcelas vem do texto "(3/12)"; senão, do tamanho do grupo
      const m = (g[0].descricao || "").match(/\((\d+)\/(\d+)\)\s*$/);
      const total = m ? Number(m[2]) : g.length;
      const pagas = total - abertas.length;
      const falta = abertas.reduce((s, l) => s + l.valor, 0);
      faltaTudo += falta;
      const fim = new Date(g[g.length - 1].data + "T12:00").toLocaleDateString("pt-BR", { month: "short", year: "numeric" });
      const proxima = new Date(abertas[0].data + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
      return { g, nome: (g[0].descricao || g[0].categoria).replace(/\s*\(\d+\/\d+\)\s*$/, ""), total, pagas, falta, fim, proxima, proximaData: abertas[0].data };
    })
    .sort((a, b) => a.proximaData.localeCompare(b.proximaData));

  $("listaParcelas").innerHTML = cartoes.map((c, i) => {
    const pct = Math.round((c.pagas / c.total) * 100);
    return `
      <li class="meta parcela" style="--i:${i}">
        <div class="cabeca"><b>${iconeDe("saida", c.g[0].categoria)} ${seguro(c.nome)}</b><span>${dinheiro(c.g[0].valor)}/mês</span></div>
        <div class="trilho"><div class="cheio" data-w="${pct}"></div></div>
        <div class="numeros"><span>${c.pagas} de ${c.total} pagas</span><span>Termina em ${c.fim.replace(".", "").replace(" de ", "/")}</span></div>
        <p class="dica" style="margin:6px 0 0">Falta ${dinheiro(c.falta)} · próxima em ${c.proxima}</p>
      </li>`;
  }).join("");
  $("parcelasTotal").textContent = cartoes.length ? `Total que falta pagar em parcelas: ${dinheiro(faltaTudo)}` : "";
  $("vazioParcelas").style.display = cartoes.length ? "none" : "block";
}

// =====================================================
//  RECEBIDOS: MÉDIA E PLATAFORMAS
// =====================================================
// Entradas de verdade (sem dinheiro retirado de metas)
function ehRenda(l) { return l.tipo === "entrada" && l.categoria !== CAT_META; }
function rendaDoMes(chave) {
  return lancamentos.filter((l) => ehRenda(l) && l.data.startsWith(chave)).reduce((s, l) => s + l.valor, 0);
}

// Média dos 3 meses anteriores ao mês na tela (só conta meses com recebimento)
function desenharMedia() {
  const meses = [1, 2, 3].map((n) => { const d = new Date(mesVisto); d.setMonth(d.getMonth() - n); return rendaDoMes(chaveMes(d)); });
  const comDados = meses.filter((v) => v > 0);
  if (!comDados.length) { $("recebMedia").textContent = "Média dos últimos 3 meses: sem dados ainda"; return; }
  const media = comDados.reduce((s, v) => s + v, 0) / comDados.length;
  const atual = rendaDoMes(chaveMes(mesVisto));
  let texto = `Média dos últimos ${comDados.length === 3 ? 3 : comDados.length} meses: ${dinheiro(media)}`;
  if (atual && !config.oculto) {
    const p = Math.round(((atual - media) / media) * 100);
    if (p) texto += ` · este mês ${p > 0 ? "▲" : "▼"} ${Math.abs(p)}%`;
  }
  $("recebMedia").textContent = texto;
}

let periodoPlat = "mes";
function desenharPlataformas() {
  const prefixo = periodoPlat === "mes" ? chaveMes(mesVisto) : String(mesVisto.getFullYear());
  const porCat = {};
  lancamentos.filter((l) => ehRenda(l) && l.data.startsWith(prefixo))
    .forEach((l) => (porCat[l.categoria] = (porCat[l.categoria] || 0) + l.valor));
  const total = Object.values(porCat).reduce((s, v) => s + v, 0);
  const ordenado = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  const cores = ["#22c55e", "#a855f7", "#ef4444", "#3b82f6", "#f59e0b", "#14b8a6", "#ec4899", "#94a3b8"];

  $("platTotal").textContent = total
    ? `Total ${periodoPlat === "mes" ? "em " + nomeMes(mesVisto) : "em " + mesVisto.getFullYear()}: ${dinheiro(total)}`
    : "Nenhum recebimento neste período.";
  $("plataformas").innerHTML = ordenado.map(([cat, v], i) => {
    const pct = Math.round((v / total) * 100);
    const cor = cores[i % cores.length];
    return `
      <li>
        <div class="linha"><span><i class="bolinha" style="background:${cor}"></i>${iconeDe("entrada", cat)} ${seguro(cat)}</span><span>${dinheiro(v)} · ${pct}%</span></div>
        <div class="trilho"><div class="cheio" data-w="${pct}" style="background:${cor}"></div></div>
      </li>`;
  }).join("");
}
$("periodoPlat").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  periodoPlat = b.dataset.periodo;
  document.querySelectorAll("#periodoPlat button").forEach((x) => x.classList.toggle("ativo", x === b));
  desenharPlataformas();
  animarAba($("abaRecebidos"));
});

// =====================================================
//  CARTÕES
//  { id, nome, fechamento, vencimento, cor }
//  Compra no cartão = gasto com "cartao: id". O app soma as compras
//  de cada fatura e cria/atualiza uma conta "Fatura <nome>" em Contas.
// =====================================================
const CARTOES_PADRAO = [
  { id: 1, nome: "PicPay",    fechamento: 27, vencimento: 27, cor: "#21c25e" },
  { id: 2, nome: "NuBank",    fechamento: 16, vencimento: 16, cor: "#8a05be" },
  { id: 3, nome: "Crédifato", fechamento: 26, vencimento: 26, cor: "#f59e0b" }
];
const CAT_CARTAO = "Cartão de crédito";
if (!Array.isArray(config.cartoes)) config.cartoes = JSON.parse(JSON.stringify(CARTOES_PADRAO));
// Corrige os dias da primeira versão (que usava fechamento 7 dias antes)
config.cartoes.forEach((c) => {
  const antigo = { 1: [22, 29], 2: [9, 16], 3: [19, 26] }[c.id];
  const novo = CARTOES_PADRAO.find((x) => x.id === c.id);
  if (antigo && novo && c.fechamento === antigo[0] && c.vencimento === antigo[1]) {
    c.fechamento = novo.fechamento; c.vencimento = novo.vencimento;
  }
});

function cartaoPorId(id) { return config.cartoes.find((c) => c.id === id); }
function nomeCartao(id) { const c = cartaoPorId(id); return c ? c.nome : "Cartão"; }

// Mês da fatura (AAAA-MM do vencimento) em que cai uma compra feita na data "iso"
function mesDaFatura(c, iso) {
  const [a, m, d] = iso.split("-").map(Number);
  let mais = d > c.fechamento ? 1 : 0;          // depois do fechamento: próxima fatura
  if (c.vencimento < c.fechamento) mais++;        // paga no mês seguinte ao fechamento
  return chaveMes(new Date(a, m - 1 + mais, 1));
}
// Número do mês (para montar ids fixos das faturas)
function numeroMes(chave) { const [a, m] = chave.split("-").map(Number); return (a - 2000) * 12 + m; }

// Cria/atualiza/remove as contas "Fatura ..." conforme as compras. Devolve true se mudou algo.
function sincronizarFaturas() {
  let mudou = false;
  const totais = {}; // "idCartao|AAAA-MM" -> soma
  lancamentos.forEach((l) => {
    if (l.tipo !== "saida" || !l.cartao) return;
    const c = cartaoPorId(l.cartao);
    if (!c) return;
    const chave = c.id + "|" + mesDaFatura(c, l.data);
    totais[chave] = Math.round(((totais[chave] || 0) + l.valor) * 100) / 100;
  });
  if (Object.keys(totais).length && !config.categorias.saida.some((x) => x.nome === CAT_CARTAO)) {
    config.categorias.saida.push({ nome: CAT_CARTAO, icone: "i:cartao" });
    mudou = true;
  }
  // Cria ou atualiza
  Object.entries(totais).forEach(([chave, total]) => {
    const [idC, mes] = chave.split("|");
    const c = cartaoPorId(Number(idC));
    const id = c.id * 10000 + numeroMes(mes);
    const [a, m] = mes.split("-").map(Number);
    const data = `${mes}-${String(Math.min(c.vencimento, new Date(a, m, 0).getDate())).padStart(2, "0")}`;
    const descricao = "Fatura " + c.nome;
    const f = lancamentos.find((l) => l.id === id);
    if (!f) {
      lancamentos.push({ id, tipo: "saida", valor: total, descricao, categoria: CAT_CARTAO, data, pago: false, gasto: false, fatura: { cartao: c.id, mes } });
      mudou = true;
    } else if (f.valor !== total || f.data !== data || f.descricao !== descricao) {
      Object.assign(f, { valor: total, data, descricao }); // mantém se já estava paga
      mudou = true;
    }
  });
  // Remove faturas que ficaram sem compras (se ainda não foram pagas)
  const antes = lancamentos.length;
  lancamentos = lancamentos.filter((l) => !l.fatura || l.pago || totais[l.fatura.cartao + "|" + l.fatura.mes]);
  return mudou || lancamentos.length !== antes;
}

// Opções do campo "Pagamento" no formulário
function preencherPagamento(escolhido) {
  $("pagamento").innerHTML = `<option value="">Dinheiro / Pix / Débito</option>` +
    config.cartoes.map((c) => `<option value="${c.id}">Cartão ${seguro(c.nome)}</option>`).join("");
  $("pagamento").value = escolhido ? String(escolhido) : "";
}
$("pagamento").addEventListener("change", mostrarParcelas);

function desenharCartoes() {
  const mes = chaveMes(mesVisto);
  const hoje = hojeISO();
  $("listaCartoes").innerHTML = config.cartoes.map((c, i) => {
    const compras = lancamentos
      .filter((l) => l.tipo === "saida" && l.cartao === c.id && mesDaFatura(c, l.data) === mes)
      .sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id);
    const total = compras.reduce((s, l) => s + l.valor, 0);
    const fatura = lancamentos.find((l) => l.id === c.id * 10000 + numeroMes(mes));
    const [a, m] = mes.split("-").map(Number);
    const vence = `${String(Math.min(c.vencimento, new Date(a, m, 0).getDate())).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
    const sit = fatura ? situacao(fatura) : "";
    const etiqueta = sit ? `<span class="pill ${sit}">${TEXTO_SITUACAO[sit]}</span>` : "";
    const lista = compras.map((l) => `
      <li data-id="${l.id}">
        <span>${new Date(l.data + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</span>
        <b>${seguro(l.descricao || l.categoria)}</b>
        <em>${dinheiro(l.valor)}</em>
      </li>`).join("");
    return `
      <li class="meta cartao-item" data-id="${c.id}" style="--i:${i};--c:${c.cor || corPorNome(c.nome)}">
        <div class="cabeca">
          <b>${desenharIcone("i:cartao", c.cor || corPorNome(c.nome))} ${seguro(c.nome)}</b>
          <span class="acoes-mini">
            <button class="botao-mini" data-acao="editar" aria-label="Editar cartão">${svg("lapis")}</button>
            <button class="botao-mini" data-acao="apagar" aria-label="Apagar cartão">${svg("lixeira")}</button>
          </span>
        </div>
        <p class="valor-fatura">${dinheiro(total)}</p>
        <p class="dica" style="margin:0">Fatura de ${nomeMes(mesVisto)} · paga em ${vence} ${etiqueta}</p>
        <p class="dica" style="margin:2px 0 8px">${c.fechamento === c.vencimento ? `Fecha e paga dia ${c.vencimento}` : `Fecha dia ${c.fechamento} · paga dia ${c.vencimento}`}</p>
        ${compras.length ? `<ul class="compras">${lista}</ul>` : `<p class="dica">Nenhuma compra nesta fatura.</p>`}
        <button class="botao secundario lancar" data-acao="compra">${svg("mais")} Compra no ${seguro(c.nome)}</button>
      </li>`;
  }).join("");
}

$("listaCartoes").addEventListener("click", async (e) => {
  const card = e.target.closest(".cartao-item");
  if (!card) return;
  const c = cartaoPorId(Number(card.dataset.id));
  // Tocar numa compra: abre para editar
  const compra = e.target.closest(".compras li");
  if (compra) return abrirForm(lancamentos.find((l) => l.id === Number(compra.dataset.id)));
  const acao = e.target.closest("[data-acao]")?.dataset.acao;
  if (acao === "compra") {
    abrirForm(null, { titulo: "Compra no " + c.nome, cartao: c.id, descricao: "" });
  } else if (acao === "apagar") {
    if (!await confirmar(`Apagar o cartão "${c.nome}"?\nAs compras viram gastos comuns e as faturas não pagas somem de Contas.`, "Apagar", true)) return;
    lancamentos.forEach((l) => { if (l.cartao === c.id) l.cartao = null; });
    config.cartoes = config.cartoes.filter((x) => x !== c);
    salvar(); atualizar();
  } else if (acao === "editar") {
    const nome = await pedir("Nome do cartão:", c.nome, "text", 25);
    if (nome === null || !nome.trim()) return;
    const fecha = parseInt(await pedir("Dia em que a fatura FECHA:", String(c.fechamento), "numeric", 2));
    if (!(fecha >= 1 && fecha <= 31)) return aviso("Dia inválido.");
    const vence = parseInt(await pedir("Dia em que você PAGA a fatura:", String(c.vencimento), "numeric", 2));
    if (!(vence >= 1 && vence <= 31)) return aviso("Dia inválido.");
    Object.assign(c, { nome: nome.trim(), fechamento: fecha, vencimento: vence });
    salvar(); atualizar();
    aviso("Cartão atualizado", "check");
  }
});

$("formCartao").addEventListener("submit", (e) => {
  e.preventDefault();
  const fecha = parseInt($("cartaoFecha").value), vence = parseInt($("cartaoVence").value);
  if (!(fecha >= 1 && fecha <= 31 && vence >= 1 && vence <= 31)) return aviso("Os dias precisam ser de 1 a 31.");
  const id = Math.max(0, ...config.cartoes.map((c) => c.id)) + 1;
  config.cartoes.push({ id, nome: $("cartaoNome").value.trim(), fechamento: fecha, vencimento: vence, cor: PALETA[id % PALETA.length] });
  $("cartaoNome").value = $("cartaoFecha").value = $("cartaoVence").value = "";
  salvar(); atualizar();
  aviso("Cartão adicionado", "check");
});

// Troca de aba por código (usado pelo aviso de vencimento)
function irParaAba(id) { mostrarAba(id); }

// ----- FUNCIONAR OFFLINE -----
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// ----- INICIAR -----
preencherIcones();
migrarIcones();
aplicarTema();
migrarPago();
migrarGastos();
garantirCatReceb();
$("catIcone").innerHTML = svg($("catIcone").dataset.valor);
$("recebData").value = hojeISO();
montarTeclado();
atualizarBotoesPin();
desenharEditorCategorias();
atualizar();
bloquear();
