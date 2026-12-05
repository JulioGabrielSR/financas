// =====================================================
//  ÍCONES DO APP (desenhos em SVG, no lugar dos emojis)
//  Cada ícone é um desenho de 24x24 feito com linhas.
//  Para usar no HTML: <i data-ic="nome"></i>
// =====================================================
const ICONES = {
  // ----- Interface -----
  extrato:   '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  recibo:    '<path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  carteira:  '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10.5h18"/><path d="M16 15h2"/><path d="M6.5 6l9.5-3 1 3"/>',
  grafico:   '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-8"/>',
  alvo:      '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  medidor:   '<path d="M3.5 17a9 9 0 1 1 17 0"/><path d="M12 14l4-5"/><circle cx="12" cy="14" r="1.6"/><path d="M6 19h12"/>',
  ajustes:   '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  olho:      '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  olhoFechado: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  esquerda:  '<path d="M15 18l-6-6 6-6"/>',
  direita:   '<path d="M9 18l6-6-6-6"/>',
  mais:      '<path d="M12 5v14M5 12h14"/>',
  lixeira:   '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/><path d="M10 11v5M14 11v5"/>',
  lapis:     '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  check:     '<path d="M5 12.5l4.5 4.5L19 7"/>',
  digital:   '<path d="M12 11v3a8 8 0 0 1-1.5 4.5"/><path d="M8.5 9.5a3.5 3.5 0 0 1 7 1.5v1a12 12 0 0 1-.8 4.5"/><path d="M6 12a6 6 0 0 1 11.2-3"/><path d="M5.2 16.5a10 10 0 0 0 .8-3.5"/><path d="M18 12.5a14 14 0 0 1-.6 4"/><path d="M4.5 8.5A8 8 0 0 1 19 7.5"/>',
  cadeado:   '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  sino:      '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  alerta:    '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  calendario:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  relogio:   '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  busca:     '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  cima:      '<path d="M12 19V5M6 11l6-6 6 6"/>',
  baixo:     '<path d="M12 5v14M6 13l6 6 6-6"/>',
  sobe:      '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  desce:     '<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
  igual:     '<path d="M5 9h14M5 15h14"/>',
  festa:     '<path d="M4 20l4-12 8 8z"/><path d="M14 4l1 2M20 10l-2 1M18 3l-1 3M21 6l-3 1"/>',
  apagar:    '<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12 9l6 6M18 9l-6 6"/>',
  paleta:    '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5-1.5-2-1.5-3.5S14 13 15.5 13H18a3 3 0 0 0 3-3c0-4-4-7-9-7z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',

  // ----- Categorias -----
  comida:    '<path d="M4 3v6a3 3 0 0 0 6 0V3M7 12v9"/><path d="M17 21V3c-2 1.5-3 4-3 8h3"/>',
  carrinho:  '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h12L22 7H6.2"/>',
  onibus:    '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M7 18v3M17 18v3"/><circle cx="8" cy="14.5" r=".8"/><circle cx="16" cy="14.5" r=".8"/>',
  carro:     '<path d="M5 13l1.5-4.5A2 2 0 0 1 8.4 7h7.2a2 2 0 0 1 1.9 1.5L19 13"/><rect x="3" y="13" width="18" height="5" rx="2"/><path d="M6 18v2M18 18v2"/>',
  combustivel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10"/><path d="M14 8h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  casa:      '<path d="M3 11l9-8 9 8"/><path d="M5 10v11h14V10"/><path d="M10 21v-6h4v6"/>',
  raio:      '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  saude:     '<path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z"/>',
  controle:  '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.5" cy="11.5" r=".8"/><circle cx="17.5" cy="13.5" r=".8"/>',
  sacola:    '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  livro:     '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/>',
  tv:        '<rect x="2" y="6" width="20" height="13" rx="2.5"/><path d="M8 2l4 4 4-4"/>',
  caixa:     '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  cartao:    '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/>',
  banco:     '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>',
  familia:   '<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5a5 5 0 0 1 5 5"/>',
  pata:      '<circle cx="7" cy="8" r="1.8"/><circle cx="12" cy="5.5" r="1.8"/><circle cx="17" cy="8" r="1.8"/><circle cx="4.5" cy="13" r="1.6"/><circle cx="19.5" cy="13" r="1.6"/><path d="M12 11c-3 0-6 4.5-6 7a2.5 2.5 0 0 0 3.5 2.3c1.6-.7 3.4-.7 5 0A2.5 2.5 0 0 0 18 18c0-2.5-3-7-6-7z"/>',
  tesoura:   '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.2 8.2L20 20M8.2 15.8L20 4"/>',
  dinheiro:  '<rect x="2" y="6" width="20" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  maleta:    '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  camera:    '<rect x="2" y="6" width="14" height="12" rx="2.5"/><path d="M16 10l6-3.5v11L16 14"/>',
  presente:  '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13"/><path d="M12 8C10 3 6 4 7.5 6.5 8.3 8 12 8 12 8zM12 8c2-5 6-4 4.5-1.5C15.7 8 12 8 12 8z"/>',
  play:      '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>',
  chat:      '<path d="M4 3h16v11l-4 4h-4l-3 3v-3H4z"/><path d="M10 7v4M15 7v4"/>',
  filme:     '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
  megafone:  '<path d="M3 10v4h4l9 5V5L7 10z"/><path d="M19.5 9a4 4 0 0 1 0 6"/><path d="M7 14l1.5 6"/>',
  wifi:      '<path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0"/><path d="M12 19h.01"/>',
  celular:   '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  estrela:   '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  cafe:      '<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h2a2 2 0 0 1 0 4h-2M8 2v3M12 2v3"/>',
  aviao:     '<path d="M10.5 13.5L3 11l2-2 7 1 4.5-4.5a2.1 2.1 0 0 1 3 3L15 13l1 7-2 2-2.5-7.5"/>',
  musica:    '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  porco:     '<path d="M19 9.5c1 .5 2 1.5 2 3.5h-2c-.5 2-2 3.3-3 4V20h-3v-2h-3v2H7v-3c-2-1.3-3-3.3-3-5.5C4 7.5 7.5 5 12 5c1.5 0 3 .3 4 .8L18.5 4v4z"/><circle cx="15.5" cy="10" r=".8"/>',
  troca:     '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>'
};

// Ícones que aparecem no seletor de categorias (Ajustes)
const ICONES_CATEGORIA = [
  "comida", "carrinho", "cafe", "onibus", "carro", "combustivel", "aviao", "casa", "raio", "wifi",
  "celular", "saude", "controle", "musica", "sacola", "livro", "tv", "cartao", "banco", "recibo",
  "familia", "pata", "tesoura", "presente", "dinheiro", "maleta", "camera", "play", "chat", "filme",
  "megafone", "estrela", "porco", "troca", "caixa"
];

// Ícone e cor sugeridos para as categorias conhecidas (pelo nome)
const MAPA_CATEGORIAS = {
  "Alimentação": "comida", "Mercado": "carrinho", "Transporte": "onibus", "Casa": "casa",
  "Contas": "raio", "Saúde": "saude", "Lazer": "controle", "Diversão": "controle", "Compras": "sacola",
  "Educação": "livro", "Assinaturas": "tv", "Outros": "caixa", "Salário": "dinheiro",
  "Freelance": "maleta", "Canal/Lives": "camera", "Presente": "presente",
  "Cartão de crédito": "cartao", "Impostos": "recibo", "Empréstimos": "banco", "Família": "familia",
  "Pets": "pata", "Beleza": "tesoura", "Recebimento": "dinheiro",
  "Incentive": "megafone", "Cinefy": "filme", "YouTube": "play", "Twitch": "chat",
  "Gasolina": "combustivel", "Farmácia": "saude", "Carnes": "carrinho", "Combustível": "combustivel"
};

// Cores fixas para algumas categorias (as outras recebem uma cor pelo nome)
const CORES_CATEGORIAS = {
  "YouTube": "#ef4444", "Twitch": "#9146ff", "Cinefy": "#f59e0b", "Incentive": "#10b981",
  "Contas": "#eab308", "Mercado": "#22c55e", "Alimentação": "#f97316", "Saúde": "#ec4899",
  "Transporte": "#3b82f6", "Casa": "#8b5cf6", "Metas": "#6366f1"
};
const PALETA = ["#f97316", "#3b82f6", "#a855f7", "#14b8a6", "#ec4899", "#eab308", "#06b6d4", "#84cc16", "#f43f5e", "#6366f1"];

// Cor de uma categoria: fixa se estiver na lista, senão calculada pelo nome
function corPorNome(nome) {
  if (CORES_CATEGORIAS[nome]) return CORES_CATEGORIAS[nome];
  let h = 0;
  for (const ch of String(nome)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

// Devolve o <svg> de um ícone
function svg(nome, classe = "") {
  return `<svg class="ic ${classe}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome] || ICONES.caixa}</svg>`;
}

// Preenche todos os <i data-ic="..."> da página com o desenho
function preencherIcones(raiz = document) {
  raiz.querySelectorAll("[data-ic]").forEach((el) => (el.innerHTML = svg(el.dataset.ic)));
}
