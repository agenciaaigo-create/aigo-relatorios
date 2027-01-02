import { useState, useEffect, useRef, useMemo, createContext, useContext, Fragment } from "react";

// Ocultar valores (como no app do banco): "R$ -------" no lugar dos números
const OcultarCtx = createContext(false);
const TRACOS = "R$\u00a0\u2011\u2011\u2011\u2011\u2011\u2011\u2011";   // espaço e hífens que não quebram linha
const esconderValores = t => typeof t === "string" ? t.replace(/[+−-]?R\$\s?[\d.]+(,\d{2})?/g, TRACOS) : t;

// ── Estrutura igual à planilha "Financeiro Empresa" ────────────────────────
const CLIENTS = [
  "Aline","Americana","AP Engenharia","Bioessência","Coperfarma",
  "Doma Cosméticos","Dra. Gisele","Fran Cendron","Ingalimp",
  "Leda","Manu Arquitetura","Marcela - Lash e Brown","Mari Garcia","Murilo Bianco",
  "Nathalia","Petshop","Suellem","Vikce","Wood",
];

const MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

// Chips: [valor, fundo, texto]
const CHIPS = {
  forma: [
    ["Pix", "#D7EFD9", "#1E7B34"],
    ["Sicoob", "#0E6B3B", "#FFFFFF"],
    ["Nubank", "#E4D7FA", "#6A2DC2"],
    ["Mercado Pago", "#1F5FBF", "#FFFFFF"],
    ["Cartão", "#E8EAED", "#3C4043"],
    ["Dinheiro", "#FFF1C2", "#8A6500"],
    ["Parcelado", "#DCE8FB", "#1F5FBF"],
    ["Outro", "#E8EAED", "#3C4043"],
  ],
  // Pessoal: categorias da sua planilha
  classeCasa: [
    ["Fixo", "#1F5FBF", "#FFFFFF"],
    ["Parcela", "#DCE8FB", "#1F4E79"],
    ["Extra", "#FFE9A8", "#8A6500"],
  ],
  classeExtra: [
    ["pessoal", "#3E2723", "#FFFFFF"],
    ["coisa p/ casa", "#ECECEC", "#333333"],
  ],
  // Pessoal: grupos do gráfico "para onde foi" — [nome, cor] (paleta categórica validada, ordem fixa)
  grupo: [
    ["Casa e contas", "#2a78d6"],
    ["Carro e transporte", "#eb6834"],
    ["Saúde", "#1baf7a"],
    ["Coisas p/ casa", "#eda100"],
    ["Pessoal", "#e87ba4"],
    ["Estudos", "#008300"],
    ["Assinaturas e celular", "#6250d6"],
    ["Mercado e dia a dia", "#e34948"],
    ["Outros", "#9A94AC"],
  ],
  status: [
    ["pago", "#D7EFD9", "#1E7B34", "Pago"],
    ["nao_pago", "#FBD9DB", "#C62828", "Não pago"],
  ],
  // Categorias de gasto: [nome, cor] — paleta categórica validada, ordem fixa
  categoria: [
    ["Equipe e salários", "#2a78d6"],
    ["Impostos e encargos", "#eb6834"],
    ["Estrutura do estúdio", "#1baf7a"],
    ["Ferramentas e assinaturas", "#eda100"],
    ["Dívidas e financiamentos", "#e87ba4"],
    ["Investimentos", "#008300"],
    ["Marketing e anúncios", "#6250d6"],
    ["Maringá e viagens", "#e34948"],
    ["Outros", "#9A94AC"],
  ],
  servico: [
    ["Social Media", "#1F5FBF", "#FFFFFF"],
    ["Fotografia", "#5B2BA6", "#FFFFFF"],
    ["Natal", "#C62828", "#FFFFFF"],
    ["Outro", "#E8EAED", "#3C4043"],
  ],
  tipo: [
    ["Marketing", "#F6A15B", "#4A2200"],
    ["Casamento", "#F9CFD8", "#C2185B"],
    ["Sinal", "#C62828", "#FFFFFF"],
    ["Todas as fotos", "#4E342E", "#FFFFFF"],
    ["Foto Extra", "#ECECEC", "#333333"],
    ["Gestante", "#2E7D7D", "#FFFFFF"],
    ["Ensaio", "#F3E2B3", "#7A5B00"],
    ["Aniversário", "#FDE0EF", "#AD1457"],
    ["Outro", "#E8EAED", "#3C4043"],
  ],
};
const OPTS = Object.fromEntries(Object.entries(CHIPS).map(([k, v]) => [k, v.map(o => o[0])]));
const COR_CAT = { ...Object.fromEntries(CHIPS.grupo), ...Object.fromEntries(CHIPS.categoria) };

// Categorias criadas por você ("＋ Nova categoria…"). Vêm dos próprios lançamentos, então sincronizam junto.
const CAT_EXTRA = { empresa:[], pessoal:[] };
const CORES_EXTRA = ["#0f8b8d", "#a0522d", "#8e44ad", "#c2185b", "#5d7a1f", "#1f3a93", "#b8860b", "#00838f", "#6d4c41", "#d81b60"];
const CAT_LEGADO = ["Investimento", "Maringá"];
const catPadrao = esp => esp === "pessoal" ? OPTS.grupo : OPTS.categoria;
const listaCat = esp => { const p = catPadrao(esp); return [...p.filter(c => c !== "Outros"), ...CAT_EXTRA[esp], "Outros"]; };
// Cores escolhidas por você (🎨 Cores), por lado: "empresa|Investimentos" → "#c2185b"
const COR_USER = {};
let ESP_ATUAL = "empresa";
const PALETA = ["#2a78d6", "#1f3a93", "#00838f", "#0f8b8d", "#1baf7a", "#008300", "#5d7a1f", "#eda100", "#b8860b",
  "#eb6834", "#e34948", "#c2185b", "#e87ba4", "#8e44ad", "#6250d6", "#a0522d", "#6d4c41", "#9A94AC"];
const CoresCtx = createContext(null);
const corPadrao = n => COR_CAT[n] || CORES_EXTRA[Math.max(0, [...CAT_EXTRA.empresa, ...CAT_EXTRA.pessoal].indexOf(n)) % CORES_EXTRA.length];
const corCat = (n, esp = ESP_ATUAL) => COR_USER[`${esp}|${n}`] || corPadrao(n);
// Listas coloridas das Receitas (Serviço, Fotografia): cor escolhida, ou a de uma categoria com o mesmo nome (ex.: Natal)
const corChip = (f, v) => v ? (COR_USER[`${f}|${v}`] || (!CHIPS[f]?.some(o => o[0] === v) && (COR_USER[`empresa|${v}`] || COR_USER[`pessoal|${v}`])) || null) : null;
const textoSobre = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return .299 * r + .587 * g + .114 * b > .62 ? "#2A2140" : "#FFFFFF"; };
const ABAS_CHIP = [["servico", "Serviço"], ["tipo", "Fotografia"]];
const NOVA_CAT = "__nova__";
function pedirNovaCategoria(esp) {
  const nome = (window.prompt(`Nova categoria (${esp === "pessoal" ? "🏠 Pessoal" : "🏢 Empresa"}):`) || "").trim().replace(/\s+/g, " ");
  if (!nome) return "";
  const existe = listaCat(esp).find(c => c.toLowerCase() === nome.toLowerCase());
  if (existe) return existe;
  const novo = nome[0].toUpperCase() + nome.slice(1);
  CAT_EXTRA[esp] = [...CAT_EXTRA[esp], novo];
  return novo;
}
// Opções criadas nas listas coloridas (Forma, Serviço, Fotografia, categorias do Pessoal)
const CHIP_EXTRA = { forma:[], servico:[], tipo:[], classeCasa:[], classeExtra:[] };
const CHIP_ONDE = { servico:"receita", tipo:"receita", classeCasa:"p_casa", classeExtra:"p_extra" };
const CHIP_PERGUNTA = { forma:"Nova forma de pagamento:", servico:"Novo serviço:", tipo:"Nova opção de Fotografia:",
  classeCasa:"Nova categoria (Gastos Casa):", classeExtra:"Nova categoria (Parcelas e Gastos Extras):" };
const opcoesChip = f => [...OPTS[f], ...(CHIP_EXTRA[f] || [])];
function pedirNovaOpcao(f) {
  const nome = (window.prompt(CHIP_PERGUNTA[f] || "Nova opção:") || "").trim().replace(/\s+/g, " ");
  if (!nome) return "";
  const existe = opcoesChip(f).find(o => o.toLowerCase() === nome.toLowerCase() || (chipOf(f, o)?.[3] || "").toLowerCase() === nome.toLowerCase());
  if (existe) return existe;
  CHIP_EXTRA[f] = [...CHIP_EXTRA[f], nome];
  return nome;
}

// Recalcula as categorias criadas a partir dos lançamentos
function atualizarCatExtra(rows) {
  Object.keys(CHIP_EXTRA).forEach(f => {
    const achadas = new Set(rows.filter(r => r[f] && (!CHIP_ONDE[f] || r.secao === CHIP_ONDE[f]) && !OPTS[f].includes(r[f])).map(r => r[f]));
    CHIP_EXTRA[f] = [...new Set([...CHIP_EXTRA[f].filter(o => achadas.has(o)), ...achadas])];
  });
  const out = { empresa:new Set(), pessoal:new Set() };
  rows.forEach(r => {
    if (!r.categoria || r.secao === "receita") return;
    const esp = espacoDe(r.secao);
    if (!catPadrao(esp).includes(r.categoria) && !CAT_LEGADO.includes(r.categoria)) out[esp].add(r.categoria);
  });
  // mantém as recém-criadas (ainda sem lançamento salvo) e a ordem de criação
  ["empresa", "pessoal"].forEach(esp => {
    CAT_EXTRA[esp] = [...new Set([...CAT_EXTRA[esp].filter(c => out[esp].has(c)), ...out[esp]])];
  });
}

// Pessoal: sugere o grupo pelo nome (e pela categoria da planilha, quando ajuda)
const REGRAS_GRUPO = [
  ["Saúde", /sa[uú]de|m[eé]dic|dentista|farm[aá]cia|rem[eé]dio|exame|terapia|academia|psic/],
  ["Estudos", /fies|faculdade|curso|escola|mensalidade escolar|livro|material escolar/],
  ["Carro e transporte", /carro|seguro|nutag|sem parar|conectcar|combust|abastec|\bposto\b|gasolina|etanol|ped[aá]gio|uber|[oô]nibus|passagem|ipva|licenciamento|mec[aâ]nic|estacionamento/],
  ["Assinaturas e celular", /openai|chatgpt|anthropic|claude|apple\.com|iof de compra internacional|netflix|spotify|youtube|prime|disney|hbo|globoplay|celular|recarga|cr[eé]dito celular|icloud|assinatura|streaming/],
  ["Mercado e dia a dia", /mercado|supermercado|katuxa|padaria|a[cç]ougue|feira|ifood|lanche|restaurante|almo[cç]o|janta|caf[eé]/],
  ["Casa e contas", /aluguel|caixa|financiamento|condom[ií]nio|energia|\bluz\b|[aá]gua|internet|g[aá]s|ilda|diarista|iptu/],
  ["Coisas p/ casa", /port[aã]o|placa solar|tinta|riotintas|m[oó]vel|eletro|geladeira|fog[aã]o|sof[aá]|cama|colch[aã]o|panela|reforma|constru|casa|decora/],
  ["Pessoal", /renner|riachuelo|shein|zara|marisa|hering|\bc&a\b|roupa|saia|blusa|brusinha|conjunto|t[eê]nis|sapato|cabelo|unha|presente|raquete|livelo|viagem|lazer/],
];
function sugerirGrupo(descricao = "", classe = "") {
  const d = descricao.toLowerCase();
  const achou = REGRAS_GRUPO.find(([, re]) => re.test(d));
  if (achou) return achou[0];
  if (classe === "coisa p/ casa") return "Coisas p/ casa";
  if (classe === "pessoal") return "Pessoal";
  return "Outros";
}

// Sugere a categoria pelo nome do gasto (a ordem importa: "Alessa Tráfego" é equipe, não anúncio)
const REGRAS_CAT = [
  ["Maringá e viagens", /maring|ped[aá]gio|nutag|sem parar|conectcar|combust|abastec|\bposto\b|gasolina|etanol|uber|viagem|hotel|passagem/],
  ["Impostos e encargos", /\bfgts\b|\binss\b|\bdas\b|contador|contabil|imposto|\biss\b|darf|simples nacional|irpf|tributo/],
  ["Dívidas e financiamentos", /empr[eé]stimo|cons[oó]rcio|financiamento|juros/],
  ["Equipe e salários", /sal[aá]rio|pr[oó][ -]?labore|alessa|kamilly|mikaelly|ilda|freela|funcion|equipe|vale|f[eé]rias|13º|décimo/],
  ["Estrutura do estúdio", /aluguel|[aá]gua|energia|\bluz\b|internet|condom[ií]nio|telefone|limpeza|iptu/],
  ["Ferramentas e assinaturas", /adobe|canva|capcut|icloud|apple\.com|openai|anthropic|iof de compra internacional|google|drive|\bsite\b|dom[ií]nio|hospedagem|assinatura|notion|figma|chatgpt|claude|lightroom|spotify|software|app\b/],
  ["Marketing e anúncios", /an[uú]ncio|\bads\b|facebook|meta|instagram|impulsion|tr[aá]fego pago|marketing|brinde/],
  ["Investimentos", /investimento|equipamento|c[aâ]mera|lente|mesa|cadeira|notebook|computador|m[oó]vel|est[uú]dio|ilumina|trip[eé]/],
];
function sugerirCategoria(descricao = "", antiga = "") {
  if (antiga === "Investimento") return "Investimentos";
  if (antiga === "Maringá") return "Maringá e viagens";
  const d = descricao.toLowerCase();
  const achou = REGRAS_CAT.find(([, re]) => re.test(d));
  return achou ? achou[0] : "Outros";
}
// Na sua planilha, Parcelas e Extras usa outras categorias; ao copiar, convertemos
const CAT_PLANILHA = { "Investimentos":"Investimento", "Maringá e viagens":"Maringá" };

const COL = {
  dia:       { label:"Dia", w:36, kind:"dia" },
  descricao: { label:"Descrição", w:118, kind:"text" },
  valor:     { label:"Valor", w:92, kind:"money" },
  p80:       { label:"80% empresa", w:84, kind:"calc", calc:r => r.valor * .8 },
  p20:       { label:"20% empresa", w:84, kind:"calc", calc:r => r.valor * .2 },
  forma:     { label:"Forma", w:86, kind:"chip" },
  status:    { label:"Status", w:86, kind:"chip" },
  categoria: { label:"Categoria", w:146, kind:"cat" },
  classeCasa:  { label:"Categoria", w:96, kind:"chip" },
  classeExtra: { label:"Categoria", w:108, kind:"chip" },
  servico:   { label:"Serviço", w:106, kind:"chip" },
  tipo:      { label:"Fotografia", w:110, kind:"chip" },
  info:      { label:"Info", w:48, kind:"text" },
  infoRec:   { label:"Info", w:140, kind:"text", campo:"info" },   // Receitas: Info mais larga
};

// cols = o que aparece na tela; copia = a ordem das colunas da sua planilha (para colar)
const SECTIONS = {
  fixo:     { title:"Gastos Fixos",      cols:["dia","descricao","valor","categoria","forma","status","info"], copia:["dia","descricao","valor","forma","status","info"] },
  variavel: { title:"Gastos Variáveis",  cols:["dia","descricao","valor","categoria","forma","status","info"], copia:["dia","descricao","valor","forma","status","info"] },
  extra:    { title:"Parcelas e Extras", cols:["dia","descricao","valor","categoria","forma","status","info"], copia:["dia","descricao","valor","categoria","status","forma","info"] },
  receita:  { title:"Receitas",          cols:["dia","descricao","valor","p80","p20","servico","tipo","infoRec"], copia:["dia","descricao","valor","p80","p20","servico","tipo","forma","info"] },
};
const GASTOS = ["fixo","variavel","extra"];

// ── Pessoal: mesma ideia, com as tabelas da sua planilha pessoal ──
Object.assign(SECTIONS, {
  p_fixo:  { title:"Gastos Fixos",             cols:["dia","descricao","valor","forma","status","info"],         copia:["dia","descricao","valor","forma","status","info"] },
  p_casa:  { title:"Gastos Casa",              cols:["dia","descricao","valor","classeCasa","status","forma","info"],   copia:["dia","descricao","valor","classeCasa","status","forma","info"] },
  p_extra: { title:"Parcelas e Gastos Extras", cols:["dia","descricao","valor","forma","status","categoria","info"], copia:["dia","descricao","valor","forma","status","categoria","info"] },
});
const ESPACOS = {
  empresa: { nome:"Empresa", icone:"🏢", secoes:["fixo","variavel","extra","receita"] },
  pessoal: { nome:"Pessoal", icone:"🏠", secoes:["p_fixo","p_casa","p_extra"] },
};
const espacoDe = secao => secao.startsWith("p_") ? "pessoal" : "empresa";
// Troca um lançamento de lado (Empresa ↔ Pessoal), escolhendo a tabela equivalente
const PARA_LADO = { pessoal:{ fixo:"p_fixo", variavel:"p_extra", extra:"p_extra" }, empresa:{ p_fixo:"fixo", p_casa:"variavel", p_extra:"extra" } };
const trocarLado = (r, lado) => espacoDe(r.secao) === lado || !PARA_LADO[lado][r.secao] ? r
  : normalize({ ...r, secao:PARA_LADO[lado][r.secao], categoria:"" });

const STORAGE_KEY = "aigo-financeiro-v2";
const REVIEW_KEY = "aigo-financeiro-conferencia";   // o que a IA leu e ainda não foi salvo
const HIST_KEY = "aigo-financeiro-historico";       // últimas importações (para conferir/desfazer)
const APAG_KEY = "aigo-financeiro-apagados";        // o que foi excluído (para excluir também nos outros aparelhos)

// Identifica este aparelho (para juntar o mesmo lançamento feito em dois aparelhos)
const DISP = (() => {
  try { let d = localStorage.getItem("aigo-fin-disp"); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem("aigo-fin-disp", d); } return d; }
  catch { return "sem-id"; }
})();
const lerJSON = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? def; } catch { return def; } };

// Paleta (mesma da planilha)
const P = {
  roxo: "#3B1C7E", roxo2: "#4C27A0", lilas: "#C9BCF0", lilasClaro: "#EEE9FB",
  bg: "#F4F3F7", papel: "#FFFFFF", linha: "#ECE9F2", tinta: "#1F1633", suave: "#6E6685",
  verde: "#1E7B34", vermelho: "#C62828", laranja: "#E07020", zebra:"#FBFAFD", thBg:"#F7F5FB", acento:"#4C27A0",
};
const FONT = "'Montserrat',sans-serif";
// Ícones de traço fino (mesmo estilo em todo o site)
const ICONES = {
  empresa:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/>',
  casa:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  invest:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  sair:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  lua:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sol:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  carteira:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M16 13h2M3 10h18M6 6V4h12v2"/>',
  recibo:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  alvo:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>',
  relogio:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  repete:'<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  check:'<path d="M20 6 9 17l-5-5"/>', grafico:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', copiar:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  mais:'<path d="M12 5v14M5 12h14"/>', menu:'<path d="M4 7h16M4 12h16M4 17h16"/>', fechar:'<path d="M6 6l12 12M18 6L6 18"/>',
  disco:'<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  pessoas:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 11.5a3 3 0 1 0 0-6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
  pino:'<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  estrela:'<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  calendario:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M12 13.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z"/>', nuvem:'<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9z"/>', upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
};
function Ic({ n, s = 16, w = 1.8, style }) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    style={{ flex:"0 0 auto", ...style }} dangerouslySetInnerHTML={{ __html: ICONES[n] }}/>;
}
// Tema: as cores ficam em P (e nos estilos prontos abaixo); trocar o tema muda os valores e a tela redesenha
const TEMA_CLARO = { roxo:"#3B1C7E", roxo2:"#4C27A0", lilas:"#C9BCF0", lilasClaro:"#EEE9FB", bg:"#F4F3F7", papel:"#FFFFFF", linha:"#ECE9F2", tinta:"#1F1633", suave:"#6E6685",
  verde:"#1E7B34", vermelho:"#C62828", laranja:"#E07020", zebra:"#FBFAFD", thBg:"#F7F5FB", acento:"#4C27A0" };
const TEMA_ESCURO = { roxo:"#B49BFF", roxo2:"#9C7CF5", lilas:"#4A3F6B", lilasClaro:"#2A2340", bg:"#13111A", papel:"#1C1926", linha:"#2E2A3B", tinta:"#EEEAF7", suave:"#A39CB8",
  verde:"#5BD07A", vermelho:"#FF6B6B", laranja:"#FF9A4D", zebra:"#201C2B", thBg:"#221E2E", acento:"#9C7CF5" };
let TEMA_ESC = false;
function aplicarTema(escuro) {
  TEMA_ESC = escuro;
  Object.assign(P, escuro ? TEMA_ESCURO : TEMA_CLARO);
  Object.assign(cellBase, { color:P.tinta });
  Object.assign(caixaBloco, { background:P.papel, border: escuro ? `1px solid ${P.linha}` : "1px solid transparent" });
  Object.assign(mini, { border:`1px solid ${P.lilas}`, background:P.papel, color:P.roxo });
  Object.assign(campoSt, { border:`1px solid ${P.lilas}`, color:P.tinta, background:P.papel });
}
const CSS = () => `@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&display=swap');
@keyframes finMotivIn{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}
@keyframes finMotivFundo{from{opacity:0}to{opacity:1}}
@keyframes finMotivTempo{from{width:100%}to{width:0}}
.fin-motiv-fundo{animation:finMotivFundo .35s ease}
.fin-motiv-card{animation:finMotivIn .45s cubic-bezier(.2,.8,.2,1)}
.fin-motiv-tempo{animation-name:finMotivTempo;animation-timing-function:linear;animation-fill-mode:forwards}
*{box-sizing:border-box;margin:0;padding:0}
body{background:${P.bg}}
::-webkit-scrollbar{width:6px;height:6px}::-webkit-scrollbar-thumb{background:#cfc6e8;border-radius:6px}
.fin-2col{display:grid;grid-template-columns:1fr;gap:14px;align-items:start}
@media (min-width:1100px){.fin-2col{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
@media print{@page{margin:12mm}html,body{background:#fff!important}body.fin-imprimindo *:not(.fin-print-anc):not([data-imprimir]):not([data-imprimir] *){display:none!important}
body.fin-imprimindo .fin-print-anc{display:block!important;margin:0!important;padding:0!important;overflow:visible!important;height:auto!important;max-height:none!important;position:static!important;min-height:0!important;box-shadow:none!important;border:none!important;background:#fff!important}
body.fin-imprimindo [data-imprimir]{box-shadow:none!important;border:none!important}body.fin-imprimindo [data-imprimir] .fin-noprint{display:none!important}
body.fin-imprimindo [data-imprimir] *{-webkit-print-color-adjust:exact;print-color-adjust:exact;break-inside:avoid}body.fin-imprimindo .fin-print-so{display:block!important}}
.fin-print-so{display:none}
@media (max-width:900px){.fin-giro-grid{grid-template-columns:1fr!important}}
@media (max-width:700px){.fin-peso{grid-template-columns:1fr 90px 40px!important}.fin-peso>div{display:none}.fin-ano-ent{grid-template-columns:56px 1fr 60px!important}.fin-ano-ent>div:last-child{grid-column:1/-1}}
.fin-carrossel{grid-column:1/-1}
@media (min-width:1200px){.fin-carrossel{grid-column:span 3}}
.fin-carrossel-trilho{display:grid;grid-auto-flow:column;grid-auto-columns:calc(100% - 34px);gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}
.fin-carrossel-trilho::-webkit-scrollbar{display:none}
.fin-carrossel-trilho>*{scroll-snap-align:start}
@media (min-width:900px){.fin-carrossel-trilho{grid-auto-columns:calc(50% - 22px)}}
@media (min-width:1200px){.fin-carrossel-trilho{grid-auto-columns:calc((100% - 20px) / 3)}.fin-carrossel-pontos{display:none!important}}
.fin-seta-car{border:1px solid ${P.lilas};background:${P.papel};color:${P.roxo};border-radius:50%;width:24px;height:24px;cursor:pointer;font-size:15px;line-height:1;padding:0}
.fin-fat-lado{width:96px}
@media (max-width:560px){.fin-fat-txt{display:none}.fin-fat-lado{width:auto}}
.fin-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:12px}
@media (min-width:1200px){.fin-kpis{grid-template-columns:repeat(4,minmax(0,1fr))}.fin-kpis.fin-kpis5{grid-template-columns:repeat(5,minmax(0,1fr))}}
@media (max-width:560px){.fin-kpis{grid-template-columns:1fr}}
.fin-avisos{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin-bottom:14px}
.fin-top{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:10px 16px;max-width:1380px;margin:0 auto}
@media (max-width:600px){.fin-nome{display:none}}
.fin-cell:focus{outline:2px solid ${P.roxo2};outline-offset:-2px;background:#fff !important}
.fin-row:hover td{filter:brightness(.985)}
.fin-row:hover .fin-del{opacity:1}
.fin-rep td{background:#FDECEC!important}
.fin-rep input,.fin-rep select,.fin-rep .fin-cell,.fin-rep span{text-decoration:line-through;color:#C0392B!important}
.fin-del{opacity:.25}
@media (hover:none){.fin-del{opacity:.6}}
.fin-ocultar .fin-oculto{visibility:hidden}
.fin-tabs::-webkit-scrollbar{height:0}
td,.fin-cell,.fin-num{font-variant-numeric:tabular-nums}
.fin-zebra tbody tr:nth-child(even) td{background:${P.zebra}}
.fin-app{display:flex;min-height:100vh}
.fin-side{display:none}
.fin-conteudo{flex:1;min-width:0}
/* menu lateral desligado: ela preferiu os meses em cima (abas) também no computador */
.fin-so-largo{display:none !important}
.fin-sync-chip{display:none}
@media (min-width:1100px){.fin-sync-chip{display:block}.fin-sync-ponto{display:none !important}}
.fin-si{display:flex;align-items:center;gap:9px;width:100%;border:none;background:none;padding:8px 10px;border-radius:9px;font-family:${FONT};font-weight:700;font-size:13px;color:${P.suave};cursor:pointer;text-align:left}
.fin-si:hover{background:${P.lilasClaro}}
.fin-si.on{background:${P.lilasClaro};color:${P.roxo2}}
.fin-si.sm{padding:5px 10px 5px 33px;font-size:12.5px;font-weight:600}
.fin-ib{width:36px;height:36px;border:1px solid ${P.linha};border-radius:12px;background:${P.papel};color:${P.roxo2};display:inline-grid;place-items:center;cursor:pointer;padding:0;flex:0 0 auto}
select,input{color-scheme:${TEMA_ESC ? "dark" : "light"}}
body{background:${P.bg}}`;

// ── Helpers ────────────────────────────────────────────────────────────────
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const pad = n => String(n).padStart(2, "0");
const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const brl = v => (Number(v) || 0).toLocaleString("pt-BR", { style:"currency", currency:"BRL" });
const num = v => (Number(v) || 0).toFixed(2).replace(".", ",");
const mesKey = (ano, m) => `${ano}-${pad(m + 1)}`;

function parseValor(v) {
  if (typeof v === "number") return Math.abs(v);
  let s = String(v || "").replace(/[^\d,.-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");   // "35.000" ou "1.500.000" = milhar, não centavos
  const n = parseFloat(s);
  return isNaN(n) ? 0 : Math.abs(n);
}

// A categoria serve para este lado? (as padrão dele ou uma criada; nunca a padrão do outro lado)
function catPropria(secao, c) {
  if (!c || typeof c !== "string" || CAT_LEGADO.includes(c)) return false;
  const esp = espacoDe(secao), outro = esp === "pessoal" ? "empresa" : "pessoal";
  return catPadrao(esp).includes(c) || (!catPadrao(outro).includes(c) && (CAT_EXTRA[esp].includes(c) || !CAT_EXTRA[outro].includes(c)));
}
function normalize(r) {
  const secao = SECTIONS[r.secao] ? r.secao : "variavel";
  // aceita as opções padrão e as criadas por você (texto livre); a IA é filtrada antes, em fromAI
  const pick = (k, def = "") => OPTS[k].includes(r[k]) || (typeof r[k] === "string" && r[k].trim() && k in CHIP_EXTRA) ? r[k] : def;
  return {
    id: r.id || uid(),
    secao,
    mes: /^\d{4}-\d{2}$/.test(r.mes || "") ? r.mes : hojeISO().slice(0, 7),
    dia: r.dia === "" || r.dia == null ? "" : Math.min(31, Math.max(1, parseInt(r.dia) || 1)),
    descricao: r.descricao || "",
    valor: parseValor(r.valor),
    forma: pick("forma", "Pix"),
    status: r.status === "nao_pago" ? "nao_pago" : "pago",
    categoria: secao === "receita" ? ""
      : catPropria(secao, r.categoria) ? r.categoria
      : espacoDe(secao) === "pessoal" ? sugerirGrupo(r.descricao, r.classeExtra || r.classe)
      : sugerirCategoria(r.descricao, r.categoria),
    classeCasa: secao === "p_casa" ? (pick("classeCasa") || (OPTS.classeCasa.includes(r.classe) ? r.classe : "Fixo")) : "",
    classeExtra: secao === "p_extra" ? (pick("classeExtra") || (OPTS.classeExtra.includes(r.classe) ? r.classe : "pessoal")) : "",
    servico: secao === "receita" ? pick("servico", "Social Media") : "",
    tipo: secao === "receita" ? pick("tipo", "") : "",
    info: r.info || "",
    upd: Number(r.upd) || 0,     // hora da última alteração (para sincronizar)
    disp: r.disp || "",          // aparelho onde foi criado
    ord: Number(r.ord) || 0,     // ordem de criação (mantém a ordem dentro do mesmo dia)
    auto: !!r.auto,              // parcela criada automaticamente (some quando você mexe nela)
    ...(r.repetido ? { repetido: r.repetido } : {}),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(r.compra || "") ? { compra: r.compra } : {}),
    ...(r.conferido ? { conferido: 1 } : {}),   // conferido com a agenda (datas temáticas)
    ...(r.repOk ? { repOk: 1 } : {}),   // você conferiu: não é repetido (some do aviso de possíveis repetidos)   // data real da compra no cartão (a linha fica no mês da fatura)   // só na conferência: já estava salvo
  };
}

// ── Parcelas que andam sozinhas ────────────────────────────────────────────
// Para cada parcela (Info "3/6"), cria as próximas nos meses seguintes como "Não pago".
// Só preenche meses futuros (depois do mês atual), até a última parcela (máx. 5 anos), e nunca duplica:
// se o mês já tem um lançamento com o mesmo nome e o mesmo total de parcelas, não cria.
const semAcento = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const mesNum = m => +m.slice(0, 4) * 12 + (+m.slice(5, 7) - 1);
const numMes = n => `${Math.floor(n / 12)}-${pad(n % 12 + 1)}`;
const parcelaDe = r => { const m = /(\d+)\s*\/\s*(\d+)/.exec(r.info || ""); return m && +m[2] > 1 && +m[1] >= 1 ? { n:+m[1], de:+m[2], larg:m[1].length } : null; };
// Uma "série" é uma compra parcelada: mesmo lado, mesmo nome, mesmo total e mesmo mês de início
// (assim duas compras na mesma loja, em meses diferentes, não se misturam)
const serieDe = r => { const p = parcelaDe(r); return `${espacoDe(r.secao)}|${semAcento(r.descricao)}|${p.de}|${mesNum(r.mes) - p.n}`; };
const idAuto = (k, mes) => "p" + Array.from(k).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36) + "-" + mes;
function gerarParcelas(rows, apagados, hojeMes) {
  const apag = new Set(apagados.map(a => a.id));
  const ultima = new Map(), meses = new Map();   // série → linha mais recente; série → meses que já têm
  rows.forEach(r => {
    const p = parcelaDe(r);
    if (!p || !r.descricao.trim()) return;
    const k = serieDe(r);
    if (!meses.has(k)) meses.set(k, new Set());
    meses.get(k).add(r.mes);
    const u = ultima.get(k);
    if (!u || mesNum(r.mes) > mesNum(u.mes) || (r.mes === u.mes && p.n > parcelaDe(u).n)) ultima.set(k, r);
  });
  // vai até a última parcela (ex.: consórcio de 48 meses), no máximo 5 anos à frente
  const novos = [], agora = Date.now(), limite = mesNum(hojeMes) + 60;
  for (const [k, r] of ultima) {
    const p = parcelaDe(r), base = mesNum(r.mes);
    for (let n = p.n + 1, m = base + 1; n <= p.de && m <= limite; n++, m++) {
      const mes = numMes(m);
      if (m <= mesNum(hojeMes) || meses.get(k).has(mes)) continue;
      const id = idAuto(k, mes);
      if (apag.has(id)) continue;
      novos.push(normalize({ ...r, id, mes, status:"nao_pago", auto:true, upd:agora, disp:DISP,
        info: (r.info || "").replace(/(\d+)(\s*\/\s*)(\d+)/, `${String(n).padStart(p.larg, "0")}$2$3`) }));
    }
  }
  return novos;
}

// Converte um lançamento vindo da IA (com data AAAA-MM-DD)
function fromAI(t, mesAtual) {
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(t.data || "");
  const sec = SECTIONS[t.secao] ? t.secao : "variavel";
  const categoria = listaCat(espacoDe(sec)).includes(t.categoria) ? t.categoria : "";
  const chips = Object.fromEntries(Object.keys(CHIP_EXTRA).map(f => [f, opcoesChip(f).includes(t[f]) ? t[f] : ""]));
  return normalize({ ...t, ...chips, categoria, mes: ok ? t.data.slice(0, 7) : mesAtual, dia: ok ? +t.data.slice(8, 10) : "" });
}

function load() {
  try {
    const v2 = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(v2)) return v2.map((r, i) => normalize({ ...r, ord: r.ord ?? i + 1 }));
    // migra a versão anterior da página
    const v1 = JSON.parse(localStorage.getItem("aigo-financeiro-v1") || "[]");
    return v1.map(t => normalize({
      secao: t.tipo === "entrada" ? "receita" : "variavel",
      mes: (t.data || "").slice(0, 7), dia: (t.data || "").slice(8, 10),
      descricao: t.descricao || t.cliente, valor: t.valor,
      status: t.status === "pendente" ? "nao_pago" : "pago", info: t.obs,
    }));
  } catch { return []; }
}

const sortRows = rows => [...rows].sort((a, b) =>
  a.mes.localeCompare(b.mes) || (a.dia === "" ? 99 : a.dia) - (b.dia === "" ? 99 : b.dia) || a.ord - b.ord || a.id.localeCompare(b.id));
// Marca uma linha nova ou alterada para a sincronização
const marcar = r => ({ ...r, upd: Date.now(), disp: r.disp || DISP, ord: r.ord || Date.now() });
const FILTRO0 = { forma:[], categoria:[], status:[] };
const igual = (a, b) => { const k = x => JSON.stringify([...x].sort((p, q) => String(p.id).localeCompare(String(q.id)))); return k(a) === k(b); };

// Identifica lançamentos iguais (para não duplicar ao importar o mesmo print de novo)
// Lançamento que já está salvo (ou já na conferência): mesmo mês, dia e valor e descrição parecida,
// em qualquer seção (Empresa ou Pessoal). Conta um por um: duas compras iguais no mesmo dia só somem se já houver duas salvas.
const soLetras = t => semAcento(t).replace(/[^a-z0-9]/g, "");
const pareceMesma = (a, b) => { const x = soLetras(a), y = soLetras(b); return x === y || (x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x))); };
// data do lançamento em dias (sem dia → meio do mês); serve para aceitar 1–3 dias de diferença, até entre meses
const dataReal = r => r.compra || (r.dia ? `${r.mes}-${pad(r.dia)}` : "");
const diaAbs = r => { const d = dataReal(r); if (d) { const [y, m, dd] = d.split("-").map(Number); return Date.UTC(y, m - 1, dd) / 864e5; }
  const [y, m] = r.mes.split("-").map(Number); return Date.UTC(y, m - 1, 15) / 864e5; };
function tirarJaSalvos(novos, salvos) {
  const usados = new Set(), ficam = [], tirados = [];
  // parcelas diferentes da mesma compra (1/3, 2/3…) têm o mesmo nome e valor: não são repetidas
  const mesmoValor = (s, n) => Math.abs((+s.valor || 0) - (+n.valor || 0)) < 0.005 && !(parcelaDe(s) && parcelaDe(n) && parcelaDe(s).n !== parcelaDe(n).n);
  const perto = (s, n) => dataReal(s) && dataReal(n) ? Math.abs(diaAbs(s) - diaAbs(n)) <= 3 : s.mes === n.mes;
  const igual = (s, n) => mesmoValor(s, n) && (
    (perto(s, n) && pareceMesma(s.descricao, n.descricao))                       // mesmo gasto, data igual ou bem perto
    || (dataReal(s) && dataReal(s) === dataReal(n) && !parcelaDe(n)));          // mesma data e valor, mas você mudou o nome
  for (const n of novos) {
    let i = salvos.findIndex((s, k) => !usados.has(k) && mesmoValor(s, n) && dataReal(s) && dataReal(s) === dataReal(n) && pareceMesma(s.descricao, n.descricao));
    if (i < 0) i = salvos.findIndex((s, k) => !usados.has(k) && igual(s, n));
    // mesmo valor em até 10 dias, com nome parecido ou mesma forma de pagamento (ex.: lançado à mão no dia 17 e o extrato trouxe o dia 10)
    if (i < 0) i = salvos.findIndex((s, k) => !usados.has(k) && mesmoValor(s, n) && !parcelaDe(n) && (+n.valor || 0) >= 5 && dataReal(s) && dataReal(n)
      && Math.abs(diaAbs(s) - diaAbs(n)) <= 10 && (pareceMesma(s.descricao, n.descricao) || (s.forma && s.forma === n.forma)));
    if (i >= 0) { usados.add(i); const s = salvos[i];
      tirados.push({ ...n, repetido: `Já salvo: ${s.descricao || "(sem nome)"} · ${MESES[+s.mes.slice(5) - 1]}${s.compra ? ` (compra ${dataBR(s.compra).slice(0, 5)})` : ` dia ${s.dia || "?"}`} · ${brl(s.valor)} · ${ESPACOS[espacoDe(s.secao)].icone} ${SECTIONS[s.secao]?.title || ""}` }); }
    else {
      // repetido dentro da mesma leitura (ex.: o mesmo gasto em dois prints, ou no print e no PDF): mesmo valor, nome parecido, data igual ou bem perto
      const d = ficam.find(f => mesmoValor(f, n) && pareceMesma(f.descricao, n.descricao) && perto(f, n));
      if (d) tirados.push({ ...n, repetido: `Veio duas vezes nesta leitura: ${d.descricao || "(sem nome)"}${dataReal(d) ? ` (${dataBR(dataReal(d)).slice(0, 5)})` : ""} · ${brl(d.valor)}` });
      else ficam.push(n);
    }
  }
  const marcados = novos.map(n => tirados.find(t => t.id === n.id) || n);
  return { ficam, tirados, marcados };
}
const chave = r => [r.mes, r.secao, r.dia, r.descricao.trim().toLowerCase(), r.valor.toFixed(2)].join("|");
// 🔍 possíveis repetidos já salvos: mesmo valor em até 10 dias (mesmo lado: Empresa ou Pessoal), sem contar parcelas
const parRep = (a, b) => [a.id, b.id].sort().join("~");
function acharRepetidos(rows, ignorados) {
  const gs = rows.filter(r => r.secao !== "receita" && (+r.valor || 0) >= 1 && !parcelaDe(r) && !r.auto && (r.descricao || "").trim());
  const pares = [], usados = new Set();
  gs.forEach((a, i) => { for (let j = i + 1; j < gs.length; j++) { const b = gs[j];
    if (usados.has(a.id) || usados.has(b.id) || Math.abs(a.valor - b.valor) >= 0.005 || espacoDe(a.secao) !== espacoDe(b.secao)) continue;
    if (Math.abs(diaAbs(a) - diaAbs(b)) > 10 || ignorados.has(parRep(a, b)) || (a.repOk && b.repOk)) continue;
    pares.push([a, b]); usados.add(a.id); usados.add(b.id); break; } });
  return pares;
}

const chipOf = (field, val) => CHIPS[field]?.find(o => o[0] === val);
const cellText = (r, c) => {
  const col = COL[c];
  if (col.kind === "calc") return num(col.calc(r));
  if (c === "valor") return num(r.valor);
  if (c === "status") return r.status === "pago" ? "Pago" : "Não pago";
  if (c === "categoria") return espacoDe(r.secao) === "pessoal" ? (r.categoria || "") : (CAT_PLANILHA[r.categoria] || "Extra");
  return r[c] ?? "";
};

function toTSV(rows, cols) {
  const clean = v => String(v ?? "").replace(/[\t\r\n]+/g, " ");
  return rows.map(r => cols.map(c => clean(cellText(r, c))).join("\t")).join("\n");
}

function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

// O lado maior fica em até 1568px (o máximo que a IA aproveita); com muitos prints
// reduz um pouco para o envio caber no limite da Vercel (~4,5 MB)
// ── Importar CSV do banco (Nubank cartão "date,title,amount" ou conta "Data,Valor,Identificador,Descrição") ──
// Lido no próprio site (sem IA, sem custo). Pagamento da fatura é ignorado e estornos cancelam a compra igual.
function linhasCSV(texto) {
  const out = []; let campo = "", linha = [], aspas = false;
  const t = texto.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (aspas) { if (ch === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += ch; }
    else if (ch === '"') aspas = true;
    else if (ch === "," || ch === ";") { linha.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; linha.push(campo); campo = ""; if (linha.some(c => c.trim())) out.push(linha); linha = []; }
    else campo += ch;
  }
  linha.push(campo); if (linha.some(c => c.trim())) out.push(linha);
  return out;
}
function lerCSVBanco(texto) {
  const ls = linhasCSV(texto);
  if (ls.length < 2) return null;
  const cab = ls[0].map(c => semAcento(c));
  const col = nomes => cab.findIndex(c => nomes.includes(c));
  const iData = col(["date", "data"]), iDesc = col(["title", "descricao", "description", "historico"]), iValor = col(["amount", "valor"]);
  if (iData < 0 || iDesc < 0 || iValor < 0) return null;
  const cartao = cab.includes("title") || cab.includes("amount");   // no cartão, positivo = gasto; na conta, negativo = gasto
  const brutos = ls.slice(1).map(l => {
    const d = (l[iData] || "").trim(), raw = (l[iValor] || "").replace(/\s/g, "");
    const data = /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : /^\d{2}\/\d{2}\/\d{4}/.test(d) ? d.slice(0, 10).split("/").reverse().join("-") : "";
    const neg = raw.startsWith("-") || raw.startsWith("−");
    return { data, desc:(l[iDesc] || "").trim(), valor: parseValor(raw), neg };
  }).filter(x => x.data && x.valor > 0);
  let pagamentos = 0, entradas = 0, estornos = 0;
  const gastos = [], pend = [];
  const casar = x => { const j = gastos.findIndex(g => !g.cancelado && semAcento(g.desc) === semAcento(x.desc) && Math.abs(g.valor - x.valor) < .005);
    if (j >= 0) { gastos[j].cancelado = true; estornos++; return true; } return false; };
  for (const x of brutos) {
    const gasto = cartao ? !x.neg : x.neg;
    if (gasto) { gastos.push(x); continue; }
    if (cartao && /pagamento recebido|pagamento de fatura/i.test(x.desc)) { pagamentos++; continue; }
    if (cartao) { if (!casar(x)) pend.push(x); continue; }   // estorno: cancela uma compra igual (mesmo nome e valor)
    entradas++;
  }
  pend.forEach(casar);   // estornos que vieram antes da compra no arquivo
  const itens = gastos.filter(g => !g.cancelado).map(g => {
    const m = /\s*[-–]\s*Parcela\s+(\d+)\s*\/\s*(\d+)\s*$/i.exec(g.desc);
    return { data:g.data, descricao: m ? g.desc.slice(0, m.index).trim() : g.desc, valor:g.valor, info: m ? `${m[1]}/${m[2]}` : "" };
  });
  return { itens, pagamentos, estornos, entradas, cartao };
}

function lerBase64(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result).split(",")[1] || "");
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}

function compressImage(file, total = 1) {
  const lado = total <= 4 ? 1568 : total <= 7 ? 1300 : 1100;
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, lado / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      res(canvas.toDataURL("image/jpeg", 0.8).split(",")[1]);
    };
    img.onerror = rej;
    img.src = url;
  });
}

// ── Células editáveis ──────────────────────────────────────────────────────
const cellBase = {
  width:"100%", border:"none", background:"transparent", fontFamily:FONT, fontSize:11.5,
  color:P.tinta, padding:"4px 6px", outline:"none", borderRadius:0,
};

function TextCell({ value, onChange, onBlur, align, placeholder, bold }) {
  return <input className="fin-cell" value={value} placeholder={placeholder}
    onChange={e => onChange(e.target.value)} onBlur={onBlur}
    style={{ ...cellBase, textAlign:align || "left", fontWeight:bold ? 600 : 500 }}/>;
}

// Data digitada como texto ("03/2025" ou "12/07/2023"): o campo de data do Safari mostra a data de hoje quando está vazio
// e só salva se dia, mês e ano forem preenchidos, então aqui é texto simples. dia=true guarda "AAAA-MM-DD", senão "AAAA-MM".
function lerDataTxt(t, dia) {
  t = String(t || "").trim(); if (!t) return "";
  let m = t.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/), d, mes, a;
  if (m) { a = +m[1]; mes = +m[2]; d = +(m[3] || 1); }
  else if ((m = t.match(/^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{2}|\d{4})$/))) { d = +m[1]; mes = +m[2]; a = +m[3]; }
  else if ((m = t.match(/^(\d{1,2})[/.\-\s](\d{2}|\d{4})$/))) { d = 1; mes = +m[1]; a = +m[2]; }
  else return null;
  if (a < 100) a += 2000;
  if (mes < 1 || mes > 12 || d < 1 || d > 31 || a < 1990 || a > 2100) return null;
  return dia ? `${a}-${pad(mes)}-${pad(Math.min(d, new Date(a, mes, 0).getDate()))}` : `${a}-${pad(mes)}`;
}
function DataCell({ value, onChange, dia = true, placeholder = "mês/ano", style }) {
  const [txt, setTxt] = useState(null), [erro, setErro] = useState(false);
  const mostra = v => { if (!v) return ""; const [a, m, d] = v.split("-"); return dia && d && d !== "01" ? `${d}/${m}/${a}` : `${m}/${a}`; };
  const salvar = () => { if (txt == null) return; const v = lerDataTxt(txt, dia);
    if (v === null) { setErro(true); return; } setErro(false); setTxt(null); if (v !== (value || "")) onChange(v); };
  return <input className="fin-cell" value={txt ?? mostra(value)} placeholder={placeholder} title={erro ? "Não entendi a data. Escreva assim: 03/2025 ou 12/07/2023" : "Escreva o mês e o ano, ex.: 03/2025 (ou a data: 12/07/2023)"}
    onFocus={() => setTxt(mostra(value))} onChange={e => { setTxt(e.target.value); setErro(false); }}
    onBlur={salvar} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { setTxt(null); setErro(false); } }}
    style={{ ...cellBase, fontWeight:600, ...(style || {}), ...(erro ? { outline:`2px solid ${P.vermelho}`, background:"#FDECEA" } : {}) }}/>;
}

function MoneyCell({ value, onChange }) {
  const [txt, setTxt] = useState(null);
  return <input className="fin-cell" inputMode="decimal"
    value={txt ?? (value ? brl(value) : "")} placeholder="R$ 0,00"
    onFocus={() => setTxt(value ? num(value) : "")}
    onChange={e => { setTxt(e.target.value); onChange(parseValor(e.target.value)); }}
    onBlur={() => setTxt(null)}
    style={{ ...cellBase, textAlign:"right", fontWeight:600 }}/>;
}

function ChipSelect({ field, value, onChange }) {
  const o = chipOf(field, value);
  const uc = corChip(field, value);
  const [, bg, fg] = uc ? [null, uc, textoSobre(uc)] : o || (value ? [null, "#E6DEF7", "#4A3F6B"] : [null, "#F1EFF6", P.suave]);   // opção criada: lilás neutro
  return (
    <div style={{ position:"relative", padding:"2px 4px", maxWidth:130 }}>
      <select className="fin-cell" value={value} onChange={e => {
          const v = e.target.value === NOVA_CAT ? pedirNovaOpcao(field) : e.target.value;
          if (v) onChange(v); else e.target.value = value;
        }}
        style={{ appearance:"none", WebkitAppearance:"none", width:"100%", border:"none", cursor:"pointer",
          background:bg, color:fg, fontFamily:FONT, fontSize:10.5, fontWeight:600,
          padding:"3px 18px 3px 8px", borderRadius:100, outline:"none" }}>
        {field === "tipo" && <option value="">—</option>}
        {CHIPS[field].map(([v, , , label]) => <option key={v} value={v}>{label || v}</option>)}
        {(CHIP_EXTRA[field] || []).map(v => <option key={v} value={v}>{v}</option>)}
        {field in CHIP_EXTRA && <option value={NOVA_CAT}>＋ Novo…</option>}
      </select>
      <span style={{ position:"absolute", right:10, top:"50%", transform:"translateY(-50%)", fontSize:7,
        color:fg, pointerEvents:"none" }}>▼</span>
    </div>
  );
}

// Categoria: quadradinho colorido + nome (mais discreto que um chip)
function CatSelect({ value, onChange, espaco = "empresa" }) {
  const lista = listaCat(espaco);
  return (
    <div style={{ position:"relative", display:"flex", alignItems:"center", padding:"0 4px 0 8px" }}>
      <span style={{ width:9, height:9, borderRadius:2, background:corCat(value, espaco) || "#ccc", flex:"0 0 auto", pointerEvents:"none" }}/>
      <select className="fin-cell" value={value} onChange={e => {
          const v = e.target.value === NOVA_CAT ? pedirNovaCategoria(espaco) : e.target.value;
          if (v) onChange(v); else e.target.value = value;
        }}
        style={{ ...cellBase, appearance:"none", WebkitAppearance:"none", cursor:"pointer", color:P.suave,
          fontSize:10.5, fontWeight:600, paddingLeft:5, whiteSpace:"nowrap", textOverflow:"ellipsis" }}>
        {lista.map(c => <option key={c} value={c}>{c}</option>)}
        <option value={NOVA_CAT}>＋ Nova categoria…</option>
      </select>
    </div>
  );
}

// ── Seção (tabela estilo planilha) ─────────────────────────────────────────
function Section({ secao, rows, onEdit, onAdd, onRemove, onSortDia, onCopy, extra, sel, onToggle, onToggleAll, destaque }) {
  const { title, cols } = SECTIONS[secao];
  const pago = rows.filter(r => r.status === "pago").reduce((s, r) => s + r.valor, 0);
  const naoPago = rows.filter(r => r.status !== "pago").reduce((s, r) => s + r.valor, 0);
  const dividir = secao === "p_casa";   // Gastos Casa: dividido com o marido
  const total = pago + naoPago;
  const rec = secao === "receita";   // Receitas num roxo um pouco mais claro, para separar do que sai
  const claro = rec || secao === "p_casa";
  const th = { background:P.thBg, color:P.suave, fontSize:9.5, fontWeight:700, letterSpacing:".06em", textTransform:"uppercase", padding:"7px 6px",
    whiteSpace:"nowrap", textAlign:"left", borderBottom:`1px solid ${P.linha}`, position:"sticky", top:0, zIndex:1 };
  const td = { borderBottom:`1px solid ${P.linha}`, padding:0 };
  const todos = rows.length > 0 && rows.every(r => sel.has(r.id));
  const caixa = { width:14, height:14, cursor:"pointer", accentColor:P.roxo2 };
  const fundo = r => sel.has(r.id) ? { background:"#EFE8FF" } : destaque.has(r.id) ? { background:"#FFEFA0" } : {};
  // Marcar várias linhas arrastando o dedo/mouse pelos quadradinhos (ou Shift + clique)
  const arrasto = useRef(null), ultimo = useRef(null);
  const faixa = (a, b) => rows.slice(Math.min(a, b), Math.max(a, b) + 1).map(r => r.id);
  function inicioMarcar(e, i) {
    if (e.button > 0) return;
    e.preventDefault();
    const alvo = !sel.has(rows[i].id);
    if (e.shiftKey && ultimo.current != null && ultimo.current < rows.length) onToggleAll(faixa(ultimo.current, i), true);
    else onToggleAll([rows[i].id], alvo);
    ultimo.current = i;
    arrasto.current = { alvo, ini:i };
    const mover = ev => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.(`[data-marcar="${secao}"]`);
      if (el && arrasto.current) onToggleAll(faixa(arrasto.current.ini, +el.dataset.idx), arrasto.current.alvo);
    };
    const fim = () => { arrasto.current = null; window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", fim); window.removeEventListener("pointercancel", fim); };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", fim);
    window.addEventListener("pointercancel", fim);
  }

  // tabela vazia vira uma barrinha
  if (!rows.length) return (
    <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", background:P.papel, border:`1px dashed ${P.linha}`, borderRadius:20, padding:"12px 18px" }}>
      <b style={{ fontSize:13.5 }}>{title}</b><span style={{ fontSize:11.5, color:P.suave }}>nenhum lançamento</span>
      <div style={{ marginLeft:"auto", display:"flex", gap:6, alignItems:"center" }}>{extra}
        <button onClick={onAdd} style={{ display:"inline-flex", alignItems:"center", gap:5, border:"none", background:"none", color:P.roxo2, fontFamily:FONT, fontSize:12, fontWeight:800, cursor:"pointer" }}>
          <Ic n="mais" s={13}/> Adicionar</button></div>
    </div>
  );
  return (
    <div style={{ background:P.papel, borderRadius:14, overflow:"hidden", boxShadow:"0 1px 2px rgba(40,20,80,.04)",
      border:`1px solid ${P.linha}` }}>
      <div style={{ background:P.papel, color:P.tinta, padding:"10px 12px", display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", borderBottom:`1px solid ${P.linha}` }}>
          <div style={{ fontSize:13.5, fontWeight:800 }}>{title}</div>
        <div style={{ fontSize:11.5, color:P.suave }}>{rows.length} {rows.length === 1 ? "linha" : "linhas"}</div>
        {!rec && (() => { const ps = rows.filter(r => parcela(r) && r.valor > 0); if (!ps.length) return null;
          const tot = ps.reduce((t, r) => t + r.valor, 0);
          return <span title="Soma das parcelas deste mês nesta tabela" style={{ background:P.lilasClaro, color:P.roxo2, borderRadius:999, padding:"2px 9px", fontSize:11, fontWeight:800, whiteSpace:"nowrap", display:"inline-flex", alignItems:"center", gap:4 }}>
            <Ic n="repete" s={11}/> {ps.length} parcela{ps.length !== 1 ? "s" : ""} · {brl(tot)} no mês</span>; })()}
        <div style={{ marginLeft:"auto", display:"flex", gap:6 }}>
          {extra}
          <HeadBtn onClick={onCopy} disabled={!rows.length} title="Copia todas as linhas desta tabela para colar na sua planilha">Copiar</HeadBtn>
        </div>
      </div>
      <div style={{ overflowX:"auto", ...(rows.length > 14 ? { maxHeight:"68vh", overflowY:"auto" } : {}) }}>
        <table className="fin-zebra" style={{ borderCollapse:"collapse", width:"100%", minWidth:cols.reduce((s, c) => s + COL[c].w, 54), fontFamily:FONT }}>
          <thead>
            <tr>
              <th style={{ ...th, width:28, textAlign:"center" }}>
                <input type="checkbox" checked={todos} disabled={!rows.length} title="Selecionar todas"
                  onChange={e => onToggleAll(rows.map(r => r.id), e.target.checked)} style={caixa}/>
              </th>
              {cols.map(c => <th key={c} style={{ ...th, width:COL[c].w, textAlign:["valor","p80","p20"].includes(c) ? "right" : c === "dia" ? "center" : "left" }}>{COL[c].label}</th>)}
              <th style={{ ...th, width:26, borderRight:"none" }}/>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className="fin-row" data-id={r.id}>
                <td data-marcar={secao} data-idx={i} onPointerDown={e => inicioMarcar(e, i)} title="Arraste para marcar várias linhas"
                  style={{ ...td, textAlign:"center", cursor:"pointer", touchAction:"none", userSelect:"none", WebkitUserSelect:"none", ...fundo(r) }}>
                  <input type="checkbox" checked={sel.has(r.id)} onChange={() => onToggle(r.id)} aria-label="Selecionar linha"
                    style={{ ...caixa, pointerEvents:"none" }}/>
                </td>
                {cols.map(c => {
                  const col = COL[c], f = col.campo || c;
                  const set = v => onEdit(r.id, { [f]: v });
                  let cell;
                  if (col.kind === "dia") cell = <TextCell value={r.dia} align="center" placeholder="—"
                    onChange={v => set(v.replace(/\D/g, "").slice(0, 2))} onBlur={onSortDia}/>;
                  else if (col.kind === "money") cell = <MoneyCell value={r.valor} onChange={set}/>;
                  else if (col.kind === "calc") cell = <div style={{ ...cellBase, textAlign:"right", color:P.suave }}>{brl(col.calc(r))}</div>;
                  else if (col.kind === "chip") cell = <ChipSelect field={c} value={r[c]} onChange={set}/>;
                  else if (col.kind === "cat") cell = <CatSelect value={r.categoria} onChange={set} espaco={espacoDe(secao)}/>;
                  else cell = <TextCell value={r[f]} onChange={set} bold={c === "descricao"} placeholder={c === "descricao" ? "Descrição" : ""}/>;
                  if (c === "descricao" && r.compra && r.compra.slice(0, 7) !== r.mes) cell = (
                    <div style={{ display:"flex", alignItems:"center" }}>
                      <div style={{ flex:1, minWidth:0 }}>{cell}</div>
                      <span title={`Compra feita em ${dataBR(r.compra)} (entrou na fatura deste mês)`} style={{ background:"#EEE8FB", color:P.suave,
                        borderRadius:999, padding:"0 5px", fontSize:9.5, fontWeight:700, marginRight:3, whiteSpace:"nowrap" }}>🛒 {dataBR(r.compra).slice(0, 5)}</span>
                    </div>);
                  if (c === "descricao" && r.auto) cell = (
                    <div style={{ display:"flex", alignItems:"center" }}>
                      <div style={{ flex:1, minWidth:0 }}>{cell}</div>
                      <span title="Parcela criada automaticamente. Some quando você mexer nela." style={{ background:"#E4D7FA", color:P.roxo2,
                        borderRadius:999, padding:"0 4px", fontSize:9, marginRight:3, whiteSpace:"nowrap" }}>🔁</span>
                    </div>);
                  return <td key={c} style={{ ...td, ...fundo(r) }}>{cell}</td>;
                })}
                <td style={{ ...td, borderRight:"none", textAlign:"center", ...fundo(r) }}>
                  <button className="fin-del" onClick={() => onRemove(r.id)} title="Excluir linha"
                    style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer", fontSize:12, padding:"2px 6px" }}>✕</button>
                </td>
              </tr>
            ))}
            <tr>
              <td colSpan={cols.length + 2} style={{ padding:0 }}>
                <button onClick={onAdd} style={{ width:"100%", border:"none", background:"transparent", color:P.roxo2,
                  fontFamily:FONT, fontSize:11.5, fontWeight:700, padding:"6px", cursor:"pointer", textAlign:"left", paddingLeft:12 }}>
                  ＋ Adicionar linha
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div style={{ display:"flex", flexWrap:"wrap", borderTop:`1px solid ${P.linha}` }}>
        <Total label={rec ? "Recebido" : "Pagos"} value={pago} color={P.verde}/>
        {rec ? <Total label="20% empresa" value={total * .2} color={P.tinta}/>
             : <Total label="Não pago" value={naoPago} color={P.vermelho} highlight={naoPago > 0}/>}
        <Total label="Total" value={total} color={P.tinta} metade={dividir}/>
      </div>
    </div>
  );
}

// "÷ 2 · R$ x cada" — no Pessoal as contas são divididas por dois
function Metade({ valor, grande }) {
  const oculto = useContext(OcultarCtx);
  return <div style={{ fontSize: grande ? 11 : 10.5, fontWeight:700, color:"#8A5BD6", marginTop:2, whiteSpace:"nowrap" }}>
    ÷ 2 · {oculto ? esconderValores(brl(valor / 2)) : brl(valor / 2)} cada</div>;
}
function Total({ label, value, color, highlight, metade }) {
  return (
    <div style={{ flex:"1 1 110px", padding:"7px 12px", borderRight:`1px solid ${P.linha}`,
      background: highlight ? (TEMA_ESC ? "#2A1A20" : "#FFF4F4") : "transparent" }}>
      <div style={{ fontSize:10, fontWeight:700, color:P.suave, textTransform:"uppercase", letterSpacing:".07em" }}>{label}</div>
      <div style={{ fontSize:13.5, fontWeight:800, color, marginTop:1 }}>{brl(value)}</div>
      {metade && value > 0 && <Metade valor={value}/>}
    </div>
  );
}

function HeadBtn({ children, onClick, disabled, title }) {
  return (
    <button onClick={onClick} disabled={disabled} title={title} style={{
      background:P.papel, border:`1px solid ${P.linha}`, color:P.roxo2, borderRadius:999,
      padding:"5px 12px", fontFamily:FONT, fontSize:11, fontWeight:700, cursor:disabled ? "default" : "pointer",
      opacity:disabled ? .45 : 1, whiteSpace:"nowrap" }}>{children}</button>
  );
}

function Btn({ children, onClick, primary, disabled, style }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      background: primary ? P.roxo : P.papel, color: primary ? "#fff" : P.roxo,
      border:`1px solid ${primary ? P.roxo : P.linha}`, borderRadius:999, padding:"9px 17px", boxShadow: primary ? "none" : "0 2px 8px rgba(30,20,60,.05)",
      fontFamily:FONT, fontSize:12, fontWeight:700, cursor:disabled ? "default" : "pointer",
      opacity:disabled ? .5 : 1, whiteSpace:"nowrap", ...style }}>{children}</button>
  );
}

function Kpi({ label, value, sub, color }) {
  const oculto = useContext(OcultarCtx);
  return (
    <div style={{ background:P.papel, border: TEMA_ESC ? `1px solid ${P.linha}` : "1px solid transparent", borderRadius:20, padding:"16px 18px",
      boxShadow:"0 4px 16px rgba(30,20,60,.05)" }}>
      <RotuloKpi label={label} cor={color}/>
      <div style={{ fontSize:22, fontWeight:900, color:P.tinta, marginTop:6, letterSpacing:"-.01em" }}>{oculto ? esconderValores(value) : value}</div>
      {sub && <div style={{ fontSize:11, color:P.suave, marginTop:4 }}>{oculto ? esconderValores(sub) : sub}</div>}
    </div>
  );
}

// ── Cabeçalho roxo dos blocos ──────────────────────────────────────────────
// tira o emoji do começo do título (os blocos agora têm visual limpo)
const semEmoji = t => typeof t === "string" ? t.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u, "") : t;
// Exportar um quadro em PDF: imprime só ele (no Safari/Chrome: "Salvar como PDF")
function exportarPDF(el, titulo) {
  if (!el) return;
  const anc = []; for (let n = el.parentElement; n && n !== document.documentElement; n = n.parentElement) { n.classList.add("fin-print-anc"); anc.push(n); }
  el.setAttribute("data-imprimir", ""); document.body.classList.add("fin-imprimindo");
  const tituloAntes = document.title; document.title = titulo;
  let feito = false;
  const fim = () => { if (feito) return; feito = true; anc.forEach(n => n.classList.remove("fin-print-anc")); el.removeAttribute("data-imprimir");
    document.body.classList.remove("fin-imprimindo"); document.title = tituloAntes; window.removeEventListener("afterprint", fim); };
  window.addEventListener("afterprint", fim);
  setTimeout(() => { window.print(); setTimeout(fim, 1500); }, 60);
}
const rodapePDF = txt => <div className="fin-print-so" style={{ fontSize:10.5, color:"#6B6386", padding:"0 16px 12px" }}>{txt} · exportado do Financeiro ai.go em {new Date().toLocaleDateString("pt-BR")} às {new Date().toLocaleTimeString("pt-BR", { hour:"2-digit", minute:"2-digit" })}</div>;

function Cabeca({ titulo, sub, children, cor }) {
  const c = cor && !TEMA_ESC ? cor : P.roxo2;
  return (
    <div style={{ background:P.papel, color:P.tinta, padding:"14px 18px", display:"flex", alignItems:"center", gap:9, flexWrap:"wrap", borderBottom:`1px solid ${P.linha}` }}>
      <div style={{ fontSize:14, fontWeight:800 }}>{semEmoji(titulo)}</div>
      {sub && <div style={{ fontSize:11.5, color:P.suave, fontWeight:500 }}>{sub}</div>}
      {children && <div className="fin-noprint" style={{ marginLeft:"auto", display:"flex", gap:6, flexWrap:"wrap" }}>{children}</div>}
    </div>
  );
}
const caixaBloco = { background:P.papel, border:"1px solid transparent", borderRadius:20, overflow:"hidden", boxShadow:"0 4px 16px rgba(30,20,60,.05)" };

// Variação em relação ao mês anterior (bomSubir=false para gastos)
function Variacao({ atual, anterior, bomSubir = true, curto }) {
  if (!anterior) return <span style={{ fontSize:10.5, fontWeight:700, color:P.suave }}>{atual ? "novo" : ""}</span>;
  const p = (atual - anterior) / anterior * 100;
  if (Math.abs(p) < 0.5) return <span style={{ fontSize:10.5, fontWeight:700, color:P.suave }}>= igual</span>;
  const sobe = p > 0, bom = sobe === bomSubir;
  return <span style={{ fontSize:10.5, fontWeight:700, color: bom ? P.verde : P.vermelho, whiteSpace:"nowrap" }}>
    {sobe ? "▲" : "▼"} {Math.abs(p).toFixed(0)}%{curto ? "" : " vs mês anterior"}</span>;
}

// Mini-gráfico de linha dos últimos meses
function Linha({ valores, cor, w = 110, h = 34 }) {
  if (valores.length < 2 || valores.every(v => !v)) return null;
  const mx = Math.max(...valores), mn = Math.min(...valores);
  const pts = valores.map((v, i) => [i * (w / (valores.length - 1)), h - 4 - (v - mn) / ((mx - mn) || 1) * (h - 8)]);
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width={w} height={h} style={{ flex:"0 0 auto" }} aria-hidden="true">
      <polyline points={pts.map(p => p.join(",")).join(" ")} fill="none" stroke={cor} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
      <circle cx={lx} cy={ly} r="3.5" fill={cor}/>
    </svg>
  );
}

// ícone de cada card pelo nome
const iconeKpi = l => /receita|recebid/i.test(l) ? "carteira" : /lucro|sobr|saldo|meta/i.test(l) ? "alvo" : /falta/i.test(l) ? "relogio" : /pago/i.test(l) ? "check"
  : /parcela/i.test(l) ? "repete" : /gasto/i.test(l) ? "recibo" : /patrim|rend|invest/i.test(l) ? "invest" : "grafico";
// Média por mês (faturamento, gasto e lucro bruto), só com os meses que já têm lançamentos
function MediaMeses({ data, ano }) {
  const oculto = useContext(OcultarCtx);
  const ms = data.filter(d => !d.vazio && (d.receitas || d.gastos));
  if (!ms.length) return null;
  const n = ms.length, med = k => ms.reduce((t, d) => t + d[k], 0) / n;
  const itens = [["Faturamento", "receitas", P.verde], ["Gasto", "gastos", P.vermelho], ["Lucro bruto", "saldo", P.roxo2]];
  const mostra = v => oculto ? "R$ •••" : brl(v);
  return (
    <div style={{ background:P.papel, border: TEMA_ESC ? `1px solid ${P.linha}` : "1px solid transparent", borderRadius:20, padding:"16px 18px 14px", boxShadow:"0 4px 16px rgba(30,20,60,.05)" }}>
      <div style={{ display:"flex", alignItems:"baseline", gap:8, flexWrap:"wrap", marginBottom:12 }}>
        <RotuloKpi label="Média por mês" cor={P.roxo}/>
        <span style={{ fontSize:11, color:P.suave }}>{n === 12 ? `os 12 meses de ${ano}` : `${n} ${n === 1 ? "mês" : "meses"} com lançamentos em ${ano}`}</span>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))", gap:0 }}>
        {itens.map(([rot, k, cor], i) => { const m = med(k), mx = Math.max(1, ...data.map(d => Math.abs(d[k]))), acima = ms.filter(d => d[k] >= m).length;
          return (
            <div key={k} style={{ padding:"4px 16px", borderLeft: i ? `1px solid ${P.linha}` : "none", minWidth:0 }}>
              <div style={{ fontSize:11, fontWeight:800, letterSpacing:".06em", textTransform:"uppercase", color:cor }}>{rot}</div>
              <div style={{ fontSize:22, fontWeight:900, color: k === "saldo" && m < 0 ? P.vermelho : P.tinta, marginTop:4, letterSpacing:"-.01em" }}>{mostra(m)}</div>
              {/* barrinhas dos meses com a linha da média */}
              <div className="fin-oculto" style={{ position:"relative", display:"flex", alignItems:"flex-end", gap:3, height:34, marginTop:10 }}>
                {data.map(d => <div key={d.m} title={`${d.nome}: ${brl(d[k])}`} style={{ flex:1, height:`${Math.abs(d[k]) / mx * 100}%`, minHeight: d[k] ? 2 : 0,
                  background: d[k] < 0 ? P.vermelho : cor, opacity: d[k] >= m ? .9 : .35, borderRadius:3 }}/>)}
                <div style={{ position:"absolute", left:0, right:0, bottom:`${Math.max(0, m) / mx * 100}%`, borderTop:`1.5px dashed ${P.tinta}`, opacity:.35 }}/>
              </div>
              <div style={{ fontSize:10.5, color:P.suave, marginTop:6 }}>{k === "saldo" && med("receitas") ? `margem média ${(m / med("receitas") * 100).toFixed(0)}% · ` : ""}{acima} de {n} acima da média</div>
            </div>
          ); })}
      </div>
    </div>
  );
}
function RotuloKpi({ label, cor }) {
  return <div style={{ display:"flex", alignItems:"center", gap:7, fontSize:11.5, fontWeight:700, color:P.suave }}>
    <span style={{ width:24, height:24, borderRadius:7, display:"grid", placeItems:"center", background:P.lilasClaro, color:cor }}><Ic n={iconeKpi(label)} s={14}/></span>{label}</div>;
}
function KpiLinha({ label, value, cor, variacao, sub, serie, corLinha, metade }) {
  const oculto = useContext(OcultarCtx);
  const faixa = cor || corLinha || P.roxo2;
  return (
    <div style={{ background:P.papel, border: TEMA_ESC ? `1px solid ${P.linha}` : "1px solid transparent", borderRadius:20, padding:"16px 18px",
      position:"relative", minWidth:0, boxShadow:"0 4px 16px rgba(30,20,60,.05)" }}>
      {serie && <div className="fin-oculto" style={{ position:"absolute", right:12, top:10 }}><Linha valores={serie} cor={corLinha} w={80} h={28}/></div>}
      <div style={{ minWidth:0 }}>
        <RotuloKpi label={label} cor={faixa}/>
        <div style={{ fontSize:22, fontWeight:900, color: oculto ? P.tinta : (cor || P.tinta), marginTop:8, whiteSpace:"nowrap", letterSpacing:"-.01em" }}>{oculto ? esconderValores(value) : value}</div>
        {metade > 0 && <Metade valor={metade} grande/>}
        <div className="fin-oculto" style={{ marginTop:3 }}>{variacao}</div>
        {sub && <div style={{ fontSize:11, color:P.suave, marginTop:2 }}>{oculto ? esconderValores(sub) : sub}</div>}
      </div>
    </div>
  );
}

// ── "Para onde foi o dinheiro" ─────────────────────────────────────────────
const COR_FORMA = { "Pix":"#1baf7a", "Sicoob":"#008300", "Nubank":"#6250d6", "Mercado Pago":"#2a78d6", "Cartão":"#eb6834", "Dinheiro":"#eda100", "Outro":"#9A94AC" };
const COR_ITEM = OPTS.categoria.slice(0, 8).map(c => COR_CAT[c]);
const MODOS = {
  categoria: { label:"Categoria",     key:r => r.categoria || "Outros", cor:(n) => corCat(n) },
  item:      { label:"Item",          key:r => r.descricao.trim() || "(sem descrição)" },
  forma:     { label:"Forma de pag.", key:r => r.forma, cor:(n) => COR_FORMA[n] },
};

function agrupar(rows, modo) {
  const map = {};
  rows.forEach(r => {
    const nome = MODOS[modo].key(r), k = nome.toLowerCase();
    map[k] = map[k] || { nome, valor:0, itens:[] };
    map[k].valor += r.valor; map[k].itens.push(r);
  });
  return map;
}

// Comparar com o mês passado: placar no topo do "Para onde foi"
function ResumoComparar({ antes, agora, nomeAntes, nomeAgora = "este mês" }) {
  const dif = agora - antes, menos = dif < 0, pct = antes ? Math.abs(dif) / antes * 100 : 0;
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", marginBottom:12 }}>
      <div style={{ background:P.lilasClaro, borderRadius:12, padding:"6px 12px" }}>
        <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{nomeAntes}</div>
        <div style={{ fontSize:17, fontWeight:800, color:P.suave }}>{brl(antes)}</div>
      </div>
      <span style={{ fontWeight:800, color:"#B9A8E8" }}>→</span>
      <div style={{ background:P.roxo, borderRadius:12, padding:"6px 12px", color:"#fff" }}>
        <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", opacity:.8, textTransform:"uppercase" }}>{nomeAgora}</div>
        <div style={{ fontSize:17, fontWeight:800 }}>{brl(agora)}</div>
      </div>
      {antes > 0 && <span style={{ background: menos ? "#E3F4E8" : "#FBE3E3", color: menos ? P.verde : P.vermelho, borderRadius:999,
        padding:"5px 12px", fontSize:12, fontWeight:800 }}>{dif === 0 ? "= igual" : `${menos ? "▼" : "▲"} ${brl(Math.abs(dif))} (${pct.toFixed(0)}% ${menos ? "a menos" : "a mais"})`}</span>}
    </div>
  );
}
function PilulaDif({ antes, agora }) {
  const d = agora - antes;
  const [bg, fg, txt] = !antes && agora ? ["#FFF1C2", "#8A6500", "novo"] : !agora && antes ? ["#E3F4E8", P.verde, "zerou"]
    : Math.abs(d) < .5 ? ["#F1EFF6", P.suave, "= igual"] : d > 0 ? ["#FBE3E3", P.vermelho, `▲ ${brl(d).replace("R$ ", "")}`] : ["#E3F4E8", P.verde, `▼ ${brl(-d).replace("R$ ", "")}`];
  return <span style={{ background:bg, color:fg, borderRadius:999, padding:"2px 8px", fontSize:10.5, fontWeight:800, minWidth:62, textAlign:"center", whiteSpace:"nowrap" }}>{txt}</span>;
}

function ParaOndeFoi({ rows, anteriores = [], titulo, compararCom, atualNome, rotulo = "💸 Para onde foi o dinheiro", listaGrupos, onMudarGrupo }) {
  const [modo, setModo] = useState("categoria");
  const [aberto, setAberto] = useState(null);
  const [comparar, setComparar] = useState(false);
  const abrirCores = useContext(CoresCtx);
  const cmp = comparar && !!compararCom;
  const total = rows.reduce((s, r) => s + r.valor, 0);
  const totalAnt = anteriores.reduce((s, r) => s + r.valor, 0);
  const grupos = useMemo(() => {
    const atual = agrupar(rows, modo), ant = agrupar(anteriores, modo);
    // no modo comparar, entram também as categorias que só existiam no mês passado
    if (cmp) Object.entries(ant).forEach(([k, g]) => { if (!atual[k] && g.valor > 0) atual[k] = { nome:g.nome, valor:0, itens:[] }; });
    let list = Object.values(atual).filter(g => g.valor > 0 || cmp).sort((a, b) => b.valor - a.valor || 0)
      .map(g => ({ ...g, anterior: ant[g.nome.toLowerCase()]?.valor || 0 }))
      .filter(g => g.valor > 0 || g.anterior > 0)
      .sort((a, b) => (b.valor || b.anterior * .001) - (a.valor || a.anterior * .001));
    if (modo === "item" && list.length > 8) {
      const resto = list.slice(7);
      list = [...list.slice(0, 7), { nome:`Outros (${resto.length})`, valor:resto.reduce((s, g) => s + g.valor, 0),
        itens:resto.flatMap(g => g.itens), anterior:0, outros:true }];
    }
    return list.map((g, i) => ({ ...g, cor: g.outros ? "#B9B4C7" : (MODOS[modo].cor?.(g.nome) || COR_ITEM[i % COR_ITEM.length]) }));
  }, [rows, anteriores, modo, cmp, JSON.stringify(COR_USER)]);
  const mx = Math.max(1, ...grupos.map(g => cmp ? Math.max(g.valor, g.anterior) : g.valor));
  const nomeAtual = atualNome || titulo || "este mês";
  const botao = on => ({ background: on ? P.roxo2 : "transparent", color: on ? "#fff" : P.roxo2,
    border:`1px solid ${on ? P.roxo2 : P.linha}`, borderRadius:7, padding:"3px 9px", fontFamily:FONT, fontSize:10.5, fontWeight:700, cursor:"pointer" });

  return (
    <div style={caixaBloco}>
      <Cabeca titulo={`${rotulo}${titulo ? " · " + titulo : ""}`} sub={total ? `${brl(total)} em ${rows.length} gastos` : ""}>
        {Object.entries(MODOS).map(([k, m]) => <button key={k} onClick={() => { setModo(k); setAberto(null); }} style={botao(modo === k)}>{m.label}</button>)}
        {abrirCores && modo === "categoria" && <button onClick={abrirCores} title="Escolher as cores das categorias" aria-label="Cores das categorias"
          style={{ ...botao(false), display:"inline-flex", alignItems:"center", gap:5 }}><IconePaleta/> Cores</button>}
        {compararCom && <button onClick={() => setComparar(c => !c)} aria-pressed={cmp}
          style={{ ...botao(cmp), ...(cmp ? {} : { background:"#F6C343", color:"#3B1C7E", border:"none" }) }}>⚖️ vs {compararCom}</button>}
      </Cabeca>
      {!total ? <div style={{ padding:"30px 16px", textAlign:"center", fontSize:12, color:P.suave }}>Nenhum gasto lançado neste período.</div> : (
        <div style={{ padding:"14px 16px" }}>
          {cmp && <ResumoComparar antes={totalAnt} agora={total} nomeAntes={compararCom} nomeAgora={nomeAtual}/>}
          {(cmp ? [["antes", totalAnt], ["agora", total]] : [["agora", total]]).map(([qual, tot]) => (
            <div key={qual} style={{ display:"flex", alignItems:"center", gap:8, marginBottom: cmp ? 5 : 0 }}>
              {cmp && <span style={{ width:58, fontSize:10.5, fontWeight:800, color: qual === "antes" ? P.suave : P.roxo, textTransform:"capitalize" }}>
                {qual === "antes" ? compararCom.slice(0, 3) : nomeAtual.slice(0, 3)}</span>}
              <div style={{ display:"flex", gap:2, height: cmp ? 16 : 22, flex:1 }}>
                {grupos.filter(g => (qual === "antes" ? g.anterior : g.valor) > 0).map(g => {
                  const v = qual === "antes" ? g.anterior : g.valor;
                  return <div key={g.nome} title={`${g.nome}: ${brl(v)}`} onClick={() => setAberto(a => a === g.nome ? null : g.nome)}
                    style={{ width:`${v / (tot || 1) * 100}%`, background:g.cor, opacity: qual === "antes" ? .45 : 1, borderRadius:3, cursor:"pointer", minWidth:3 }}/>;
                })}
              </div>
            </div>
          ))}
          <div style={{ marginTop:6 }}>
            {grupos.map(g => {
              const open = aberto === g.nome;
              return (
                <div key={g.nome} style={{ borderBottom:`1px solid ${P.linha}`, background: open ? P.lilasClaro : "transparent", borderRadius: open ? 8 : 0 }}>
                  <div onClick={() => setAberto(open ? null : g.nome)} style={{ padding:"7px 6px", cursor:"pointer" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:12 }}>
                      <span style={{ width:10, height:10, borderRadius:3, background:g.cor, flex:"0 0 auto" }}/>
                      <b style={{ fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{g.nome}</b>
                      {!cmp && <span style={{ color:P.suave, fontSize:11 }}>{g.itens.length}×</span>}
                      {cmp ? <>
                        <span style={{ marginLeft:"auto", display:"flex", alignItems:"baseline", gap:6, whiteSpace:"nowrap" }}>
                          <span className="fin-nome" style={{ color:P.suave, fontSize:11 }}>{brl(g.anterior)} →</span>
                          <b style={{ fontSize:12.5 }}>{brl(g.valor)}</b>
                        </span>
                        <PilulaDif antes={g.anterior} agora={g.valor}/>
                      </> : <>
                        <span style={{ marginLeft:"auto", color:P.suave, fontSize:11 }}>{(g.valor / total * 100).toFixed(0)}%</span>
                        <b style={{ minWidth:96, textAlign:"right", fontSize:12.5 }}>{brl(g.valor)}</b>
                        {compararCom && <span style={{ minWidth:58, textAlign:"right" }}>{!g.outros && <Variacao atual={g.valor} anterior={g.anterior} bomSubir={false} curto/>}</span>}
                      </>}
                      <span style={{ color:P.suave, fontSize:8, width:10 }}>{open ? "▲" : "▼"}</span>
                    </div>
                    {cmp ? (
                      <div style={{ margin:"5px 0 0 18px", display:"flex", flexDirection:"column", gap:2 }}>
                        <div style={{ height:5, width:`${g.anterior / mx * 100}%`, background:g.cor, opacity:.35, borderRadius:"0 4px 4px 0", minWidth: g.anterior ? 3 : 0 }}/>
                        <div style={{ height:7, width:`${g.valor / mx * 100}%`, background:g.cor, borderRadius:"0 4px 4px 0", minWidth: g.valor ? 3 : 0 }}/>
                      </div>
                    ) : (
                    <div style={{ height:6, background:P.lilasClaro, borderRadius:4, margin:"5px 0 0 18px" }}>
                      <div style={{ height:"100%", width:`${g.valor / mx * 100}%`, background:g.cor, borderRadius:4 }}/>
                    </div>)}
                  </div>
                  {open && (
                    <div style={{ padding:"0 10px 8px 24px" }}>
                      {[...g.itens].sort((a, b) => b.valor - a.valor).map(r => (
                        <div key={r.id} style={{ display:"flex", gap:8, fontSize:11, padding:"4px 0", borderTop:`1px solid ${P.linha}` }}>
                          <span style={{ color:P.suave, width:44, flex:"0 0 auto" }}>{r.dia ? `${pad(r.dia)}/${r.mes.slice(5)}` : `${r.mes.slice(5)}/${r.mes.slice(2, 4)}`}</span>
                          <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{r.descricao || "—"}</span>
                          {r.info && <span style={{ color:P.suave }}>· {r.info}</span>}
                          <span style={{ marginLeft:"auto", fontWeight:700, whiteSpace:"nowrap" }}>{brl(r.valor)}</span>
                          {onMudarGrupo && modo === "categoria" && (
                            <select value={r.categoria} onChange={e => onMudarGrupo(r.id, e.target.value)} onClick={e => e.stopPropagation()}
                              title="Mudar o grupo deste gasto" style={{ fontFamily:FONT, fontSize:10.5, color:P.suave, border:`1px solid ${P.linha}`,
                                borderRadius:6, background:P.papel, padding:"1px 4px", maxWidth:130 }}>
                              {listaGrupos.map(g => <option key={g} value={g}>{g}</option>)}
                            </select>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {compararCom && <div style={{ fontSize:10.5, color:P.suave, marginTop:8 }}>{cmp
            ? <>Barra clarinha = {compararCom} · barra forte = {nomeAtual}. Clique numa categoria para ver os gastos.</>
            : <>▲▼ comparado com {compararCom}. Clique numa categoria para ver os gastos.</>}</div>}
        </div>
      )}
    </div>
  );
}

// ── Últimos 6 meses (receitas x gastos) ────────────────────────────────────
function UltimosMeses({ serie, onPick, soGastos, titulo = "📊 Últimos 6 meses" }) {
  const [hover, setHover] = useState(null);
  const W = 560, H = 190, pl = 46, pb = 24;
  const mx = Math.max(1000, ...serie.flatMap(d => soGastos ? [d.gastos] : [d.receitas, d.gastos]));
  const passo = mx > 20000 ? 10000 : mx > 8000 ? 5000 : mx > 3000 ? 1000 : 500;
  const topo = Math.ceil(mx / passo) * passo;
  const y = v => H - pb - v / topo * (H - pb - 14);
  const bw = (W - pl - 6) / serie.length;
  const grade = [];
  for (let v = 0; v <= topo; v += passo) grade.push(v);
  return (
    <div style={caixaBloco}>
      {soGastos ? <Cabeca titulo={titulo} sub="total de gastos por mês"/> : (
        <Cabeca titulo={titulo}>
          <span style={{ fontSize:10.5, fontWeight:700 }}><span style={{ color:"#C9BCF0" }}>■</span> Receitas</span>
          <span style={{ fontSize:10.5, fontWeight:700 }}><span style={{ color:"#F6A15B" }}>■</span> Gastos</span>
        </Cabeca>
      )}
      <div style={{ padding:"10px 12px 6px", position:"relative" }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={soGastos ? "Gastos por mês" : "Receitas e gastos dos últimos 6 meses"}>
          {grade.map(v => (
            <g key={v}>
              <line x1={pl} x2={W} y1={y(v)} y2={y(v)} stroke="#ECE8F5"/>
              <text x={pl - 6} y={y(v) + 3} textAnchor="end" fontSize="9.5" fill="#8C84A3" fontFamily="Montserrat, sans-serif">{v >= 1000 ? `${v / 1000} mil` : v}</text>
            </g>
          ))}
          {soGastos ? serie.map((d, i) => {
            const x = pl + i * bw + bw * .2, w = bw * .6, ult = i === serie.length - 1, on = hover === i;
            return (
              <g key={d.mes} style={{ cursor:"pointer" }} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => onPick(d.mes)}>
                <rect x={pl + i * bw} y={0} width={bw} height={H - pb} fill={on ? "#F5F1FD" : "transparent"}/>
                <rect x={x} y={y(d.gastos)} width={w} height={H - pb - y(d.gastos)} rx="3" fill="#4C27A0" opacity={ult || on ? 1 : .55}/>
                <text x={x + w / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fontWeight={ult ? 800 : 600} fill={ult ? P.roxo : P.suave} fontFamily="Montserrat, sans-serif">{d.rotulo}</text>
                {d.gastos ? <text x={x + w / 2} y={y(d.gastos) - 6} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={P.roxo}
                  fontFamily="Montserrat, sans-serif">{(d.gastos / 1000).toFixed(1)}k</text> : null}
              </g>
            );
          }) : serie.map((d, i) => {
            const x = pl + i * bw + bw * .18, w = bw * .3, ult = i === serie.length - 1, on = hover === i;
            const saldo = d.receitas - d.gastos;
            return (
              <g key={d.mes} style={{ cursor:"pointer" }} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => onPick(d.mes)}>
                <rect x={pl + i * bw} y={0} width={bw} height={H - pb} fill={on ? "#F5F1FD" : "transparent"}/>
                <rect x={x} y={y(d.receitas)} width={w} height={H - pb - y(d.receitas)} rx="3" fill="#4C27A0" opacity={ult || on ? 1 : .55}/>
                <rect x={x + w + 2} y={y(d.gastos)} width={w} height={H - pb - y(d.gastos)} rx="3" fill="#E07020" opacity={ult || on ? 1 : .55}/>
                <text x={x + w + 1} y={H - 6} textAnchor="middle" fontSize="10.5" fontWeight={ult ? 800 : 600} fill={ult ? P.roxo : P.suave} fontFamily="Montserrat, sans-serif">{d.rotulo}</text>
                {(d.receitas || d.gastos) ? <text x={x + w + 1} y={Math.min(y(d.receitas), y(d.gastos)) - 6} textAnchor="middle" fontSize="9.5" fontWeight="700"
                  fill={saldo >= 0 ? P.verde : P.vermelho} fontFamily="Montserrat, sans-serif">{saldo >= 0 ? "+" : "−"}{(Math.abs(saldo) / 1000).toFixed(1)}k</text> : null}
              </g>
            );
          })}
        </svg>
        {hover !== null && (
          <div style={{ position:"absolute", top:10, ...(hover < serie.length / 2 ? { left:60 } : { right:16 }), background:P.papel, border:`1px solid ${P.linha}`,
            borderRadius:10, padding:"8px 11px", fontSize:11, boxShadow:"0 8px 24px rgba(59,28,126,.15)", pointerEvents:"none" }}>
            <b>{serie[hover].nome}</b>
            {soGastos ? <div>Gastos {brl(serie[hover].gastos)}</div> : <>
            <div>Receitas {brl(serie[hover].receitas)}</div>
            <div>Gastos {brl(serie[hover].gastos)}</div>
            <div style={{ fontWeight:700, color: serie[hover].receitas - serie[hover].gastos >= 0 ? P.verde : P.vermelho }}>Sobrou {brl(serie[hover].receitas - serie[hover].gastos)}</div></>}
          </div>
        )}
      </div>
    </div>
  );
}

// ── 💳 Cartões do mês: quanto foi em cada cartão (sem precisar filtrar) ────────
const NAO_CARTAO = ["", "Pix", "Dinheiro", "Outro", "Parcelado"];
function CartoesMes({ gastos, anteriores, todosMes, nomeAnt, onVer }) {
  const soma = (rs, c) => rs.filter(r => r.forma === c).reduce((s, r) => s + (r.valor || 0), 0);
  const cartoes = [...new Set(gastos.map(r => r.forma).filter(f => !NAO_CARTAO.includes(f || "")))]
    .map(c => ({ c, v: soma(gastos, c), n: gastos.filter(r => r.forma === c && r.valor).length, ant: soma(anteriores, c), tudo: soma(todosMes, c) }))
    .filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  if (!cartoes.length) return null;
  const total = cartoes.reduce((s, x) => s + x.v, 0);
  return (
    <div style={caixaBloco}>
      <Cabeca titulo="💳 Gastos nos cartões"/>
      <div style={{ padding:"6px 16px 10px" }}>
        {cartoes.map(x => {
          const cor = COR_FORMA[x.c] || corChip("forma", x.c) || "#9A94AC", dif = x.v - x.ant;
          return (
            <button key={x.c} onClick={() => onVer(x.c)} title={`Ver só as compras no ${x.c}`} style={{ display:"flex", alignItems:"center", gap:10, width:"100%", border:"none",
              borderBottom:`1px solid ${P.linha}`, background:"none", padding:"8px 0", cursor:"pointer", fontFamily:FONT, textAlign:"left", color:P.tinta }}>
              <i style={{ width:10, height:10, borderRadius:"50%", background:cor, flexShrink:0 }}/>
              <span style={{ minWidth:0 }}>
                <b style={{ fontSize:12.5 }}>{x.c}</b>
                <span style={{ display:"block", fontSize:10.5, color:P.suave }}>{x.n} compra{x.n !== 1 ? "s" : ""}
                  {x.tudo - x.v > 0.004 ? ` · fatura toda (Empresa + Pessoal): ${brl(x.tudo)}` : ""}</span>
              </span>
              <span style={{ marginLeft:"auto", textAlign:"right", whiteSpace:"nowrap" }}>
                <b style={{ fontSize:13.5 }}>{brl(x.v)}</b>
                {x.ant > 0 && Math.abs(dif) >= 0.01 && <span style={{ display:"block", fontSize:10.5, fontWeight:700, color: dif > 0 ? P.vermelho : P.verde }}>
                  {dif > 0 ? "▲" : "▼"} {brl(Math.abs(dif))} {dif > 0 ? "a mais" : "a menos"} que {nomeAnt}</span>}
              </span>
            </button>
          );
        })}
        {cartoes.length > 1 && <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, fontWeight:800, paddingTop:8 }}>
          <span>Total nos cartões</span><span>{brl(total)}</span></div>}
      </div>
    </div>
  );
}

// ── De onde vem o dinheiro ─────────────────────────────────────────────────
function DeOndeVem({ receitas, onMudarServico }) {
  const [aberto, setAberto] = useState(null);   // fatia clicada: mostra as receitas dela
  const total = receitas.reduce((s, r) => s + r.valor, 0);
  // uma fatia por serviço (Social Media, Fotografia, Natal, Outro e os que você criar)
  const porServ = {};
  receitas.forEach(r => { const k = r.servico || "Outro"; porServ[k] = (porServ[k] || 0) + r.valor; });
  const corServ = n => corChip("servico", n) || CHIPS.servico.find(o => o[0] === n)?.[1] || "#9A94AC";
  const fatias = Object.entries(porServ).filter(([, v]) => v > 0).sort((a, b) => (a[0] === "Outro") - (b[0] === "Outro") || b[1] - a[1])
    .map(([n, v]) => [n, v, n === "Outro" ? "#9A94AC" : corServ(n)]);
  const por = {};
  receitas.forEach(r => { const k = r.descricao.trim() || "(sem nome)"; por[k] = (por[k] || 0) + r.valor; });
  const top = Object.entries(por).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <div style={caixaBloco}>
      <Cabeca titulo="💜 De onde vem o dinheiro"/>
      <div style={{ padding:"12px 16px" }}>
        {!total ? <div style={{ fontSize:12, color:P.suave, textAlign:"center", padding:"10px 0" }}>Nenhuma receita lançada neste mês.</div> : <>
          <div style={{ display:"flex", height:22, borderRadius:5, overflow:"hidden", gap:2 }}>
            {fatias.map(([n, v, c]) => (
              <div key={n} title={`${n}: ${brl(v)} · clique para ver`} onClick={() => setAberto(x => x === n ? null : n)} style={{ width:`${v / total * 100}%`, background:c, color:textoSobre(c), fontSize:10.5, fontWeight:700,
                padding:"4px 8px", whiteSpace:"nowrap", overflow:"hidden", cursor:"pointer", opacity: aberto && aberto !== n ? .45 : 1 }}>{n} {(v / total * 100).toFixed(0)}%</div>
            ))}
          </div>
          <div style={{ display:"flex", justifyContent:"space-between", flexWrap:"wrap", gap:"2px 10px", marginTop:5, fontSize:11, color:P.suave }}>
            {fatias.map(([n, v, c]) => <button key={n} onClick={() => setAberto(x => x === n ? null : n)} style={{ border:"none", background:"none", padding:0, fontFamily:FONT,
              fontSize:11, cursor:"pointer", color: aberto === n ? c : P.suave, fontWeight: aberto === n ? 800 : 500, textDecoration:"underline dotted" }}>{n}: {brl(v)} {aberto === n ? "▲" : "▼"}</button>)}
          </div>
          {aberto && (() => {
            const lista = receitas.filter(r => (r.servico || "Outro") === aberto).sort((a, b) => b.valor - a.valor);
            return <div style={{ background:P.lilasClaro, borderRadius:8, padding:"6px 10px", marginTop:8 }}>
              <div style={{ fontSize:11, fontWeight:800, color:P.roxo, marginBottom:2 }}>{aberto} · {lista.length} receita{lista.length !== 1 ? "s" : ""}</div>
              {lista.map(r => <div key={r.id} style={{ display:"flex", alignItems:"center", gap:8, fontSize:11, padding:"3px 0", borderTop:`1px solid ${P.linha}` }}>
                <span style={{ color:P.suave, width:40 }}>{r.dia ? `${pad(r.dia)}/${r.mes.slice(5)}` : "—"}</span>
                <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{r.descricao || "—"}</span>
                <b style={{ marginLeft:"auto", whiteSpace:"nowrap" }}>{brl(r.valor)}</b>
                {onMudarServico && <select value={r.servico || "Outro"} onChange={e => onMudarServico(r.id, e.target.value)} title="Mudar o serviço desta receita"
                  style={{ fontFamily:FONT, fontSize:10.5, color:P.suave, border:`1px solid ${P.linha}`, borderRadius:6, background:P.papel, padding:"1px 4px", maxWidth:120 }}>
                  {opcoesChip("servico").map(o => <option key={o} value={o}>{o}</option>)}</select>}
              </div>)}
              {onMudarServico && lista.length > 1 && <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:6, fontSize:11, color:P.suave }}>
                Mudar todas para
                <select value="" onChange={e => { const v = e.target.value; if (v) { lista.forEach(r => onMudarServico(r.id, v)); setAberto(v); } }}
                  style={{ fontFamily:FONT, fontSize:11, border:`1px solid ${P.linha}`, borderRadius:6, background:P.papel, padding:"2px 6px" }}>
                  <option value="">escolha…</option>
                  {opcoesChip("servico").filter(o => o !== aberto).map(o => <option key={o} value={o}>{o}</option>)}</select></div>}
            </div>;
          })()}
          <div style={{ fontSize:11.5, fontWeight:800, margin:"12px 0 6px" }}>Maiores clientes do mês</div>
          {top.map(([n, v], i) => (
            <div key={n} style={{ display:"flex", justifyContent:"space-between", padding:"3px 0", fontSize:11.5 }}>
              <span>{i + 1}. {n}</span><b>{brl(v)}</b>
            </div>
          ))}
        </>}
      </div>
    </div>
  );
}

// ── Avisos "Fique de olho" ─────────────────────────────────────────────────
function gerarAvisos({ gastos, anteriores, mes, hojeDia, nomeProximo }) {
  const avisos = [];
  const abertos = gastos.filter(g => g.status !== "pago" && g.valor > 0);
  if (hojeDia) {
    const atrasados = abertos.filter(g => g.dia && g.dia < hojeDia);
    if (atrasados.length) avisos.push({ cor:P.vermelho, titulo:"Em atraso",
      texto:`${atrasados.length} conta${atrasados.length > 1 ? "s" : ""} com dia já passado e marcada${atrasados.length > 1 ? "s" : ""} como não paga${atrasados.length > 1 ? "s" : ""}: ${brl(atrasados.reduce((s, g) => s + g.valor, 0))}` });
  }
  const porDia = {};
  abertos.filter(g => g.dia && (!hojeDia || g.dia >= hojeDia)).forEach(g => { (porDia[g.dia] = porDia[g.dia] || []).push(g); });
  const dias = Object.entries(porDia).map(([d, gs]) => ({ d:+d, gs, t:gs.reduce((s, g) => s + g.valor, 0) }));
  const proximos = dias.filter(x => !hojeDia || x.d <= hojeDia + 7);
  const alvo = (proximos.length ? proximos : dias).sort((a, b) => b.t - a.t)[0];
  if (alvo) avisos.push({ cor:P.vermelho, titulo:`Vence dia ${alvo.d}`,
    texto:`${alvo.gs.slice(0, 3).map(g => g.descricao || "sem nome").join(", ")}${alvo.gs.length > 3 ? ` e mais ${alvo.gs.length - 3}` : ""}: ${brl(alvo.t)}` });
  const ultimas = gastos.filter(g => { const m = /(\d+)\s*\/\s*(\d+)/.exec(g.info || ""); return m && +m[1] === +m[2] && +m[2] > 1; });
  if (ultimas.length) {
    const t = ultimas.reduce((s, g) => s + g.valor, 0);
    avisos.push({ cor:P.laranja, titulo:"Última parcela",
      texto:`${ultimas.slice(0, 2).map(g => `${g.descricao} (${g.info})`).join(", ")}: sobra ${brl(t)} a partir de ${nomeProximo}` });
  }
  const catAtual = agrupar(gastos, "categoria"), catAnt = agrupar(anteriores, "categoria");
  const novas = Object.values(catAtual).filter(g => g.valor > 0 && !catAnt[g.nome.toLowerCase()] && anteriores.length);
  if (novas.length) {
    const g = novas.sort((a, b) => b.valor - a.valor)[0];
    avisos.push({ cor:"#6250d6", titulo:"Novo este mês", texto:`${g.nome}: ${brl(g.valor)} (${g.itens.slice(0, 3).map(i => i.descricao).join(", ")})` });
  } else {
    const subiu = Object.values(catAtual).map(g => ({ ...g, ant: catAnt[g.nome.toLowerCase()]?.valor || 0 }))
      .filter(g => g.ant > 0 && g.valor - g.ant > 200 && g.valor / g.ant > 1.2).sort((a, b) => (b.valor - b.ant) - (a.valor - a.ant))[0];
    if (subiu) avisos.push({ cor:"#6250d6", titulo:"Subiu este mês", texto:`${subiu.nome}: +${brl(subiu.valor - subiu.ant)} em relação ao mês anterior` });
  }
  return avisos.slice(0, 3);
}

function Avisos({ avisos }) {
  const oculto = useContext(OcultarCtx);
  if (!avisos.length) return null;
  return (
    <div className="fin-avisos">
      {avisos.map((a, i) => (
        <div key={i} style={{ background:P.papel, border:`1px solid ${P.linha}`, borderLeft:`4px solid ${a.cor}`, borderRadius:10, padding:"8px 12px", minWidth:0 }}>
          <div style={{ fontSize:9.5, fontWeight:800, color:a.cor, textTransform:"uppercase", letterSpacing:".07em" }}>🔔 {a.titulo}</div>
          <div style={{ fontSize:11.5, marginTop:3, lineHeight:1.35 }}>{oculto ? esconderValores(a.texto) : a.texto}</div>
        </div>
      ))}
    </div>
  );
}

// ── Calendário de vencimentos (compacto) ───────────────────────────────────
function Vencimentos({ gastos, ano, mesIdx, hojeDia }) {
  const nDias = new Date(ano, mesIdx + 1, 0).getDate();
  const vazio = new Date(ano, mesIdx, 1).getDay();
  const porDia = {};
  gastos.filter(g => g.dia && g.valor > 0).forEach(g => { (porDia[g.dia] = porDia[g.dia] || []).push(g); });
  const aVencer = gastos.filter(g => g.status !== "pago" && (!hojeDia || !g.dia || g.dia >= hojeDia)).reduce((s, g) => s + g.valor, 0);
  const cel = [];
  for (let i = 0; i < vazio; i++) cel.push(<div key={"v" + i}/>);
  for (let d = 1; d <= nDias; d++) {
    const it = porDia[d] || [], tot = it.reduce((s, g) => s + g.valor, 0), aberto = it.some(g => g.status !== "pago");
    const hoje = d === hojeDia;
    cel.push(
      <div key={d} title={it.map(g => `${g.status === "pago" ? "✓" : "●"} ${g.descricao}: ${brl(g.valor)}`).join("\n")}
        style={{ background: aberto ? "#FFF4F4" : it.length ? "#F0FAF2" : P.papel, border: hoje ? `2px solid ${P.roxo}` : `1px solid ${P.linha}`,
          borderRadius:7, padding:"3px 6px", minHeight:46, minWidth:0, overflow:"hidden" }}>
        <div style={{ fontSize:10, fontWeight:700, color: hoje ? P.roxo : P.suave }}>{d}{hoje ? " · hoje" : ""}</div>
        {it.length > 0 && <div style={{ fontSize:10.5, fontWeight:800, color: aberto ? P.vermelho : P.verde, whiteSpace:"nowrap" }}>{brl(tot)}</div>}
        {it.slice(0, 2).map(g => (
          <div key={g.id} style={{ fontSize:9, lineHeight:1.25, color: g.status === "pago" ? P.verde : P.vermelho, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
            {g.status === "pago" ? "✓" : "●"} {g.descricao}</div>
        ))}
        {it.length > 2 && <div style={{ fontSize:8.5, color:P.suave }}>+{it.length - 2}</div>}
      </div>
    );
  }
  return (
    <div style={caixaBloco}>
      <Cabeca titulo={`📅 Vencimentos de ${MESES[mesIdx].toLowerCase()}`}
        sub={hojeDia ? `ainda vão sair ${brl(aVencer)} de hoje até o fim do mês` : `${brl(aVencer)} marcados como não pagos`}>
        <span style={{ fontSize:10.5, fontWeight:700 }}><span style={{ color:"#FFB4B4" }}>●</span> falta pagar</span>
        <span style={{ fontSize:10.5, fontWeight:700 }}><span style={{ color:"#9BE3AE" }}>✓</span> pago</span>
      </Cabeca>
      <div style={{ padding:"10px 12px", display:"grid", gridTemplateColumns:"repeat(7,minmax(0,1fr))", gap:5 }}>
        {["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map(s => <div key={s} style={{ fontSize:9.5, fontWeight:700, color:P.suave, textAlign:"center", textTransform:"uppercase" }}>{s}</div>)}
        {cel}
      </div>
    </div>
  );
}

// ── Pessoal: parcelas em andamento ─────────────────────────────────────────
const parcela = r => { const m = /(\d+)\s*\/\s*(\d+)/.exec(r.info || ""); return m && +m[2] > 1 ? { n:+m[1], de:+m[2] } : null; };
function resumoParcelas(gastos) {
  const ps = gastos.map(r => ({ r, p: parcela(r) })).filter(x => x.p && x.r.valor > 0);
  return {
    lista: ps,
    falta: ps.reduce((s, { r, p }) => s + r.valor * Math.max(0, p.de - p.n), 0),
    terminam: ps.filter(({ p }) => p.n >= p.de).length,
    doMes: ps.reduce((s, { r }) => s + r.valor, 0),                    // quanto de parcela cai neste mês
    pagoMes: ps.filter(({ r }) => r.status === "pago").reduce((s, { r }) => s + r.valor, 0),
  };
}
// Card das parcelas: quanto cai neste mês e quanto ainda falta depois dele
function KpiParcelas({ parc }) {
  const oculto = useContext(OcultarCtx);
  const f = v => oculto ? TRACOS : brl(v);
  const falta = parc.doMes - parc.pagoMes;
  // mesmo formato e altura dos outros cards: rótulo, valor grande e duas linhas pequenas
  return (
    <div style={{ background:P.papel, border: TEMA_ESC ? `1px solid ${P.linha}` : "1px solid transparent", borderRadius:20, padding:"16px 18px", minWidth:0, boxShadow:"0 4px 16px rgba(30,20,60,.05)" }}>
      <RotuloKpi label="Parcelas do mês" cor={P.roxo2}/>
      <div style={{ fontSize:22, fontWeight:900, color:P.roxo, marginTop:8, whiteSpace:"nowrap", letterSpacing:"-.01em" }}>{parc.lista.length ? f(parc.doMes) : brl(0)}</div>
      {parc.lista.length ? <>
        <div style={{ fontSize:10.5, fontWeight:700, marginTop:3, color: falta > 0 ? P.vermelho : P.verde }}>{falta > 0 ? `falta pagar ${f(falta)}` : "tudo pago ✓"}</div>
        <div style={{ fontSize:11, color:P.suave, marginTop:2, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}
          title={`${parc.lista.length} parcelamentos · ${parc.terminam} terminam este mês`}>ainda faltam <b style={{ color:P.tinta }}>{f(parc.falta)}</b> · {parc.lista.length} parcelamento{parc.lista.length !== 1 ? "s" : ""}</div>
      </> : <div style={{ fontSize:10.5, color:P.suave, marginTop:3 }}>nenhuma parcela neste mês</div>}
    </div>
  );
}
function ParcelasAndamento({ gastos }) {
  const { lista, falta } = resumoParcelas(gastos);
  return (
    <div style={caixaBloco}>
      <Cabeca titulo="🧾 Parcelas em andamento" sub={lista.length ? `ainda faltam ${brl(falta)} no total` : ""}/>
      <div style={{ padding:"8px 16px" }}>
        {!lista.length ? <div style={{ fontSize:12, color:P.suave, textAlign:"center", padding:"14px 0" }}>Nenhuma parcela neste mês. Escreva na Info no formato 3/10.</div> :
          lista.sort((a, b) => (b.r.valor * (b.p.de - b.p.n)) - (a.r.valor * (a.p.de - a.p.n))).map(({ r, p }) => (
            <div key={r.id} style={{ display:"grid", gridTemplateColumns:"minmax(0,1fr) 80px 110px", gap:8, alignItems:"center", padding:"5px 0",
              borderBottom:`1px solid ${P.linha}`, fontSize:11.5 }}>
              <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}><b style={{ fontWeight:600 }}>{r.descricao}</b> <span style={{ color:P.suave }}>· {p.n}/{p.de}</span></span>
              <div title={`${p.n} de ${p.de} parcelas`} style={{ height:6, background:P.lilasClaro, borderRadius:4 }}>
                <div style={{ height:"100%", width:`${Math.min(100, p.n / p.de * 100)}%`, background:P.roxo2, borderRadius:4 }}/>
              </div>
              <span style={{ textAlign:"right", color: p.n >= p.de ? P.verde : P.suave, fontWeight: p.n >= p.de ? 700 : 500 }}>
                {p.n >= p.de ? "✓ última" : `falta ${brl(r.valor * (p.de - p.n))}`}</span>
            </div>
          ))}
      </div>
    </div>
  );
}

// ── Pessoal: tela do mês ───────────────────────────────────────────────────
function MesPessoal({ ano, aba, mes, bySec, analise, edit, add, remove, sortDia, copiar, sel, toggleSel, toggleAll, destaque, puxarFixos, setAno, setAba, mudarGrupo, cartoes }) {
  const gastos = analise.gastosMes;
  const total = gastos.reduce((s, r) => s + r.valor, 0);
  const pago = gastos.filter(r => r.status === "pago").reduce((s, r) => s + r.valor, 0);
  const casa = bySec("p_casa").reduce((s, r) => s + r.valor, 0);
  const parc = resumoParcelas(gastos);
  const pagas = gastos.filter(r => r.status === "pago").length;
  const props = s => ({ secao:s, rows:bySec(s), onEdit:edit, onAdd:() => add(s), onRemove:remove, onSortDia:sortDia, onCopy:() => copiar(s),
    sel, onToggle:toggleSel, onToggleAll:toggleAll, destaque });
  const puxar = s => <HeadBtn onClick={() => puxarFixos(s)} title="Copia do mês anterior">↻ Puxar do mês anterior</HeadBtn>;
  return (
    <>
      <div className="fin-kpis">
        <KpiLinha label="Gastos do mês" value={brl(total)}
          variacao={<Variacao atual={total} anterior={analise.tAnt.gastos} bomSubir={false}/>}
          sub={total ? <>casa = <b style={{ color:P.tinta }}>{(casa / total * 100).toFixed(0)}%</b> dos gastos</> : null}
          serie={analise.serie.map(d => d.gastos)} corLinha={P.roxo2}/>
        <KpiLinha label="Já pago" value={brl(pago)} cor={P.verde}
          variacao={<span style={{ fontSize:10.5, fontWeight:700, color:P.suave }}>{pagas} de {gastos.length} contas</span>}/>
        <KpiLinha label="Falta pagar" value={brl(total - pago)} cor={total - pago ? P.vermelho : P.tinta}
          variacao={<span style={{ fontSize:10.5, fontWeight:700, color:P.tinta }}>
            {analise.abertos.length ? `${analise.abertos.length} conta${analise.abertos.length > 1 ? "s" : ""}` : "Tudo pago ✓"}
            {analise.proxima ? ` · próxima: ${analise.proxima.descricao || "sem nome"} dia ${analise.proxima.dia}` : ""}</span>}/>
        <KpiParcelas parc={parc}/>
      </div>

      <Avisos avisos={analise.avisos}/>

      <div className="fin-2col">
        <div style={{ display:"flex", flexDirection:"column", gap:14, minWidth:0 }}>
          <Section {...props("p_fixo")} extra={puxar("p_fixo")}/>
          <Section {...props("p_extra")}/>
        </div>
        <Section {...props("p_casa")} extra={puxar("p_casa")}/>
      </div>

      <div style={{ display:"flex", alignItems:"center", gap:10, margin:"26px 0 12px" }}>
        <span style={{ fontSize:13, fontWeight:900, color:P.roxo, letterSpacing:".08em", textTransform:"uppercase" }}>📈 Análise do mês</span>
        <span style={{ flex:1, height:1, background:P.lilas }}/>
      </div>
      <div className="fin-2col">
        <ParaOndeFoi key={mes} rows={gastos} anteriores={analise.anteriores} compararCom={analise.nomeAnt} atualNome={MESES[aba]?.toLowerCase()}
          rotulo="💸 Para onde foi o meu dinheiro" listaGrupos={listaCat("pessoal")} onMudarGrupo={mudarGrupo}/>
        <div style={{ display:"flex", flexDirection:"column", gap:14, minWidth:0 }}>
          <ParcelasAndamento gastos={gastos}/>
          <UltimosMeses serie={analise.serie} soGastos onPick={m => { const d = analise.serie.find(x => x.mes === m); if (d) { setAno(d.ano); setAba(d.mes); } }}/>
          {cartoes}
        </div>
      </div>
    </>
  );
}

// ── Pessoal: aba Geral (ano) ───────────────────────────────────────────────
function GeralPessoal({ rows, ano, onPick }) {
  const doAno = rows.filter(r => r.mes.startsWith(`${ano}-`));
  const data = MESES.map((nome, m) => {
    const rs = doAno.filter(r => r.mes === mesKey(ano, m));
    const sum = s => rs.filter(r => r.secao === s).reduce((t, r) => t + r.valor, 0);
    const fixo = sum("p_fixo"), casa = sum("p_casa"), extra = sum("p_extra");
    // parcelas separadas: da Dani (Parcelas e extras) e da casa (Gastos Casa)
    const parc = s => rs.filter(r => r.secao === s && parcela(r)).reduce((t, r) => t + r.valor, 0);
    return { m, mes:m, ano, nome, rotulo:nome.slice(0, 3), fixo, casa, extra, gastos: fixo + casa + extra, receitas:0, vazio: !rs.length,
      pDani: parc("p_extra"), pCasa: parc("p_casa") };
  });
  const tot = k => data.reduce((s, d) => s + d[k], 0);
  const comDados = data.filter(d => !d.vazio);
  const maisCaro = [...comDados].sort((a, b) => b.gastos - a.gastos)[0];
  const th = { background:P.thBg, color:P.suave, fontSize:10, fontWeight:700, letterSpacing:".05em", textTransform:"uppercase", padding:"9px 10px", textAlign:"right", whiteSpace:"nowrap", borderBottom:`1px solid ${P.linha}` };
  const td = { fontSize:12, padding:"7px 10px", textAlign:"right", borderBottom:`1px solid ${P.linha}`, whiteSpace:"nowrap" };
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div className="fin-kpis">
        <KpiLinha label={`Gastos em ${ano}`} value={brl(tot("gastos"))} variacao={<span style={{ fontSize:10.5, color:P.suave, fontWeight:700 }}>{comDados.length} meses lançados</span>}/>
        <KpiLinha label="Média por mês" value={brl(comDados.length ? tot("gastos") / comDados.length : 0)} variacao={null}/>
        <KpiLinha label="Mês mais caro" value={maisCaro ? maisCaro.nome : "—"} variacao={maisCaro ? <span style={{ fontSize:10.5, color:P.suave, fontWeight:700 }}>{brl(maisCaro.gastos)}</span> : null}/>
        <KpiLinha label="Casa no ano" value={brl(tot("casa"))} variacao={tot("gastos") ? <span style={{ fontSize:10.5, color:P.suave, fontWeight:700 }}>{(tot("casa") / tot("gastos") * 100).toFixed(0)}% dos gastos</span> : null}/>
      </div>
      <div className="fin-2col">
        <ParaOndeFoi rows={doAno} rotulo="💸 Para onde foi o meu dinheiro" titulo={`${ano}`}/>
        <UltimosMeses serie={data} soGastos titulo={`📊 Gastos por mês · ${ano}`} onPick={m => onPick(m)}/>
      </div>
      <div style={caixaBloco}>
        <div style={{ overflowX:"auto" }}>
          <table style={{ borderCollapse:"collapse", width:"100%", minWidth:620, fontFamily:FONT, color:P.tinta }}>
            <thead><tr>
              <th style={{ ...th, textAlign:"left" }}>Mês</th><th style={th}>Gastos fixos</th><th style={th}>Gastos casa</th>
              <th style={th}>Parcelas e extras</th>
              <th style={th}><span style={{ color:"#C2185B" }}>● Parcelas Dani</span></th><th style={th}><span style={{ color:P.roxo2 }}>● Parcelas Casa</span></th><th style={th}>Total</th>
            </tr></thead>
            <tbody>
              {data.map(d => (
                <tr key={d.m} className="fin-row" onClick={() => onPick(d.m)} style={{ cursor:"pointer", opacity: d.vazio ? .45 : 1 }}>
                  <td style={{ ...td, textAlign:"left", fontWeight:700 }}>{d.nome}</td>
                  <td style={td}>{brl(d.fixo)}</td><td style={td}>{brl(d.casa)}</td><td style={td}>{brl(d.extra)}</td>
                  <td style={{ ...td, color: TEMA_ESC ? "#F48FB1" : "#C2185B", fontWeight:700 }}>{brl(d.pDani)}</td><td style={{ ...td, color:P.roxo2, fontWeight:700 }}>{brl(d.pCasa)}</td>
                  <td style={{ ...td, fontWeight:800 }}>{brl(d.gastos)}</td>
                </tr>
              ))}
              <tr style={{ background:P.lilasClaro }}>
                <td style={{ ...td, textAlign:"left", fontWeight:800 }}>Total</td>
                {["fixo","casa","extra","pDani","pCasa","gastos"].map(k => <td key={k} style={{ ...td, fontWeight:800, color: k === "pDani" ? (TEMA_ESC ? "#F48FB1" : "#C2185B") : k === "pCasa" ? P.roxo2 : undefined }}>{brl(tot(k))}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Aba "Geral" (resumo do ano) ────────────────────────────────────────────
// ── 💰 Investimentos ───────────────────────────────────────────────────────
// Caixinhas/CDI: rendem pelo CDI oficial do Banco Central × o % do investimento (estimativa antes do IR).
// Ações: quantidade × cotação da B3 (atrasada ~15 min). Saldo em conta: não rende.
const TIPOS_INV = {
  cdi:   { nome:"Caixinha / CDI", cor:"#1baf7a" },
  acao:  { nome:"Ações e FIIs", cor:"#6250d6" },
  caixa: { nome:"Saldo para investir", cor:"#9A94AC" },
};
const CORES_BANCO = ["#8e44ad", "#2a78d6", "#eda100", "#e34948", "#008300", "#eb6834", "#0f8b8d", "#c2185b"];
const hojeStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const somaDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fimDoMes = mes => { const [y, m] = mes.split("-").map(Number); return `${mes}-${pad(new Date(y, m, 0).getDate())}`; };
const mesAnt = mes => { const [y, m] = mes.split("-").map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`; };
const dataBR = iso => iso ? iso.split("-").reverse().join("/") : "";
const pctFmt = (v, casas = 1) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(casas).replace(".", ",")}%`;

// Fator acumulado do CDI × pct entre d0 (exclusive) e d1 (inclusive), só dias úteis
function fatorCDI(cdi, pct, d0, d1) {
  if (!d0 || !d1 || d1 <= d0 || !pct) return 1;
  let f = 1;
  for (let d = somaDias(d0, 1); d <= d1; d = somaDias(d, 1)) {
    let t = cdi.taxas[d];
    if (t == null && cdi.fim && d > cdi.fim) { const wd = new Date(d + "T12:00:00").getDay(); if (wd !== 0 && wd !== 6) t = cdi.ultima; }
    if (t) f *= 1 + t / 100 * pct / 100;
  }
  return f;
}
const sinal = m => m.tipo === "resgate" ? -1 : 1;
// A movimentação conta para o investimento? (depois da data do saldo; no mesmo dia, só se foi lançada depois de você informar o saldo)
const depoisDaBase = (m, it) => m.data > it.dataBase || (m.data === it.dataBase && (!it.saldoEm || (m.upd || 0) > it.saldoEm));
// Transferência entre investimentos = saída de um + entrada no outro (não muda o total)
const expandirTransf = arr => arr.flatMap(m => m.tipo === "transf" && m.para ? [
  { ...m, tipo:"resgate", qtd:m.qtdDe || 0, cotas:m.qtd || 0, transf:true, orig:m.id, id:m.id + "<" },          // qtdDe = cotas vendidas (se saiu de uma ação)
  { ...m, inv:m.para, tipo:"aporte", qtd:m.qtd || 0, transf:true, dest:true, orig:m.id, id:m.id + ">" }] : [m]);   // qtd = cotas compradas
const ehTransf = m => m.tipo === "transf" || m.transf;
function precoEm(a, D) {
  if (!a) return null;
  if (D >= hojeStr()) return a.preco;
  let p = null;
  for (const [d, c] of a.hist || []) { if (d <= D) p = c; else break; }
  return p ?? a.hist?.[0]?.[1] ?? a.preco;
}
// Valor de um investimento numa data (null se ainda não existia)
function valorEm(it, movs, D, merc) {
  if (!it.dataBase || D < it.dataBase) return null;
  const ms = movs.filter(m => m.inv === it.id && depoisDaBase(m, it) && m.data <= D);
  if (it.tipo === "cdi") return (it.saldo || 0) * fatorCDI(merc.cdi, it.pct, it.dataBase, D)
    + ms.reduce((t, m) => t + sinal(m) * (m.valor || 0) * fatorCDI(merc.cdi, it.pct, m.data, D), 0);
  if (it.tipo === "acao") {
    const q = (it.qtd || 0) + ms.reduce((t, m) => t + sinal(m) * (m.qtd || 0), 0);
    const p = precoEm(merc.acoes[it.ticker], D);
    return p == null ? (it.custo || 0) + ms.reduce((t, m) => t + sinal(m) * (m.valor || 0), 0) : q * p;
  }
  return (it.saldo || 0) + ms.reduce((t, m) => t + sinal(m) * (m.valor || 0), 0);
}
const baseDe = it => it.tipo === "acao" ? (it.custo || 0) : (it.saldo || 0);
const liquido = (it, movs, de, ate) => movs.filter(m => m.inv === it.id && m.data > de && m.data <= ate && depoisDaBase(m, it)).reduce((t, m) => t + sinal(m) * (m.valor || 0), 0);
// Quanto rendeu entre duas datas (desconta o que entrou e saiu)
function rendeu(it, movs, de, ate, merc) {
  const v1 = valorEm(it, movs, ate, merc);
  if (v1 == null) return 0;
  const v0 = de >= it.dataBase ? valorEm(it, movs, de, merc) : baseDe(it);
  return v1 - v0 - liquido(it, movs, de, ate);
}
// Imposto de renda da renda fixa (tabela regressiva), pelo tempo desde a data do saldo
const aliquotaIR = dias => dias <= 180 ? .225 : dias <= 360 ? .20 : dias <= 720 ? .175 : .15;
// Líquido estimado de hoje: líquido informado na data do saldo + rendimento novo já sem o IR.
// Ações e saldo parado: igual ao bruto (ações são isentas até R$ 20 mil de vendas no mês).
function liquidoHoje(it, movs, merc) {
  const hoje = hojeStr(), bruto = valorEm(it, movs, hoje, merc) ?? 0;
  if (it.tipo !== "cdi") return bruto;
  const entrou = liquido(it, movs, it.dataBase, hoje);
  const rend = bruto - (it.saldo || 0) - entrou;
  const dias = Math.round((new Date(hoje + "T12:00:00") - new Date(it.dataBase + "T12:00:00")) / 86400000);
  return (it.liq || it.saldo || 0) + entrou + rend * (1 - aliquotaIR(dias));
}
// Compras e vendas de uma ação em ordem, com o preço médio depois de cada uma (venda não muda o preço médio)
const LIMITE_COMPRA = .02;   // avisa quando a cotação fica até 2% acima do preço médio (ou abaixo dele)
function opsAcao(it, movs) {
  const ops = [];
  if ((it.qtd || 0) > 0 && (it.custo || 0) > 0) ops.push({ id:it.id + "-base", data:it.dataBase, qtd:it.qtd, valor:it.custo, venda:false, upd:0 });
  movs.filter(m => m.inv === it.id && depoisDaBase(m, it) && (m.qtd || 0) > 0)
    .forEach(m => ops.push({ id:m.id, data:m.data, qtd:m.qtd, valor:m.valor || 0, venda: m.tipo === "resgate", upd:m.upd || 0 }));
  ops.sort((a, b) => a.data.localeCompare(b.data) || a.upd - b.upd);
  let q = 0, custo = 0;
  ops.forEach(o => {
    if (o.venda) { const pm = q ? custo / q : 0; q = Math.max(0, q - o.qtd); custo = pm * q; }
    else { q += o.qtd; custo += o.valor; }
    o.medio = q ? custo / q : 0; o.cotas = q;
  });
  return { ops, q, medio: q ? custo / q : 0 };
}
function custoAcao(it, movs) { return (it.custo || 0) + movs.filter(m => m.inv === it.id && depoisDaBase(m, it)).reduce((t, m) => t + sinal(m) * (m.valor || 0), 0); }

// Busca o CDI e as cotações (a cada 10 minutos com a aba aberta)
// O CDI que já veio fica guardado neste aparelho: se o Banco Central sair do ar, as contas continuam
// (os dias que faltam usam a última taxa conhecida).
const CDI_KEY = "aigo-fin-cdi";
const montaCdi = taxas => { const dias = Object.keys(taxas).sort(), fim = dias[dias.length - 1] || null; return { taxas, fim, ultima: fim ? taxas[fim] : 0 }; };
function useMercado(tickers, desde) {
  const [m, setM] = useState(() => ({ cdi: montaCdi(lerJSON(CDI_KEY, {})), acoes:{}, erros:[], quando:null, carregando:true }));
  const chave = tickers.join(",") + "|" + desde;
  useEffect(() => {
    let vivo = true;
    async function buscar() {
      const guardado = lerJSON(CDI_KEY, {});
      try {
        const r = await fetch(`/api/fin-mercado?desde=${desde}&tickers=${tickers.join(",")}`);
        const j = await r.json();
        if (!vivo) return;
        const taxas = { ...guardado, ...Object.fromEntries((j.cdi || []).map(x => [x.data, x.taxa])) };
        if ((j.cdi || []).length) try { localStorage.setItem(CDI_KEY, JSON.stringify(taxas)); } catch {}
        setM({ cdi: montaCdi(taxas), acoes:j.acoes || {}, erros:j.erros || [], quando:new Date(), carregando:false });
      } catch { if (vivo) setM(x => ({ ...x, cdi: montaCdi(guardado), erros:["Sem conexão com os dados do mercado"], carregando:false })); }
    }
    buscar();
    const t = setInterval(() => { if (document.visibilityState === "visible") buscar(); }, 10 * 60 * 1000);
    return () => { vivo = false; clearInterval(t); };
  }, [chave]);
  return m;
}

// 💰 Dinheiro de giro: dinheiro do dia a dia que fica uns dias num CDB e já sai.
// Pode ter vários CDBs (kind "giro_cfg": banco, % do CDI, cobra IOF ou não). Cada "rodada" (kind "giro", inv = id do CDB) = colocou (data) → tirou (saiu).
// Rendimento pelo CDI × % do CDB; "no seu bolso" desconta IOF (< 30 dias, se o banco cobra) e IR.
const IOF_TAB = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3];
const iofPct = dias => dias <= 0 ? 100 : dias >= 30 ? 0 : IOF_TAB[dias - 1];
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const GIRO_CFG = "_giro";   // o primeiro CDB (criado antes de dar para ter vários)
const CORES_GIRO = ["#1E7B34", "#4C27A0", "#E07020", "#0277BD", "#C2185B", "#6D4C41"];
function contaRodada(r, cdb, cdi, hoje) {
  const pct = cdb?.pct || r.pct || 100, tipo = cdb ? cdb.tipo : r.tipo;
  const fim = r.saiu || hoje, dias = diasEntre(r.data, fim);
  const valEm = D => (r.valor || 0) * fatorCDI(cdi, pct, r.data, D < r.data ? r.data : D > fim ? fim : D);
  const bruto = valEm(fim) - (r.valor || 0);
  const iof = tipo === "isento" ? 0 : bruto * iofPct(dias) / 100;
  const ir = (bruto - iof) * aliquotaIR(dias);
  const liq = bruto - iof - ir;
  return { r, pct, fim, dias, bruto, liq, prop: bruto > 0 ? liq / bruto : 0, valEm, aberta: !r.saiu };
}
function Giro({ invest, onSalvar, onApagar, setMsg, merc, v, vs, hoje }) {
  const cdbs = Object.entries(invest).filter(([, x]) => x.kind === "giro_cfg" && !x.apagado).map(([id, x]) => ({ id, ...x }))
    .sort((a, b) => (a.ord || 0) - (b.ord || 0) || (a.id === GIRO_CFG ? -1 : b.id === GIRO_CFG ? 1 : (a.upd || 0) - (b.upd || 0)));
  const cdbDe = r => cdbs.find(c => c.id === (r.inv || GIRO_CFG)) || null;
  const corDe = id => CORES_GIRO[Math.max(0, cdbs.findIndex(c => c.id === id)) % CORES_GIRO.length];
  const nomeCdb = c => c ? `${c.instituicao || "CDB"} · ${String(c.pct || 100).replace(".", ",")}%` : "CDB apagado";
  const rodadas = Object.entries(invest).filter(([, x]) => x.kind === "giro" && !x.apagado).map(([id, x]) => ({ id, ...x }))
    .sort((a, b) => b.data.localeCompare(a.data) || (b.upd || 0) - (a.upd || 0));
  const [form, setForm] = useState(null);      // { modo:"por"|"tirar"|"editar"|"cdbs", ... }
  const [ajuda, setAjuda] = useState(false);
  const [verResumo, setVerResumo] = useState(false), [verSairam, setVerSairam] = useState(false);
  const campo = { boxSizing:"border-box", border:`1px solid ${P.lilas}`, borderRadius:9, padding:"8px 10px", fontFamily:FONT, fontSize:14, color:P.tinta, background:P.papel };
  const lab = { fontSize:12, fontWeight:700, color:P.suave };
  const rot = { fontSize:10, fontWeight:800, letterSpacing:".06em", color:"#4F7A5B", textTransform:"uppercase" };
  const mesAtual = hoje.slice(0, 7), anoAtual = hoje.slice(0, 4);
  const contas = rodadas.map(r => ({ ...contaRodada(r, cdbDe(r), merc.cdi, hoje), cdb: r.inv || GIRO_CFG }));
  const abertas = contas.filter(c => c.aberta);
  const parado = (lista = abertas) => lista.reduce((t, c) => t + c.valEm(hoje), 0);
  const desde = abertas.length ? abertas.map(c => c.r.data).sort()[0] : "";
  const porDia = abertas.reduce((t, c) => t + c.valEm(hoje) * (merc.cdi.ultima || 0) / 100 * c.pct / 100, 0);
  // quanto rendeu num período [de, ate] (bruto e no bolso), somando as rodadas
  const rendeuEntre = (de, ate, lista = contas) => lista.reduce((t, c) => { const b = c.valEm(ate) - c.valEm(de); return { b: t.b + b, l: t.l + b * c.prop }; }, { b:0, l:0 });
  const fimAnt = fimDoMes(mesAnt(mesAtual)), fimAnoAnt = `${+anoAtual - 1}-12-31`;
  const mesR = rendeuEntre(fimAnt, hoje), anoR = rendeuEntre(fimAnoAnt, hoje);
  // rodada de agora: quanto já rendeu o dinheiro que está parado, e quanto deve render até o fim do mês (dias úteis)
  const rodadaR = abertas.reduce((t, c) => ({ b: t.b + c.bruto, l: t.l + c.liq }), { b:0, l:0 });
  const uteisAteFim = (() => { let n = 0; const fim = fimDoMes(mesAtual); for (let d = somaDias(hoje, 1); d <= fim; d = somaDias(d, 1)) { const w = new Date(d + "T12:00:00").getDay(); if (w && w < 6) n++; } return n; })();
  const fechadas = contas.filter(c => !c.aberta), rendFechadas = fechadas.filter(c => c.r.saiu.slice(0, 7) === mesAtual).reduce((t, c) => t + c.liq, 0);
  const proxM = m => m.slice(5) === "12" ? `${+m.slice(0, 4) + 1}-01` : `${m.slice(0, 4)}-${pad(+m.slice(5) + 1)}`;
  const mesesCom = [...new Set(contas.flatMap(c => { const out = []; for (let m = c.r.data.slice(0, 7); m <= c.fim.slice(0, 7); m = proxM(m)) out.push(m); return out; }))].sort().reverse().slice(0, 12);
  const porMes = mesesCom.map(m => ({ m, ...rendeuEntre(fimDoMes(mesAnt(m)), m === mesAtual ? hoje : fimDoMes(m)) }));
  const nomeMesG = m => `${MESES[+m.slice(5) - 1]}${m.slice(0, 4) !== anoAtual ? ` ${m.slice(0, 4)}` : ""}`;
  const ultimoCdb = rodadas.find(r => cdbDe(r))?.inv || cdbs[0]?.id;
  // caixinhas de Investimentos (para onde dá para transferir o dinheiro do giro)
  const caixinhas = Object.entries(invest).filter(([id, x]) => id !== "_meta" && !x.kind && !x.apagado && (x.tipo === "cdi" || x.tipo === "caixa")).map(([id, x]) => ({ id, ...x }))
    .sort((a, b) => (a.ord || 0) - (b.ord || 0));
  const nomeCx = c => `${c.nome || "Caixinha"}${c.instituicao ? ` · ${c.instituicao}` : ""}`;
  // movimentos do mês: soma por dia, assim as rodadas divididas numa saída voltam a contar como uma vez só
  const movMes = campoData => { const g = {};
    rodadas.forEach(r => { const d = r[campoData]; if (!d || d.slice(0, 7) !== mesAtual) return; const k = d; g[k] = { d, val: (g[k]?.val || 0) + (r.valor || 0), para: [...new Set([...(g[k]?.para || []), ...(campoData === "saiu" && r.para && invest[r.para] && !invest[r.para].apagado ? [invest[r.para].nome || "Caixinha"] : [])])] }; });
    const lista = Object.values(g).sort((x, y) => x.d.localeCompare(y.d)); return { lista, total: lista.reduce((t, x) => t + x.val, 0) }; };
  const entrouMes = movMes("data"), saiuMes = movMes("saiu");
  const detalheMov = (m, comValor) => { const n = m.lista.length; if (!n) return "nenhuma vez";
    const it = x => dataBR(x.d).slice(0, 5) + (comValor ? ` (${brl(x.val).replace(/,00$/, "")}${x.para?.length ? ` → 🐷 ${x.para.join(", ")}` : ""})` : "");
    if (n > 4) return `${n} vezes · última ${it(m.lista[n - 1])}`;
    const p = m.lista.map(it); return `${n} vez${n > 1 ? "es" : ""} · ${p.length > 1 ? p.slice(0, -1).join(", ") + " e " + p[p.length - 1] : p[0]}`; };

  function salvarCdb(id, f) {
    const pct = parseValor(f.pctTxt);
    if (!(pct > 0)) { setMsg("⚠️ Coloque quanto o CDB rende do CDI (ex.: 100)."); return false; }
    const novo = !id;
    onSalvar(id || uid(), { ...(id ? invest[id] : {}), kind:"giro_cfg", instituicao: (f.instituicao || "").trim(), pct, tipo: f.isento ? "isento" : "iof",
      ord: id ? invest[id].ord || 0 : cdbs.length });
    setMsg(novo ? `✅ CDB ${(f.instituicao || "").trim() || "novo"} adicionado. Agora é só apertar "+ Coloquei" e escolher ele.` : "✅ CDB atualizado. As contas das rodadas dele já usam o novo valor.");
    return true;
  }
  function apagarCdb(c) {
    const n = rodadas.filter(r => (r.inv || GIRO_CFG) === c.id).length;
    if (!window.confirm(n ? `Apagar o CDB ${nomeCdb(c)}? As ${n} rodada${n > 1 ? "s" : ""} dele também serão apagadas.` : `Apagar o CDB ${nomeCdb(c)}?`)) return;
    rodadas.filter(r => (r.inv || GIRO_CFG) === c.id).forEach(r => onApagar(r.id));
    onApagar(c.id);
  }
  function colocar(f) {
    const valor = parseValor(f.valorTxt);
    if (!(valor > 0) || !f.data) { setMsg("⚠️ Coloque o valor e a data."); return; }
    const c = cdbs.find(x => x.id === f.inv) || cdbs[0];
    if (f.id) onSalvar(f.id, { ...invest[f.id], valor, data: f.data, saiu: f.saiu || "", inv: c.id });
    else onSalvar(uid(), { kind:"giro", valor, data: f.data, saiu:"", inv: c.id, pct: c.pct, tipo: c.tipo, instituicao: c.instituicao || "" });
    setForm(null); setMsg(f.id ? "✅ Rodada atualizada." : `✅ ${brl(valor)} rendendo no CDB ${c.instituicao || ""} desde ${dataBR(f.data)}.`);
  }
  // tirar: fecha as rodadas abertas daquele CDB, começando pela mais antiga (a que já pagou menos IOF); se tirou só uma parte, divide a rodada
  function tirar(f) {
    let resta = parseValor(f.valorTxt);
    if (!(resta > 0) || !f.data) { setMsg("⚠️ Coloque o valor e a data."); return; }
    const total = resta;
    let para = "";
    if (f.transf) {
      if (f.para === "+") { if (!(f.cxNome || "").trim()) { setMsg("⚠️ Coloque o nome da caixinha nova."); return; } }
      else { const cx = caixinhas.find(c => c.id === f.para); if (!cx) { setMsg("⚠️ Escolha para qual caixinha foi o dinheiro."); return; }
        if (cx.dataBase && f.data < cx.dataBase) { setMsg(`⚠️ A caixinha ${cx.nome || ""} começa em ${dataBR(cx.dataBase)} no site. A transferência precisa ser nesse dia ou depois.`); return; } }
      para = f.para === "+" ? uid() : f.para;
    }
    const ordem = abertas.filter(c => c.cdb === f.inv).map(c => c.r).sort((a, b) => a.data.localeCompare(b.data));
    for (const r of ordem) {
      if (resta <= 0.004) break;
      if (r.data > f.data) continue;
      const raw = invest[r.id];
      if (resta >= (r.valor || 0) - 0.004) { onSalvar(r.id, { ...raw, inv: r.inv || GIRO_CFG, saiu: f.data, para }); resta -= r.valor || 0; }
      else { onSalvar(uid(), { ...raw, inv: r.inv || GIRO_CFG, valor: resta, saiu: f.data, para }); onSalvar(r.id, { ...raw, inv: r.inv || GIRO_CFG, valor: (r.valor || 0) - resta }); resta = 0; }
    }
    const saiu = Math.round((total - Math.max(0, resta)) * 100) / 100;
    if (para && saiu > 0) {
      let nome;
      if (f.para === "+") { nome = f.cxNome.trim();
        onSalvar(para, { nome, instituicao: (f.cxBanco || "").trim(), tipo:"cdi", pct: parseValor(f.cxPct) || 100, saldo:0, liq:0, meta:0, dataBase: somaDias(f.data, -1), saldoEm: Date.now(), ord: Date.now() }); }
      else nome = invest[para].nome || "caixinha";
      onSalvar(uid(), { kind:"mov", inv:para, tipo:"aporte", valor:saiu, data:f.data, info:"veio do giro" });
      setForm(null);
      setMsg(`✅ ${brl(saiu)} saíram do giro e entraram na caixinha ${nome} em ${dataBR(f.data)}${f.para === "+" ? " (caixinha criada em Investimentos)" : ""}.`);
      return;
    }
    setForm(null);
    setMsg(resta > 0.004 ? `⚠️ Tirei ${brl(total - resta)}: era tudo o que estava rendendo nesse CDB antes de ${dataBR(f.data)}.` : `✅ Saída de ${brl(total)} em ${dataBR(f.data)} registrada.`);
  }
  const abertoNo = id => abertas.filter(c => c.cdb === id).reduce((t, c) => t + (c.r.valor || 0), 0);

  if (!cdbs.length) return (
    <div style={{ ...caixaBloco, padding:"26px 22px" }}>
      <div style={{ fontSize:30 }}>💰</div>
      <b style={{ fontSize:17, color:P.roxo }}>Dinheiro de giro no CDB</b>
      <p style={{ fontSize:13, color:P.suave, maxWidth:620, margin:"6px 0 16px", lineHeight:1.6 }}>
        Para o dinheiro que fica uns dias parado num CDB antes de você usar. Cada vez que colocar e tirar, o site mostra quanto rendeu nesses dias,
        quanto rende por dia, e o total do mês e do ano. Separado dos seus investimentos. Pode cadastrar um CDB de cada banco.</p>
      <GiroCfg inicial={{ pctTxt:"100", isento:false }} onSalvar={f => salvarCdb(GIRO_CFG, f)} campo={campo}/>
    </div>);

  const th = { background:P.thBg, padding:"7px 12px", fontSize:11, textAlign:"left", fontWeight:800, whiteSpace:"nowrap" };
  const td = { padding:"8px 12px", borderTop:`1px solid ${P.linha}`, fontSize:12.5, fontWeight:600, whiteSpace:"nowrap" };
  const r_ = { textAlign:"right" };
  const verde = x => ({ color: x >= 0 ? P.verde : P.vermelho, fontWeight:800 });
  const bolinha = id => <i style={{ display:"inline-block", width:9, height:9, borderRadius:"50%", background:corDe(id), marginRight:6, flexShrink:0 }}/>;
  const varios = cdbs.length > 1;
  const enviar = () => form.modo === "tirar" ? tirar(form) : colocar(form);
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      {!merc.carregando && !merc.cdi.fim && rodadas.length > 0 &&
        <div style={{ background:"#FFF4E0", border:"1px solid #F2C26B", color:"#8A5A00", borderRadius:12, padding:"10px 14px", fontSize:12.5 }}>
          ⚠️ O site do Banco Central (de onde vem o CDI) está fora do ar agora, por isso o rendimento aparece zerado.
          Ele volta sozinho quando o Banco Central voltar (o site tenta de novo a cada 10 minutos).</div>}
      <div style={{ background:P.papel, borderRadius:20, padding:"18px 20px", boxShadow:"0 4px 16px rgba(30,20,60,.05)" }}>
        <div style={{ display:"flex", alignItems:"center", gap:"14px 26px", flexWrap:"wrap" }}>
          <div style={{ fontSize:30 }}>💰</div>
          <div style={{ flexBasis:"100%", order:-1, fontSize:15, fontWeight:900, color:P.verde, marginBottom:-6 }} className="fin-giro-tit">Rendendo agora</div>
          <div><div style={rot}>Parado agora</div><div style={{ fontSize:18, fontWeight:900, color:P.tinta }}>{v(parado())}</div>
            <div style={{ fontSize:11, color:P.suave, fontWeight:600 }}>{desde ? `desde ${dataBR(desde).slice(0, 5)} · há ${diasEntre(desde, hoje)} dia${diasEntre(desde, hoje) !== 1 ? "s" : ""}` : "nada no CDB agora"}</div></div>
          <div><div style={rot}>Rendendo por dia</div><div style={{ fontSize:22, fontWeight:900, color:P.verde }}>{porDia ? `≈ ${v(porDia)}` : "—"}</div>
            <div style={{ fontSize:11, color:P.suave, fontWeight:600 }}>bruto, em dia útil</div></div>
          <div><div style={rot}>Rendeu nesta rodada</div><div style={{ fontSize:22, fontWeight:900, color:P.verde }}>{abertas.length ? vs(rodadaR.l) : "—"}</div>
            <div style={{ fontSize:11, color:P.suave, fontWeight:600 }}>{abertas.length ? `no seu bolso · bruto ${v(rodadaR.b)}` : "coloque para começar"}</div></div>
          {porDia > 0 && uteisAteFim > 0 && <div><div style={rot}>Até o fim do mês</div><div style={{ fontSize:22, fontWeight:900, color:P.verde, opacity:.8 }}>≈ {vs(porDia * uteisAteFim)}</div>
            <div style={{ fontSize:11, color:P.suave, fontWeight:600 }}>se deixar até {dataBR(fimDoMes(mesAtual)).slice(0, 5)} · bruto</div></div>}
          <div style={{ marginLeft:"auto", display:"flex", gap:8, flexWrap:"wrap" }}>
            <Btn primary onClick={() => setForm({ modo:"por", data:hoje, valorTxt:"", inv: ultimoCdb })}>+ Coloquei</Btn>
            <Btn onClick={() => { const inv = cdbs.find(c => abertoNo(c.id) > 0)?.id || cdbs[0].id; setForm({ modo:"tirar", data:hoje, inv, valorTxt: num(abertoNo(inv)) }); }} disabled={!abertas.length}>− Tirei</Btn>
            <Btn onClick={() => { const inv = cdbs.find(c => abertoNo(c.id) > 0)?.id || cdbs[0].id; setForm({ modo:"tirar", transf:true, data:hoje, inv, valorTxt: num(abertoNo(inv)), para: caixinhas[0]?.id || "+", cxPct:"100" }); }} disabled={!abertas.length}>↔ Transferência</Btn>
            <Btn onClick={() => setForm(f => f?.modo === "cdbs" ? null : { modo:"cdbs" })} style={{ padding:"9px 12px" }}>⚙ Bancos</Btn>
          </div>
        </div>
        {varios && abertas.length > 0 && <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginTop:12 }}>
          {cdbs.filter(c => abertoNo(c.id) > 0).map(c => { const ab = abertas.filter(x => x.cdb === c.id), m = rendeuEntre(fimAnt, hoje, contas.filter(x => x.cdb === c.id));
            return <div key={c.id} style={{ display:"flex", alignItems:"center", background:"rgba(255,255,255,.75)", border:"1px solid #CFE8D7", borderRadius:10, padding:"6px 11px", fontSize:12, fontWeight:600, color:P.tinta }}>
              {bolinha(c.id)}<b>{c.instituicao || "CDB"}</b><span style={{ color:P.suave, margin:"0 8px" }}>{String(c.pct || 100).replace(".", ",")}% CDI</span>
              {v(parado(ab))} parado</div>; })}
        </div>}
      </div>

      <div style={{ ...caixaBloco }}>
        <div style={{ display:"flex", alignItems:"center", gap:"10px 30px", flexWrap:"wrap", padding:"12px 18px" }}>
          <div><div style={{ ...rot, color:P.suave }}>{MESES[+mesAtual.slice(5) - 1]}</div><b style={{ fontSize:16, color:P.roxo }}>Resumo do mês</b></div>
          <div><div style={{ ...rot, color:P.suave }}>Coloquei</div><b style={{ fontSize:16, color:P.verde }}>{v(entrouMes.total)}</b></div>
          <div><div style={{ ...rot, color:P.suave }}>Tirei</div><b style={{ fontSize:16, color:P.vermelho }}>{v(saiuMes.total)}</b></div>
          <div><div style={{ ...rot, color:P.suave }}>Rendeu no mês</div><b style={{ fontSize:16, color:P.verde }}>{vs(mesR.l)}</b> <span style={{ fontSize:11, color:P.suave, fontWeight:600 }}>no bolso · bruto {v(mesR.b)}</span></div>
          <div><div style={{ ...rot, color:P.suave }}>Rendeu em {anoAtual}</div><b style={{ fontSize:16, color:P.verde }}>{vs(anoR.l)}</b></div>
          {(entrouMes.lista.length > 0 || saiuMes.lista.length > 0) && <button onClick={() => setVerResumo(x => !x)} style={{ marginLeft:"auto", border:"none", background:"none", cursor:"pointer", color:P.roxo2, fontWeight:800, fontSize:13, fontFamily:FONT }}>{verResumo ? "esconder ‹" : "ver detalhes ›"}</button>}
        </div>
        {verResumo && (entrouMes.lista.length > 0 || saiuMes.lista.length > 0) &&
          <div style={{ borderTop:`1px solid ${P.linha}`, overflow:"hidden" }}>
            {[["↑", "Coloquei", entrouMes, false, "#1E9E4A", P.verde], ["↓", "Tirei", saiuMes, true, P.vermelho, P.vermelho]].map(([ic, txt, m, cv, fundo, cor], i) =>
              <div key={txt} data-mov={txt} style={{ display:"flex", alignItems:"center", gap:"4px 12px", flexWrap:"wrap", padding:"9px 14px", borderTop: i ? "1px solid #E3F0E7" : "none" }}>
                <span style={{ width:24, height:24, borderRadius:7, background:fundo, color:"#fff", fontWeight:900, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13 }}>{ic}</span>
                <b style={{ fontSize:13.5, color:P.tinta }}>{txt} em {MESES[+mesAtual.slice(5) - 1].toLowerCase()}</b>
                <span style={{ fontSize:12, color:P.suave, fontWeight:600 }}>{detalheMov(m, cv)}</span>
                <span style={{ marginLeft:"auto", fontSize:16, fontWeight:900, color: m.total ? cor : P.suave }}>{v(m.total)}</span>
              </div>)}
          </div>}
      </div>
      {form && (
        <div style={{ ...caixaBloco, padding:"14px 16px", overflow:"visible" }}>
          <b style={{ fontSize:13.5, color:P.roxo, display:"block", marginBottom:10 }}>
            {form.modo === "cdbs" ? "⚙ Seus CDBs de giro" : form.modo === "tirar" ? (form.transf ? "↔ Transferência do giro para uma caixinha" : "− Quanto você tirou do CDB?") : form.id ? "✎ Editar rodada" : "+ Quanto você colocou no CDB?"}</b>
          {form.modo === "cdbs" ? (
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              {cdbs.map(c => <div key={c.id} style={{ display:"flex", gap:10, alignItems:"center" }}>
                {bolinha(c.id)}
                <GiroCfg key={c.id + (c.upd || 0)} inicial={{ instituicao:c.instituicao || "", pctTxt:String(c.pct || 100).replace(".", ","), isento:c.tipo === "isento" }}
                  onSalvar={f => salvarCdb(c.id, f)} campo={campo} botao="Salvar" extra={<button title="Apagar este CDB" onClick={() => apagarCdb(c)}
                    style={{ border:"none", background:"none", cursor:"pointer", color:P.vermelho, fontSize:14, paddingBottom:8 }}>✕</button>}/></div>)}
              {form.novo ? <div style={{ display:"flex", gap:10, alignItems:"center", borderTop:`1px dashed ${P.linha}`, paddingTop:12 }}>
                <span style={{ fontSize:16 }}>➕</span>
                <GiroCfg inicial={{ pctTxt:"100", isento:false }} onSalvar={f => { if (salvarCdb(null, f)) setForm({ modo:"cdbs" }); }} onCancelar={() => setForm({ modo:"cdbs" })} campo={campo} botao="Adicionar"/></div>
                : <div><Btn onClick={() => setForm({ modo:"cdbs", novo:true })}>+ Adicionar outro CDB</Btn></div>}
              <div><Btn onClick={() => setForm(null)}>Fechar</Btn></div>
            </div>
          ) : (
            <div style={{ display:"flex", gap:10, flexWrap:"wrap", alignItems:"flex-end" }}>
              <label style={lab}>Em qual CDB<br/><select style={{ ...campo, minWidth:190 }} value={form.inv || ""}
                onChange={e => { const inv = e.target.value; if (inv === "+") return setForm({ modo:"cdbs", novo:true });
                  setForm(f => ({ ...f, inv, ...(f.modo === "tirar" ? { valorTxt: num(abertoNo(inv)) } : {}) })); }}>
                {cdbs.map(c => <option key={c.id} value={c.id}>{nomeCdb(c)} do CDI{form.modo === "tirar" ? ` (${brl(abertoNo(c.id))})` : ""}</option>)}
                {form.modo === "por" && <option value="+">+ Outro banco…</option>}</select></label>
              <label style={lab}>Valor (R$)<br/><input autoFocus style={{ ...campo, width:150 }} inputMode="decimal" value={form.valorTxt}
                onChange={e => setForm(f => ({ ...f, valorTxt:e.target.value }))} onKeyDown={e => e.key === "Enter" && enviar()}/></label>
              <label style={lab}>{form.modo === "tirar" ? (form.transf ? "Transferiu em" : "Tirou em") : "Colocou em"}<br/><input type="date" style={campo} value={form.data} onChange={e => setForm(f => ({ ...f, data:e.target.value }))}/></label>
              {form.transf && <label style={lab}>Para qual caixinha<br/><select style={{ ...campo, minWidth:200 }} value={form.para || ""} onChange={e => setForm(f => ({ ...f, para:e.target.value }))}>
                {caixinhas.map(c => <option key={c.id} value={c.id}>🐷 {nomeCx(c)}</option>)}<option value="+">+ Nova caixinha…</option></select></label>}
              {form.transf && form.para === "+" && <>
                <label style={lab}>Nome da caixinha<br/><input style={{ ...campo, width:180 }} value={form.cxNome || ""} placeholder="Ex.: Reserva" onChange={e => setForm(f => ({ ...f, cxNome:e.target.value }))}/></label>
                <label style={lab}>Banco<br/><input style={{ ...campo, width:130 }} value={form.cxBanco || ""} onChange={e => setForm(f => ({ ...f, cxBanco:e.target.value }))}/></label>
                <label style={lab}>Rende do CDI (%)<br/><input style={{ ...campo, width:90 }} inputMode="decimal" value={form.cxPct || ""} onChange={e => setForm(f => ({ ...f, cxPct:e.target.value }))}/></label></>}
              {form.id && <label style={lab}>Tirou em (vazio = ainda rendendo)<br/><input type="date" style={campo} value={form.saiu || ""} onChange={e => setForm(f => ({ ...f, saiu:e.target.value }))}/></label>}
              <Btn primary onClick={enviar}>Salvar</Btn>
              <Btn onClick={() => setForm(null)}>Cancelar</Btn>
              {form.transf && <span style={{ fontSize:11.5, color:"#1E7B34", fontWeight:700, flexBasis:"100%" }}>✓ O valor sai do giro e entra na caixinha {form.para === "+" ? (form.cxNome || "nova") : (caixinhas.find(c => c.id === form.para)?.nome || "")} nesse dia (aparece em Investimentos).</span>}
              {form.modo === "tirar" && <span style={{ fontSize:11.5, color:P.suave, flexBasis:"100%" }}>Se tirou só uma parte, coloque só essa parte: o resto continua rendendo.</span>}
            </div>)}
        </div>)}

      <div className="fin-giro-grid" style={{ display:"grid", gridTemplateColumns:"minmax(0,2.2fr) minmax(0,1fr)", gap:14, alignItems:"start" }}>
        <div style={caixaBloco}>
          <div style={{ padding:"11px 14px", display:"flex", gap:10, alignItems:"baseline", borderBottom:`1px solid ${P.linha}` }}>
            <b style={{ fontSize:14 }}>Rendendo agora</b><span style={{ fontSize:11.5, color:P.suave }}>{abertas.length} rodada{abertas.length !== 1 ? "s" : ""} · quanto cada vez rendeu{!varios ? ` · CDB ${nomeCdb(cdbs[0])} do CDI` : ""}</span></div>
          {!rodadas.length ? <div style={{ padding:18, fontSize:12.5, color:P.suave, textAlign:"center" }}>Quando colocar dinheiro no CDB, aperte "+ Coloquei". Quando tirar, "− Tirei".</div> : (
            <div style={{ overflowX:"auto" }}><table style={{ width:"100%", borderCollapse:"collapse", fontFamily:FONT }}>
              <thead><tr>{varios && <th style={th}>Banco</th>}<th style={th}>Valor</th><th style={th}>Entrou</th><th style={th}>Saiu</th><th style={{ ...th, ...r_ }}>Dias</th><th style={{ ...th, ...r_ }}>Rendeu (bruto)</th><th style={{ ...th, ...r_ }}>No seu bolso*</th><th style={th}></th></tr></thead>
              <tbody>{[...abertas, ...(verSairam ? fechadas : [])].map(c => { const cd = cdbDe(c.r); return (
                <tr key={c.r.id}>
                  {varios && <td style={td}><span style={{ display:"inline-flex", alignItems:"center" }}>{bolinha(c.cdb)}{cd ? cd.instituicao || "CDB" : c.r.instituicao || "—"}</span></td>}
                  <td style={td}>{v(c.r.valor)}</td><td style={td}>{dataBR(c.r.data).slice(0, 5)}</td>
                  <td style={td}>{c.aberta ? <span style={{ color:P.verde, fontWeight:800 }}>rendendo…</span> : dataBR(c.r.saiu).slice(0, 5)}</td>
                  <td style={{ ...td, ...r_ }}>{c.dias}</td><td style={{ ...td, ...r_, ...verde(c.bruto) }}>{vs(c.bruto)}</td><td style={{ ...td, ...r_, ...verde(c.liq) }}>{vs(c.liq)}</td>
                  <td style={{ ...td, ...r_ }}>
                    <button title="Editar" onClick={() => setForm({ modo:"editar", id:c.r.id, inv:c.cdb, valorTxt:num(c.r.valor), data:c.r.data, saiu:c.r.saiu || "" })} style={{ border:"none", background:"none", cursor:"pointer", color:P.roxo2, fontSize:13 }}>✎</button>
                    <button title="Apagar" onClick={() => { if (window.confirm(`Apagar a rodada de ${brl(c.r.valor)} (${dataBR(c.r.data)})?`)) onApagar(c.r.id); }} style={{ border:"none", background:"none", cursor:"pointer", color:P.vermelho, fontSize:13 }}>✕</button></td>
                </tr>); })}
              {!abertas.length && !verSairam && <tr><td colSpan={8} style={{ ...td, color:P.suave, textAlign:"center", fontWeight:600 }}>Nada no CDB agora. Quando colocar, aperte "+ Coloquei".</td></tr>}</tbody></table></div>)}
          {fechadas.length > 0 && <button onClick={() => setVerSairam(x => !x)} style={{ display:"block", width:"100%", textAlign:"left", border:"none", borderTop:`1px solid ${P.linha}`, background:"none", cursor:"pointer",
            padding:"10px 14px", color:P.roxo2, fontWeight:800, fontSize:12.5, fontFamily:FONT }}>{verSairam ? "▾ Esconder as que já saíram" : `▸ Já saíram · ${fechadas.length} rodada${fechadas.length !== 1 ? "s" : ""}${rendFechadas ? ` · em ${MESES[+mesAtual.slice(5) - 1].toLowerCase()} renderam ${vs(rendFechadas)}` : ""}`}</button>}
          <div style={{ padding:"9px 14px", fontSize:11, color:P.suave, borderTop:`1px solid ${P.linha}`, lineHeight:1.5 }}>
            * Estimativa pelo CDI oficial. Desconta o imposto de renda{cdbs.some(c => c.tipo !== "isento") ? <> e, nos CDBs que cobram, o IOF. Tirando com menos de 30 dias o IOF leva boa parte do rendimento nos primeiros dias{" "}
            <button onClick={() => setAjuda(a => !a)} style={{ border:"none", background:"none", color:P.roxo2, fontWeight:700, cursor:"pointer", fontSize:11, padding:0, fontFamily:FONT }}>{ajuda ? "esconder tabela" : "ver tabela"}</button></> : ""}.
            {ajuda && <div style={{ marginTop:6 }}>O IOF leva do rendimento: 1 dia 96% · 3 dias 90% · 7 dias 76% · 10 dias 66% · 15 dias 50% · 20 dias 33% · 25 dias 16% · 30 dias ou mais: nada.</div>}
          </div>
        </div>
        <div style={caixaBloco}>
          <div style={{ padding:"11px 14px", borderBottom:`1px solid ${P.linha}` }}><b style={{ fontSize:14 }}>Mês a mês</b></div>
          {!porMes.length ? <div style={{ padding:18, fontSize:12.5, color:P.suave, textAlign:"center" }}>—</div> : (
            <table style={{ width:"100%", borderCollapse:"collapse", fontFamily:FONT }}>
              <thead><tr><th style={th}>Mês</th><th style={{ ...th, ...r_ }}>Bruto</th><th style={{ ...th, ...r_ }}>No bolso</th></tr></thead>
              <tbody>{porMes.map(x => <tr key={x.m}><td style={td}>{nomeMesG(x.m)}{x.m === mesAtual ? " (até hoje)" : ""}</td>
                <td style={{ ...td, ...r_, ...verde(x.b) }}>{vs(x.b)}</td><td style={{ ...td, ...r_, ...verde(x.l) }}>{vs(x.l)}</td></tr>)}</tbody></table>)}
        </div>
      </div>
    </div>);
}
function GiroCfg({ inicial, onSalvar, onCancelar, campo, botao = "Salvar", extra }) {
  const [f, setF] = useState(inicial);
  const lab = { fontSize:12, fontWeight:700, color:P.suave };
  return (
    <div style={{ display:"flex", gap:10, flexWrap:"wrap", alignItems:"flex-end" }}>
      <label style={lab}>Banco<br/><input style={{ ...campo, width:160 }} placeholder="ex.: Mercado Pago" value={f.instituicao || ""} onChange={e => setF(x => ({ ...x, instituicao:e.target.value }))}/></label>
      <label style={lab}>Rende quanto do CDI (%)<br/><input style={{ ...campo, width:120 }} inputMode="decimal" value={f.pctTxt} onChange={e => setF(x => ({ ...x, pctTxt:e.target.value }))}/></label>
      <label style={{ fontSize:12.5, fontWeight:600, color:P.tinta, display:"flex", alignItems:"center", gap:6, paddingBottom:8 }}>
        <input type="checkbox" checked={!!f.isento} onChange={e => setF(x => ({ ...x, isento:e.target.checked }))} style={{ accentColor:P.roxo }}/>Esse banco não cobra IOF</label>
      <Btn primary onClick={() => onSalvar(f)}>{botao}</Btn>
      {onCancelar && <Btn onClick={onCancelar}>Cancelar</Btn>}
      {extra}
    </div>);
}

function Investimentos({ invest, onSalvar, onApagar, setMsg, ano, aba, onAba }) {
  const oculto = useContext(OcultarCtx);
  const v = x => oculto ? TRACOS : brl(x);
  const vs = x => oculto ? TRACOS : `${x >= 0 ? "+" : "−"}${brl(Math.abs(x))}`;
  const itens = Object.entries(invest).filter(([id, x]) => id !== "_meta" && !x.apagado && x.kind !== "mov" && x.kind !== "plano" && x.kind !== "prov" && x.kind !== "giro" && x.kind !== "giro_cfg" && x.kind !== "nota").map(([id, x]) => ({ id, ...x }))
    .sort((a, b) => (a.ord || 0) - (b.ord || 0));
  const movs = expandirTransf(Object.entries(invest).filter(([, x]) => x.kind === "mov" && !x.apagado).map(([id, x]) => ({ id, ...x })))
    .sort((a, b) => b.data.localeCompare(a.data));
  // planejados (aportes/resgates que você pretende fazer): contam na previsão até virarem "feito"
  const planos = expandirTransf(Object.entries(invest).filter(([, x]) => x.kind === "plano" && !x.apagado).map(([id, x]) => ({ id, ...x })))
    .sort((a, b) => a.data.localeCompare(b.data));
  const meta = invest._meta?.valor || 0;
  const tickers = [...new Set(itens.filter(i => i.tipo === "acao" && i.ticker).map(i => i.ticker))].sort();
  const hoje = hojeStr(), mesAtual = hoje.slice(0, 7);
  const primeiro = itens.reduce((a, i) => !a || (i.dataBase && i.dataBase < a) ? i.dataBase : a, null) || hoje;
  const giroDesde = Object.values(invest).filter(x => x.kind === "giro" && !x.apagado && x.data).map(x => x.data).sort()[0];
  const desde0 = giroDesde && giroDesde < primeiro ? giroDesde : primeiro;
  const desde = somaDias(desde0 < somaDias(hoje, -400) ? somaDias(hoje, -400) : desde0, -10);
  const merc = useMercado(tickers, desde);
  const [vista, setVista] = useState("cartoes");
  const [porBanco, setPorBanco] = useState(false);
  const [form, setForm] = useState(null);      // investimento sendo criado/editado
  const [formMov, setFormMov] = useState(null);
  const [avisos, setAvisos] = useState(false);
  const movsProj = [...movs, ...planos.filter(p => p.data >= hojeStr())];   // o que aconteceu + o que ainda vai acontecer
  function feito(pl) {
    const id = pl.orig || pl.id, raw = invest[id] || pl;
    const t = window.prompt(`Quanto você ${raw.tipo === "transf" ? "transferiu" : raw.tipo === "resgate" ? "tirou" : "colocou"} de verdade? (R$)`, num(raw.valor || 0));
    if (t == null) return;
    onSalvar(id, { ...raw, kind:"mov", valor: parseValor(t), data: raw.data > hojeStr() ? hojeStr() : raw.data });
    setMsg(`✅ Feito! ${raw.tipo === "transf" ? "Transferência" : raw.tipo === "resgate" ? "Resgate" : "Aporte"} de ${brl(parseValor(t))} lançado.`);
  }
  // 📝 motivo/info de uma movimentação (ex.: "reforma do estúdio")
  const editarInfo = m => { const id = m.orig || m.id, raw = invest[id]; if (!raw) return;
    const t = window.prompt("Info desta movimentação (opcional):", raw.info || "");
    if (t != null) onSalvar(id, { ...raw, info: t.trim().slice(0, 120) }); };
  const transformar = (m, como) => { const raw = invest[m.orig || m.id] || m;
    setFormMov({ ...raw, id: m.orig || m.id, tipo: como === "compra" ? "aporte" : como === "editar" ? raw.tipo : "transf", valorTxt: num(raw.valor || 0),
      ...(como === "compra" ? { origem:"auto" } : {}), ...(como === "editar" ? { editar:true, origem: raw.tipo === "aporte" ? "" : undefined } : {}) }); };

  // ✏️ Ações: corrige quantas cotas você tem e o preço médio (como aparece no app da corretora), sem perder o histórico
  function corrigirAcao(it, q, custo) {
    const pm0 = q ? (opsAcao(it, movs).medio || custo / q) : 0;
    const tq = window.prompt(`Quantas cotas de ${it.ticker || it.nome} você tem hoje? (veja no app da ${it.instituicao || "corretora"})`, String(q));
    if (tq == null) return;
    const qn = Math.round(parseValor(tq) * 1e6) / 1e6;
    if (!(qn >= 0)) return;
    const tp = window.prompt(`E o preço médio que aparece no app? (R$ por cota)`, num(pm0));
    if (tp == null) return;
    const pm = parseValor(tp);
    // a diferença vai para a quantidade/custo do começo (assim as compras e vendas lançadas continuam valendo)
    let base = { ...it, qtd: Math.max(0, (it.qtd || 0) + (qn - q)) };
    const totalCusto = b => { const o = opsAcao(b, movs); return o.q * o.medio; };
    for (let i = 0; i < 4; i++) {
      const agora = totalCusto(base), dif = qn * pm - agora;
      if (Math.abs(dif) < 0.005) break;
      const k = totalCusto({ ...base, custo: (base.custo || 0) + 1 }) - agora;   // quanto 1 real a mais no começo muda o custo de hoje
      if (!(k > 0)) break;
      base = { ...base, custo: Math.max(0, (base.custo || 0) + dif / k) };
    }
    onSalvar(it.id, base);
    setMsg(`✅ ${it.nome || it.ticker}: ${qn} cota${qn !== 1 ? "s" : ""} com preço médio de ${brl(pm)}. O valor de hoje é ${brl(qn * (merc.acoes[it.ticker]?.preco || pm))}.`);
  }

  const ontem = somaDias(hoje, -1), fimAnt = fimDoMes(mesAnt(mesAtual));
  const linhas = itens.map(it => {
    const atual = valorEm(it, movs, hoje, merc) ?? 0;
    return { it, atual, liq: liquidoHoje(it, movs, merc), mes: rendeu(it, movs, fimAnt, hoje, merc), dia: rendeu(it, movs, ontem, hoje, merc),
      total: it.tipo === "acao" ? atual - custoAcao(it, movs) : rendeu(it, movs, somaDias(it.dataBase || hoje, -1), hoje, merc) };
  });
  const soma = k => linhas.reduce((t, l) => t + l[k], 0);
  const patrimonio = soma("atual"), patrimonioLiq = soma("liq"), rendMes = soma("mes"), rendDia = soma("dia");
  const semLiq = linhas.filter(l => l.it.tipo === "cdi" && !l.it.liq).length;
  const aportesMes = movs.filter(m => m.data.startsWith(mesAtual)).reduce((t, m) => t + sinal(m) * (m.valor || 0), 0);
  const cdiAno = merc.cdi.ultima ? (Math.pow(1 + merc.cdi.ultima / 100, 252) - 1) * 100 : 0;
  const proj12 = linhas.reduce((t, l) => t + (l.it.tipo === "cdi" ? l.atual * Math.pow(1 + merc.cdi.ultima / 100 * (l.it.pct || 0) / 100, 252) : l.atual), 0);
  // taxa média de hoje das caixinhas (CDI × % de cada uma, ponderado pelo saldo), ao ano
  const baseCdi = linhas.filter(l => l.it.tipo === "cdi").reduce((t, l) => t + l.atual, 0);
  const taxaHoje = baseCdi && merc.cdi.ultima ? linhas.filter(l => l.it.tipo === "cdi")
    .reduce((t, l) => t + l.atual * (Math.pow(1 + merc.cdi.ultima / 100 * (l.it.pct || 0) / 100, 252) - 1), 0) / baseCdi * 100 : 0;
  const rendMensalCdi = linhas.filter(l => l.it.tipo === "cdi").reduce((t, l) => t + l.atual * (Math.pow(1 + merc.cdi.ultima / 100 * (l.it.pct || 0) / 100, 21) - 1), 0);

  // evolução: fim de cada mês desde o primeiro investimento (até 12) + hoje
  const meses = [];
  const proxMes = mm => { const [y, m] = mm.split("-").map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`; };
  for (let mm = primeiro.slice(0, 7); mm <= mesAtual && meses.length < 240; mm = proxMes(mm)) meses.push(mm);
  const serie = meses.slice(-12).map(mm => {
    const D = mm === mesAtual ? hoje : fimDoMes(mm);
    return { mes:mm, D, total: itens.reduce((t, it) => t + (valorEm(it, movs, D, merc) ?? 0), 0),
      rend: itens.reduce((t, it) => t + rendeu(it, movs, fimDoMes(mesAnt(mm)), D, merc), 0),
      aportes: movs.filter(m => m.data.startsWith(mm)).reduce((t, m) => t + sinal(m) * (m.valor || 0), 0) };
  });

  // distribuição
  const bancos = [...new Set(itens.map(i => i.instituicao || "—"))];
  const grupos = porBanco
    ? bancos.map((b, i) => ({ nome:b, cor:CORES_BANCO[i % CORES_BANCO.length], valor: linhas.filter(l => (l.it.instituicao || "—") === b).reduce((t, l) => t + l.atual, 0) }))
    : Object.entries(TIPOS_INV).map(([k, t]) => ({ nome:t.nome, cor:t.cor, valor: linhas.filter(l => l.it.tipo === k).reduce((t2, l) => t2 + l.atual, 0) }));
  const gs = grupos.filter(g => g.valor > 0).sort((a, b) => b.valor - a.valor);
  const R = 62, C = 2 * Math.PI * R;
  let off = 0;

  const info = merc.carregando ? "buscando cotações…" : [
    tickers.length && Object.keys(merc.acoes).length ? `Cotações das ${new Date(Object.values(merc.acoes)[0].hora || merc.quando).toLocaleTimeString("pt-BR", { hour:"2-digit", minute:"2-digit" })}` : "",
    merc.cdi.fim ? `CDI de ${dataBR(merc.cdi.fim)}: ${cdiAno.toFixed(2).replace(".", ",")}% ao ano` : "",
    ...merc.erros.map(e => `⚠ ${e}`)].filter(Boolean).join(" · ");

  const caixaK = { background:P.papel, border:`1px solid ${P.linha}`, borderRadius:12, padding:"12px 14px" };
  const rotK = { fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" };

  if (aba === "giro") return <Giro invest={invest} onSalvar={onSalvar} onApagar={onApagar} setMsg={setMsg} merc={merc} v={v} vs={vs} hoje={hoje}/>;
  if (!itens.length) return (
    <div style={{ ...caixaBloco, padding:"34px 20px", textAlign:"center" }}>
      <div style={{ fontSize:34 }}>💰</div>
      <b style={{ fontSize:17, color:P.roxo }}>Seu cantinho de investimentos</b>
      <p style={{ fontSize:13, color:P.suave, maxWidth:520, margin:"8px auto 16px", lineHeight:1.6 }}>
        Cadastre cada investimento uma vez (caixinhas com o % do CDI, ações com a quantidade e quanto pagou, e o saldo parado para investir).
        Depois o site acompanha sozinho o CDI e as cotações.</p>
      <Btn primary onClick={() => setForm({ tipo:"cdi", pct:100, dataBase:hoje })}>+ Adicionar investimento</Btn>
      {form && <FormInvest inicial={form} itens={itens} onFechar={() => setForm(null)} onSalvar={(id, x) => { onSalvar(id, x); setForm(null); }} merc={merc}/>}
    </div>
  );

  const ctxMes = { itens, movs, planos, movsProj, merc, meta, v, vs, hoje, mesAtual, oculto, feito, onApagar, transformar, editarInfo,
    notaDe: mm => invest[`nota-${mm}`]?.apagado ? "" : invest[`nota-${mm}`]?.texto || "",
    salvarNota: (mm, texto) => onSalvar(`nota-${mm}`, { kind:"nota", data:`${mm}-01`, texto }),
    planejar: mm => setFormMov({ plano:true, data: mm === mesAtual ? hoje : `${mm}-05`, tipo:"aporte", inv:itens[0]?.id }),
    lancar: () => setFormMov({ data:hoje, tipo:"aporte", inv:itens[0]?.id }) };
  if (aba !== "geral") return (
    <>
      <MesInvest mm={`${ano}-${pad(aba + 1)}`} {...ctxMes}/>
      {formMov && <FormMov inicial={formMov} plano={formMov.plano} itens={itens} merc={merc} onFechar={() => setFormMov(null)} onSalvar={(id, x) => { onSalvar(id, x); if (x.kind === "mov" || x.kind === "plano") setFormMov(null); }}/>}
    </>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
        <span style={{ fontSize:11, color:P.suave }}>{info}</span>
        <div style={{ marginLeft:"auto", display:"flex", gap:8, flexWrap:"wrap" }}>
          <Btn onClick={() => setFormMov({ data:hoje, tipo:"aporte", inv:itens[0]?.id })}>+ Aporte / resgate / ↔</Btn>
          <Btn onClick={() => setForm({ tipo:"cdi", pct:100, dataBase:hoje })}>+ Investimento</Btn>
          <Btn onClick={() => setVista(x => x === "cartoes" ? "tabela" : "cartoes")}>{vista === "cartoes" ? "☰ Editar" : "▦ Cartões"}</Btn>
          <Btn onClick={() => setAvisos(true)}>🔔 Avisos</Btn>
        </div>
      </div>
      {avisos && <AvisosCelular onFechar={() => setAvisos(false)} setMsg={setMsg}/>}

      <div className="fin-kpis">
        <CarrosselInv linhas={linhas} v={v} vs={vs} merc={merc} hoje={hoje} patrimonio={patrimonio} patrimonioLiq={patrimonioLiq} semLiq={semLiq}
          rendMes={rendMes} rendDia={rendDia} rotK={rotK}/>
        <button onClick={() => { const t = window.prompt("Meta de patrimônio (R$):", meta ? num(meta) : ""); if (t != null) onSalvar("_meta", { valor: parseValor(t) }); }}
          style={{ ...caixaK, textAlign:"left", cursor:"pointer", fontFamily:FONT }}>
          <div style={rotK}>🎯 Meta {meta ? "" : "— definir"}</div>
          {meta ? <>
            <div style={{ fontSize:22, fontWeight:900, marginTop:3, color:P.roxo }}>{Math.round(patrimonio / meta * 100)}%</div>
            <div style={{ height:7, background:P.lilasClaro, borderRadius:9, overflow:"hidden", margin:"4px 0" }}>
              <div style={{ width:`${Math.min(100, patrimonio / meta * 100)}%`, height:"100%", background:"linear-gradient(90deg,#7B4FD6,#3B1C7E)" }}/></div>
            <div style={{ fontSize:11, color:P.suave }}>{v(patrimonio)} de {v(meta)}</div>
          </> : <div style={{ fontSize:12, color:P.suave, marginTop:6 }}>Clique para definir uma meta de patrimônio</div>}
        </button>
      </div>

      <div className="fin-2col">
        <div style={caixaBloco}>
          <Cabeca titulo="🥧 Onde está o dinheiro">
            <button onClick={() => setPorBanco(false)} style={botaoCab(!porBanco)}>Por tipo</button>
            <button onClick={() => setPorBanco(true)} style={botaoCab(porBanco)}>Por banco</button>
          </Cabeca>
          <div style={{ display:"flex", alignItems:"center", gap:14, padding:"12px 16px", flexWrap:"wrap" }}>
            <svg viewBox="0 0 160 160" width="150" style={{ flex:"0 0 auto" }}>
              {gs.map(g => { const L = g.valor / (patrimonio || 1) * C; const el = <circle key={g.nome} cx="80" cy="80" r={R} fill="none" stroke={g.cor} strokeWidth="20"
                strokeDasharray={`${Math.max(0, L - 2)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 80 80)"/>; off += L; return el; })}
              <text x="80" y="76" textAnchor="middle" fontSize="9" fontWeight="800" fill={P.suave} fontFamily="Montserrat, sans-serif" letterSpacing="1">TOTAL</text>
              <text x="80" y="95" textAnchor="middle" fontSize="15" fontWeight="900" fill={P.tinta} fontFamily="Montserrat, sans-serif">{oculto ? "R$ ‑‑‑" : brl(patrimonio).replace(/,\d\d$/, "")}</text>
            </svg>
            <div style={{ flex:1, minWidth:180 }}>
              {gs.map(g => (
                <div key={g.nome} style={{ display:"flex", alignItems:"center", gap:8, fontSize:12.5, padding:"6px 0", borderBottom:`1px solid ${P.linha}` }}>
                  <span style={{ width:10, height:10, borderRadius:3, background:g.cor }}/>{g.nome}
                  <b style={{ marginLeft:"auto" }}>{v(g.valor)}</b>
                  <span style={{ width:36, textAlign:"right", fontSize:11, color:P.suave }}>{(g.valor / (patrimonio || 1) * 100).toFixed(0)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <EvolucaoInvest serie={serie} oculto={oculto}/>
      </div>


      {vista === "cartoes" ? (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(210px,1fr))", gap:10 }}>
          {linhas.map(({ it, atual, liq, mes, dia, total }) => {
            const t = TIPOS_INV[it.tipo] || TIPOS_INV.caixa, a = merc.acoes[it.ticker];
            const q = it.tipo === "acao" ? (it.qtd || 0) + movs.filter(m => m.inv === it.id && depoisDaBase(m, it)).reduce((x, m) => x + sinal(m) * (m.qtd || 0), 0) : 0;
            const varDia = a && a.anterior ? (a.preco / a.anterior - 1) * 100 : null;
            const custo = it.tipo === "acao" ? custoAcao(it, movs) : 0;
            return (
              <div key={it.id} style={{ ...caixaK, borderTop:`4px solid ${t.cor}`, display:"flex", flexDirection:"column", gap:4 }}>
                <div style={{ display:"flex", gap:6, alignItems:"flex-start" }}>
                  <b style={{ fontSize:13.5, flex:1 }}>{it.nome || it.ticker}</b>
                  <span style={{ fontSize:9.5, fontWeight:800, borderRadius:999, padding:"2px 7px", whiteSpace:"nowrap", background:`${t.cor}22`, color:t.cor }}>
                    {it.tipo === "cdi" ? `${String(it.pct || 0).replace(".", ",")}% CDI` : it.tipo === "acao" ? it.ticker : "parado"}</span>
                </div>
                <span style={{ fontSize:10.5, color:P.suave }}>{it.instituicao}{it.tipo === "acao" ? ` · ${q} cota${q !== 1 ? "s" : ""}` : ""}</span>
                <b style={{ fontSize:20, marginTop:2 }}>{v(atual)}</b>
                {it.tipo === "cdi" && <>
                  <span style={{ fontSize:11.5, color:P.tinta }}>Líquido <b style={{ color:P.roxo }}>{v(liq)}</b>{!it.liq && <span style={{ color:P.suave, fontSize:10 }}> (informe o líquido)</span>}</span>
                  <span style={{ fontSize:11.5, fontWeight:800, color:P.verde }}>{vs(mes)} este mês</span>
                  <span style={{ fontSize:10.5, color:P.suave }}>{vs(dia)} hoje · {vs(total)} desde {dataBR(it.dataBase).slice(0, 5)}</span>
                </>}
                {it.tipo === "acao" && <>
                  <span style={{ fontSize:11.5, fontWeight:800, color: total >= 0 ? P.verde : P.vermelho }}>
                    {total >= 0 ? "▲" : "▼"} {oculto ? TRACOS : brl(Math.abs(total))} ({custo ? pctFmt(total / custo * 100) : "—"}) desde a compra</span>
                  <span style={{ fontSize:10.5, color:P.suave }}>
                    {a ? <>Cotação {brl(a.preco)}{varDia != null && <b style={{ color: varDia >= 0 ? P.verde : P.vermelho }}> {pctFmt(varDia)} hoje</b>}</> : "cotação indisponível"}
                    {q ? ` · preço médio ${brl(opsAcao(it, movs).medio || custo / q)}` : ""}</span>
                  {(() => {   // 🛒 cotação abaixo (ou até 2% acima) do preço médio: boa hora para comprar mais?
                    const pm = q ? (opsAcao(it, movs).medio || custo / q) : 0;
                    if (!a?.preco || !pm || a.preco > pm * (1 + LIMITE_COMPRA)) return null;
                    const abaixo = a.preco < pm;
                    return <div style={{ marginTop:4, background: abaixo ? "#E3F4E8" : "#FFF4D6", color: abaixo ? P.verde : "#8A6500", borderRadius:9, padding:"6px 9px", fontSize:11.5, fontWeight:700 }}>
                      🛒 {abaixo ? "Abaixo do seu preço médio" : "Perto do seu preço médio"}
                      <div style={{ fontWeight:500 }}>{brl(a.preco)} hoje · você pagou {brl(pm)}{abaixo ? ` (${pctFmt((a.preco / pm - 1) * 100)})` : ""}</div></div>;
                  })()}
                </>}
                {it.tipo === "caixa" && <span style={{ fontSize:10.5, color:P.suave }}>parado na conta, esperando para investir</span>}
                {it.tipo === "caixa" && <button onClick={() => setFormMov({ data:hoje, tipo:"transf", inv:it.id, para:"" })}
                  style={{ ...mini, alignSelf:"flex-start", marginTop:4, borderColor:"#C9BCF0", background:"#F5F1FD" }}>📈 Comprei ações / FIIs com esse dinheiro</button>}
                {it.meta > 0 && <div style={{ marginTop:4 }}>
                  <div style={{ height:7, background:P.lilasClaro, borderRadius:9, overflow:"hidden" }}><div style={{ width:`${Math.min(100, atual / it.meta * 100)}%`, height:"100%", background:t.cor }}/></div>
                  <span style={{ fontSize:10.5, fontWeight:700, color:P.roxo }}>🎯 {Math.round(atual / it.meta * 100)}% de {v(it.meta)}</span></div>}
                <div style={{ display:"flex", gap:6, marginTop:6, flexWrap:"wrap" }}>
                  {it.tipo !== "acao" && <button onClick={() => {
                    const t2 = window.prompt(`Saldo BRUTO de hoje em "${it.nome}" (veja no app do banco):`, num(atual)); if (t2 == null) return;
                    const t3 = it.tipo === "cdi" ? window.prompt(`E o saldo LÍQUIDO de hoje? (opcional, deixe em branco se não souber)`, "") : "";
                    onSalvar(it.id, { ...it, saldo: parseValor(t2), liq: t3 ? parseValor(t3) : 0, dataBase: hoje, saldoEm: Date.now() });
                    setMsg(`✅ Saldo de "${it.nome}" ajustado para ${brl(parseValor(t2))}${t3 ? ` (líquido ${brl(parseValor(t3))})` : ""}. Daqui para frente o site calcula o rendimento a partir dele.`);
                  }} style={mini}>Ajustar saldo</button>}
                  {it.tipo === "acao" && <button onClick={() => corrigirAcao(it, q, custo)} style={mini}>Corrigir cotas</button>}
                  <button onClick={() => setFormMov({ data:hoje, tipo:"aporte", inv:it.id })} style={mini}>+ Aporte / resgate</button>
                  <button onClick={() => setForm(it)} style={mini}>Editar</button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <TabelaInvest itens={itens} onSalvar={onSalvar} onApagar={onApagar} onEditar={setForm}/>
      )}

      <Proventos itens={itens} movs={movs} merc={merc} v={v} oculto={oculto} invest={invest} onSalvar={onSalvar} onApagar={onApagar} hoje={hoje}/>

      <HistoricoAcoes itens={itens} movs={movs} merc={merc} v={v}/>

      <PlanoAno ano={ano} onAba={onAba} {...ctxMes}/>

      <Calculadora patrimonioRF={linhas.filter(l => l.it.tipo !== "acao").reduce((t, l) => t + l.atual, 0)}
        patrimonioRV={linhas.filter(l => l.it.tipo === "acao").reduce((t, l) => t + l.atual, 0)} taxaHoje={taxaHoje} meta={meta} v={v} oculto={oculto}/>

      <div className="fin-2col">
        <div style={caixaBloco}>
          <Cabeca titulo="🔭 Projeção"/>
          <div style={{ padding:"14px 16px", fontSize:13, lineHeight:1.7 }}>
            {merc.cdi.ultima ? <>
              <div>Se o CDI continuar como hoje (<b>{cdiAno.toFixed(2).replace(".", ",")}% ao ano</b>), em <b>12 meses</b> você teria cerca de</div>
              <div style={{ fontSize:24, fontWeight:900, color:P.roxo }}>{v(proj12)} <span style={{ fontSize:13, color:P.verde }}>{vs(proj12 - patrimonio)}</span></div>
              <div style={{ fontSize:12, color:P.suave }}>As caixinhas rendem cerca de <b>{v(rendMensalCdi)}</b> por mês. Sem contar novos aportes, a variação das ações e o imposto de renda.</div>
            </> : <span style={{ color:P.suave }}>Aguardando o CDI do Banco Central…</span>}
          </div>
        </div>
        <div style={caixaBloco}>
          <Cabeca titulo="📅 Mês a mês"/>
          <div style={{ overflowX:"auto" }}>
            <table style={{ borderCollapse:"collapse", width:"100%", fontFamily:FONT, fontSize:12 }}>
              <thead><tr>{["Mês", "Patrimônio", "Aportes", "Rendeu"].map((h, i) => <th key={h} style={{ background:P.thBg, padding:"6px 10px", textAlign: i ? "right" : "left", fontSize:11 }}>{h}</th>)}</tr></thead>
              <tbody>{[...serie].reverse().map(s => (
                <tr key={s.mes}><td style={{ padding:"6px 10px", borderBottom:`1px solid ${P.linha}`, fontWeight:700 }}>{MESES[+s.mes.slice(5) - 1]} {s.mes.slice(0, 4)}{s.mes === mesAtual ? " (até hoje)" : ""}</td>
                  <td style={{ padding:"6px 10px", borderBottom:`1px solid ${P.linha}`, textAlign:"right" }}>{v(s.total)}</td>
                  <td style={{ padding:"6px 10px", borderBottom:`1px solid ${P.linha}`, textAlign:"right", color:P.suave }}>{s.aportes ? v(s.aportes) : "—"}</td>
                  <td style={{ padding:"6px 10px", borderBottom:`1px solid ${P.linha}`, textAlign:"right", fontWeight:800, color: s.rend >= 0 ? P.verde : P.vermelho }}>{vs(s.rend)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div style={caixaBloco}>
        <Cabeca titulo="💸 Aportes e resgates" sub={`${movs.length} movimentaç${movs.length === 1 ? "ão" : "ões"}`}>
          <HeadBtn onClick={() => setFormMov({ data:hoje, tipo:"aporte", inv:itens[0]?.id })}>+ Adicionar</HeadBtn>
        </Cabeca>
        {!movs.length ? <div style={{ padding:"16px", fontSize:12, color:P.suave, textAlign:"center" }}>Quando você colocar, tirar ou mudar dinheiro de lugar de algum investimento, lance aqui. Assim o rendimento fica certo.</div> : (
          <div>{movs.filter(m => !m.dest).slice(0, 50).map(m => <LinhaMov key={m.id} m={m.transf ? { ...m, tipo:"transf", inv:m.inv } : m} itens={itens} v={v} onApagar={onApagar} onTransformar={transformar} onInfo={editarInfo}/>)}</div>
        )}
      </div>

      <div style={{ fontSize:10.5, color:P.suave, lineHeight:1.6 }}>
        Os valores das caixinhas são uma estimativa pelo CDI oficial. O bruto é antes do imposto; o líquido desconta o imposto de renda do rendimento novo
        (22,5% até 6 meses, 20% até 1 ano, 17,5% até 2 anos e 15% depois), sem o IOF dos primeiros 30 dias. Confira com o app do banco e use “Ajustar saldo” quando quiser.
        Cotações com cerca de 15 minutos de atraso. Isto não é recomendação de investimento.</div>

      {form && <FormInvest inicial={form} itens={itens} onFechar={() => setForm(null)} merc={merc} onApagar={form.id ? () => { onApagar(form.id); setForm(null); } : null}
        onSalvar={(id, x) => { onSalvar(id, x); setForm(null); }}/>}
      {formMov && <FormMov inicial={formMov} plano={formMov.plano} itens={itens} merc={merc} onFechar={() => setFormMov(null)} onSalvar={(id, x) => { onSalvar(id, x); if (x.kind === "mov" || x.kind === "plano") setFormMov(null); }}/>}
    </div>
  );
}
const mini = { border:`1px solid ${P.lilas}`, background:P.papel, color:P.roxo, borderRadius:7, padding:"3px 8px", fontFamily:FONT, fontSize:10.5, fontWeight:700, cursor:"pointer" };
const botaoCab = on => ({ background: on ? P.roxo2 : "transparent", color: on ? "#fff" : P.roxo2, border:`1px solid ${on ? P.roxo2 : P.linha}`,
  borderRadius:7, padding:"3px 9px", fontFamily:FONT, fontSize:10.5, fontWeight:700, cursor:"pointer" });

// Divisão do rendimento nos cards do topo: caixinhas × ações e FIIs
// 💰 Caixinhas · 📈 Bolsa · Tudo: cartões de arrastar para o lado (abre sempre nas Caixinhas)
function CarrosselInv({ linhas, v, vs, merc, hoje, patrimonio, patrimonioLiq, semLiq, rendMes, rendDia, rotK }) {
  const grupo = f => { const l = linhas.filter(f); return { tem: l.length > 0, n: l.length, atual: l.reduce((t, x) => t + x.atual, 0), liq: l.reduce((t, x) => t + x.liq, 0),
    mes: l.reduce((t, x) => t + x.mes, 0), dia: l.reduce((t, x) => t + x.dia, 0), total: l.reduce((t, x) => t + x.total, 0) }; };
  const rf = grupo(l => l.it.tipo === "cdi"), rv = grupo(l => l.it.tipo === "acao");
  // média por dia útil no mês (dias com CDI até hoje)
  const diasUteis = Object.keys(merc.cdi.taxas || {}).filter(d => d.startsWith(hoje.slice(0, 7)) && d <= hoje).length;
  const cor = x => x >= 0 ? P.verde : P.vermelho;
  const dupla = (g, cores = true) => (
    <div style={{ display:"flex", gap:18, marginTop:10 }}>
      {[["Este mês", g.mes], ["Hoje", g.dia]].map(([t, x]) => <div key={t} style={{ flex:1 }}>
        <div style={{ fontSize:11.5, color:P.suave }}>{t}</div>
        <div style={{ fontSize:19, fontWeight:900, color: cores ? cor(x) : P.tinta }}>{vs(x)}</div></div>)}
    </div>);
  const slides = [
    rf.tem && { k:"rf", nome:"💰 Caixinhas", fundo:"linear-gradient(135deg,#E3F5E9,#F3FBF5)", borda:"#BFE3CB", corpo: <>
      <div style={rotK}>💰 Caixinhas</div>
      <div style={{ fontSize:26, fontWeight:900, marginTop:4 }}>{v(rf.atual)}</div>
      <div style={{ fontSize:11.5, color:P.suave }}>{rf.n} caixinha{rf.n > 1 ? "s" : ""} / CDB{rf.n > 1 ? "s" : ""} · líquido {v(rf.liq)}</div>
      {dupla(rf)}
      <div style={{ fontSize:11.5, color:P.suave, marginTop:8 }}>{diasUteis && rf.mes > 0 ? `≈ ${v(rf.mes / diasUteis)} por dia útil, em média` : "rende todo dia útil"}</div>
    </> },
    rv.tem && { k:"rv", nome:"📈 Bolsa", fundo:"linear-gradient(135deg,#EEE9FB,#F8F6FD)", borda:"#D6CCF2", corpo: <>
      <div style={rotK}>📈 Bolsa · ações e FIIs</div>
      <div style={{ fontSize:26, fontWeight:900, marginTop:4 }}>{v(rv.atual)}</div>
      <div style={{ fontSize:11.5, color:P.suave }}>sobe e desce todo dia · desde a compra: <b style={{ color:cor(rv.total) }}>{vs(rv.total)}</b></div>
      {dupla(rv)}
      <div style={{ fontSize:11.5, color:P.suave, marginTop:8 }}>{rv.atual - rv.mes > 0 ? `${rv.mes >= 0 ? "+" : "−"}${num(Math.abs(rv.mes / (rv.atual - rv.mes) * 100))}% no mês` : ""}</div>
    </> },
    { k:"tudo", nome:"Tudo", fundo:P.papel, borda:P.linha, corpo: <>
      <div style={rotK}>Tudo junto · patrimônio investido</div>
      <div style={{ fontSize:26, fontWeight:900, marginTop:4 }}>{v(patrimonio)}</div>
      <div style={{ fontSize:11.5, color:P.suave }}>Líquido <b style={{ color:P.roxo }}>{v(patrimonioLiq)}</b>{semLiq ? ` · ${semLiq} caixinha${semLiq > 1 ? "s" : ""} sem o líquido informado` : ""}</div>
      {dupla({ mes:rendMes, dia:rendDia })}
      {rf.tem && rv.tem && <div style={{ fontSize:11.5, color:P.suave, marginTop:8 }}>
        caixinhas <b style={{ color:cor(rf.mes) }}>{vs(rf.mes)}</b> · bolsa <b style={{ color:cor(rv.mes) }}>{vs(rv.mes)}</b> no mês</div>}
    </> },
  ].filter(Boolean);
  return <Carrossel slides={slides}/>;
}
function Carrossel({ slides }) {
  const ref = useRef(null);
  const [i, setI] = useState(0);
  const ir = n => { const el = ref.current, alvo = el?.children[n]; if (alvo) el.scrollTo({ left: alvo.offsetLeft - el.children[0].offsetLeft, behavior:"smooth" }); };
  const aoRolar = () => { const el = ref.current; if (!el) return;
    const pos = [...el.children].map(c => Math.abs(c.offsetLeft - el.children[0].offsetLeft - el.scrollLeft));
    setI(pos.indexOf(Math.min(...pos))); };
  return (
    <div className="fin-carrossel" style={{ minWidth:0 }}>
      <div ref={ref} onScroll={aoRolar} className="fin-carrossel-trilho">
        {slides.map(sl => (
          <div key={sl.k} style={{ background:sl.fundo, border:`1.5px solid ${sl.borda}`, borderRadius:14, padding:"14px 16px", boxSizing:"border-box" }}>{sl.corpo}</div>))}
      </div>
      {slides.length > 1 && <div className="fin-carrossel-pontos" style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:10, marginTop:8 }}>
        <button onClick={() => ir(Math.max(0, i - 1))} disabled={i === 0} aria-label="Anterior" className="fin-seta-car" style={{ opacity: i === 0 ? .3 : 1 }}>‹</button>
        {slides.map((sl, n) => (
          <button key={sl.k} onClick={() => ir(n)} aria-label={sl.nome} title={sl.nome}
            style={{ border:"none", padding:0, cursor:"pointer", height:8, width: n === i ? 22 : 8, borderRadius:4, background: n === i ? P.roxo : P.lilas, transition:"width .2s" }}/>))}
        <span style={{ fontSize:11.5, color:P.suave, fontWeight:700, minWidth:86 }}>{slides[i]?.nome}</span>
        <button onClick={() => ir(Math.min(slides.length - 1, i + 1))} disabled={i === slides.length - 1} aria-label="Próximo" className="fin-seta-car"
          style={{ opacity: i === slides.length - 1 ? .3 : 1 }}>›</button>
      </div>}
    </div>);
}

function DivisaoRend({ linhas, k, vs }) {
  const rf = linhas.filter(l => l.it.tipo === "cdi").reduce((t, l) => t + l[k], 0);
  const rv = linhas.filter(l => l.it.tipo === "acao").reduce((t, l) => t + l[k], 0);
  const temRV = linhas.some(l => l.it.tipo === "acao"), temRF = linhas.some(l => l.it.tipo === "cdi");
  const linha = (cor, nome, val) => (
    <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:11.5, marginTop:3 }}>
      <i style={{ width:8, height:8, borderRadius:"50%", background:cor, flex:"0 0 auto" }}/>
      <span style={{ color:P.suave }}>{nome}</span>
      <b style={{ marginLeft:"auto", color: val >= 0 ? P.verde : P.vermelho }}>{vs(val)}</b>
    </div>);
  return <div style={{ marginTop:4 }}>
    {temRF && linha(TIPOS_INV.cdi.cor, "caixinhas", rf)}
    {temRV && linha(TIPOS_INV.acao.cor, "ações e FIIs", rv)}
  </div>;
}

// 💸 Proventos (dividendos, JCP, rendimentos de FII): o que já caiu, o que foi anunciado e uma estimativa
function useProventos(tickers) {
  const [d, setD] = useState({ prov:{}, carregando:true });
  const chave = tickers.join(",");
  useEffect(() => {
    if (!tickers.length) { setD({ prov:{}, carregando:false }); return; }
    let vivo = true;
    fetch(`/api/fin-mercado?prov=1&tickers=${chave}`).then(r => r.json()).then(j => vivo && setD({ prov:j.prov || {}, carregando:false }))
      .catch(() => vivo && setD({ prov:{}, carregando:false, erro:true }));
    return () => { vivo = false; };
  }, [chave]);
  return d;
}
const brlCota = v => v >= 1 ? brl(v) : `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits:2, maximumFractionDigits: v < 0.01 ? 5 : 4 })}`;   // proventos por cota costumam ter centavos quebrados
const mesCurto = iso => MESES[+iso.slice(5, 7) - 1].slice(0, 3).toLowerCase();
const somaDiasIso = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function Proventos({ itens, movs, merc, v, oculto, invest, onSalvar, onApagar, hoje }) {
  const acoes = itens.filter(i => i.tipo === "acao" && i.ticker);
  const { prov, carregando } = useProventos(acoes.map(a => a.ticker));
  const [periodo, setPeriodo] = useState("ano");
  const [anotar, setAnotar] = useState(null);
  if (!acoes.length) return null;
  const ano = hoje.slice(0, 4), umAnoAtras = somaDiasIso(hoje, -365);
  // cotas que você tinha no fim de um dia (compras até esse dia contam)
  const cotasEm = (it, dia) => { const { ops } = opsAcao(it, movs); let q = 0; ops.forEach(o => { if (o.data <= dia) q = o.cotas; }); return q; };
  const pagos = [], futuros = [], porAcao = [];
  acoes.forEach(it => {
    const lista = prov[it.ticker]?.lista || [], fii = /11$/.test(it.ticker), q0 = opsAcao(it, movs).q;
    const ultimos12 = lista.filter(p => p.com > umAnoAtras && p.com <= hoje);
    const anoCota = ultimos12.reduce((t, p) => t + p.valor, 0);
    let recebido = 0;
    lista.forEach(p => {
      const q = cotasEm(it, p.com); if (!q) return;
      const pag = p.pag || somaDiasIso(p.com, fii ? 12 : 30), item = { ...p, pag, aprox: !p.pag, it, q, total: p.valor * q };
      if (pag <= hoje) { pagos.push(item); recebido += item.total; } else futuros.push(item);
    });
    // estimativa dos próximos ~100 dias: o que essa ação pagou nessa mesma época do ano passado (FII: com o valor mais recente)
    const ultValor = lista.filter(p => p.com <= hoje).slice(-1)[0]?.valor || 0;
    if (q0) lista.filter(p => p.com > somaDiasIso(hoje, -365) && p.com <= somaDiasIso(hoje, -265)).forEach(p => {
      const pagAnt = p.pag || somaDiasIso(p.com, fii ? 12 : 30), pag = somaDiasIso(pagAnt, 365);
      if (pag <= hoje || futuros.some(f => f.it.id === it.id && !f.est && Math.abs(new Date(f.pag) - new Date(pag)) < 20 * 864e5)) return;
      const valor = fii ? ultValor : p.valor;
      futuros.push({ it, pag, valor, q: q0, total: valor * q0, tipo: p.tipo, est:true });
    });
    const preco = merc.acoes?.[it.ticker]?.preco;
    porAcao.push({ it, recebido, anoCota, porAno: anoCota * q0, yieldPct: preco && anoCota ? anoCota / preco * 100 : null });
  });
  // anotados à mão
  Object.entries(invest).filter(([, x]) => x.kind === "prov" && !x.apagado).forEach(([id, x]) => {
    const it = acoes.find(a => a.id === x.inv) || { id:x.inv, ticker: itens.find(i => i.id === x.inv)?.ticker || "?" };
    const item = { id, it, pag:x.data, com:x.data, total:x.valor || 0, q:0, valor:0, tipo:"Anotado", manual:true, info:x.info };
    if (x.data <= hoje) pagos.push(item); else futuros.push(item);
    const pa = porAcao.find(p => p.it.id === x.inv); if (pa && x.data <= hoje) pa.recebido += item.total;
  });
  const noPeriodo = p => periodo === "ano" ? p.pag.startsWith(ano) : p.pag > umAnoAtras;
  const recebidoPer = pagos.filter(noPeriodo), totRec = recebidoPer.reduce((t, p) => t + p.total, 0);
  const anunciados = futuros.filter(f => !f.est).sort((a, b) => a.pag.localeCompare(b.pag)), totAnun = anunciados.reduce((t, p) => t + p.total, 0);
  const porAno = porAcao.reduce((t, p) => t + p.porAno, 0);
  const investido = acoes.reduce((t, it) => { const o = opsAcao(it, movs); return t + o.q * o.medio; }, 0);
  const proximos = [...futuros].sort((a, b) => a.pag.localeCompare(b.pag)).slice(0, 7);
  const meses = [-2, -1, 0, 1, 2, 3].map(k => { const d = new Date(hoje.slice(0, 7) + "-15T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + k); const m = d.toISOString().slice(0, 7);
    const real = [...pagos, ...futuros.filter(f => !f.est)].filter(p => p.pag.startsWith(m)).reduce((t, p) => t + p.total, 0);
    const est = futuros.filter(f => f.est && f.pag.startsWith(m)).reduce((t, p) => t + p.total, 0);
    return { m, real, est }; });
  const mx = Math.max(0.01, ...meses.map(x => x.real + x.est));
  const f = x => oculto ? TRACOS : brl(x);
  const verde = "#0E6B3B";
  const k = (l, val, sub, cor) => (
    <div style={{ flex:"1 1 200px", padding:"12px 16px", borderRight:`1px solid ${P.linha}` }}>
      <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{l}</div>
      <div style={{ fontSize:21, fontWeight:900, color:cor || P.tinta, marginTop:3 }}>{val}</div>
      <div style={{ fontSize:11, color:P.suave, marginTop:2 }}>{sub}</div>
    </div>);
  const tag = (t, est) => <span style={{ fontSize:10, fontWeight:800, borderRadius:6, padding:"2px 7px", marginLeft:6, ...(est ? { background:"#F1EFF6", color:P.suave, border:`1px dashed ${P.lilas}` } : { background:"#DCF0E3", color:verde }) }}>{t}</span>;
  return (
    <div style={caixaBloco}>
      <Cabeca titulo="💸 Proventos (dividendos)" sub="o que suas ações e FIIs pagam" cor={verde}>
        <button onClick={() => setPeriodo("ano")} style={botaoCab(periodo === "ano")}>{ano}</button>
        <button onClick={() => setPeriodo("12m")} style={botaoCab(periodo === "12m")}>12 meses</button>
        <button onClick={() => setAnotar({ inv: acoes[0].id, data: hoje, valorTxt:"", info:"" })} style={botaoCab(false)}>＋ Anotar à mão</button>
      </Cabeca>
      {carregando ? <div style={{ padding:"18px 16px", fontSize:12, color:P.suave }}>Buscando os proventos das suas ações…</div> : <>
      <div style={{ display:"flex", flexWrap:"wrap", borderBottom:`1px solid ${P.linha}` }}>
        {k(periodo === "ano" ? `Recebido em ${ano}` : "Recebido em 12 meses", f(totRec), `${recebidoPer.length} pagamento${recebidoPer.length !== 1 ? "s" : ""}`, P.verde)}
        {k("Vai cair (anunciado)", f(totAnun), anunciados.length ? `${anunciados.length} pagamento${anunciados.length !== 1 ? "s" : ""} até ${dataBR(anunciados[anunciados.length - 1].pag).slice(0, 5)}` : "nada anunciado ainda", verde)}
        {k("Média por mês", porAno ? `≈ ${f(porAno / 12)}` : "—", "estimativa pelos últimos 12 meses")}
        {k("Rende por ano (yield)", investido && porAno ? `${(porAno / investido * 100).toFixed(1).replace(".", ",")}%` : "—", porAno ? `≈ ${f(porAno)} por ano no que você tem hoje` : "sem histórico de proventos")}
      </div>
      <div style={{ display:"flex", flexWrap:"wrap" }}>
        <div style={{ flex:"1.25 1 380px", padding:"14px 16px", minWidth:0 }}>
          <div style={{ fontSize:11, fontWeight:800, letterSpacing:".08em", color:verde, textTransform:"uppercase", marginBottom:6 }}>📅 Próximos pagamentos</div>
          {!proximos.length && <div style={{ fontSize:12, color:P.suave, padding:"8px 0" }}>Nenhum provento anunciado ou previsto para as próximas semanas.</div>}
          {proximos.map((p, i) => (
            <div key={i} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 0", borderTop:`1px solid ${P.linha}`, fontSize:12.5 }}>
              <div style={{ width:56, textAlign:"center", borderRadius:9, padding:"5px 0", lineHeight:1.1, ...(p.est || p.aprox ? { border:"1.5px dashed #9BC9AA" } : { background:"#EAF6EE" }) }}>
                <b style={{ display:"block", fontSize:15, color:verde }}>{p.est || p.aprox ? "~" : ""}{p.pag.slice(8, 10)}</b><small style={{ fontSize:10, fontWeight:700, color:verde, textTransform:"uppercase" }}>{mesCurto(p.pag)}</small></div>
              <div style={{ flex:1, minWidth:0 }}>
                <b>{p.it.ticker}</b><span style={{ fontSize:10, fontWeight:700, color:P.roxo2, background:P.lilasClaro, borderRadius:6, padding:"1px 6px", marginLeft:6 }}>{p.tipo}</span>
                {p.manual ? tag("anotado") : p.est ? tag("estimativa", true) : tag("anunciado")}
                <div style={{ fontSize:11, color:P.suave, marginTop:2 }}>{p.manual ? (p.info || "anotado à mão") : p.est ? `pagou ~${brlCota(p.valor)} por cota nessa época no ano passado · × ${p.q} cotas`
                  : `${brlCota(p.valor)} por cota × ${p.q} cota${p.q !== 1 ? "s" : ""} · data com ${dataBR(p.com).slice(0, 5)}${p.aprox ? " · dia do pagamento aproximado" : ""}`}</div>
              </div>
              <div style={{ fontWeight:900, fontSize:14, color: p.est ? P.suave : P.verde, whiteSpace:"nowrap" }}>{p.est ? "~" : ""}{f(p.total)}</div>
              {p.manual && <button onClick={() => window.confirm("Apagar esta anotação?") && onApagar(p.id)} style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer" }}>✕</button>}
            </div>))}
          {recebidoPer.length > 0 && <>
            <div style={{ fontSize:11, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase", margin:"14px 0 6px" }}>✓ Já recebidos</div>
            {[...recebidoPer].sort((a, b) => b.pag.localeCompare(a.pag)).slice(0, 8).map((p, i) => (
              <div key={i} style={{ display:"flex", gap:10, fontSize:12, padding:"6px 0", borderTop:`1px solid ${P.linha}` }}>
                <span style={{ color:P.suave, width:44 }}>{dataBR(p.pag).slice(0, 5)}</span><b style={{ width:64 }}>{p.it.ticker}</b>
                <span style={{ flex:1, color:P.suave }}>{p.manual ? (p.info || "anotado à mão") : `${p.tipo} · ${brlCota(p.valor)} × ${p.q}`}</span>
                <b style={{ color:P.verde }}>{f(p.total)}</b>
                {p.manual && <button onClick={() => window.confirm("Apagar esta anotação?") && onApagar(p.id)} style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer", padding:0 }}>✕</button>}
              </div>))}
          </>}
        </div>
        <div style={{ flex:"1 1 320px", padding:"14px 16px", borderLeft:`1px solid ${P.linha}`, minWidth:0 }}>
          <div style={{ fontSize:11, fontWeight:800, letterSpacing:".08em", color:verde, textTransform:"uppercase" }}>📊 Mês a mês</div>
          <div style={{ display:"flex", alignItems:"flex-end", gap:10, height:110, margin:"6px 0 4px" }}>
            {meses.map(x => (
              <div key={x.m} style={{ flex:1, textAlign:"center", fontSize:10.5, color:P.suave, fontWeight:700 }}>
                <div style={{ fontSize:10, color:P.tinta, marginBottom:3 }}>{x.real + x.est ? `${x.real ? "" : "~"}${oculto ? "—" : brl(x.real + x.est).replace(",00", "")}` : ""}</div>
                <div style={{ height:70, display:"flex", flexDirection:"column", justifyContent:"flex-end", alignItems:"center" }}>
                  {x.est > 0 && <i style={{ display:"block", width:22, height:`${x.est / mx * 70}px`, background:"repeating-linear-gradient(45deg,#BFE3CB,#BFE3CB 4px,#E6F4EA 4px,#E6F4EA 8px)", border:"1px dashed #7DB892", borderRadius: x.real ? 0 : "4px 4px 0 0" }}/>}
                  {x.real > 0 && <i style={{ display:"block", width:22, height:`${Math.max(2, x.real / mx * 70)}px`, background:P.verde, borderRadius: x.est ? 0 : "4px 4px 0 0" }}/>}
                </div>
                <div style={{ marginTop:4, textTransform:"capitalize" }}>{mesCurto(x.m + "-01")}</div>
              </div>))}
          </div>
          <div style={{ fontSize:11, fontWeight:800, letterSpacing:".08em", color:verde, textTransform:"uppercase", margin:"12px 0 4px" }}>🏷️ Por ação</div>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12, fontFamily:FONT }}>
            <thead><tr>{["Ação / FII", "Recebido", "Por ano (est.)", "Yield"].map((h, i) => <th key={h} style={{ fontSize:10, fontWeight:800, color:P.suave, textAlign: i ? "right" : "left", padding:"5px 6px", background:"#F1ECFB" }}>{h}</th>)}</tr></thead>
            <tbody>{[...porAcao].sort((a, b) => b.porAno - a.porAno).map(p => (
              <tr key={p.it.id}><td style={{ padding:"7px 6px", borderBottom:`1px solid ${P.linha}`, fontWeight:800 }}>{p.it.ticker}</td>
                <td style={{ padding:"7px 6px", borderBottom:`1px solid ${P.linha}`, textAlign:"right" }}>{p.recebido ? f(p.recebido) : "—"}</td>
                <td style={{ padding:"7px 6px", borderBottom:`1px solid ${P.linha}`, textAlign:"right" }}>{p.porAno ? f(p.porAno) : "—"}</td>
                <td style={{ padding:"7px 6px", borderBottom:`1px solid ${P.linha}`, textAlign:"right", fontWeight:800, color:P.verde }}>{p.yieldPct != null ? `${p.yieldPct.toFixed(1).replace(".", ",")}%` : "—"}</td></tr>))}</tbody>
          </table>
        </div>
      </div>
      <div style={{ fontSize:11, color:P.suave, padding:"9px 16px", borderTop:`1px solid ${P.linha}`, background:"#FAFAFC" }}>
        Calculado com as cotas que você tinha na data com de cada provento. Estimativas (tracejadas) repetem o que cada ação pagou na mesma época do ano passado e podem mudar. JCP aparece bruto (antes dos 15% de imposto).</div>
      </>}
      {anotar && <Janela titulo="Anotar provento recebido" onFechar={() => setAnotar(null)}>
        <Campo rotulo="AÇÃO / FII"><select value={anotar.inv} onChange={e => setAnotar(a => ({ ...a, inv:e.target.value }))} style={campoSt}>
          {acoes.map(a => <option key={a.id} value={a.id}>{a.ticker} · {a.nome}</option>)}</select></Campo>
        <Campo rotulo="VALOR TOTAL QUE CAIU (R$)"><input value={anotar.valorTxt} inputMode="decimal" onChange={e => setAnotar(a => ({ ...a, valorTxt:e.target.value }))} placeholder="0,00" style={campoSt}/></Campo>
        <Campo rotulo="DATA"><input type="date" value={anotar.data} onChange={e => setAnotar(a => ({ ...a, data:e.target.value }))} style={campoSt}/></Campo>
        <Campo rotulo="INFO (OPCIONAL)"><input value={anotar.info} maxLength={120} onChange={e => setAnotar(a => ({ ...a, info:e.target.value }))} placeholder="Ex.: JCP do 3º trimestre" style={campoSt}/></Campo>
        <div style={{ display:"flex" }}><Btn primary style={{ marginLeft:"auto" }} disabled={!parseValor(anotar.valorTxt)} onClick={() => {
          onSalvar(uid(), { kind:"prov", inv:anotar.inv, data:anotar.data || hoje, valor:parseValor(anotar.valorTxt), info:anotar.info.trim() }); setAnotar(null); }}>Salvar</Btn></div>
      </Janela>}
    </div>
  );
}

// 📒 Histórico de compras de ações e FIIs: cada compra com data, cotas, preço por cota e como o preço médio foi mudando
function HistoricoAcoes({ itens, movs, merc, v }) {
  const acoes = itens.filter(i => i.tipo === "acao");
  const [qual, setQual] = useState("todas");
  if (!acoes.length) return null;
  const porAcao = acoes.map(it => ({ it, ...opsAcao(it, movs), preco: merc.acoes?.[it.ticker]?.preco ?? null }));
  const mostrar = qual === "todas" ? porAcao : porAcao.filter(d => d.it.id === qual);
  const linhas = mostrar.flatMap(d => d.ops.map(o => ({ ...o, d }))).sort((a, b) => b.data.localeCompare(a.data) || b.upd - a.upd);
  const th = { background:P.thBg, fontSize:10.5, fontWeight:800, padding:"7px 10px", textAlign:"right", whiteSpace:"nowrap" };
  const td = { fontSize:12.5, padding:"8px 10px", textAlign:"right", borderBottom:`1px solid ${P.linha}`, whiteSpace:"nowrap" };
  const chip = (k, t) => <button key={k} onClick={() => setQual(k)} aria-pressed={qual === k} style={{ ...botaoCab(qual === k) }}>{t}</button>;
  return (
    <div style={caixaBloco}>
      <Cabeca titulo="📒 Histórico de compras" sub="quando comprou, quanto pagou por cota e como o preço médio mudou">
        {chip("todas", "Todas")}{acoes.map(it => chip(it.id, it.ticker || it.nome))}
      </Cabeca>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:10, padding:"12px 14px", borderBottom:`1px solid ${P.linha}` }}>
        {mostrar.map(d => { const dif = d.preco && d.medio ? (d.preco / d.medio - 1) * 100 : null;
          return (
            <div key={d.it.id} style={{ background:"#F7F4FD", borderRadius:10, padding:"9px 12px" }}>
              <div style={{ fontSize:13, fontWeight:800 }}>{d.it.ticker} <span style={{ fontSize:11, fontWeight:600, color:P.suave }}>{d.it.nome !== d.it.ticker ? d.it.nome : ""}</span></div>
              <div style={{ fontSize:11.5, color:P.tinta, marginTop:3 }}>{d.q} cota{d.q !== 1 ? "s" : ""} · preço médio <b>{v(d.medio)}</b></div>
              <div style={{ fontSize:11.5, color:P.suave }}>cotação hoje {d.preco ? brl(d.preco) : "—"}
                {dif != null && <b style={{ color: dif >= 0 ? P.verde : P.vermelho }}> {dif >= 0 ? "▲" : "▼"} {Math.abs(dif).toFixed(1).replace(".", ",")}%</b>}</div>
            </div>
          ); })}
      </div>
      {!linhas.length ? <div style={{ padding:"18px 14px", fontSize:12, color:P.suave }}>Nenhuma compra registrada ainda.</div> :
      <div style={{ overflowX:"auto" }}>
        <table style={{ borderCollapse:"collapse", width:"100%", minWidth:780, fontFamily:FONT, color:P.tinta }}>
          <thead><tr>
            <th style={{ ...th, textAlign:"left" }}>Data</th><th style={{ ...th, textAlign:"left" }}>Ação / FII</th><th style={{ ...th, textAlign:"left" }}>O que fez</th>
            <th style={th}>Cotas</th><th style={th}>Preço por cota</th><th style={th}>Total</th><th style={th}>Preço médio depois</th><th style={th}>Hoje vs o que pagou</th>
          </tr></thead>
          <tbody>
            {linhas.map(o => { const pc = o.valor / o.qtd, hoje = o.d.preco, dif = hoje && !o.venda ? (hoje / pc - 1) * 100 : null;
              return (
                <tr key={o.id} className="fin-row">
                  <td style={{ ...td, textAlign:"left", fontWeight:700 }}>{dataBR(o.data)}</td>
                  <td style={{ ...td, textAlign:"left" }}><b>{o.d.it.ticker}</b></td>
                  <td style={{ ...td, textAlign:"left" }}><span style={{ borderRadius:6, padding:"2px 8px", fontSize:10.5, fontWeight:800,
                    background: o.venda ? "#FBD9DB" : "#DCE8FB", color: o.venda ? P.vermelho : "#1F5FBF" }}>{o.venda ? "Venda" : "Compra"}</span></td>
                  <td style={td}>{o.venda ? "−" : "+"}{o.qtd}</td>
                  <td style={{ ...td, fontWeight:800 }}>{o.qtd > 1 && hoje && pc < hoje * .5 && Math.abs(o.valor - hoje) <= hoje * .5 &&
                    <span title="Confira: o total parece ser o preço de UMA cota. Corrija pelo ✎ na lista de movimentações." style={{ cursor:"help", marginRight:4 }}>⚠️</span>}{v(pc)}</td>
                  <td style={td}>{v(o.valor)}</td>
                  <td style={td}>{v(o.medio)} <span style={{ color:P.suave, fontSize:11 }}>({o.cotas} cota{o.cotas !== 1 ? "s" : ""})</span></td>
                  <td style={{ ...td, fontWeight:800, color: dif == null ? P.suave : dif >= 0 ? P.verde : P.vermelho }}>{dif == null ? "—" : `${dif >= 0 ? "▲" : "▼"} ${Math.abs(dif).toFixed(1).replace(".", ",")}%`}</td>
                </tr>
              ); })}
          </tbody>
        </table>
      </div>}
    </div>
  );
}

// Uma linha de aporte / resgate / transferência
function LinhaMov({ m, itens, v, onApagar, onTransformar, onInfo, data }) {
  const it = itens.find(i => i.id === m.inv), para = itens.find(i => i.id === m.para);
  const nome = i => i ? `${i.nome || i.ticker}${i.instituicao ? " · " + i.instituicao : ""}` : "(removido)";
  const tr = m.tipo === "transf" || m.transf;
  const [bg, fg, txt] = tr ? ["#EDE6FB", "#5B2BA6", "↔ Transferência"] : m.tipo === "resgate" ? ["#FBD9DB", P.vermelho, it?.tipo === "acao" ? "Venda" : "Resgate"]
    : ["#DCE8FB", "#1F5FBF", it?.tipo === "acao" ? "Compra" : "Aporte"];
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 14px", borderBottom:`1px solid ${P.linha}`, fontSize:12.5, flexWrap:"wrap" }}>
      <span style={{ color:P.suave, width:data === "curta" ? 46 : 72 }}>{data === "curta" ? dataBR(m.data).slice(0, 5) : dataBR(m.data)}</span>
      <div style={{ flex:1, minWidth:140, overflow:"hidden" }}>
        <b style={{ display:"block", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{tr ? <>{nome(it)} <span style={{ color:P.suave }}>→</span> {nome(para)}</> : nome(it)}</b>
        {m.info ? <span onClick={() => onInfo?.(m)} title="Clique para editar" style={{ display:"block", fontSize:11.5, color:"#6B5A99", fontStyle:"italic", cursor: onInfo ? "pointer" : "default",
          overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>📝 {m.info}</span>
          : onInfo && <button onClick={() => onInfo(m)} style={{ border:"none", background:"none", padding:0, fontFamily:FONT, fontSize:11, color:P.suave, cursor:"pointer" }}>＋ info</button>}
      </div>
      <span style={{ borderRadius:6, padding:"2px 8px", fontSize:10.5, fontWeight:700, background:bg, color:fg }}>{txt}</span>
      {m.qtd && !tr ? <span style={{ color:P.suave, fontSize:11 }}>{m.qtd} cotas</span> : tr && m.cotas ? <span style={{ color:P.suave, fontSize:11 }}>comprou {m.cotas} cotas</span> : null}
      <b style={{ width:110, textAlign:"right", color:fg }}>{tr ? "" : m.tipo === "resgate" ? "−" : "+"}{v(m.valor || 0)}</b>
      {!tr && m.tipo === "resgate" && onTransformar && <button onClick={() => onTransformar(m)} title="Na verdade o dinheiro foi para outro investimento"
        style={{ ...mini, padding:"2px 7px" }}>↔ foi transferência?</button>}
      {!tr && m.tipo !== "resgate" && it?.tipo === "acao" && onTransformar && <button onClick={() => onTransformar(m, "compra")} title="O dinheiro saiu do saldo parado na corretora"
        style={{ ...mini, padding:"2px 7px" }}>💵 saiu do saldo parado?</button>}
      {onTransformar && <button onClick={() => onTransformar(m, "editar")} title="Editar (valor, cotas, data…)" style={{ border:"none", background:"none", color:P.roxo, cursor:"pointer", fontSize:13 }}>✎</button>}
      <button onClick={() => window.confirm("Apagar esta movimentação?") && onApagar(m.orig || m.id)} title="Apagar" style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer" }}>✕</button>
    </div>
  );
}

// ── 🔔 Avisos no celular (Web Push): ação perto ou abaixo do preço médio ──
const b64Url = t => { const p = "=".repeat((4 - t.length % 4) % 4); return Uint8Array.from(atob((t + p).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)); };
const ehIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const instalado = () => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
function AvisosCelular({ onFechar, setMsg }) {
  const suporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const [estado, setEstado] = useState("vendo");   // vendo | ligado | desligado | trabalhando
  const [erro, setErro] = useState("");
  const senha = () => { try { return localStorage.getItem(SENHA_KEY) || ""; } catch { return ""; } };
  const api = (metodo, corpo) => fetch("/api/fin-avisos" + (metodo === "GET" ? "?chave=1" : ""), { method:metodo,
    headers:{ "Content-Type":"application/json", "x-fin-senha": senha() }, ...(corpo ? { body:JSON.stringify(corpo) } : {}) })
    .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `Erro ${r.status}`); return j; });
  useEffect(() => { if (!suporta) return;
    navigator.serviceWorker.getRegistration("/sw-fin.js").then(reg => reg?.pushManager.getSubscription()).then(sub => setEstado(sub ? "ligado" : "desligado")).catch(() => setEstado("desligado")); }, []);
  async function ligar() {
    setErro(""); setEstado("trabalhando");
    try {
      if (await Notification.requestPermission() !== "granted") throw new Error("Você não permitiu as notificações. Dá para liberar nos Ajustes do aparelho.");
      const reg = await navigator.serviceWorker.register("/sw-fin.js"); await navigator.serviceWorker.ready;
      const { publicKey } = await api("GET");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey: b64Url(publicKey) });
      await api("POST", { acao:"inscrever", sub: sub.toJSON() });
      await api("POST", { acao:"testar" });
      setEstado("ligado"); setMsg?.("🔔 Avisos ligados! Mandei uma notificação de teste.");
    } catch (e) { setErro(e.message); setEstado("desligado"); }
  }
  async function desligar() {
    setEstado("trabalhando");
    try { const reg = await navigator.serviceWorker.getRegistration("/sw-fin.js"); const sub = await reg?.pushManager.getSubscription();
      if (sub) { await api("POST", { acao:"sair", endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } setEstado("desligado"); }
    catch (e) { setErro(e.message); setEstado("ligado"); }
  }
  async function testar() { setErro(""); try { const j = await api("POST", { acao:"testar" }); setMsg?.(j.enviados ? "🔔 Notificação de teste enviada." : "Nenhum aparelho recebeu. Tente desligar e ligar de novo."); } catch (e) { setErro(e.message); } }
  const precisaInstalar = ehIOS() && !instalado();
  return (
    <Janela titulo="🔔 Avisos no celular" onFechar={onFechar}>
      <div style={{ fontSize:13, lineHeight:1.5, color:P.tinta }}>
        Quando uma ação ficar <b>abaixo</b> ou <b>até 2% acima</b> do preço médio que você pagou, você recebe uma notificação
        (nos dias úteis, uma vez por dia, por volta das 13h).
      </div>
      <div style={{ background:P.lilasClaro, borderRadius:12, padding:"12px 14px", margin:"14px 0", display:"flex", gap:10, alignItems:"center" }}>
        <img src="/icone-fin-192.png" alt="" style={{ width:38, height:38, borderRadius:9 }}/>
        <div style={{ fontSize:12.5 }}><b>🛒 Bradesco abaixo do seu preço</b><div style={{ color:P.suave }}>BBDC4 está R$ 13,20 hoje. Você pagou em média R$ 13,56.</div></div>
      </div>
      {precisaInstalar ? (
        <div style={{ fontSize:12.5, lineHeight:1.6 }}>
          <b>No iPhone/iPad, primeiro salve o site na Tela de Início:</b>
          <ol style={{ margin:"6px 0 0", paddingLeft:20 }}>
            <li>No Safari, toque em <b>Compartilhar</b> (o quadrado com a setinha).</li>
            <li>Escolha <b>Adicionar à Tela de Início</b>.</li>
            <li>Abra o Financeiro pelo <b>ícone novo</b>, entre e volte aqui em 🔔 Avisos.</li>
          </ol>
        </div>
      ) : !suporta ? (
        <div style={{ fontSize:12.5, color:P.vermelho }}>Este navegador não aceita notificações. Tente pelo Safari ou Chrome atualizados.</div>
      ) : (
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
          {estado === "ligado" ? <>
            <span style={{ fontSize:12.5, fontWeight:800, color:P.verde }}>✓ Ligado neste aparelho</span>
            <Btn onClick={testar} style={{ marginLeft:"auto" }}>Enviar teste</Btn>
            <Btn onClick={desligar}>Desligar</Btn>
          </> : <Btn primary onClick={ligar} disabled={estado === "trabalhando" || estado === "vendo"} style={{ marginLeft:"auto" }}>
            {estado === "trabalhando" ? "Ligando…" : "🔔 Ligar avisos neste aparelho"}</Btn>}
        </div>
      )}
      {erro && <div style={{ fontSize:12, color:P.vermelho, marginTop:10 }}>{erro}</div>}
      <div style={{ fontSize:10.5, color:P.suave, marginTop:12 }}>Ligue em cada aparelho onde quiser receber. Isto não é recomendação de investimento.</div>
    </Janela>
  );
}

// ── 🧮 Calculadora de patrimônio: quanto você terá investindo todo mês ──
function Calculadora({ patrimonioRF, patrimonioRV, taxaHoje, meta, v, oculto }) {
  const lerC = () => { try { return JSON.parse(localStorage.getItem("aigo-fin-calc2") || "{}"); } catch { return {}; } };
  const [c, setC] = useState(() => ({ rfTxt:"", rvTxt:"", aporteTxt:"500", pctRF:70, anos:10, taxaModo:"hoje", taxaTxt:"10",
    valTxt:"6", divTxt:"8", reinvestir:true, reajuste:0, inflacao:false, modo:"ambos", freq:"mes", ...lerC() }));
  useEffect(() => { try { localStorage.setItem("aigo-fin-calc2", JSON.stringify(c)); } catch {} }, [c]);
  const set = p => setC(x => ({ ...x, ...p }));
  const n2 = t => Number(String(t).replace(",", ".")) || 0;
  // modo: "ambos" (tudo junto), "rf" (só renda fixa) ou "rv" (só ações e FIIs); freq: aporte "mes" (todo mês) ou "ano" (uma vez por ano)
  const comRF = c.modo !== "rv", comRV = c.modo !== "rf", anual = c.freq === "ano";
  const iniRF = !comRF ? 0 : c.rfTxt === "" ? patrimonioRF : parseValor(c.rfTxt), iniRV = !comRV ? 0 : c.rvTxt === "" ? patrimonioRV : parseValor(c.rvTxt);
  const aporte = parseValor(c.aporteTxt), pRF = c.modo === "rf" ? 1 : c.modo === "rv" ? 0 : Math.max(0, Math.min(100, c.pctRF)) / 100;
  const sufixo = anual ? "/ano" : "/mês";
  const taxaRF = c.taxaModo === "hoje" ? (taxaHoje || 10) : c.taxaModo === "conserv" ? 10 : c.taxaModo === "11" ? 11 : c.taxaModo === "12" ? 12 : n2(c.taxaTxt);
  const val = n2(c.valTxt), div = n2(c.divTxt), INFL = 4;
  const anos = Math.max(1, Math.min(40, Number(c.anos) || 1));
  const mes = a => Math.pow(1 + a / 100, 1 / 12) - 1;
  const rRF = mes(taxaRF), rVal = mes(val), rDiv = mes(div), ri = mes(INFL);
  // mês a mês. Ações/FIIs: o preço sobe pela valorização; os rendimentos (dividendos) são reinvestidos ou guardados à parte
  let rf = iniRF, rv = iniRV, guardado = 0, invRF = iniRF, invRV = iniRV, ap = aporte, defl = 1, mesMeta = null, invNom = iniRF + iniRV;
  const pts = [{ ano:0, rf, rv, invRF, invRV, guardado }];
  for (let m = 1; m <= anos * 12; m++) {
    const a = anual ? (m % 12 === 1 ? ap : 0) : ap;   // aporte anual: entra no 1º mês de cada ano
    rf = rf * (1 + rRF) + a * pRF; invRF += a * pRF; invNom += a;
    const dv = rv * rDiv;
    rv = rv * (1 + rVal) + a * (1 - pRF) + (c.reinvestir ? dv : 0); invRV += a * (1 - pRF);
    if (!c.reinvestir) guardado += dv;
    defl *= 1 + ri;
    const tot = (rf + rv + guardado) / (c.inflacao ? defl : 1);
    if (meta && mesMeta == null && tot >= meta) mesMeta = m;
    if (m % 12 === 0) { const d = c.inflacao ? defl : 1; pts.push({ ano:m / 12, rf:rf / d, rv:rv / d, invRF:invRF / d, invRV:invRV / d, guardado:guardado / d }); ap *= 1 + (c.reajuste || 0) / 100; }
  }
  const fim = pts[pts.length - 1];
  const total = fim.rf + fim.rv + fim.guardado, investido = fim.invRF + fim.invRV;
  const ganhoRF = fim.rf - fim.invRF, ganhoRV = fim.rv - fim.invRV + fim.guardado;
  const realAj = c.inflacao ? INFL : 0;
  const rendaMensal = fim.rf * mes(taxaRF - realAj) + fim.rv * (mes(div) + (c.inflacao ? 0 : 0));
  const W = 1000, H = 230, pl = 58, pr = 16, pt = 18, pb = 26, n = pts.length, bw = (W - pl - pr) / n;
  const tot = p => p.rf + p.rv + p.guardado;
  const mx = Math.max(1, ...pts.map(tot)) * 1.08;
  const y = x => H - pb - x / mx * (H - pb - pt);
  const passo = (() => { const bruto = mx / 4, e = Math.pow(10, Math.floor(Math.log10(bruto))); return [1, 2, 2.5, 5, 10].map(k => k * e).find(k => k >= bruto); })();
  const k = x => x >= 1e6 ? `${(x / 1e6).toFixed(1).replace(".", ",")} mi` : x >= 1000 ? `${Math.round(x / 1000)} mil` : String(Math.round(x));
  const COR = { inv:"#C9BCF0", rf:"#1E9E4A", rv:"#6250d6" };
  const campo = { width:"100%", boxSizing:"border-box", border:`1px solid ${P.lilas}`, borderRadius:9, padding:"8px 10px", fontFamily:FONT, fontSize:14, color:P.tinta, background:P.papel };
  const rot = { display:"block", fontSize:10.5, fontWeight:800, color:P.suave, marginBottom:4, letterSpacing:".04em" };
  const chip = on => ({ border:"none", borderRadius:999, padding:"5px 10px", fontFamily:FONT, fontSize:11.5, fontWeight:700, cursor:"pointer", background: on ? P.roxo : P.lilasClaro, color: on ? "#fff" : P.suave });
  const tempo = m => { const a = Math.floor(m / 12), mm = m % 12; return [a ? `${a} ano${a > 1 ? "s" : ""}` : "", mm ? `${mm} ${mm > 1 ? "meses" : "mês"}` : ""].filter(Boolean).join(" e "); };
  const usarHoje = campoK => <button onClick={() => set({ [campoK]:"" })} style={{ border:"none", background:"none", color:P.roxo, padding:0, fontFamily:FONT, fontSize:10.5, cursor:"pointer", fontWeight:700 }}>usar o de hoje</button>;
  const sec = { padding:"12px 16px", borderBottom:`1px solid ${P.linha}` };
  const grade = { display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))", gap:12 };
  const tituloSec = (t, cor) => <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, fontWeight:800, color:P.roxo, marginBottom:8 }}>
    <i style={{ width:10, height:10, borderRadius:3, background:cor }}/>{t}</div>;
  return (
    <div style={caixaBloco}>
      <Cabeca titulo={<span style={{ display:"inline-flex", alignItems:"center", gap:7 }}><IconeCalc/>Calculadora de patrimônio</span>} sub="simule quanto você terá investindo a longo prazo"/>
      <div style={{ ...sec, display:"flex", gap:16, flexWrap:"wrap", alignItems:"center" }}>
        <div><span style={rot}>SIMULAR</span><div style={{ display:"flex", gap:4, flexWrap:"wrap" }}>
          {[["ambos", "Tudo junto"], ["rf", "Só renda fixa"], ["rv", "Só ações e FIIs"]].map(([kk, t]) => <button key={kk} onClick={() => set({ modo:kk })} style={chip(c.modo === kk)}>{t}</button>)}</div></div>
        <div><span style={rot}>VOU INVESTIR</span><div style={{ display:"flex", gap:4 }}>
          {[["mes", "Todo mês"], ["ano", "Uma vez por ano"]].map(([kk, t]) => <button key={kk} onClick={() => set({ freq:kk })} style={chip(c.freq === kk)}>{t}</button>)}</div></div>
      </div>
      <div style={sec}><div style={grade}>
        <label><span style={rot}>INVESTINDO {anual ? "POR ANO" : "POR MÊS"} (R$)</span><input value={c.aporteTxt} inputMode="decimal" onChange={e => set({ aporteTxt:e.target.value })} placeholder={anual ? "6.000,00" : "500,00"} style={campo}/>
          {anual && <span style={{ fontSize:10.5, color:P.suave }}>entra uma vez no começo de cada ano (≈ {v(aporte / 12)}/mês)</span>}</label>
        {c.modo === "ambos" && <label><span style={rot}>DIVISÃO DO APORTE: {Math.round(pRF * 100)}% RENDA FIXA · {100 - Math.round(pRF * 100)}% AÇÕES/FIIs</span>
          <input type="range" min="0" max="100" step="5" value={c.pctRF} onChange={e => set({ pctRF:+e.target.value })} style={{ width:"100%", accentColor:P.roxo, marginTop:8 }}/>
          <span style={{ fontSize:10.5, color:P.suave }}>{v(aporte * pRF)} renda fixa · {v(aporte * (1 - pRF))} ações/FIIs{sufixo}</span></label>}
        <label><span style={rot}>POR QUANTO TEMPO: {anos} ANO{anos > 1 ? "S" : ""}</span>
          <input type="range" min="1" max="40" value={anos} onChange={e => set({ anos:+e.target.value })} style={{ width:"100%", accentColor:P.roxo, marginTop:8 }}/>
          <div style={{ display:"flex", gap:4, marginTop:2 }}>{[5, 10, 20, 30].map(a => <button key={a} onClick={() => set({ anos:a })} style={{ ...chip(anos === a), padding:"2px 8px", fontSize:10.5 }}>{a}a</button>)}</div></label>
        <div><span style={rot}>EXTRAS</span>
          <label style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, marginBottom:6 }}>Aumentar o aporte
            <select value={c.reajuste} onChange={e => set({ reajuste:+e.target.value })} style={{ ...campo, width:"auto", padding:"4px 6px", fontSize:12 }}>
              {[0, 5, 10].map(x => <option key={x} value={x}>{x ? `${x}% por ano` : "não"}</option>)}</select></label>
          <label style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, cursor:"pointer" }}><input type="checkbox" checked={c.inflacao} onChange={e => set({ inflacao:e.target.checked })} style={{ accentColor:P.roxo }}/>Em dinheiro de hoje (inflação de {INFL}%)</label>
        </div>
      </div></div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))" }}>
        {comRF && <div style={{ ...sec, borderRight: comRV ? `1px solid ${P.linha}` : "none" }}>
          {tituloSec("Renda fixa (caixinhas, CDB, Tesouro)", COR.rf)}
          <div style={grade}>
            <label><span style={rot}>COMEÇANDO COM (R$)</span><input value={c.rfTxt} inputMode="decimal" onChange={e => set({ rfTxt:e.target.value })} placeholder={num(patrimonioRF)} style={campo}/>
              <span style={{ fontSize:10.5, color:P.suave }}>{c.rfTxt === "" ? "o que você tem hoje (+ saldo parado)" : usarHoje("rfTxt")}</span></label>
            <div><span style={rot}>RENDENDO</span>
              <div style={{ display:"flex", gap:4, flexWrap:"wrap" }}>
                <button onClick={() => set({ taxaModo:"hoje" })} style={chip(c.taxaModo === "hoje")}>Como hoje {taxaHoje ? `(${taxaHoje.toFixed(1).replace(".", ",")}%)` : ""}</button>
                {[["conserv", "10% a.a."], ["11", "11% a.a."], ["12", "12% a.a."]].map(([kk, t]) => <button key={kk} onClick={() => set({ taxaModo:kk })} style={chip(c.taxaModo === kk)}>{t}</button>)}
                <button onClick={() => set({ taxaModo:"outra" })} style={chip(c.taxaModo === "outra")}>Outra</button>
              </div>
              <span style={{ display:"block", fontSize:10.5, color:P.suave, marginTop:4 }}>{c.taxaModo === "hoje"
                ? "CDI de hoje × o % das suas caixinhas. Alto para o longo prazo: o CDI costuma mudar."
                : "Mais realista para o longo prazo (o CDI costuma ficar entre 9% e 11% ao ano, na média)."}</span>
              {c.taxaModo === "outra" && <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:6 }}><input value={c.taxaTxt} inputMode="decimal" onChange={e => set({ taxaTxt:e.target.value })} style={{ ...campo, width:80 }}/><span style={{ fontSize:12, color:P.suave }}>% ao ano</span></div>}
            </div>
          </div>
        </div>}
        {comRV && <div style={sec}>
          {tituloSec("Ações e FIIs", COR.rv)}
          <div style={grade}>
            <label><span style={rot}>COMEÇANDO COM (R$)</span><input value={c.rvTxt} inputMode="decimal" onChange={e => set({ rvTxt:e.target.value })} placeholder={num(patrimonioRV)} style={campo}/>
              <span style={{ fontSize:10.5, color:P.suave }}>{c.rvTxt === "" ? "o que você tem hoje" : usarHoje("rvTxt")}</span></label>
            <div style={{ display:"flex", gap:8 }}>
              <label style={{ flex:1 }}><span style={rot}>VALORIZAÇÃO % A.A.</span><input value={c.valTxt} inputMode="decimal" onChange={e => set({ valTxt:e.target.value })} style={campo}/></label>
              <label style={{ flex:1 }}><span style={rot}>RENDIMENTOS % A.A.</span><input value={c.divTxt} inputMode="decimal" onChange={e => set({ divTxt:e.target.value })} style={campo}/></label>
            </div>
          </div>
          <label style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, cursor:"pointer", marginTop:8 }}>
            <input type="checkbox" checked={c.reinvestir} onChange={e => set({ reinvestir:e.target.checked })} style={{ accentColor:P.roxo }}/>Reinvestir os rendimentos (dividendos dos FIIs e ações)</label>
          <div style={{ fontSize:10.5, color:P.suave, marginTop:4 }}>Valorização = quanto o preço sobe. Rendimentos = o que os FIIs e as ações pagam (FIIs costumam pagar perto de 0,7% a 1% ao mês). Os dois variam: são uma estimativa sua.</div>
        </div>}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", borderBottom:`1px solid ${P.linha}` }}>
        {[["Você terá", v(total), P.roxo, c.modo === "ambos" ? `renda fixa ${v(fim.rf)} · ações/FIIs ${v(fim.rv + fim.guardado)}` : `daqui a ${anos} ano${anos > 1 ? "s" : ""}`],
          ["Você investiu", v(investido), P.tinta, c.inflacao ? `em dinheiro de hoje · sem descontar a inflação: ${v(invNom)}` : `${v(iniRF + iniRV)} + ${v(aporte)}${sufixo}`],
          ["Rendimentos", v(ganhoRF + ganhoRV), P.verde, c.modo === "ambos" ? `renda fixa ${v(ganhoRF)} · ações/FIIs ${v(ganhoRV)}` : investido ? `${Math.round((ganhoRF + ganhoRV) / total * 100)}% do total` : ""],
          ["Renda por mês no fim", v(rendaMensal), "#8A6500", c.modo === "rf" ? "só com os juros, sem mexer no valor" : c.modo === "rv" ? "rendimentos dos FIIs/ações" : "juros da renda fixa + rendimentos dos FIIs/ações"]].map(([l, val2, cor, sub], i) => (
          <div key={l} style={{ padding:"12px 16px", borderLeft: i ? `1px solid ${P.linha}` : "none" }}>
            <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{l}</div>
            <div style={{ fontSize:21, fontWeight:900, color:cor, marginTop:2 }}>{val2}</div>
            <div style={{ fontSize:10.5, color:P.suave }}>{sub}</div>
          </div>))}
      </div>
      {meta > 0 && <div style={{ padding:"10px 16px 0", fontSize:12.5, fontWeight:700, color: mesMeta ? P.roxo : P.suave }}>
        🎯 {mesMeta ? `Assim, você chega na sua meta de ${v(meta)} em ${tempo(mesMeta)}.` : `Nesse ritmo, a meta de ${v(meta)} não é alcançada em ${anos} anos.`}</div>}
      <div style={{ display:"flex", gap:14, fontSize:10.5, fontWeight:700, color:P.suave, padding:"10px 16px 0", flexWrap:"wrap" }}>
        <span><i style={{ display:"inline-block", width:10, height:10, borderRadius:3, background:COR.inv, marginRight:4 }}/>Você investiu</span>
        {comRF && <span><i style={{ display:"inline-block", width:10, height:10, borderRadius:3, background:COR.rf, marginRight:4 }}/>Rendeu na renda fixa</span>}
        {comRV && <span><i style={{ display:"inline-block", width:10, height:10, borderRadius:3, background:COR.rv, marginRight:4 }}/>Rendeu em ações/FIIs</span>}
      </div>
      <div style={{ padding:"4px 12px 8px" }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Simulação do patrimônio ano a ano">
          {Array.from({ length: Math.floor(mx / passo) + 1 }, (_, i) => i * passo).map(g => <g key={g}>
            <line x1={pl} x2={W - pr} y1={y(g)} y2={y(g)} stroke="#ECE8F5"/>
            <text x={pl - 6} y={y(g) + 3} textAnchor="end" fontSize="10" fill="#8C84A3" fontFamily="Montserrat, sans-serif">{oculto ? "‑‑‑" : k(g)}</text></g>)}
          {pts.map((p, i) => {
            const x = pl + i * bw + bw * .18, w = bw * .64;
            const inv = p.invRF + p.invRV, gRF = Math.max(0, p.rf - p.invRF), gRV = Math.max(0, p.rv - p.invRV + p.guardado);
            const fatias = [[inv, COR.inv], [gRF, COR.rf], [gRV, COR.rv]];
            let base = 0;
            const mostrar = n <= 12 || i % Math.ceil(n / 12) === 0 || i === n - 1;
            return <g key={p.ano}>
              {fatias.map(([val2, cor], j) => { const y0 = y(base), y1 = y(base + val2); base += val2;
                return val2 > 0 && <rect key={j} x={x} y={y1} width={w} height={Math.max(0, y0 - y1 - (j ? 1 : 0))} rx="2" fill={cor}/>; })}
              <title>{`Ano ${p.ano}: ${brl(tot(p))} · investiu ${brl(inv)} · renda fixa rendeu ${brl(gRF)} · ações/FIIs renderam ${brl(gRV)}`}</title>
              {mostrar && <text x={x + w / 2} y={H - 8} textAnchor="middle" fontSize="10.5" fontWeight={i === n - 1 ? 800 : 600} fill={i === n - 1 ? P.roxo : P.suave} fontFamily="Montserrat, sans-serif">{p.ano === 0 ? "hoje" : `${p.ano}a`}</text>}
              {i === n - 1 && !oculto && <text x={Math.min(x + w / 2, W - pr - 2)} y={y(tot(p)) - 6} textAnchor="end" fontSize="11.5" fontWeight="800" fill={P.tinta} fontFamily="Montserrat, sans-serif">{k(tot(p))}</text>}
            </g>;
          })}
        </svg>
      </div>
      <div style={{ padding:"0 16px 12px", fontSize:10.5, color:P.suave, lineHeight:1.5 }}>
        Simulação com juros compostos todo mês, antes do imposto de renda. {c.taxaModo === "hoje" ? "“Como hoje” usa o CDI de hoje e o % das suas caixinhas; no longo prazo o CDI costuma mudar. " : ""}Ações e FIIs não têm rendimento garantido. Isto não é recomendação de investimento.</div>
    </div>
  );
}

// ── Plano do ano: patrimônio mês a mês (aconteceu + previsto) e quanto você coloca/tira em cada mês ──
function totaisMes(mm, c) {
  const D = mm < c.mesAtual ? fimDoMes(mm) : mm === c.mesAtual ? fimDoMes(mm) : fimDoMes(mm);
  const ms = mm <= c.mesAtual ? c.movsProj : c.movsProj;
  const existe = c.itens.some(it => it.dataBase && it.dataBase <= D);
  const total = c.itens.reduce((t, it) => t + (valorEm(it, ms, D, c.merc) ?? 0), 0);
  const rend = c.itens.reduce((t, it) => t + rendeu(it, ms, fimDoMes(mesAnt(mm)), D, c.merc), 0);
  const real = c.movs.filter(m => m.data.startsWith(mm)).reduce((t, m) => t + sinal(m) * (m.valor || 0), 0);
  const plan = c.planos.filter(p => p.data.startsWith(mm) && p.data >= c.hoje).reduce((t, p) => t + sinal(p) * (p.valor || 0), 0);
  return { mm, existe, total, rend, real, plan, passado: mm < c.mesAtual, atual: mm === c.mesAtual };
}
function PlanoAno({ ano, onAba, meta, v, oculto, ...c }) {
  const dados = Array.from({ length:12 }, (_, i) => totaisMes(`${ano}-${pad(i + 1)}`, { ...c, meta }));
  const vis = dados.filter(d => d.existe);
  if (!vis.length) return null;
  const W = 1000, H = 210, pl = 54, pr = 20, pb = 24, pt = 24, bw = (W - pl - pr) / 12;
  const vals = vis.map(d => d.total), mx = Math.max(...vals, meta || 0) * 1.05, mn = Math.max(0, Math.min(...vals) * .9);
  const x = i => pl + bw * i + bw / 2, y = val => H - pb - (val - mn) / ((mx - mn) || 1) * (H - pb - pt);
  const pts = dados.map((d, i) => d.existe ? [x(i), y(d.total), d] : null).filter(Boolean);
  const corte = pts.findIndex(([, , d]) => !d.passado && !d.atual);
  const real = corte < 0 ? pts : pts.slice(0, corte), prev = corte < 0 ? [] : pts.slice(Math.max(0, corte - 1));
  const linha = arr => arr.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
  const mesMeta = meta ? dados.find(d => d.existe && d.total >= meta) : null;
  const H2 = 120, z = H2 / 2 + 4, mxB = Math.max(1, ...dados.map(d => Math.abs(d.real) + Math.abs(d.plan)));
  const grade = Array.from({ length:4 }, (_, i) => mn + (mx - mn) * i / 3);
  const k = n => n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(".", ",")} mil` : String(Math.round(n));
  return (
    <div style={caixaBloco}>
      <Cabeca titulo={`🗓️ Plano de ${ano}`} sub="linha cheia = aconteceu · tracejada = previsão com o que você planejou">
        <HeadBtn onClick={() => c.planejar(c.mesAtual)}>+ Planejar</HeadBtn>
      </Cabeca>
      {mesMeta && <div style={{ padding:"8px 14px 0", fontSize:12, color:P.roxo, fontWeight:700 }}>🎯 Pelo plano, você bate a meta de {v(meta)} em {MESES[+mesMeta.mm.slice(5) - 1].toLowerCase()}.</div>}
      <div style={{ padding:"6px 12px 0" }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Patrimônio mês a mês em ${ano}`}>
          {grade.map((g, i) => <g key={i}><line x1={pl} x2={W - pr} y1={y(g)} y2={y(g)} stroke="#ECE8F5"/>
            <text x={pl - 6} y={y(g) + 3} textAnchor="end" fontSize="10" fill="#8C84A3" fontFamily="Montserrat, sans-serif">{oculto ? "‑‑‑" : k(g)}</text></g>)}
          {meta > 0 && meta <= mx && <g><line x1={pl} x2={W - pr} y1={y(meta)} y2={y(meta)} stroke="#F6C343" strokeDasharray="5 4" strokeWidth="1.5"/>
            <text x={W - pr} y={y(meta) - 5} textAnchor="end" fontSize="10" fontWeight="700" fill="#8A6500" fontFamily="Montserrat, sans-serif">meta</text></g>}
          {real.length > 1 && <path d={linha(real)} fill="none" stroke="#4C27A0" strokeWidth="2.5"/>}
          {prev.length > 1 && <path d={linha(prev)} fill="none" stroke="#4C27A0" strokeWidth="2.2" strokeDasharray="6 5"/>}
          {pts.map(([a, b, d]) => <circle key={d.mm} cx={a} cy={b} r={d.atual ? 5 : 3.5} fill={d.passado || d.atual ? "#4C27A0" : "#fff"} stroke="#4C27A0" strokeWidth="2"
            style={{ cursor:"pointer" }} onClick={() => onAba(+d.mm.slice(5) - 1)}><title>{`${MESES[+d.mm.slice(5) - 1]}: ${brl(d.total)}`}</title></circle>)}
          {pts.length > 0 && !oculto && (() => { const [a, b, d] = pts[pts.length - 1]; return <text x={Math.min(a, W - pr)} y={b - 10} textAnchor="end" fontSize="11.5" fontWeight="800" fill={P.tinta} fontFamily="Montserrat, sans-serif">{brl(d.total).replace(/,\d\d$/, "")} em {MESES[+d.mm.slice(5) - 1].slice(0, 3).toLowerCase()}</text>; })()}
          {dados.map((d, i) => <text key={d.mm} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fontWeight={d.atual ? 800 : 600} fill={d.atual ? P.roxo : P.suave}
            fontFamily="Montserrat, sans-serif" style={{ cursor:"pointer" }} onClick={() => onAba(i)}>{MESES[i].slice(0, 3)}</text>)}
        </svg>
      </div>
      <div style={{ display:"flex", gap:14, fontSize:10.5, fontWeight:700, color:P.suave, padding:"2px 14px" }}>
        <span><i style={{ display:"inline-block", width:10, height:10, borderRadius:3, background:"#1F5FBF", marginRight:4 }}/>Colocou</span>
        <span><i style={{ display:"inline-block", width:10, height:10, borderRadius:3, background:P.vermelho, marginRight:4 }}/>Tirou</span>
        <span><i style={{ display:"inline-block", width:10, height:10, borderRadius:3, border:"1.5px dashed #6B5FA0", marginRight:4 }}/>Planejado</span>
      </div>
      <div style={{ padding:"0 12px 10px" }}>
        <svg viewBox={`0 0 ${W} ${H2}`} width="100%" role="img" aria-label="Aportes e resgates por mês">
          <line x1={pl} x2={W - pr} y1={z} y2={z} stroke={P.lilas}/>
          {dados.map((d, i) => {
            const partes = [[d.real, false], [d.plan, true]].filter(([val]) => Math.abs(val) > .005);
            let acimaY = z, abaixoY = z;
            return <g key={d.mm} style={{ cursor:"pointer" }} onClick={() => onAba(i)}>
              {partes.map(([val, pl2], j) => {
                const h = Math.abs(val) / mxB * (H2 / 2 - 16), cor = val > 0 ? "#1F5FBF" : P.vermelho;
                const yy = val > 0 ? (acimaY -= h) : abaixoY; if (val < 0) abaixoY += h;
                return <rect key={j} x={x(i) - bw * .22} y={yy} width={bw * .44} height={h} rx="4" fill={cor} fillOpacity={pl2 ? .45 : 1}
                  stroke={pl2 ? cor : "none"} strokeDasharray={pl2 ? "4 3" : undefined}/>;
              })}
              {partes.length > 0 && !oculto && (() => { const t = d.real + d.plan; return <text x={x(i)} y={t >= 0 ? acimaY - 4 : abaixoY + 11} textAnchor="middle" fontSize="10" fontWeight="700"
                fill={t >= 0 ? "#1F5FBF" : P.vermelho} fontFamily="Montserrat, sans-serif">{t >= 0 ? "+" : "−"}{k(Math.abs(t))}</text>; })()}
            </g>;
          })}
        </svg>
      </div>
    </div>
  );
}

// ✍️ Anotações do mês: texto livre, salva sozinho (1 s depois de parar de digitar)
function NotaMes({ mm, texto, onSalvar }) {
  const [t, setT] = useState(texto);
  const [estado, setEstado] = useState("");          // "" | "digitando" | "salvo"
  const ref = useRef(null), editando = useRef(false);
  useEffect(() => { if (!editando.current) setT(texto); }, [texto]);   // chegou da nuvem (outro aparelho)
  useEffect(() => {
    if (t === texto) return;
    setEstado("digitando");
    const h = setTimeout(() => { onSalvar(t.slice(0, 4000)); setEstado("salvo"); editando.current = false; }, 1000);
    return () => clearTimeout(h);
  }, [t]);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = "auto"; el.style.height = Math.max(96, el.scrollHeight + 2) + "px"; } }, [t]);
  return (
    <div style={caixaBloco}>
      <Cabeca titulo={`✍️ Anotações de ${MESES[+mm.slice(5) - 1].toLowerCase()}`} sub="seus planos e lembretes, do jeito que quiser escrever">
        <span style={{ marginLeft:"auto", fontSize:10.5, color:P.suave }}>{estado === "digitando" ? "salvando…" : estado === "salvo" ? "✓ salvo" : ""}</span>
      </Cabeca>
      <div style={{ padding:"12px 14px 14px" }}>
        <textarea ref={ref} value={t} maxLength={4000} onChange={e => { editando.current = true; setT(e.target.value); }}
          placeholder={"Escreva aqui o que você está pensando para este mês…\nEx.: esperar o Bradesco cair antes de comprar mais."}
          style={{ width:"100%", boxSizing:"border-box", resize:"vertical", border:"1.5px solid #E8DFA8", background:"#FFFCEB", borderRadius:12, padding:"12px 14px",
            fontFamily:FONT, fontSize:13.5, lineHeight:1.7, color:"#1F1633", outline:"none", minHeight:96 }}/>
      </div>
    </div>);
}

// ── Um mês aberto: o que aconteceu (passado) ou o que você planejou (futuro) ──
function MesInvest({ mm, itens, movs, planos, movsProj, merc, meta, v, vs, hoje, mesAtual, oculto, feito, onApagar, planejar, lancar, transformar, editarInfo, notaDe, salvarNota }) {
  const nome = `${MESES[+mm.slice(5) - 1]} ${mm.slice(0, 4)}`;
  const futuro = mm > mesAtual, atual = mm === mesAtual;
  const ini = fimDoMes(mesAnt(mm)), fim = futuro || atual ? fimDoMes(mm) : fimDoMes(mm);
  const ms = futuro || atual ? movsProj : movs;
  const linhas = itens.map(it => {
    const v0 = valorEm(it, ms, ini, merc), v1 = valorEm(it, ms, fim, merc);
    return { it, v0, v1, mov: liquido(it, ms, ini, fim), rend: rendeu(it, ms, ini, fim, merc) };
  }).filter(l => l.v1 != null);
  const soma = k => linhas.reduce((t, l) => t + (l[k] || 0), 0);
  const rend = soma("rend"), total = soma("v1");
  const ant = linhas.length ? itens.reduce((t, it) => t + rendeu(it, ms, fimDoMes(mesAnt(mesAnt(mm))), ini, merc), 0) : 0;
  const colocou = ms.filter(m => m.data.startsWith(mm) && !m.transf && m.tipo !== "resgate").reduce((t, m) => t + (m.valor || 0), 0);
  const tirou = ms.filter(m => m.data.startsWith(mm) && !m.transf && m.tipo === "resgate").reduce((t, m) => t + (m.valor || 0), 0);
  const transferiu = ms.filter(m => m.data.startsWith(mm) && m.transf && !m.dest).reduce((t, m) => t + (m.valor || 0), 0);
  const dosPlanos = planos.filter(p => p.data.startsWith(mm) && !p.dest);
  const feitos = movs.filter(m => m.data.startsWith(mm) && !m.dest);
  const nomeInv = id => { const it = itens.find(i => i.id === id); return it ? `${it.nome || it.ticker}${it.instituicao ? " · " + it.instituicao : ""}` : "(removido)"; };
  const caixaK = { background:P.papel, border:`1px solid ${P.linha}`, borderRadius:12, padding:"12px 14px" };
  const rotK = { fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" };
  const th = { background:P.thBg, padding:"6px 10px", fontSize:11, textAlign:"right", whiteSpace:"nowrap" };
  const td = { padding:"7px 10px", borderBottom:`1px solid ${P.linha}`, textAlign:"right", whiteSpace:"nowrap", fontSize:12.5 };
  // 3 cartões de passar para o lado: renda fixa · bolsa · tudo (cada um com o seu fim de mês, rendimento e aportes)
  const nomeMes = MESES[+mm.slice(5) - 1].toLowerCase();
  const grupoMes = f => { const ls = linhas.filter(l => f(l.it)), ids = new Set(ls.map(l => l.it.id)), doMes = ms.filter(m => m.data.startsWith(mm) && !m.transf && ids.has(m.inv));
    return { tem: ls.length > 0, n: ls.length, total: ls.reduce((t, l) => t + (l.v1 || 0), 0), rend: ls.reduce((t, l) => t + (l.rend || 0), 0),
      ant: itens.filter(f).reduce((t, it) => t + rendeu(it, ms, fimDoMes(mesAnt(mesAnt(mm))), ini, merc), 0),
      colocou: doMes.filter(m => m.tipo !== "resgate").reduce((t, m) => t + (m.valor || 0), 0), tirou: doMes.filter(m => m.tipo === "resgate").reduce((t, m) => t + (m.valor || 0), 0) }; };
  const gRF = grupoMes(it => it.tipo !== "acao"), gRV = grupoMes(it => it.tipo === "acao");
  // aporte planejado na bolsa sem quantidade de cotas: soma o valor no patrimônio previsto (na cotação de hoje)
  const planoRV = futuro || atual ? planos.filter(pl => pl.data >= hoje && pl.data <= fim && !pl.transf && !pl.qtd && itens.some(it => it.id === pl.inv && it.tipo === "acao"))
    .reduce((t, pl) => t + (pl.tipo === "resgate" ? -1 : 1) * (pl.valor || 0), 0) : 0;
  gRV.total += planoRV;
  const rendRV = futuro ? null : gRV.rend;            // a bolsa não dá para prever: no futuro não entra no "vai render"
  const corR = x => x >= 0 ? P.verde : P.vermelho;
  const slideMes = (rot, g, rendTxt, extra) => <>
    <div style={rotK}>{rot}</div>
    <div style={{ fontSize:26, fontWeight:900, marginTop:4 }}>{v(g.total)}</div>
    <div style={{ fontSize:11.5, color:P.suave }}>no fim de {nomeMes}{futuro || atual ? " (previsão)" : ""}</div>
    <div style={{ display:"flex", gap:18, marginTop:10 }}>
      <div style={{ flex:1 }}><div style={{ fontSize:11.5, color:P.suave }}>{futuro ? "Vai render" : atual ? "Rendimento do mês" : "Rendeu"}</div>
        <div style={{ fontSize:19, fontWeight:900, color: rendTxt == null ? P.suave : corR(rendTxt) }}>{rendTxt == null ? "—" : vs(rendTxt)}</div></div>
      <div style={{ flex:1 }}><div style={{ fontSize:11.5, color:P.suave }}>{futuro ? "Vai investir" : "Investiu"}</div>
        <div style={{ fontSize:19, fontWeight:900, color:"#1F5FBF" }}>{g.colocou ? v(g.colocou) : "—"}</div></div>
    </div>
    <div style={{ fontSize:11.5, color:P.suave, marginTop:8 }}>{extra}</div></>;
  const slidesMes = [
    gRF.tem && { k:"rf", nome:"💰 Renda fixa", fundo:"linear-gradient(135deg,#E3F5E9,#F3FBF5)", borda:"#BFE3CB",
      corpo: slideMes("💰 Renda fixa · caixinhas e CDBs", gRF, gRF.rend, <>{gRF.ant ? `${gRF.rend >= gRF.ant ? "▲" : "▼"} ${oculto ? TRACOS : brl(Math.abs(gRF.rend - gRF.ant))} vs mês anterior` : `${gRF.n} investimento${gRF.n > 1 ? "s" : ""}`}{gRF.tirou ? ` · tirou ${oculto ? TRACOS : brl(gRF.tirou)}` : ""}</>) },
    gRV.tem && { k:"rv", nome:"📈 Bolsa", fundo:"linear-gradient(135deg,#EEE9FB,#F8F6FD)", borda:"#D6CCF2",
      corpo: slideMes("📈 Bolsa · ações e FIIs", gRV, rendRV, futuro ? "na cotação de hoje · a bolsa sobe e desce, então não entra na previsão" : gRV.tirou ? `vendeu ${oculto ? TRACOS : brl(gRV.tirou)}` : "sobe e desce todo dia") },
    { k:"tudo", nome:"Tudo", fundo:P.papel, borda:P.linha,
      corpo: slideMes("Tudo junto · patrimônio investido", { total: total + planoRV, colocou }, futuro ? gRF.rend : rend,
        gRF.tem && gRV.tem ? (futuro ? "o rendimento previsto é só da renda fixa" : <>renda fixa <b style={{ color:corR(gRF.rend) }}>{vs(gRF.rend)}</b> · bolsa <b style={{ color:corR(gRV.rend) }}>{vs(gRV.rend)}</b></>) : (transferiu ? <span style={{ color:"#5B2BA6" }}>↔ mudou de lugar {v(transferiu)} (não conta)</span> : "")) },
  ].filter(Boolean);
  if (!linhas.length) return <div style={{ ...caixaBloco, padding:"30px 16px", textAlign:"center", fontSize:13, color:P.suave }}>
    Nenhum investimento em {nome.toLowerCase()} ainda.</div>;
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
        <span style={{ fontSize:12, fontWeight:800, color: futuro ? "#8A6500" : P.verde, background: futuro ? "#FFF1C2" : "#E3F4E8", borderRadius:999, padding:"4px 12px" }}>
          {futuro ? "📝 Planejado · previsão com o CDI de hoje" : atual ? "⏳ Mês atual · até hoje + o que falta (previsão)" : "✅ Já aconteceu"}</span>
        <div style={{ marginLeft:"auto", display:"flex", gap:8 }}>
          {(futuro || atual) && <Btn onClick={() => planejar(mm)}>+ Planejar movimentação</Btn>}
          {!futuro && <Btn onClick={lancar}>+ Lançar movimentação</Btn>}
        </div>
      </div>
      <div className="fin-kpis">
        <Carrossel slides={slidesMes}/>
        <div style={caixaK}><div style={rotK}>🎯 Meta</div>
          {meta ? <><div style={{ fontSize:22, fontWeight:900, marginTop:3, color:P.roxo }}>{Math.round((total + planoRV) / meta * 100)}%</div>
            <div style={{ fontSize:11, color:P.suave }}>{(total + planoRV) >= meta ? "meta batida! 🎉" : `faltam ${v(meta - (total + planoRV))}`}</div></>
          : <div style={{ fontSize:12, color:P.suave, marginTop:6 }}>defina na aba Geral</div>}</div>
      </div>
      {dosPlanos.length > 0 && (
        <div style={caixaBloco}>
          <Cabeca titulo={`📝 Planejado para ${MESES[+mm.slice(5) - 1].toLowerCase()}`}><HeadBtn onClick={() => planejar(mm)}>+ Planejar</HeadBtn></Cabeca>
          {!dosPlanos.length ? <div style={{ padding:"14px 16px", fontSize:12, color:P.suave }}>Nada planejado. Use “+ Planejar” para dizer quanto pretende colocar ou tirar neste mês e ver como fica o total.</div>
          : dosPlanos.map(p => (
            <div key={p.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 14px", borderBottom:`1px solid ${P.linha}`, background:"#FFFBEF", fontSize:12.5, flexWrap:"wrap" }}>
              <span style={{ width:46, color:P.suave }}>{dataBR(p.data).slice(0, 5)}</span>
              <b style={{ flex:1, minWidth:140 }}>{nomeInv(p.inv)}{p.transf ? <> <span style={{ color:P.suave }}>→</span> {nomeInv(p.para)}</> : null}</b>
              <span style={{ borderRadius:6, padding:"2px 8px", fontSize:10.5, fontWeight:700, background:"#FFE9A8", color:"#8A6500" }}>
                Planejado · {p.transf ? "transferir" : p.tipo === "resgate" ? "tirar" : "colocar"}{p.data < hoje ? " (passou)" : ""}</span>
              <b style={{ width:110, textAlign:"right", color: p.transf ? "#5B2BA6" : p.tipo === "resgate" ? P.vermelho : "#1F5FBF" }}>{p.transf ? "" : p.tipo === "resgate" ? "−" : "+"}{v(p.valor || 0)}</b>
              <Btn onClick={() => feito(p)} style={{ padding:"5px 10px", fontSize:11 }}>✓ Feito</Btn>
              <button onClick={() => window.confirm("Apagar este planejamento?") && onApagar(p.orig || p.id)} title="Apagar" style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer" }}>✕</button>
            </div>
          ))}
          {dosPlanos.length > 0 && <div style={{ padding:"8px 14px", fontSize:11, color:P.suave }}>Quando acontecer, clique em <b>✓ Feito</b>: vira um aporte/resgate de verdade (dá para mudar o valor).</div>}
        </div>
      )}
      <NotaMes key={mm} mm={mm} texto={notaDe(mm)} onSalvar={t => salvarNota(mm, t)}/>
      <div style={caixaBloco}>
        <Cabeca titulo={`📊 Cada investimento em ${MESES[+mm.slice(5) - 1].toLowerCase()}`} sub={futuro ? "previsão" : atual ? "até hoje + previsão até o fim do mês" : ""}/>
        <div style={{ overflowX:"auto" }}>
          <table style={{ borderCollapse:"collapse", width:"100%", minWidth:620, fontFamily:FONT }}>
            <thead><tr><th style={{ ...th, textAlign:"left" }}>Investimento</th><th style={th}>Saldo no início</th><th style={th}>Colocou / tirou</th><th style={th}>Rendeu</th><th style={th}>Saldo no fim</th></tr></thead>
            <tbody>{[...linhas].sort((a, b) => b.v1 - a.v1).map(l => (
              <tr key={l.it.id}>
                <td style={{ ...td, textAlign:"left", fontWeight:700, whiteSpace:"normal" }}>{l.it.nome || l.it.ticker}<span style={{ fontWeight:500, color:P.suave }}>{l.it.instituicao ? ` · ${l.it.instituicao}` : ""}</span></td>
                <td style={{ ...td, color:P.suave }}>{l.v0 == null ? "novo" : v(l.v0)}</td>
                <td style={{ ...td, color: l.mov > 0 ? "#1F5FBF" : l.mov < 0 ? P.vermelho : P.suave }}>{Math.abs(l.mov) > .005 ? vs(l.mov) : "—"}</td>
                <td style={{ ...td, fontWeight:800, color: l.rend >= 0 ? P.verde : P.vermelho }}>{l.it.tipo === "caixa" ? "—" : vs(l.rend)}</td>
                <td style={{ ...td, fontWeight:800 }}>{v(l.v1)}</td>
              </tr>))}
              <tr><td style={{ ...td, textAlign:"left", fontWeight:800 }}>Total</td><td style={td}>{v(soma("v0"))}</td><td style={td}>{Math.abs(soma("mov")) > .005 ? vs(soma("mov")) : "—"}</td>
                <td style={{ ...td, fontWeight:900, color: rend >= 0 ? P.verde : P.vermelho }}>{vs(rend)}</td><td style={{ ...td, fontWeight:900 }}>{v(total)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      {feitos.length > 0 && <div style={caixaBloco}>
        <Cabeca titulo="💸 Aportes, resgates e transferências do mês"/>
        {feitos.map(m => <LinhaMov key={m.id} m={m.transf ? { ...m, tipo:"transf" } : m} itens={itens} v={v} onApagar={onApagar} onTransformar={transformar} onInfo={editarInfo} data="curta"/>)}
      </div>}
      <div style={{ fontSize:10.5, color:P.suave }}>{futuro || atual ? "Previsão com o CDI de hoje e as ações no preço atual. " : ""}Valores brutos (antes do imposto). Isto não é recomendação de investimento.</div>
    </div>
  );
}

function EvolucaoInvest({ serie, oculto }) {
  const W = 560, H = 180, pl = 50, pr = 16, pb = 24, pt = 18;
  const vals = serie.map(s => s.total), mx = Math.max(1, ...vals), mn = Math.min(...vals);
  const lo = serie.length > 1 ? Math.max(0, mn - (mx - mn) * .25 - 1) : 0, hi = mx + (mx - lo) * .12 + 1;
  const x = i => serie.length > 1 ? pl + i * (W - pl - pr) / (serie.length - 1) : (pl + W - pr) / 2;
  const y = val => H - pb - (val - lo) / (hi - lo) * (H - pb - pt);
  const d = serie.map((s, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(s.total).toFixed(1)}`).join(" ");
  const passos = 4, grade = Array.from({ length: passos + 1 }, (_, i) => lo + (hi - lo) * i / passos);
  return (
    <div style={caixaBloco}>
      <Cabeca titulo="📈 Evolução do patrimônio" sub={serie.length > 1 ? `últimos ${serie.length} meses` : "o gráfico vai crescendo mês a mês"}/>
      <div style={{ padding:"8px 12px" }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Evolução do patrimônio">
          <defs><linearGradient id="gInv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7B4FD6" stopOpacity=".28"/><stop offset="1" stopColor="#7B4FD6" stopOpacity="0"/></linearGradient></defs>
          {grade.map((g, i) => <g key={i}><line x1={pl} x2={W - pr} y1={y(g)} y2={y(g)} stroke="#ECE8F5"/>
            <text x={pl - 6} y={y(g) + 3} textAnchor="end" fontSize="9.5" fill="#8C84A3" fontFamily="Montserrat, sans-serif">{oculto ? "‑‑‑" : g >= 1000 ? `${(g / 1000).toFixed(1).replace(".", ",")} mil` : Math.round(g)}</text></g>)}
          {serie.length > 1 && <path d={`${d} L${x(serie.length - 1)},${H - pb} L${x(0)},${H - pb} Z`} fill="url(#gInv)"/>}
          {serie.length > 1 && <path d={d} fill="none" stroke="#4C27A0" strokeWidth="2.5"/>}
          {serie.map((s, i) => <g key={s.mes}>
            <circle cx={x(i)} cy={y(s.total)} r={i === serie.length - 1 ? 5 : 3.5} fill="#4C27A0" stroke="#fff" strokeWidth="2"><title>{`${s.mes}: ${brl(s.total)}`}</title></circle>
            <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="10.5" fontWeight={i === serie.length - 1 ? 800 : 600} fill={i === serie.length - 1 ? P.roxo : P.suave} fontFamily="Montserrat, sans-serif">{MESES[+s.mes.slice(5) - 1].slice(0, 3)}</text>
          </g>)}
          {serie.length > 0 && !oculto && <text x={Math.min(x(serie.length - 1), W - pr - 4)} y={y(serie[serie.length - 1].total) - 10} textAnchor={serie.length > 1 ? "end" : "middle"} fontSize="11" fontWeight="800" fill={P.tinta} fontFamily="Montserrat, sans-serif">{brl(serie[serie.length - 1].total)}</text>}
        </svg>
      </div>
    </div>
  );
}

function TabelaInvest({ itens, onSalvar, onApagar, onEditar }) {
  const th = { background:P.thBg, fontSize:10.5, fontWeight:700, padding:"5px 6px", textAlign:"left", whiteSpace:"nowrap" };
  const td = { borderBottom:`1px solid ${P.linha}`, borderRight:`1px solid ${P.linha}`, padding:0 };
  return (
    <div style={caixaBloco}>
      <Cabeca titulo="☰ Editar investimentos"/>
      <div style={{ overflowX:"auto" }}>
        <table style={{ borderCollapse:"collapse", width:"100%", minWidth:820, fontFamily:FONT }}>
          <thead><tr>{["Nome", "Banco / corretora", "Tipo", "% CDI / Ação", "Saldo / Custo total", "Cotas", "Desde", "Meta", ""].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{itens.map(it => { const set = p => onSalvar(it.id, { ...it, ...p }); return (
            <tr key={it.id} className="fin-row">
              <td style={td}><TextCell value={it.nome || ""} onChange={x => set({ nome:x })} bold/></td>
              <td style={td}><TextCell value={it.instituicao || ""} onChange={x => set({ instituicao:x })}/></td>
              <td style={td}><select className="fin-cell" value={it.tipo} onChange={e => set({ tipo:e.target.value })} style={{ ...cellBase, cursor:"pointer" }}>
                {Object.entries(TIPOS_INV).map(([k, t]) => <option key={k} value={k}>{t.nome}</option>)}</select></td>
              <td style={td}>{it.tipo === "cdi" ? <TextCell value={String(it.pct ?? "")} align="right" onChange={x => set({ pct: parseValor(x) })}/>
                : it.tipo === "acao" ? <TextCell value={it.ticker || ""} onChange={x => set({ ticker:x.toUpperCase().trim() })}/> : <span style={{ ...cellBase, display:"block", color:P.suave }}>—</span>}</td>
              <td style={td}><MoneyCell value={it.tipo === "acao" ? it.custo : it.saldo} onChange={x => set(it.tipo === "acao" ? { custo:x } : { saldo:x })}/></td>
              <td style={td}>{it.tipo === "acao" ? <TextCell value={String(it.qtd ?? "")} align="right" onChange={x => set({ qtd: parseInt(x) || 0 })}/> : <span style={{ ...cellBase, display:"block", color:P.suave }}>—</span>}</td>
              <td style={td}><input type="date" className="fin-cell" value={it.dataBase || ""} onChange={e => set({ dataBase:e.target.value })} style={cellBase}/></td>
              <td style={td}><MoneyCell value={it.meta || 0} onChange={x => set({ meta:x })}/></td>
              <td style={{ ...td, textAlign:"center" }}><button onClick={() => window.confirm(`Tirar "${it.nome || it.ticker}"?`) && onApagar(it.id)} style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer" }}>✕</button></td>
            </tr>); })}</tbody>
        </table>
      </div>
    </div>
  );
}

// Janelinha para criar/editar um investimento
// 🧾 Conferir fatura: compara o que a IA leu no PDF (lista + total) com o que está lançado (Empresa e Pessoal juntos)
const CHAVE_FAT = (cartao, mes) => `${cartao}|${mes}`;
const itemFat = r => { const { id, upd, disp, ord, auto, repetido, repOk, ...resto } = r; return resto; };
// junta cada compra do PDF com um lançamento do site (cada lançamento só serve para uma compra)
function casarFatura(f, rows) {
  const vizinhos = rows.filter(r => r.secao !== "receita" && Math.abs(mesNum(r.mes) - mesNum(f.mes)) <= 1);
  const usados = new Set();
  const mesmoValor = (a, b) => Math.abs((+a.valor || 0) - (+b.valor || 0)) < 0.005;
  const passos = [
    (it, r) => dataReal(r) && dataReal(r) === dataReal(it) && pareceMesma(r.descricao, it.descricao),
    (it, r) => pareceMesma(r.descricao, it.descricao) && dataReal(r) && dataReal(it) && Math.abs(diaAbs(r) - diaAbs(it)) <= 3,
    (it, r) => dataReal(r) && dataReal(r) === dataReal(it),
    (it, r) => r.mes === f.mes && pareceMesma(r.descricao, it.descricao),
    (it, r) => r.mes === f.mes && r.forma === f.cartao && (!parcelaDe(it) || parcelaDe(r)?.n === parcelaDe(it).n),
  ];
  const par = f.itens.map(() => null);
  for (const teste of passos) f.itens.forEach((it, i) => {
    if (par[i]) return;
    const r = vizinhos.find(r => !usados.has(r.id) && mesmoValor(r, it) && teste(it, r));
    if (r) { usados.add(r.id); par[i] = r; }
  });
  const sobra = rows.filter(r => r.secao !== "receita" && r.mes === f.mes && r.forma === f.cartao && !usados.has(r.id) && (r.descricao || r.valor));
  return { par, sobra };
}
function ConferirFatura({ faturas, rows, inicial, onSalvarFatura, onLancar, onTrocarLado, onFechar }) {
  const [qual, setQual] = useState(inicial || faturas[0]?.id);
  const f = faturas.find(x => x.id === qual) || faturas[0];
  if (!f) return null;
  const { par, sobra } = casarFatura(f, rows);
  const ok = new Set(f.ok || []);
  const somaItens = f.itens.reduce((t, x) => t + (+x.valor || 0), 0);
  const total = f.total || somaItens;
  const lancado = par.reduce((t, r) => t + (r ? +r.valor || 0 : 0), 0);
  const dif = Math.round((total - lancado) * 100) / 100;
  const faltam = f.itens.map((it, i) => ({ it, i })).filter(({ i }) => !par[i]);
  const nOk = f.itens.filter((_, i) => ok.has(i)).length;
  const faltaConf = f.itens.reduce((t, x, i) => t + (ok.has(i) ? 0 : +x.valor || 0), 0);
  const porLado = l => par.reduce((t, r) => t + (r && espacoDe(r.secao) === l ? +r.valor || 0 : 0), 0);
  const marcar = i => onSalvarFatura(f.id, { ...f, ok: ok.has(i) ? [...ok].filter(x => x !== i) : [...ok, i] });
  const iguais = it => f.itens.filter(x => Math.abs(x.valor - it.valor) < 0.005 && dataReal(x) === dataReal(it) && soLetras(x.descricao) === soLetras(it.descricao)).length;
  const nomeMes = m => MESES[+m.slice(5) - 1].toLowerCase();
  const grupoDe = it => { const d = dataReal(it).slice(0, 7) || f.mes; return d < f.mes ? d : f.mes; };
  const bateu = Math.abs(dif) < 0.01;
  const k = { fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" };
  const chipLado = (r, it) => { const l = espacoDe((r || it).secao), emp = l === "empresa";
    return <button onClick={e => { e.stopPropagation(); if (r) onTrocarLado(r.id, emp ? "pessoal" : "empresa"); }} disabled={!r}
      title={r ? "Clique para trocar Empresa ⇄ Pessoal" : ""} style={{ border:"none", borderRadius:999, padding:"2px 8px", fontFamily:FONT, fontSize:11, fontWeight:700,
        cursor: r ? "pointer" : "default", whiteSpace:"nowrap", background: emp ? "#EEE9FB" : "#FCE9F1", color: emp ? P.roxo : "#A3245F", opacity: r ? 1 : .6 }}>
      {emp ? "🏢" : "🏠"}<span className="fin-fat-txt"> {emp ? "Empresa" : "Pessoal"}</span></button>; };
  let grupoAnt = null;
  return (
    <Janela titulo="🧾 Conferir fatura" onFechar={onFechar} largura={760}>
      {faturas.length > 1 && <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:10 }}>
        {faturas.map(x => <button key={x.id} onClick={() => setQual(x.id)} style={{ ...botaoCab(x.id === f.id) }}>{x.concluida ? "✅ " : ""}{x.cartao}</button>)}</div>}
      <div style={{ display:"flex", alignItems:"baseline", gap:8, flexWrap:"wrap", marginBottom:10 }}>
        <b style={{ fontSize:15 }}>Fatura {f.cartao} · {nomeMes(f.mes)}</b>
        <span style={{ fontSize:11.5, color:P.suave }}>{f.itens.length} compras · 🏢 Empresa + 🏠 Pessoal juntos · pela data da compra, como no PDF</span></div>
      <div style={{ borderRadius:14, padding:"12px 14px", display:"flex", gap:14, flexWrap:"wrap", alignItems:"center",
        background: bateu ? "#E9F7EE" : "#FFF4E0", border:`1.5px solid ${bateu ? "#BFE3CB" : "#F2C26B"}` }}>
        <div style={{ flex:"1 1 150px" }}><div style={k}>{f.total ? "Total no PDF" : "Soma do PDF"}</div><div style={{ fontSize:18, fontWeight:900 }}>{brl(total)}</div></div>
        <div style={{ flex:"1 1 150px" }}><div style={k}>Lançado no site</div><div style={{ fontSize:18, fontWeight:900 }}>{brl(lancado)}</div>
          <div style={{ fontSize:10.5, color:P.suave }}>🏢 {brl(porLado("empresa"))} + 🏠 {brl(porLado("pessoal"))}</div></div>
        <div style={{ flex:"1 1 150px" }}><div style={k}>Diferença</div>
          <div style={{ fontSize:18, fontWeight:900, color: bateu ? P.verde : P.vermelho }}>{bateu ? "✅ bateu!" : dif > 0 ? `faltam ${brl(dif)}` : `sobram ${brl(-dif)}`}</div></div>
      </div>
      {!bateu && <div style={{ fontSize:11.5, color:"#8A5A00", marginTop:6, lineHeight:1.5 }}>
        {faltam.length > 0 && <>⚠️ {faltam.length} compra{faltam.length > 1 ? "s" : ""} do PDF não {faltam.length > 1 ? "estão lançadas" : "está lançada"} ({brl(faltam.reduce((t, x) => t + x.it.valor, 0))}) — em amarelo na lista. </>}
        {f.total > 0 && Math.abs(f.total - somaItens) >= 0.01 && <>A IA leu {brl(somaItens)} em compras e o total do PDF é {brl(f.total)}: a diferença pode ser juros, anuidade, IOF, estorno ou alguma compra que a IA não viu.</>}
      </div>}
      <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:P.suave, margin:"12px 0 4px" }}>
        <span>Conferidos: <b style={{ color:P.verde }}>{nOk} de {f.itens.length}</b></span><span>falta conferir {brl(faltaConf)}</span></div>
      <div style={{ height:7, background:P.lilasClaro, borderRadius:6, overflow:"hidden", marginBottom:10 }}>
        <div style={{ height:"100%", width:`${f.itens.length ? nOk / f.itens.length * 100 : 0}%`, background:P.verde, transition:"width .2s" }}/></div>
      <div style={{ border:`1px solid ${P.linha}`, borderRadius:12, overflow:"hidden" }}>
        {f.itens.map((it, i) => ({ it, i })).sort((a, b) => (dataReal(a.it) || f.mes + "-99").localeCompare(dataReal(b.it) || f.mes + "-99") || a.i - b.i).map(({ it, i }) => {
          const r = par[i], g = grupoDe(it), cab = g !== grupoAnt; grupoAnt = g; const feito = ok.has(i), n = iguais(it);
          return <Fragment key={i}>
            {cab && <div style={{ background:"#F7F4FD", padding:"6px 12px", fontSize:11, fontWeight:800, color:P.suave }}>
              {g < f.mes ? `Compras de ${nomeMes(g)} (entram na fatura de ${nomeMes(f.mes)})` : `Compras de ${nomeMes(g)}`}</div>}
            <div onClick={() => marcar(i)} title="Clique para marcar como conferido" style={{ display:"flex", alignItems:"center", gap:10, padding:"7px 12px", fontSize:12.5, cursor:"pointer",
              borderTop:`1px solid ${P.linha}`, background: r ? (feito ? "#FAFCFA" : P.papel) : "#FFF8E6", color: feito ? P.suave : P.tinta }}>
              <span style={{ width:18, height:18, borderRadius:5, flex:"0 0 auto", border:`1.5px solid ${feito ? P.verde : P.lilas}`, background: feito ? P.verde : "transparent",
                color:"#fff", fontSize:12, display:"flex", alignItems:"center", justifyContent:"center" }}>{feito ? "✓" : ""}</span>
              <span style={{ width:40, flex:"0 0 auto", color:P.suave }}>{dataReal(it) ? dataBR(dataReal(it)).slice(0, 5) : ""}</span>
              <span style={{ flex:1, minWidth:0, overflowWrap:"anywhere" }}>{it.descricao}
                {it.info ? <span style={{ color:P.suave, fontSize:11 }}> · {it.info}</span> : null}
                {n > 1 && <span style={{ marginLeft:6, fontSize:10.5, fontWeight:800, padding:"1px 6px", borderRadius:6, background:"#FFE3E3", color:P.vermelho }}>{n} iguais no PDF</span>}
                {!r && <span style={{ marginLeft:6, fontSize:10.5, fontWeight:800, color:"#8A5A00" }}>⚠️ não lançado</span>}</span>
              <b style={{ textAlign:"right", flex:"0 0 auto", whiteSpace:"nowrap" }}>{brl(it.valor)}</b>
              <span className="fin-fat-lado" style={{ flex:"0 0 auto", display:"flex", justifyContent:"flex-end" }}>
                {r ? chipLado(r) : <button onClick={e => { e.stopPropagation(); onLancar(it); }} style={{ border:"none", background:P.roxo, color:"#fff", borderRadius:8,
                  padding:"4px 10px", fontFamily:FONT, fontSize:11.5, fontWeight:800, cursor:"pointer" }}>+ Lançar</button>}</span>
            </div></Fragment>; })}
      </div>
      {sobra.length > 0 && <details style={{ marginTop:12, fontSize:12 }}>
        <summary style={{ cursor:"pointer", fontWeight:700, color:P.roxo2 }}>{sobra.length} lançamento{sobra.length > 1 ? "s" : ""} com {f.cartao} em {nomeMes(f.mes)} que não {sobra.length > 1 ? "estão" : "está"} nesta fatura ({brl(sobra.reduce((t, r) => t + r.valor, 0))})</summary>
        <div style={{ color:P.suave, margin:"6px 0" }}>Pode ser débito, Pix ou outra conta com a mesma forma de pagamento — ou algo lançado a mais. Confira.</div>
        {sobra.map(r => <div key={r.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"4px 0", borderTop:`1px solid ${P.linha}` }}>
          <span style={{ width:40, color:P.suave }}>{dataReal(r) ? dataBR(dataReal(r)).slice(0, 5) : ""}</span><span style={{ flex:1, minWidth:0, overflowWrap:"anywhere" }}>{r.descricao}</span><b style={{ whiteSpace:"nowrap" }}>{brl(r.valor)}</b>{chipLado(r)}
          <button onClick={() => onSalvarFatura(f.id, { ...f, itens:[...f.itens, itemFat(r)], ok:[...ok, f.itens.length] })} title="Esse gasto aparece na fatura: entra na conferência (já marcado ✓)"
            style={{ border:`1px solid ${P.roxo2}`, background:P.papel, color:P.roxo2, borderRadius:8, padding:"3px 8px", fontFamily:FONT, fontSize:11, fontWeight:800, cursor:"pointer", whiteSpace:"nowrap" }}>+ É desta fatura</button></div>)}
      </details>}
      <div style={{ display:"flex", alignItems:"center", gap:10, marginTop:14, flexWrap:"wrap" }}>
        {f.concluida && <span style={{ fontSize:12.5, color:P.verde, fontWeight:800 }}>✅ Conferência concluída</span>}
        <Btn primary style={{ marginLeft:"auto" }} onClick={() => { onSalvarFatura(f.id, { ...f, concluida:true, ok: f.itens.map((_, i) => i) }); onFechar(); }}>
          ✓ Concluir conferência</Btn>
      </div>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginTop:10, fontSize:11.5, color:P.suave }}>
        <span>Clique na linha para marcar ✓ (fica salvo). Clique em 🏢/🏠 para trocar o lado.</span>
        <button onClick={() => { if (window.confirm(`Apagar a conferência da fatura ${f.cartao}? (os lançamentos ficam)`)) { onSalvarFatura(f.id, { ...f, apagado:true }); if (faturas.length <= 1) onFechar(); } }}
          style={{ marginLeft:"auto", border:"none", background:"none", color:P.vermelho, fontFamily:FONT, fontSize:11.5, cursor:"pointer" }}>apagar conferência</button>
      </div>
    </Janela>);
}

function Janela({ titulo, children, onFechar, largura = 460 }) {
  return (
    <div onClick={onFechar} style={{ position:"fixed", inset:0, background:"rgba(42,33,64,.35)", zIndex:40, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label={titulo} style={{ background:P.papel, borderRadius:16, width:`min(${largura}px, 100%)`, maxHeight:"90vh", overflowY:"auto",
        boxShadow:"0 18px 40px rgba(59,28,126,.28)", fontFamily:FONT, padding:"16px 18px" }}>
        <div style={{ display:"flex", alignItems:"center", marginBottom:12 }}><b style={{ fontSize:15, color:P.roxo }}>{titulo}</b>
          <button onClick={onFechar} style={{ marginLeft:"auto", border:"none", background:"none", color:P.suave, fontFamily:FONT, fontSize:12, fontWeight:700, cursor:"pointer" }}>✕ fechar</button></div>
        {children}
      </div>
    </div>
  );
}
const campoSt = { width:"100%", boxSizing:"border-box", border:`1px solid ${P.lilas}`, borderRadius:9, padding:"9px 10px", fontFamily:FONT, fontSize:14, color:P.tinta, background:P.papel };
function Campo({ rotulo, children, dica }) {
  return <label style={{ display:"block", marginBottom:10 }}><span style={{ display:"block", fontSize:11, fontWeight:800, color:P.suave, marginBottom:4, letterSpacing:".04em" }}>{rotulo}</span>
    {children}{dica && <span style={{ display:"block", fontSize:10.5, color:P.suave, marginTop:3 }}>{dica}</span>}</label>;
}
function FormInvest({ inicial, onSalvar, onFechar, onApagar, merc, itens = [] }) {
  // de onde veio o dinheiro do saldo: novo (aporte do mês), de outro investimento (transferência) ou já existia
  const [origem, setOrigem] = useState(inicial.id ? "existia" : "novo");
  const [f, setF] = useState({ nome:"", instituicao:"", pct:100, qtd:"", ...inicial, liqTxt: inicial.liq ? num(inicial.liq) : "", saldoTxt: inicial.tipo === "acao" ? (inicial.custo ? num(inicial.custo) : "") : (inicial.saldo ? num(inicial.saldo) : "") });
  const set = p => setF(x => ({ ...x, ...p }));
  const a = f.ticker && merc.acoes[f.ticker];
  const precoData = a ? precoEm(a, f.dataBase || hojeStr()) : null;
  const sugestaoQtd = precoData && f.tipo === "acao" && parseValor(f.saldoTxt) ? Math.max(1, Math.round(parseValor(f.saldoTxt) / precoData)) : null;
  function salvar() {
    const valor = parseValor(f.saldoTxt);
    const x = { nome: f.nome.trim() || (f.tipo === "acao" ? f.ticker : TIPOS_INV[f.tipo].nome), instituicao: f.instituicao.trim(), tipo: f.tipo,
      dataBase: f.dataBase || hojeStr(), meta: Number(f.meta) || 0, ord: f.ord || Date.now(),
      saldoEm: !f.id || parseValor(f.saldoTxt) !== (f.tipo === "acao" ? f.custo : f.saldo) || (f.dataBase || hojeStr()) !== inicial.dataBase ? Date.now() : (f.saldoEm || 0) };
    if (f.tipo === "cdi") Object.assign(x, { pct: Number(String(f.pct).replace(",", ".")) || 100, saldo: valor, liq: parseValor(f.liqTxt) || 0 });
    if (f.tipo === "acao") Object.assign(x, { ticker: (f.ticker || "").toUpperCase().trim(), custo: valor, qtd: parseInt(f.qtd) || sugestaoQtd || 0 });
    if (f.tipo === "caixa") Object.assign(x, { saldo: valor });
    const id = f.id || uid();
    if (f.tipo !== "acao" && origem !== "existia" && valor) {
      // o saldo vira movimentação: começa zerado na véspera e o dinheiro entra no dia
      const dia = x.dataBase;
      Object.assign(x, { saldo:0, liq:0, dataBase: somaDias(dia, -1), saldoEm: Date.now() });
      onSalvar(id, x);
      if (origem === "novo") onSalvar(uid(), { kind:"mov", inv:id, tipo:"aporte", valor, data:dia, info:"saldo inicial" });
      else onSalvar(uid(), { kind:"mov", inv:origem, tipo:"transf", para:id, valor, data:dia, info:"saldo inicial" });
      return;
    }
    onSalvar(id, x);
  }
  return (
    <Janela titulo={f.id ? "Editar investimento" : "Novo investimento"} onFechar={onFechar}>
      <div style={{ display:"flex", gap:6, marginBottom:12, flexWrap:"wrap" }}>
        {Object.entries(TIPOS_INV).map(([k, t]) => <button key={k} onClick={() => set({ tipo:k })} style={{ border:"none", borderRadius:999, padding:"6px 12px", fontFamily:FONT, fontSize:12,
          fontWeight:700, cursor:"pointer", background: f.tipo === k ? t.cor : P.lilasClaro, color: f.tipo === k ? "#fff" : P.suave }}>{t.nome}</button>)}
      </div>
      {f.tipo === "acao" && <Campo rotulo="CÓDIGO DA AÇÃO OU FII" dica="Como aparece na corretora, ex.: PETR4, BBAS3 ou um fundo imobiliário como MXRF11">
        <input value={f.ticker || ""} onChange={e => set({ ticker:e.target.value.toUpperCase().replace(/\s/g, "") })} placeholder="PETR4" style={campoSt}/></Campo>}
      <Campo rotulo="NOME"><input value={f.nome} onChange={e => set({ nome:e.target.value })} placeholder={f.tipo === "acao" ? "Petrobras" : f.tipo === "cdi" ? "Caixinha 120%" : "Saldo XP"} style={campoSt}/></Campo>
      <Campo rotulo="BANCO / CORRETORA"><input value={f.instituicao} onChange={e => set({ instituicao:e.target.value })} placeholder="Nubank, Mercado Pago, XP…" style={campoSt}/></Campo>
      {f.tipo === "cdi" && <Campo rotulo="RENDE QUANTOS % DO CDI?"><input value={f.pct} inputMode="decimal" onChange={e => set({ pct:e.target.value })} style={campoSt}/></Campo>}
      <Campo rotulo={f.tipo === "acao" ? "QUANTO VOCÊ PAGOU NO TOTAL (R$)" : f.tipo === "cdi" ? "SALDO BRUTO DE HOJE (R$)" : "SALDO DE HOJE (R$)"} dica={f.tipo === "cdi" ? "O valor em destaque no app do banco. A partir daqui o site calcula o rendimento." : null}>
        <input value={f.saldoTxt} inputMode="decimal" onChange={e => set({ saldoTxt:e.target.value })} placeholder="0,00" style={campoSt}/></Campo>
      {f.tipo === "cdi" && <Campo rotulo="SALDO LÍQUIDO DE HOJE (OPCIONAL, R$)" dica="Quanto sobraria se tirasse hoje (já sem imposto). Costuma aparecer no app como “valor líquido” ou “se resgatar hoje”.">
        <input value={f.liqTxt} inputMode="decimal" onChange={e => set({ liqTxt:e.target.value })} placeholder="0,00" style={campoSt}/></Campo>}
      {f.tipo === "acao" && <Campo rotulo="QUANTAS COTAS" dica={sugestaoQtd ? `Pela cotação de ${dataBR(f.dataBase || hojeStr())} (${brl(precoData)}), dá cerca de ${sugestaoQtd} cota${sugestaoQtd > 1 ? "s" : ""}.` : null}>
        <input value={f.qtd} inputMode="numeric" onChange={e => set({ qtd:e.target.value.replace(/\D/g, "") })} placeholder={sugestaoQtd ? String(sugestaoQtd) : "10"} style={campoSt}/></Campo>}
      <Campo rotulo={f.tipo === "acao" ? "DATA DA COMPRA" : "DESDE (DATA DO SALDO)"}><input type="date" value={f.dataBase || ""} onChange={e => set({ dataBase:e.target.value })} style={campoSt}/></Campo>
      {f.tipo !== "acao" && <Campo rotulo="DE ONDE VEIO ESSE DINHEIRO?" dica={origem === "novo" ? "Conta como aporte (entra no “Você colocou” do mês)." : origem === "existia" ? "Não conta como aporte nem transferência." : "Vira transferência: sai de lá e entra aqui, o total investido não muda."}>
        <select value={origem} onChange={e => setOrigem(e.target.value)} style={campoSt}>
          <option value="novo">Dinheiro novo (aporte)</option>
          {itens.filter(i => i.id !== f.id && i.tipo !== "acao").map(i => <option key={i.id} value={i.id}>Saiu de: {i.nome} {i.instituicao ? `· ${i.instituicao}` : ""}</option>)}
          <option value="existia">{f.id ? "Deixar como está (o saldo já existia)" : "Já existia, só estou cadastrando"}</option>
        </select></Campo>}
      <Campo rotulo="META (OPCIONAL, R$)"><input value={f.meta ? num(f.meta) : ""} inputMode="decimal" onChange={e => set({ meta: parseValor(e.target.value) })} placeholder="Ex.: 30.000,00" style={campoSt}/></Campo>
      <div style={{ display:"flex", gap:8, marginTop:6 }}>
        {onApagar && <Btn onClick={() => window.confirm("Tirar este investimento?") && onApagar()} style={{ color:P.vermelho, borderColor:"#F5C6C6" }}>Tirar</Btn>}
        <Btn primary onClick={salvar} style={{ marginLeft:"auto" }} disabled={!parseValor(f.saldoTxt) || (f.tipo === "acao" && !f.ticker)}>Salvar</Btn>
      </div>
    </Janela>
  );
}
const NOVA_ACAO = "__nova_acao__";
function FormMov({ inicial, itens, onSalvar, onFechar, plano, merc }) {
  const [f, setF] = useState({ valorTxt:"", qtd:"", qtdDe:"", info:"", ticker:"", nomeAcao:"", ...inicial,
    qtd: inicial.qtd ? String(inicial.qtd) : "", qtdDe: inicial.qtdDe ? String(inicial.qtdDe) : "" });
  const set = p => setF(x => ({ ...x, ...p }));
  const it = itens.find(i => i.id === f.inv), dest = itens.find(i => i.id === f.para);
  const acao = it?.tipo === "acao";
  const transf = f.tipo === "transf", novaAcao = transf && f.para === NOVA_ACAO;
  const paraAcao = transf && (novaAcao || dest?.tipo === "acao");
  // compra de ação: de onde saiu o dinheiro? (saldo parado/caixinha → vira transferência e desconta de lá)
  const origens = itens.filter(i => i.tipo !== "acao" && i.id !== f.inv);
  const origemPadrao = () => { const cx = origens.filter(i => i.tipo === "caixa");
    return (cx.find(i => it?.instituicao && semAcento(i.instituicao) === semAcento(it.instituicao)) || cx[0])?.id || ""; };
  const [origem, setOrigem] = useState(() => inicial.origem === "auto" || (!inicial.id && inicial.origem === undefined) ? null : inicial.origem || "");
  const origemAtual = origem === null ? origemPadrao() : origem;
  const compraDeSaldo = !plano && acao && f.tipo === "aporte" && !!origemAtual;
  function salvar() {
    let para = transf ? f.para : "";
    if (novaAcao) {   // cria a ação nova (vazia) e o dinheiro entra nela pela transferência
      para = uid();
      const t = f.ticker.toUpperCase().replace(/\s/g, "");
      onSalvar(para, { nome: f.nomeAcao.trim() || t, instituicao: it?.instituicao || "", tipo:"acao", ticker:t, custo:0, qtd:0,
        dataBase: somaDias(f.data || hojeStr(), -1), ord: Date.now() });
    }
    if (compraDeSaldo) {   // o dinheiro sai do saldo escolhido e vira as cotas
      onSalvar(f.id || uid(), { kind: f.kind || "mov", inv:origemAtual, tipo:"transf", valor:parseValor(f.valorTxt),
        qtd: parseInt(f.qtd) || 0, qtdDe:0, para:f.inv, data:f.data || hojeStr(), info:(f.info || "").trim().slice(0, 120) });
      return;
    }
    onSalvar(f.id || uid(), { kind: plano ? "plano" : (f.kind || "mov"), inv:f.inv, tipo:f.tipo, valor:parseValor(f.valorTxt),
      qtd: transf ? (paraAcao ? parseInt(f.qtd) || 0 : 0) : (acao ? parseInt(f.qtd) || 0 : 0),
      qtdDe: transf && acao ? parseInt(f.qtdDe) || 0 : 0, para, data:f.data || hojeStr(), info:(f.info || "").trim().slice(0, 120) });
  }
  return (
    <Janela titulo={plano ? "Planejar aporte, resgate ou transferência" : f.editar ? "Editar movimentação" : f.id && f.tipo === "aporte" ? "De onde saiu o dinheiro da compra?" : f.id ? "Transformar em transferência" : "Aporte, resgate ou transferência"} onFechar={onFechar}>
      <div style={{ display:"flex", gap:6, marginBottom:12 }}>
        {[["aporte", acao ? "Compra" : "Aporte (colocou)", "#1F5FBF"], ["resgate", acao ? "Venda" : "Resgate (tirou)", P.vermelho], ["transf", "↔ Mudou de lugar / comprou ações ou FIIs", "#5B2BA6"]].map(([k, t, cor]) => (
          <button key={k} onClick={() => set({ tipo:k })} style={{ flex:1, border:"none", borderRadius:9, padding:"8px 4px", fontFamily:FONT, fontSize:12, fontWeight:700, cursor:"pointer",
            background: f.tipo === k ? cor : P.lilasClaro, color: f.tipo === k ? "#fff" : P.suave }}>{t}</button>))}
      </div>
      <Campo rotulo={f.tipo === "transf" ? "SAIU DE" : "INVESTIMENTO"}><select value={f.inv} onChange={e => set({ inv:e.target.value })} style={campoSt}>
        {itens.map(i => <option key={i.id} value={i.id}>{i.nome || i.ticker} {i.instituicao ? `· ${i.instituicao}` : ""}</option>)}</select></Campo>
      {transf && acao && <Campo rotulo="QUANTAS COTAS VENDEU"><input value={f.qtdDe} inputMode="numeric" onChange={e => set({ qtdDe:e.target.value.replace(/\D/g, "") })} style={campoSt}/></Campo>}
      {transf && <Campo rotulo="FOI PARA" dica={paraAcao ? "O dinheiro sai daqui e vira as cotas da ação. O total investido não muda na hora da compra." : "O total investido não muda: o dinheiro só trocou de lugar."}>
        <select value={f.para || ""} onChange={e => set({ para:e.target.value })} style={campoSt}>
          <option value="" disabled>Escolha…</option>
          {itens.filter(i => i.id !== f.inv).map(i => <option key={i.id} value={i.id}>{i.tipo === "acao" ? "📈 " : ""}{i.nome || i.ticker} {i.instituicao ? `· ${i.instituicao}` : ""}</option>)}
          <option value={NOVA_ACAO}>＋ Comprei uma ação ou FII novo…</option></select></Campo>}
      {novaAcao && <>
        <Campo rotulo="CÓDIGO DA AÇÃO OU FII" dica="Como aparece na corretora, ex.: ITUB4, VALE3, MXRF11"><input value={f.ticker} onChange={e => set({ ticker:e.target.value.toUpperCase() })} placeholder="ITUB4" style={campoSt}/></Campo>
        <Campo rotulo="NOME (OPCIONAL)"><input value={f.nomeAcao} onChange={e => set({ nomeAcao:e.target.value })} placeholder="Itaú" style={campoSt}/></Campo>
      </>}
      <Campo rotulo={paraAcao || acao ? "VALOR TOTAL (R$)" : "VALOR (R$)"}><input value={f.valorTxt} inputMode="decimal" onChange={e => set({ valorTxt:e.target.value })} placeholder="0,00" style={campoSt}/></Campo>
      {paraAcao && <Campo rotulo="QUANTAS COTAS COMPROU"><input value={f.qtd} inputMode="numeric" onChange={e => set({ qtd:e.target.value.replace(/\D/g, "") })} style={campoSt}/></Campo>}
      {acao && f.tipo === "aporte" && !plano && <Campo rotulo="DE ONDE SAIU O DINHEIRO?" dica={compraDeSaldo
          ? "O valor é descontado desse saldo na hora e vira as cotas. O total investido não muda." : "Dinheiro que veio de fora: o total investido aumenta."}>
        <select value={origemAtual} onChange={e => setOrigem(e.target.value)} style={campoSt}>
          {origens.map(i => <option key={i.id} value={i.id}>{i.tipo === "caixa" ? "💵 " : ""}{i.nome || i.ticker} {i.instituicao ? `· ${i.instituicao}` : ""}</option>)}
          <option value="">Dinheiro novo (de fora dos investimentos)</option></select></Campo>}
      {acao && !transf && <Campo rotulo="QUANTAS COTAS"><input value={f.qtd} inputMode="numeric" onChange={e => set({ qtd:e.target.value.replace(/\D/g, "") })} style={campoSt}/></Campo>}
      {(() => {   // confere o preço por cota: VALOR é o total pago, não o preço de uma cota
        const q = parseInt(paraAcao ? f.qtd : acao ? (transf ? f.qtdDe : f.qtd) : 0) || 0, val = parseValor(f.valorTxt);
        if (!q || !val) return null;
        const tk = paraAcao ? (novaAcao ? f.ticker.trim() : dest?.ticker) : it?.ticker, cot = tk && merc?.acoes?.[tk]?.preco;
        const pc = val / q, parecePorCota = q > 1 && cot && pc < cot * .5 && Math.abs(val - cot) <= cot * .5;
        return parecePorCota ? (
          <div style={{ background:"#FFF4E0", border:"1px solid #F2D49B", borderRadius:9, padding:"8px 10px", fontSize:12, color:"#7A5A00", marginBottom:10 }}>
            ⚠️ Assim dá <b>{brl(pc)} por cota</b>, mas a cotação de {tk} hoje é {brl(cot)}. Parece que você digitou o preço de <b>uma</b> cota.
            O campo VALOR é o <b>total</b> pago: {q} cotas × {brl(val)} = <b>{brl(val * q)}</b>.
            <div style={{ marginTop:6 }}><button onClick={() => set({ valorTxt: num(Math.round(val * q * 100) / 100) })} style={{ ...mini, background:"#fff" }}>Usar {brl(val * q)} como total</button></div>
          </div>
        ) : <div style={{ fontSize:11.5, color:P.suave, margin:"-4px 0 10px" }}>= <b style={{ color:P.tinta }}>{brl(pc)} por cota</b>{cot ? ` · cotação hoje ${brl(cot)}` : ""}</div>;
      })()}
      <Campo rotulo="DATA"><input type="date" value={f.data} onChange={e => set({ data:e.target.value })} style={campoSt}/></Campo>
      <Campo rotulo="INFO (OPCIONAL)" dica="Fica anotado na movimentação, para você lembrar depois."><input value={f.info || ""} maxLength={120} onChange={e => set({ info:e.target.value })}
        placeholder={f.tipo === "resgate" ? "Ex.: reforma do estúdio, emergência, viagem…" : "Ex.: sobra do mês, 13º, venda de ensaio…"} style={campoSt}/></Campo>
      <div style={{ display:"flex" }}><Btn primary style={{ marginLeft:"auto" }} onClick={salvar}
        disabled={!parseValor(f.valorTxt) || !f.inv || (transf && (!f.para || f.para === f.inv)) || (novaAcao && !/^[A-Z]{4}\d{1,2}$/.test(f.ticker.trim())) || (paraAcao && !parseInt(f.qtd))}>Salvar</Btn></div>
    </Janela>
  );
}



// ── 💾 Backup completo (Empresa, Pessoal, Investimentos, Clientes e cores), com senha opcional ──
const ULT_BACKUP = "aigo-fin-ultimo-backup";
const b64 = u8 => { let t = ""; for (let i = 0; i < u8.length; i += 0x8000) t += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(t); };
const deB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function chaveDaSenha(senha, salt) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name:"PBKDF2", salt, iterations:250000, hash:"SHA-256" }, base, { name:"AES-GCM", length:256 }, false, ["encrypt", "decrypt"]);
}
async function cifrar(texto, senha) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name:"AES-GCM", iv }, await chaveDaSenha(senha, salt), new TextEncoder().encode(texto));
  return { salt: b64(salt), iv: b64(iv), dados: b64(new Uint8Array(c)) };
}
async function decifrar(o, senha) {
  try { const t = await crypto.subtle.decrypt({ name:"AES-GCM", iv: deB64(o.iv) }, await chaveDaSenha(senha, deB64(o.salt)), deB64(o.dados)); return new TextDecoder().decode(t); }
  catch { throw new Error("Senha errada."); }
}
const diasSemBackup = () => { try { const t = +localStorage.getItem(ULT_BACKUP); return t ? Math.floor((Date.now() - t) / 864e5) : null; } catch { return null; } };
const toque = () => { try { return matchMedia("(pointer:coarse)").matches; } catch { return false; } };

// backup anual: lembra só em dezembro (e até 15/jan), se ainda não fez nas últimas semanas
const backupDevido = () => { const d = diasSemBackup(), hj = new Date(), mes = hj.getMonth(); return (mes === 11 || (mes === 0 && hj.getDate() <= 15)) && !(d !== null && d < 45); };
function LembreteBackup({ onFazer }) {
  const hj = new Date(), mes = hj.getMonth();
  if (!backupDevido()) return null;
  const anoB = mes === 11 ? hj.getFullYear() : hj.getFullYear() - 1;
  return (
    <div style={{ background:"#FFF7E0", border:"1px solid #F2DC9B", color:"#7A5A00", borderRadius:12, padding:"9px 14px", fontSize:12.5, marginBottom:12,
      display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
      <span style={{ flex:1 }}>💾 Hora do backup anual de {anoB}! Guarde uma cópia no Google Drive (ex.: "Backup {anoB}") para ter tudo para sempre.</span>
      <Btn onClick={onFazer} style={{ padding:"5px 12px", fontSize:11.5 }}>Fazer backup agora</Btn>
    </div>
  );
}

function JanelaBackup({ modo, dados, arquivo, onRestaurar, onFechar }) {
  const [senha, setSenha] = useState(""), [senha2, setSenha2] = useState("");
  const [usarSenha, setUsarSenha] = useState(true);
  const [feito, setFeito] = useState(false), [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false);
  const nome = `backup-financeiro-${hojeISO()}.json`;
  const conta = { lanc: dados.rows.length, inv: Object.values(dados.invest).filter(x => !x.apagado).length,
    cli: Object.entries(dados.clientes).filter(([k, c]) => !k.startsWith("_") && !c.apagado).length };
  async function montar() {
    const corpo = { rows: dados.rows, invest: dados.invest, clientes: dados.clientes, cores: dados.cores };
    const cab = { app:"aigo-financeiro", versao:2, criado:new Date().toISOString(), resumo:conta };
    return JSON.stringify(usarSenha ? { ...cab, cifrado:true, ...(await cifrar(JSON.stringify(corpo), senha)) } : { ...cab, ...corpo }, null, usarSenha ? 0 : 1);
  }
  async function salvar(compartilhar) {
    setErro(""); setOcupado(true);
    try {
      const txt = await montar();
      if (compartilhar) {
        const f = new File([txt], nome, { type:"application/json" });
        try { await navigator.share({ files:[f], title:"Backup ai.go Financeiro" }); }
        catch (e) { if (e?.name === "AbortError") { setOcupado(false); return; } downloadFile(nome, txt, "application/json"); }
      } else downloadFile(nome, txt, "application/json");
      try { localStorage.setItem(ULT_BACKUP, String(Date.now())); } catch {}
      setFeito(true);
    } catch (e) { setErro(e.message || String(e)); }
    setOcupado(false);
  }
  async function restaurar() {
    setErro(""); setOcupado(true);
    try { onRestaurar(JSON.parse(await decifrar(arquivo, senha)), arquivo); } catch (e) { setErro(e.message); }
    setOcupado(false);
  }
  const podeCompartilhar = toque() && typeof navigator.canShare === "function" && navigator.canShare({ files:[new File(["{}"], "x.json", { type:"application/json" })] });
  const senhaOk = !usarSenha || (senha.length >= 4 && senha === senha2);
  if (modo === "restaurar") return (
    <Janela titulo="🔒 Backup com senha" onFechar={onFechar}>
      <p style={{ fontSize:12.5, color:P.suave, marginTop:0 }}>Backup de {arquivo.criado ? new Date(arquivo.criado).toLocaleDateString("pt-BR") : "?"}. Digite a senha que você escolheu quando fez o backup.</p>
      <Campo rotulo="SENHA DO BACKUP"><input type="password" autoFocus value={senha} onChange={e => setSenha(e.target.value)} onKeyDown={e => e.key === "Enter" && senha && restaurar()} style={campoSt}/></Campo>
      {erro && <div style={{ color:P.vermelho, fontSize:12, marginBottom:8 }}>⚠️ {erro}</div>}
      <div style={{ display:"flex" }}><Btn primary style={{ marginLeft:"auto" }} disabled={!senha || ocupado} onClick={restaurar}>{ocupado ? "Abrindo…" : "Restaurar"}</Btn></div>
    </Janela>
  );
  return (
    <Janela titulo="💾 Backup completo" onFechar={onFechar}>
      {feito ? <>
        <p style={{ fontSize:13, marginTop:0 }}>✅ Backup pronto: <b>{nome}</b></p>
        <p style={{ fontSize:12.5, color:P.suave }}>Agora guarde no Google Drive, de preferência numa pasta chamada <b>Backup Financeiro</b>.
          {podeCompartilhar ? " Se você escolheu o Drive na tela de compartilhar, já está lá." : " Abra o Drive, entre na pasta e arraste o arquivo que acabou de baixar (fica em Downloads)."}</p>
        {usarSenha && <p style={{ fontSize:12, color:"#7A5A00", background:"#FFF7E0", borderRadius:8, padding:"7px 10px" }}>🔒 Anote a senha num lugar seguro. Sem ela não dá para abrir este backup — nem eu consigo recuperar.</p>}
        <div style={{ display:"flex", gap:8 }}>
          <a href="https://drive.google.com/drive/my-drive" target="_blank" rel="noreferrer" style={{ textDecoration:"none" }}><Btn>Abrir Google Drive ↗</Btn></a>
          <Btn primary style={{ marginLeft:"auto" }} onClick={onFechar}>Pronto</Btn>
        </div>
      </> : <>
        <p style={{ fontSize:12.5, color:P.suave, marginTop:0 }}>Um arquivo só com tudo: {conta.lanc} lançamentos (🏢 Empresa e 🏠 Pessoal), {conta.inv} ite{conta.inv === 1 ? "m" : "ns"} de 💰 Investimentos (e as movimentações), {conta.cli} cliente{conta.cli === 1 ? "" : "s"} e as suas cores.</p>
        <label style={{ display:"flex", gap:8, alignItems:"center", fontSize:13, fontWeight:700, marginBottom:10, cursor:"pointer" }}>
          <input type="checkbox" checked={usarSenha} onChange={e => setUsarSenha(e.target.checked)}/> 🔒 Proteger com senha</label>
        {usarSenha && <>
          <Campo rotulo="SENHA DO BACKUP" dica="Pelo menos 4 caracteres. Pode ser diferente da senha do site."><input type="password" value={senha} onChange={e => setSenha(e.target.value)} style={campoSt}/></Campo>
          <Campo rotulo="REPITA A SENHA"><input type="password" value={senha2} onChange={e => setSenha2(e.target.value)} style={campoSt}/></Campo>
          {senha2 && senha !== senha2 && <div style={{ color:P.vermelho, fontSize:12, marginBottom:8 }}>As senhas não estão iguais.</div>}
        </>}
        {erro && <div style={{ color:P.vermelho, fontSize:12, marginBottom:8 }}>⚠️ {erro}</div>}
        <div style={{ display:"flex", gap:8, justifyContent:"flex-end", flexWrap:"wrap" }}>
          {podeCompartilhar && <Btn primary disabled={!senhaOk || ocupado} onClick={() => salvar(true)}>📤 Salvar no Drive / Arquivos</Btn>}
          <Btn primary={!podeCompartilhar} disabled={!senhaOk || ocupado} onClick={() => salvar(false)}>{ocupado ? "Preparando…" : "⬇ Baixar backup"}</Btn>
        </div>
      </>}
    </Janela>
  );
}

// ── Clientes (aba Geral da Empresa): quem paga e quanto, como na sua planilha ──
// clientes da cidade de Barbosa (o resto é de Maringá)
const BARBOSA = ["aline", "americana", "pengenharia", "copperpharma", "cooperpharma", "cooperfarma", "copperfarma", "coperfarma", "coperpharma", "petshop"];
const deBarbosa = c => { const n = semAcento(c.nome || "").toLowerCase().replace(/[^a-z0-9]/g, ""); return BARBOSA.some(k => n.includes(k)); };
function Clientes({ clientes, rows, ano, onSalvar, onApagar, onMeta, setMsg, onSalvarAgora }) {
  const [salvando, setSalvando] = useState(false), [salvoTxt, setSalvoTxt] = useState("");
  async function salvarTudo() {
    if (!onSalvarAgora || salvando) return;
    setSalvando(true);
    const r = await onSalvarAgora();
    setSalvando(false);
    const h = new Date(), hora = `${pad(h.getHours())}:${pad(h.getMinutes())}`;
    setSalvoTxt(r === "erro" ? "⚠️ não salvou na nuvem" : `✓ salvo às ${hora}`);
    setMsg(r === "ok" ? `✅ Tudo salvo na nuvem às ${hora}. Pode fechar ou abrir no outro aparelho.`
      : r === "sem" ? `✅ Salvo neste aparelho às ${hora} (a nuvem não está ligada).`
      : "⚠️ Não consegui salvar na nuvem agora (sem internet?). Está guardado neste aparelho e o site tenta de novo sozinho.");
  }
  const todos = Object.entries(clientes).filter(([id, c]) => !id.startsWith("_") && !c.apagado).map(([id, c]) => ({ id, ...c }))
    .sort((a, b) => (a.ord || 0) - (b.ord || 0));
  // 🧹 repetidos: mesmo nome mais de uma vez na lista (fica o primeiro)
  const repetidos = useMemo(() => { const vistos = new Set();
    return todos.filter(c => { const k = semAcento(c.nome); if (!k) return false; if (vistos.has(k)) return true; vistos.add(k); return false; }); }, [clientes]);
  // ✂ escolher quem fica: marca os clientes e tira o resto de uma vez
  const [escolha, setEscolha] = useState(null);   // Set de ids marcados, ou null
  // contrato encerrado (fim = mês em que saiu): some dos cartões e dos totais, mas fica no histórico do Balanço ai.go
  const lista = todos.filter(c => !c.fim), encerrados = todos.filter(c => c.fim);
  const meta = clientes._meta?.valor || 0;
  const total = lista.reduce((t, c) => t + (c.valor || 0), 0);
  const pct = meta ? Math.min(100, total / meta * 100) : 0;
  const [editMeta, setEditMeta] = useState(false);
  const [vista, setVista] = useState(() => { try { return localStorage.getItem("aigo-fin-clientes-vista") || "cartoes"; } catch { return "cartoes"; } });
  useEffect(() => { try { localStorage.setItem("aigo-fin-clientes-vista", vista); } catch {} }, [vista]);
  const porValor = [...lista].filter(c => c.valor > 0).sort((a, b) => b.valor - a.valor);
  const corDe = id => PALETA[[2, 13, 4, 11, 0, 7, 14, 9, 3, 12, 5, 10, 1, 15, 6, 8][Math.max(0, porValor.findIndex(c => c.id === id)) % 16]];
  function novo() { onSalvar(uid(), { nome:"", servico:"Social Media", valor:0, inicio:"", info:"", ord:Date.now() }); }
  async function copiar() {
    const linhas = lista.map(c => [c.nome, c.servico, num(c.valor), c.inicio ? c.inicio.split("-").reverse().join("/") : "", c.info].join("\t")).join("\n");
    try { await navigator.clipboard.writeText(linhas); setMsg(`📋 ${lista.length} clientes copiados (Cliente, Serviço, Valor, Início do contrato, Info). Cole na célula "Cliente" da primeira linha da sua planilha.`); }
    catch { setMsg("⚠️ Não consegui copiar. Tente de novo."); }
  }
  const th = { background:P.thBg, fontSize:10.5, fontWeight:700, padding:"5px 6px", textAlign:"left", whiteSpace:"nowrap", borderRight:`1px solid ${P.papel}` };
  const td = { borderBottom:`1px solid ${P.linha}`, borderRight:`1px solid ${P.linha}`, padding:0 };
  return (
    <div style={caixaBloco}>
      <Cabeca titulo="👥 Clientes" sub={`${lista.length} cliente${lista.length !== 1 ? "s" : ""} · ${brl(total)} por mês`}>
        {[["cartoes", "▦ Cartões"], ["tabela", "☰ Editar"]].map(([k, t]) => (
          <button key={k} onClick={() => setVista(k)} aria-pressed={vista === k} style={{ background: vista === k ? P.roxo2 : "transparent",
            color: vista === k ? "#fff" : P.roxo2, border:`1px solid ${vista === k ? P.roxo2 : P.linha}`, borderRadius:8, padding:"4px 10px", fontFamily:FONT,
            fontSize:11, fontWeight:700, cursor:"pointer" }}>{t}</button>
        ))}
        <HeadBtn onClick={() => { setVista("cartoes"); setEscolha(escolha ? null : new Set()); }} disabled={!lista.length}>✂ Escolher quem fica</HeadBtn>
        <HeadBtn onClick={copiar} disabled={!lista.length}>Copiar</HeadBtn>
      </Cabeca>
      {repetidos.length > 0 && !escolha && <div style={{ margin:"12px 14px 0", background:"#FFF7E6", border:"1px solid #F2D49B", borderRadius:12, padding:"10px 14px", fontSize:12.5,
        display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
        <span>🧹 <b>{repetidos.length} cliente{repetidos.length > 1 ? "s" : ""} repetido{repetidos.length > 1 ? "s" : ""}</b> (mesmo nome duas vezes): {[...new Set(repetidos.map(c => c.nome))].join(" · ")}</span>
        <Btn primary style={{ marginLeft:"auto" }} onClick={() => { onApagar(repetidos.map(c => c.id)); setMsg(`🧹 ${repetidos.length} repetido${repetidos.length > 1 ? "s" : ""} tirado${repetidos.length > 1 ? "s" : ""}. Ficou um de cada.`); }}>Tirar repetidos</Btn>
      </div>}
      {escolha && <div style={{ margin:"12px 14px 0", background:P.lilasClaro, border:`1px solid ${P.lilas}`, borderRadius:12, padding:"10px 14px", fontSize:12.5,
        display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
        <span>✂ <b>Clique nos clientes que ficam.</b> {escolha.size} marcado{escolha.size !== 1 ? "s" : ""} · {lista.length - escolha.size} vão sair da lista.</span>
        <span style={{ marginLeft:"auto", display:"flex", gap:6 }}>
          <Btn primary disabled={!escolha.size} onClick={() => { const sai = lista.filter(c => !escolha.has(c.id)).map(c => c.id);
            if (sai.length) onApagar(sai); setEscolha(null); setMsg(`✅ Ficaram ${escolha.size} clientes. ${sai.length} saíram da lista (dá para desfazer).`); }}>Manter só os marcados</Btn>
          <Btn onClick={() => setEscolha(null)}>Cancelar</Btn></span>
      </div>}
      {vista === "cartoes" ? <CartoesClientes lista={lista} porValor={porValor} total={total} meta={meta} corDe={corDe} escolha={escolha}
        onEscolher={c => setEscolha(e => { const n = new Set(e); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; })}
        onPago={(c, sim) => onSalvar(c.id, { ...c, pago: sim ? mesHoje() : "" })}
        onMeta={() => { setVista("tabela"); setEditMeta(true); }} onEditar={() => setVista("tabela")} onNovo={() => { novo(); setVista("tabela"); }}/> : <>
      <div style={{ padding:"12px 14px", display:"flex", alignItems:"center", gap:12, flexWrap:"wrap", borderBottom:`1px solid ${P.linha}` }}>
        <div style={{ fontSize:12, fontWeight:700, color:P.roxo, whiteSpace:"nowrap" }}>
          {editMeta ? <span>Meta: <input autoFocus defaultValue={meta ? num(meta) : ""} inputMode="decimal" placeholder="50.000,00"
              onBlur={e => { onMeta(parseValor(e.target.value)); setEditMeta(false); }} onKeyDown={e => { if (e.key === "Enter") e.target.blur(); }}
              style={{ width:110, fontFamily:FONT, fontSize:12, fontWeight:700, border:`1px solid ${P.lilas}`, borderRadius:6, padding:"3px 6px" }}/></span>
          : <button onClick={() => setEditMeta(true)} title="Mudar a meta" style={{ border:"none", background:"none", padding:0, fontFamily:FONT,
              fontSize:12, fontWeight:800, color:P.roxo, cursor:"pointer" }}>🎯 Meta {meta ? brl(meta) : "— definir"} ✎</button>}
        </div>
        {meta > 0 && <>
          <div style={{ flex:1, minWidth:140, height:10, background:P.lilasClaro, borderRadius:999, overflow:"hidden" }}>
            <div style={{ width:`${pct}%`, height:"100%", background:"linear-gradient(90deg,#7B4FD6,#3B1C7E)", borderRadius:999 }}/>
          </div>
          <span style={{ fontSize:12, fontWeight:800, whiteSpace:"nowrap" }}>{brl(total)} <span style={{ color:P.suave, fontWeight:600 }}>({pct.toFixed(0)}%)</span></span>
        </>}
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ borderCollapse:"collapse", width:"100%", minWidth:860, fontFamily:FONT }}>
          <thead><tr>
            <th style={{ ...th, width:"26%" }}>Cliente</th><th style={{ ...th, width:130 }}>Serviço</th><th style={{ ...th, textAlign:"right", width:110 }}>Valor</th>
            <th style={{ ...th, width:130 }}>Início do contrato</th><th style={{ ...th, width:150 }}>Saiu em</th><th style={th}>Info</th><th style={{ ...th, width:26, borderRight:"none" }}/>
          </tr></thead>
          <tbody>
            {[...lista, ...encerrados].map(c => {
              const set = patch => onSalvar(c.id, { ...c, ...patch });
              return (
                <tr key={c.id} className="fin-row" style={c.fim ? { opacity:.6 } : undefined}>
                  <td style={td}><TextCell value={c.nome} onChange={v => set({ nome:v })} bold placeholder="Nome do cliente"/></td>
                  <td style={td}><ChipSelect field="servico" value={c.servico} onChange={v => set({ servico:v })}/></td>
                  <td style={td}><MoneyCell value={c.valor} onChange={v => set({ valor:v })}/></td>
                  <td style={td}><DataCell value={c.inicio || ""} onChange={v => set({ inicio:v })}/></td>
                  <td style={{ ...td, ...(c.fim ? { background:"#FDECEA" } : {}) }}>{c.fim
                    ? <span style={{ display:"flex", alignItems:"center", gap:4, padding:"0 6px" }}>
                        <DataCell dia={false} value={c.fim} onChange={v => { if (v) set({ fim:v }); }} style={{ width:90, color:P.vermelho, fontWeight:700 }}/>
                        <button onClick={() => set({ fim:"" })} title="Voltou a ser cliente" style={{ border:"none", background:"none", color:P.roxo2, cursor:"pointer", fontFamily:FONT, fontSize:11, fontWeight:800, whiteSpace:"nowrap" }}>↺ reativar</button></span>
                    : <button onClick={() => { const m = window.prompt(`Em que mês ${c.nome || "o cliente"} saiu? (mês/ano)`, `${mesHoje().slice(5)}/${mesHoje().slice(0, 4)}`);
                        const x = (m || "").match(/^\s*(\d{1,2})\s*\/\s*(\d{4})\s*$/); if (m != null && !x) { setMsg("⚠️ Escreva o mês assim: 12/2026"); return; }
                        if (x) { set({ fim:`${x[2]}-${pad(+x[1])}` }); setMsg(`✅ Contrato de ${c.nome} encerrado em ${MESES[+x[1] - 1].toLowerCase()}/${x[2]}. Saiu dos cartões e fica no Balanço ai.go.`); } }}
                        style={{ border:`1px solid #F3C3BB`, background:"#fff", color:P.vermelho, borderRadius:7, margin:"3px 6px", padding:"3px 8px", fontFamily:FONT, fontSize:11, fontWeight:800, cursor:"pointer", whiteSpace:"nowrap" }}>Encerrar contrato</button>}</td>
                  <td style={td}><TextCell value={c.info} onChange={v => set({ info:v })}/></td>
                  <td style={{ ...td, borderRight:"none", textAlign:"center" }}>
                    <button className="fin-del" onClick={() => { if (!c.nome || window.confirm(`Tirar "${c.nome}" da lista de clientes?`)) onApagar(c.id); }}
                      title="Tirar da lista" style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer", padding:"4px 6px" }}>✕</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={{ display:"flex", alignItems:"center", background:P.lilasClaro }}>
        <button onClick={novo} style={{ flex:1, textAlign:"left", border:"none", background:"transparent", color:P.roxo, fontFamily:FONT,
          fontSize:12, fontWeight:700, padding:"8px 14px", cursor:"pointer" }}>+ Adicionar cliente</button>
        {salvoTxt && <span style={{ fontSize:12, fontWeight:800, color: salvoTxt.startsWith("✓") ? P.verde : P.vermelho }}>{salvoTxt}</span>}
        {onSalvarAgora && <div style={{ padding:"5px 10px" }}><Btn primary onClick={salvarTudo} disabled={salvando}>{salvando ? "Salvando…" : "💾 Salvar"}</Btn></div>}
      </div>
      </>}
      {vista === "tabela" && <div style={{ display:"flex", borderTop:`1px solid ${P.linha}` }}>
        {[["Clientes", String(lista.length)], ["Total por mês", brl(total)], ["Ticket médio", lista.length ? brl(total / lista.length) : "—"]].map(([l, v], i) => (
          <div key={l} style={{ flex:1, padding:"9px 14px", borderLeft: i ? `1px solid ${P.linha}` : "none" }}>
            <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{l}</div>
            <div style={{ fontSize:15, fontWeight:800, color: i === 1 ? P.roxo : P.tinta }}>{v}</div>
          </div>
        ))}
      </div>}
    </div>
  );
}

// Tempo de contrato: "2 anos e 3 meses"
function tempoDeCasa(inicio) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio || "")) return "";
  const [y, m, d] = inicio.split("-").map(Number), h = new Date();
  let meses = (h.getFullYear() - y) * 12 + (h.getMonth() + 1 - m) - (h.getDate() < d ? 1 : 0);
  if (meses < 0) return "começa em breve";
  if (meses < 1) return "cliente novo";
  const a = Math.floor(meses / 12), r = meses % 12;
  return [a ? `${a} ano${a > 1 ? "s" : ""}` : "", r ? `${r} ${r > 1 ? "meses" : "mês"}` : ""].filter(Boolean).join(" e ");
}
const iniciais = n => (n || "?").trim().split(/\s+/).filter(w => w.length > 1 || /\d/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?";

const mesHoje = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
function CartoesClientes({ lista, porValor, total, meta, corDe, onMeta, onEditar, onNovo, onPago, escolha, onEscolher }) {
  const oculto = useContext(OcultarCtx);
  // ✓ Pago no mês: guarda o mês em que foi marcado; quando vira o mês, volta sozinho para "não pago"
  const mes = mesHoje(), nomeMes = MESES[+mes.slice(5) - 1].toLowerCase();
  const pagou = c => c.pago === mes;
  const pagos = lista.filter(pagou), recebido = pagos.reduce((t, c) => t + (c.valor || 0), 0);
  const R = 52, C = 2 * Math.PI * R, pct = meta ? Math.min(1, total / meta) : 0;
  const v = x => oculto ? TRACOS : brl(x);
  const top = porValor.slice(0, 8), resto = porValor.slice(8).reduce((t, c) => t + c.valor, 0);
  return (
    <div style={{ padding:14 }}>
      <div style={{ display:"flex", gap:18, alignItems:"center", flexWrap:"wrap", marginBottom:14 }}>
        <button onClick={onMeta} title="Mudar a meta" style={{ border:"none", background:"none", padding:0, cursor:"pointer", position:"relative", width:132, height:132, flex:"0 0 auto" }}>
          <svg viewBox="0 0 132 132" width="132" height="132">
            <circle cx="66" cy="66" r={R} fill="none" stroke={P.lilasClaro} strokeWidth="13"/>
            {meta > 0 && <circle cx="66" cy="66" r={R} fill="none" stroke="url(#gMeta)" strokeWidth="13" strokeLinecap="round"
              strokeDasharray={`${C * pct} ${C}`} transform="rotate(-90 66 66)"/>}
            <defs><linearGradient id="gMeta" x1="0" x2="1"><stop offset="0" stopColor="#7B4FD6"/><stop offset="1" stopColor="#3B1C7E"/></linearGradient></defs>
          </svg>
          <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", fontFamily:FONT }}>
            <span style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave }}>META</span>
            <b style={{ fontSize:22, color:P.roxo }}>{meta ? `${Math.round(pct * 100)}%` : "—"}</b>
            <span style={{ fontSize:10, color:P.suave }}>{meta ? (oculto ? TRACOS : brl(meta).replace(",00", "")) : "definir"}</span>
          </div>
        </button>
        <div style={{ flex:"1 1 260px", minWidth:0 }}>
          <div style={{ display:"flex", gap:22, flexWrap:"wrap", marginBottom:10 }}>
            {[["Por mês", v(total), P.roxo], ["Clientes", String(lista.length), P.tinta], ["Ticket médio", lista.length ? v(total / lista.length) : "—", P.tinta],
              ...(meta > total ? [["Falta para a meta", v(meta - total), P.laranja]] : meta ? [["Meta batida! 🎉", v(total - meta) + " a mais", P.verde]] : [])].map(([l, val, cor]) => (
              <div key={l}><div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{l}</div>
                <div style={{ fontSize:19, fontWeight:900, color:cor }}>{val}</div></div>
            ))}
          </div>
          {total > 0 && <>
            <div style={{ display:"flex", gap:2, height:16, borderRadius:6, overflow:"hidden" }}>
              {top.map(c => <div key={c.id} title={`${c.nome}: ${brl(c.valor)}`} style={{ width:`${c.valor / total * 100}%`, background:corDe(c.id) }}/>)}
              {resto > 0 && <div title={`Outros: ${brl(resto)}`} style={{ width:`${resto / total * 100}%`, background:"#C8C2D8" }}/>}
            </div>
            <div style={{ fontSize:10.5, color:P.suave, marginTop:5 }}>Quanto cada cliente representa no total do mês</div>
          </>}
        </div>
      </div>
      {lista.length > 0 && total > 0 && (() => {
        const grupos = [["Barbosa", lista.filter(deBarbosa), "#E07020"], ["Maringá", lista.filter(c => !deBarbosa(c)), P.roxo2]];
        return <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:10, marginBottom:12 }}>
          {grupos.map(([cid, l, cor]) => { const tot = l.reduce((t, c) => t + (c.valor || 0), 0);
            return <div key={cid} style={{ border:`1px solid ${P.linha}`, borderRadius:12, padding:"10px 14px", background:P.papel }}>
              <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:11, fontWeight:800, letterSpacing:".06em", color:cor, textTransform:"uppercase" }}><Ic n="pino" s={14}/>Clientes de {cid}</div>
              <div style={{ display:"flex", alignItems:"baseline", gap:8, flexWrap:"wrap", marginTop:4 }}>
                <b style={{ fontSize:19, color:P.tinta }}>{v(tot)}</b><span style={{ fontSize:12, color:P.suave }}>por mês · {l.length} {l.length === 1 ? "cliente" : "clientes"} · {Math.round(tot / total * 100)}%</span></div>
              <div style={{ height:7, background:P.lilasClaro, borderRadius:999, marginTop:7, overflow:"hidden" }}><div style={{ width:`${tot / total * 100}%`, height:"100%", background:cor, borderRadius:999 }}/></div>
              <div style={{ fontSize:10.5, color:P.suave, marginTop:6, lineHeight:1.4 }}>{l.map(c => c.nome).filter(Boolean).join(" · ") || "—"}</div>
            </div>; })}
        </div>; })()}
      {lista.length > 0 && <div style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap", background:"#F3FBF5", border:"1px solid #CDEBD3",
        borderRadius:12, padding:"10px 14px", marginBottom:12 }}>
        <div style={{ fontSize:12.5 }}><b style={{ color:P.verde }}>✓ {pagos.length} de {lista.length}</b> pagaram em {nomeMes}
          <span style={{ color:P.suave }}> · {v(recebido)} de {v(total)}</span></div>
        <div style={{ flex:"1 1 160px", height:9, background:"#DDEFE2", borderRadius:999, overflow:"hidden" }}>
          <div style={{ width:`${total ? recebido / total * 100 : 0}%`, height:"100%", background:"#1E9E4A", borderRadius:999, transition:"width .3s" }}/></div>
        <button onClick={() => lista.filter(c => !pagou(c)).forEach(c => onPago(c, true))} disabled={pagos.length === lista.length}
          style={{ ...mini, borderColor:"#B9E3C6", color:P.verde, opacity: pagos.length === lista.length ? .45 : 1 }}>✓ Marcar todos</button>
        <button onClick={() => window.confirm(`Desmarcar todos os pagamentos de ${nomeMes}?`) && pagos.forEach(c => onPago(c, false))} disabled={!pagos.length}
          style={{ ...mini, opacity: pagos.length ? 1 : .45 }}>↺ Desmarcar todos</button>
        <span style={{ width:"100%", fontSize:10.5, color:P.suave }}>Clique no cartão para marcar/desmarcar quem pagou. No mês seguinte todos voltam para “não pago” sozinhos. Para editar, use o ✎.</span>
      </div>}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))", gap:10 }}>
        {[...lista].sort((a, b) => (b.valor || 0) - (a.valor || 0)).map(c => {
          const cor = corDe(c.id), tempo = tempoDeCasa(c.inicio), ok = pagou(c);
          return (
            <div key={c.id} role="button" tabIndex={0} aria-pressed={escolha ? escolha.has(c.id) : ok} onClick={() => escolha ? onEscolher(c) : onPago(c, !ok)}
              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolha ? onEscolher(c) : onPago(c, !ok); } }}
              title={ok ? `Pagou ${nomeMes} — clique para desmarcar` : `Clique quando ${c.nome || "o cliente"} pagar ${nomeMes}`}
              style={{ position:"relative", textAlign:"left", border:`1px solid ${ok ? "#9ED8AE" : P.linha}`, borderRadius:12, background: ok ? "#EAF7EE" : P.papel,
              padding:"11px 22px 11px 12px", cursor:"pointer", fontFamily:FONT, color:P.tinta, display:"flex", flexDirection:"column", gap:6,
              borderTop:`4px solid ${ok ? "#1E9E4A" : cor}`, boxShadow: ok ? "0 0 0 2px #1E9E4A22" : "none", transition:"background .2s",
              ...(escolha ? escolha.has(c.id) ? { outline:`3px solid ${P.roxo2}`, outlineOffset:-1 } : { opacity:.45 } : {}) }}>
              {escolha && <span style={{ position:"absolute", top:7, right:7, width:20, height:20, borderRadius:6, border:`2px solid ${P.roxo2}`, zIndex:1,
                background: escolha.has(c.id) ? P.roxo2 : "#fff", color:"#fff", fontSize:13, lineHeight:"16px", textAlign:"center", fontWeight:900 }}>{escolha.has(c.id) ? "✓" : ""}</span>}
              {!escolha && <button onClick={e => { e.stopPropagation(); onEditar(); }} title="Editar" aria-label={`Editar ${c.nome}`}
                style={{ position:"absolute", top:6, right:6, border:"none", background:"none", color:P.suave, cursor:"pointer", fontSize:12, padding:2 }}>✎</button>}
              <div style={{ display:"flex", alignItems:"center", gap:9, minWidth:0 }}>
                <span style={{ width:34, height:34, borderRadius:"50%", background:cor, color:textoSobre(cor), display:"flex", alignItems:"center", justifyContent:"center",
                  fontSize:12.5, fontWeight:800, flex:"0 0 auto" }}>{iniciais(c.nome)}</span>
                <span style={{ minWidth:0 }}>
                  <b style={{ display:"block", fontSize:13, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.nome || "(sem nome)"}</b>
                  <span style={{ fontSize:10.5, color:P.suave }}>{c.servico}</span>
                </span>
              </div>
              <div style={{ display:"flex", alignItems:"baseline", gap:6 }}>
                <b style={{ fontSize:17 }}>{v(c.valor || 0)}</b>
                {total > 0 && c.valor > 0 && <span style={{ fontSize:10.5, fontWeight:700, color:P.suave }}>{(c.valor / total * 100).toFixed(0)}%</span>}
              </div>
              {(tempo || c.info) && <div style={{ fontSize:10.5, color:P.suave, lineHeight:1.4 }}>
                {tempo && <div>🗓 {/^\d/.test(tempo) ? `cliente há ${tempo}` : tempo}</div>}
                {c.info && <div style={{ color:P.roxo, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>📝 {c.info}</div>}
              </div>}
              <span style={{ alignSelf:"flex-start", borderRadius:999, padding:"2px 9px", fontSize:10.5, fontWeight:800,
                background: ok ? "#1E9E4A" : "#F1EFF6", color: ok ? "#fff" : P.suave }}>{ok ? `✓ Pagou ${nomeMes}` : "A pagar"}</span>
            </div>
          );
        })}
        <button onClick={onNovo} style={{ border:`2px dashed ${P.lilas}`, borderRadius:12, background:"transparent", color:P.roxo, fontFamily:FONT,
          fontSize:12.5, fontWeight:700, cursor:"pointer", minHeight:96 }}>+ Adicionar cliente</button>
      </div>
    </div>
  );
}

// ── 🚗 Maringá mês a mês (gastos da categoria "Maringá e viagens") ──
function GastosMaringa({ rows, ano, onPick }) {
  const [aberto, setAberto] = useState(null);
  const CAT = "Maringá e viagens";
  const gs = rows.filter(r => r.secao !== "receita" && r.categoria === CAT && r.mes.startsWith(`${ano}-`));
  const meses = MESES.map((nome, m) => { const rs = gs.filter(r => r.mes === mesKey(ano, m)); return { nome, m, rs, total: rs.reduce((t, r) => t + r.valor, 0) }; });
  const comGasto = meses.filter(d => d.total > 0);
  const total = gs.reduce((t, r) => t + r.valor, 0);
  const mx = Math.max(1, ...meses.map(d => d.total));
  const caro = comGasto.reduce((a, d) => !a || d.total > a.total ? d : a, null);
  const cor = corCat(CAT, "empresa");
  const W = 1000, H = 150, pl = 4, pb = 22, bw = (W - pl * 2) / 12;
  const det = aberto != null ? meses[aberto] : null;
  const porItem = det ? Object.values(det.rs.reduce((o, r) => { const k = semAcento(r.descricao) || "-"; o[k] = o[k] || { nome:r.descricao || "(sem descrição)", valor:0, n:0 }; o[k].valor += r.valor; o[k].n++; return o; }, {})).sort((a, b) => b.valor - a.valor) : [];
  return (
    <div style={caixaBloco}>
      <Cabeca titulo={`🚗 Maringá · ${ano}`} sub="gastos com a categoria Maringá e viagens, mês a mês"/>
      {!total ? <div style={{ padding:"26px 16px", textAlign:"center", fontSize:12, color:P.suave }}>Nenhum gasto com a categoria "{CAT}" em {ano}.</div> : <>
        <div style={{ display:"flex", flexWrap:"wrap", borderBottom:`1px solid ${P.linha}` }}>
          {[["No ano", brl(total)], ["Média por mês", brl(total / Math.max(1, comGasto.length)), `${comGasto.length} ${comGasto.length > 1 ? "meses" : "mês"} com gasto`],
            ["Mês mais caro", caro ? caro.nome : "—", caro ? brl(caro.total) : ""]].map(([l, v, sub], i) => (
            <div key={l} style={{ flex:"1 1 140px", padding:"10px 14px", borderLeft: i ? `1px solid ${P.linha}` : "none" }}>
              <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{l}</div>
              <div style={{ fontSize:18, fontWeight:800 }}>{v}</div>
              {sub && <div style={{ fontSize:11, color:P.suave }}>{sub}</div>}
            </div>
          ))}
        </div>
        <div style={{ padding:"12px 14px 4px" }}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxHeight:210 }} role="img" aria-label={`Gastos com Maringá por mês em ${ano}`}>
            {meses.map((d, i) => {
              const h = d.total / mx * (H - pb - 20), x = pl + i * bw, on = aberto === i;
              return (
                <g key={i} style={{ cursor: d.total ? "pointer" : "default" }} onClick={() => d.total && setAberto(on ? null : i)}>
                  <rect x={x} y={0} width={bw} height={H - pb} fill={on ? "#F5F1FD" : "transparent"} rx="6"/>
                  {d.total > 0 && <rect x={x + bw * .28} y={H - pb - h} width={bw * .44} height={h} rx="4" fill={cor} opacity={aberto == null || on ? 1 : .45}/>}
                  {d.total > 0 && <text x={x + bw / 2} y={H - pb - h - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill={P.tinta} fontFamily="Montserrat, sans-serif">
                    {d.total >= 1000 ? `${(d.total / 1000).toFixed(1).replace(".", ",")}k` : Math.round(d.total)}</text>}
                  <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fontWeight={on ? 800 : 600} fill={on ? P.roxo : P.suave} fontFamily="Montserrat, sans-serif">{d.nome.slice(0, 3)}</text>
                </g>
              );
            })}
          </svg>
        </div>
        {det ? (
          <div style={{ padding:"4px 14px 12px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:12, margin:"4px 0 6px" }}>
              <b style={{ color:P.roxo }}>{det.nome}: {brl(det.total)}</b><span style={{ color:P.suave }}>· {det.rs.length} lançamento{det.rs.length > 1 ? "s" : ""}</span>
              <button onClick={() => onPick(det.m)} style={{ marginLeft:"auto", border:`1px solid ${P.lilas}`, background:P.papel, color:P.roxo, borderRadius:8,
                padding:"3px 10px", fontFamily:FONT, fontSize:11, fontWeight:700, cursor:"pointer" }}>Abrir {det.nome} →</button>
            </div>
            {porItem.map(it => (
              <div key={it.nome} style={{ display:"flex", alignItems:"center", gap:8, fontSize:12, padding:"5px 0", borderTop:`1px solid ${P.linha}` }}>
                <span style={{ width:8, height:8, borderRadius:2, background:cor }}/><span>{it.nome}</span>
                {it.n > 1 && <span style={{ color:P.suave, fontSize:11 }}>{it.n}×</span>}
                <b style={{ marginLeft:"auto" }}>{brl(it.valor)}</b>
              </div>
            ))}
          </div>
        ) : <div style={{ padding:"0 14px 12px", fontSize:11, color:P.suave }}>Clique num mês para ver o que foi (combustível, pedágio, almoço…).</div>}
      </>}
    </div>
  );
}


// ── 📸 Balanço da fotografia: quantos ensaios por mês e de quais tipos ─────────
// Conta as receitas de Fotografia. Sinal, Todas as fotos e Foto Extra são pagamentos (entram no valor, não contam como ensaio).
const PAGTO_FOTO = ["Sinal", "Todas as fotos", "Foto Extra"];
const corTipo = n => { const c = corChip("tipo", n) || CHIPS.tipo.find(o => o[0] === n)?.[1] || (n === "Natal" && (corChip("servico", n) || "#C62828")) || "#9A94AC";
  const [r, g, bl] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);   // cor muito clara (ex.: Ensaio) → usa a cor do texto do chip
  return .299 * r + .587 * g + .114 * bl > .8 ? (CHIPS.tipo.find(o => o[0] === n)?.[2] || "#7A6FA0") : c; };
function BalancoFoto({ rows, ano, onPick, onVerLinhas, fotoNomes = [] }) {
  const raiz = useRef(null);
  const fotoSet = new Set(fotoNomes);
  // ensaios de Natal: receitas com Serviço "Natal" também entram, como tipo "Natal"
  const rs = rows.filter(r => r.secao === "receita" && (r.servico === "Fotografia" || r.servico === "Natal" || fotoSet.has(semAcento(r.descricao))) && r.mes.startsWith(`${ano}-`) && (r.valor || r.descricao));
  const tipoDe = r => PAGTO_FOTO.includes(r.tipo) ? r.tipo : r.servico === "Natal" ? "Natal" : (r.tipo || "Sem tipo");
  const meses = MESES.map((nome, m) => {
    const doMes = rs.filter(r => r.mes === mesKey(ano, m)), vistos = new Set(), tipos = {}, ids = {};
    doMes.forEach(r => { const t = tipoDe(r); (ids[t] = ids[t] || []).push(r.id); if (PAGTO_FOTO.includes(t)) return;
      const k = `${semAcento(r.descricao) || r.id}|${t}`; if (vistos.has(k)) return; vistos.add(k); tipos[t] = (tipos[t] || 0) + 1; });
    return { nome, m, tipos, ids, n: Object.values(tipos).reduce((a, b) => a + b, 0), valor: doMes.reduce((t, r) => t + (r.valor || 0), 0) };
  });
  const total = meses.reduce((t, d) => t + d.n, 0), valor = meses.reduce((t, d) => t + d.valor, 0);
  const porTipo = {}; meses.forEach(d => Object.entries(d.tipos).forEach(([t, n]) => { porTipo[t] = (porTipo[t] || 0) + n; }));
  const rank = Object.entries(porTipo).sort((a, b) => (a[0] === "Sem tipo") - (b[0] === "Sem tipo") || b[1] - a[1]);
  const mxT = Math.max(1, ...rank.map(x => x[1]));
  const top = meses.reduce((a, d) => d.n > (a?.n || 0) ? d : a, null);
  const ativos = meses.filter(d => d.n > 0).length;
  const kpi = (l, v, sub) => <div style={{ flex:"1 1 180px", background:"#F7F4FD", borderRadius:12, padding:"10px 14px" }}>
    <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{l}</div>
    <div style={{ fontSize:19, fontWeight:900, color:P.roxo, marginTop:2 }}>{v}</div><div style={{ fontSize:11, color:P.suave }}>{sub}</div></div>;
  return (
    <div ref={raiz} style={caixaBloco}>
      <Cabeca titulo="📸 Balanço da fotografia" sub={String(ano)}><HeadBtn onClick={() => exportarPDF(raiz.current, `Balanco fotografia ${ano}`)}>📄 Exportar PDF</HeadBtn></Cabeca>
      {!rs.length ? <div style={{ padding:22, fontSize:12.5, color:P.suave, textAlign:"center" }}>Nenhuma receita de Fotografia em {ano}. Nas Receitas, escolha "Fotografia" em Serviço e o tipo do ensaio na coluna Fotografia.</div> : <>
      <div style={{ display:"flex", gap:12, flexWrap:"wrap", padding:"14px 16px" }}>
        {kpi(`Ensaios em ${ano}`, total, ativos ? `média de ${(total / ativos).toFixed(1).replace(".", ",")} por mês` : "")}
        {kpi("Mês com mais ensaios", top ? top.nome : "—", top ? `${top.n} ensaio${top.n > 1 ? "s" : ""}` : "")}
        {kpi("Tipo mais feito", rank[0]?.[0] || "—", rank[0] ? `${rank[0][1]} de ${total}` : "")}
        {kpi("Entrou com fotografia", brl(valor), total ? `ticket médio ${brl(valor / total)}` : "com sinais e fotos extras")}
      </div>
      {rank.length > 0 && <div style={{ padding:"2px 16px 10px" }}>
        <div style={{ fontWeight:900, fontSize:13, color:P.roxo, marginBottom:6 }}>Tipos de ensaio no ano</div>
        {rank.map(([t, n]) => <div key={t} style={{ display:"flex", alignItems:"center", gap:8, fontSize:12.5, margin:"6px 0" }}>
          <span style={{ width:100, flexShrink:0 }}>{t}</span>
          <span style={{ height:12, borderRadius:4, background:corTipo(t), width:`calc(${n / mxT} * (100% - 210px))`, minWidth:6 }}/>
          <b>{n}</b><span style={{ color:P.suave, fontSize:11 }}>{(n / total * 100).toFixed(0)}%</span></div>)}
      </div>}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))", gap:10, padding:"6px 16px 16px" }}>
        {meses.map(d => (
          <div key={d.m} role="button" tabIndex={0} onClick={() => onPick && onPick(d.m)} onKeyDown={e => { if (e.key === "Enter") onPick && onPick(d.m); }} title={`Abrir ${d.nome}`} style={{ border: top && d.m === top.m && d.n ? `1.5px solid ${P.laranja}` : `1px solid ${P.linha}`, borderRadius:14, padding:"12px 12px 10px", background:P.papel,
            textAlign:"left", fontFamily:FONT, color:P.tinta, cursor:"pointer", opacity: d.n || d.valor ? 1 : .55, display:"flex", flexDirection:"column" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", fontSize:12, color:P.suave, fontWeight:800 }}>
              {d.nome.slice(0, 3)}{top && d.m === top.m && d.n > 0 && <span style={{ fontSize:9.5, fontWeight:800, color:P.laranja, background:"#FFF4E8", borderRadius:999, padding:"2px 7px" }}>★ recorde</span>}</div>
            {/* quantos ensaios no mês */}
            <div style={{ display:"flex", alignItems:"baseline", gap:5, marginTop:4 }}>
              <b style={{ fontSize:28, fontWeight:900, lineHeight:1, color: top && d.m === top.m && d.n ? P.laranja : P.roxo }}>{d.n || 0}</b>
              <span style={{ fontSize:11.5, fontWeight:700, color:P.suave }}>{d.n === 1 ? "ensaio" : "ensaios"}</span></div>
            <div style={{ height:5, borderRadius:999, background:P.linha, marginTop:7, marginBottom:4, overflow:"hidden" }}>
              <div style={{ width:`${top && top.n ? d.n / top.n * 100 : 0}%`, height:"100%", borderRadius:999, background: top && d.m === top.m ? P.laranja : P.roxo2 }}/></div>
            {Object.entries(d.tipos).sort((a, b) => b[1] - a[1]).map(([t, n]) => { const c = corTipo(t); return (
              <button key={t} onClick={e => { e.stopPropagation(); onVerLinhas ? onVerLinhas(d.m, d.ids[t], `${t} em ${d.nome.toLowerCase()}`) : onPick && onPick(d.m); }}
                title={`Ver ${t} de ${d.nome.toLowerCase()} grifado na tabela`} style={{ display:"flex", justifyContent:"space-between", fontSize:11, marginTop:4, padding:"2px 7px",
                borderRadius:6, fontWeight:700, background:`${c}22`, color:c, border:"none", fontFamily:FONT, cursor:"pointer", width:"100%" }}>
                <span>{t}</span><span>{n} ›</span></button>); })}
            {d.valor > 0 && <div style={{ marginTop:"auto", paddingTop:8 }}><div style={{ borderTop:`1px solid ${P.linha}`, paddingTop:7, fontSize:10.5, color:P.suave }}>
              <b style={{ color:P.tinta, fontSize:12 }}>{brl(d.valor)}</b>{d.n > 0 && <div>R$ {Math.round(d.valor / d.n).toLocaleString("pt-BR")} por ensaio</div>}</div></div>}
          </div>
        ))}
      </div>
      <div style={{ fontSize:10.5, color:P.suave, padding:"0 16px 12px" }}>Conta as receitas de Fotografia pelo tipo (coluna Fotografia) e as de Natal como ensaio de Natal. Sinal, Todas as fotos e Foto Extra entram no valor, mas não contam como ensaio. Clique num tipo para ver esses ensaios grifados no mês, ou no cartão para abrir o mês.</div>
      </>}
      {rodapePDF(`Balanço da fotografia ${ano}`)}
    </div>
  );
}

// ── 🔗 Nomes das receitas ↔ clientes (para o Balanço ai.go) ──────────────────
// fonético simples: Jackie / Jacke / Jaque / Jack ficam parecidos
const fone = w => w.replace(/ck|qu|c(?=[aou])|q/g, "k").replace(/ie\b/g, "e").replace(/y/g, "i").replace(/ph/g, "f").replace(/w/g, "v").replace(/ss/g, "s").replace(/h/g, "").replace(/(.)\1/g, "$1");
const distEd = (a, b) => { const d = Array.from({ length:a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const palavras = n => semAcento(n).replace(/[^a-z0-9 ]/g, " ").split(" ").filter(w => w.length > 1);
const pareceNome = (a, b) => { const pa = palavras(a), pb = palavras(b); if (!pa.length || !pb.length) return false;
  const f1 = fone(pa[0]), f2 = fone(pb[0]); if (f1 === f2 || (Math.min(f1.length, f2.length) >= 3 && distEd(f1, f2) <= 1)) return true;
  return pa.some(x => x.length >= 5 && pb.includes(x)); };
const ehReceitaAigo = r => r.secao === "receita" && r.servico !== "Fotografia" && r.servico !== "Natal" && r.descricao?.trim() && r.valor > 0;
// de qual cliente é a receita (pelo nome ou pelos nomes juntados); null = de ninguém
function mapaNomes(clientes) {
  const m = {};
  Object.entries(clientes).forEach(([id, c]) => { if (id.startsWith("_") || c.apagado) return; [semAcento(c.nome), ...(c.apelidos || [])].forEach(k => { if (k && !m[k]) m[k] = id; }); });
  return m;
}
function JuntarNomes({ clientes, rows, onSalvarCliente, onFechar, setMsg }) {
  const nomes = clientes._nomes || {}, foto = new Set(nomes.foto || []), ign = new Set(nomes.ign || []);
  const ativos = Object.entries(clientes).filter(([id, c]) => !id.startsWith("_") && !c.apagado).map(([id, c]) => ({ id, ...c })).sort((a, b) => a.nome.localeCompare(b.nome));
  const mapa = mapaNomes(clientes);
  const soltos = useMemo(() => {
    const por = {};
    rows.filter(ehReceitaAigo).forEach(r => { const k = semAcento(r.descricao); if (mapa[k] || foto.has(k) || ign.has(k)) return;
      const x = por[k] = por[k] || { k, nome:r.descricao.trim(), meses:new Set(), ult:"", valor:0, servico:"" }; x.meses.add(r.mes);
      if (r.mes >= x.ult) { x.ult = r.mes; x.valor = r.valor; x.servico = r.servico || x.servico; } });
    return Object.values(por).map(x => ({ ...x, sug: ativos.find(c => !c.fim && pareceNome(x.nome, c.nome))?.id || ativos.find(c => pareceNome(x.nome, c.nome))?.id || "" }))
      .sort((a, b) => (!a.sug) - (!b.sug) || (a.sug || "").localeCompare(b.sug || "") || b.ult.localeCompare(a.ult));
  }, [rows, clientes]);
  const [esc, setEsc] = useState(() => Object.fromEntries(soltos.map(x => [x.k, x.sug])));
  const nomeCli = id => clientes[id]?.nome || "";
  function salvar() {
    const porCli = {}, nf = [], ni = []; let n = 0;
    // se o 1º pagamento é o 1º mês com dados no site, não dá para saber quando começou: fica sem início (não conta como "entrou")
    const primeiroMes = rows.filter(ehReceitaAigo).reduce((a, r) => !a || r.mes < a ? r.mes : a, "");
    let ex = 0;
    Object.entries(esc).forEach(([k, v], i) => { if (!v) return; n++; if (v === "_foto") nf.push(k); else if (v === "_ign") ni.push(k);
      else if (v === "_saiu") {   // ex-cliente: entra na lista já encerrado (do 1º ao último pagamento), para ficar no histórico do Balanço
        const x = soltos.find(y => y.k === k); if (!x) return; const ms = [...x.meses].sort(), [y, m] = ms[ms.length - 1].split("-").map(Number), d = new Date(y, m, 1);
        onSalvarCliente(uid(), { nome:x.nome, servico:x.servico || "Social Media", valor:x.valor, inicio: ms[0] > primeiroMes ? `${ms[0]}-01` : "", fim:mesKey(d.getFullYear(), d.getMonth()), info:"", apelidos:[k], ord:Date.now() + i }); ex++; }
      else (porCli[v] = porCli[v] || []).push(k); });
    Object.entries(porCli).forEach(([id, ks]) => onSalvarCliente(id, { ...clientes[id], apelidos:[...new Set([...(clientes[id].apelidos || []), ...ks])] }));
    if (nf.length || ni.length) onSalvarCliente("_nomes", { foto:[...foto, ...nf], ign:[...ign, ...ni] });
    setMsg(n ? `🔗 ${n} nome${n > 1 ? "s" : ""} guardado${n > 1 ? "s" : ""}${ex ? ` (${ex} ex-cliente${ex > 1 ? "s" : ""} no histórico)` : ""}. O Balanço ai.go já usa.` : "Nenhum nome escolhido."); onFechar();
  }
  const sel = { fontFamily:FONT, fontSize:12, fontWeight:700, border:`1.5px solid ${P.lilas}`, borderRadius:8, padding:"4px 6px", color:P.roxo, background:P.papel, maxWidth:"100%" };
  const juntados = ativos.filter(c => (c.apelidos || []).length);
  return (
    <Janela titulo="🔗 Juntar nomes das receitas" onFechar={onFechar} largura={720}>
      <div style={{ fontSize:12.5, color:P.suave, marginBottom:10, lineHeight:1.5 }}>Diga de qual cliente é cada nome que aparece nas receitas. Já deixei escolhido o cliente com nome parecido. Confira e troque o que estiver errado.
        Quem já foi cliente e saiu, marque <b>👋 Ex-cliente</b>: entra no histórico do Balanço (do primeiro ao último pagamento), sem aparecer nos cartões.
        Só precisa fazer uma vez.</div>
      {!soltos.length ? <div style={{ padding:"14px 0", fontSize:13, color:P.verde, fontWeight:700 }}>✅ Todos os nomes das receitas já estão ligados a um cliente.</div> :
        soltos.map(x => (
          <div key={x.k} style={{ display:"flex", alignItems:"center", gap:8, padding:"7px 0", borderBottom:`1px solid ${P.linha}`, flexWrap:"wrap",
            background: esc[x.k] && esc[x.k][0] !== "_" ? "#F6FBF7" : "transparent" }}>
            <span style={{ flex:"1 1 200px", minWidth:0 }}><b style={{ fontSize:13 }}>{x.nome}</b>
              <span style={{ display:"block", fontSize:10.5, color:P.suave }}>{x.meses.size} {x.meses.size > 1 ? "meses" : "mês"} · último: {MESES[+x.ult.slice(5) - 1].slice(0, 3).toLowerCase()}/{x.ult.slice(2, 4)}</span></span>
            <select value={esc[x.k] || ""} onChange={e => setEsc(o => ({ ...o, [x.k]: e.target.value }))} style={sel}>
              <option value="">— deixar para depois —</option>
              <optgroup label="É do cliente">{ativos.map(c => <option key={c.id} value={c.id}>{c.nome}{c.fim ? " (encerrado)" : ""}</option>)}</optgroup>
              <option value="_saiu">👋 Ex-cliente (já saiu)</option>
              <option value="_foto">📸 É de fotografia</option>
              <option value="_ign">🚫 Não é cliente da lista (ignorar)</option>
            </select>
          </div>))}
      {juntados.length > 0 && <details style={{ marginTop:12, fontSize:12 }}><summary style={{ cursor:"pointer", color:P.roxo2, fontWeight:700 }}>Nomes já juntados ({juntados.length} clientes)</summary>
        {juntados.map(c => <div key={c.id} style={{ display:"flex", gap:8, alignItems:"center", padding:"4px 0", flexWrap:"wrap" }}><b>{c.nome}:</b>
          {(c.apelidos || []).map(k => <span key={k} style={{ background:P.lilasClaro, borderRadius:999, padding:"2px 8px", fontSize:11 }}>{k}
            <button onClick={() => onSalvarCliente(c.id, { ...clientes[c.id], apelidos:(c.apelidos || []).filter(x => x !== k) })} title="Separar este nome"
              style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer", fontSize:11, padding:"0 0 0 4px" }}>✕</button></span>)}</div>)}</details>}
      {((nomes.foto || []).length + (nomes.ign || []).length) > 0 && <div style={{ fontSize:11, color:P.suave, marginTop:8 }}>
        {(nomes.foto || []).length} nome(s) marcados como fotografia e {(nomes.ign || []).length} ignorados.{" "}
        <button onClick={() => onSalvarCliente("_nomes", { foto:[], ign:[] })} style={{ border:"none", background:"none", color:P.roxo2, cursor:"pointer", fontFamily:FONT, fontSize:11, textDecoration:"underline", padding:0 }}>voltar a perguntar sobre eles</button></div>}
      {soltos.length > 0 && <div style={{ display:"flex", justifyContent:"flex-end", gap:8, marginTop:12 }}>
        <Btn onClick={onFechar}>Cancelar</Btn><Btn primary onClick={salvar}>Salvar escolhas</Btn></div>}
    </Janela>
  );
}

// ── 💜 Balanço ai.go: baseado na lista de Clientes ──────────────────────────
// Ativo no mês = já tinha começado (Início do contrato) e não tinha encerrado. Pagou = tem receita com o nome do cliente (ou um nome juntado).
// Gráficos do Balanço ai.go (SVG simples, com dica ao passar o mouse)
function GraficoClientes({ meses, max }) {
  const W = 520, H = 200, x0 = 30, y0 = 14, ph = 150, top = Math.max(5, Math.ceil(max / 5) * 5), gap = (W - x0 - 6) / meses.length, bw = Math.min(36, gap * .62);
  const [dica, setDica] = useState(null);
  const ult = meses.length - 1;
  return (
    <div style={{ border:`1px solid ${P.linha}`, borderRadius:12, padding:"10px 12px", position:"relative" }}>
      <div style={{ fontWeight:900, fontSize:13, color:P.roxo }}>Clientes ativos por mês</div>
      <div style={{ fontSize:11, color:P.suave }}>quantos clientes você tinha em cada mês</div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width:"100%", height:"auto", display:"block", marginTop:4 }} onMouseLeave={() => setDica(null)}>
        {[0, .25, .5, .75, 1].map(f => { const y = y0 + ph - f * ph; return <g key={f}><line x1={x0} x2={W - 4} y1={y} y2={y} stroke={P.linha}/>
          <text x={x0 - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill={P.suave}>{Math.round(top * f)}</text></g>; })}
        {meses.map((d, i) => { const n = d.at.length, h = n / top * ph, x = x0 + i * gap + (gap - bw) / 2, y = y0 + ph - h, r = Math.min(4, h / 2);
          const rot = (n === max && meses.findIndex(z => z.at.length === max) === i) || i === ult;
          return <g key={d.k} onMouseEnter={() => setDica({ i, d })}>
            <rect x={x0 + i * gap} y={y0} width={gap} height={ph + 18} fill="transparent"/>
            {h > 0 && <path d={`M${x},${y0 + ph} V${y + r} q0,-${r} ${r},-${r} h${bw - 2 * r} q${r},0 ${r},${r} V${y0 + ph} Z`} fill={dica?.i === i ? P.roxo : "#5B3FB0"}/>}
            {rot && <text x={x + bw / 2} y={y - 5} textAnchor="middle" fontSize="11" fontWeight="800" fill={P.tinta}>{n}</text>}
            <text x={x + bw / 2} y={y0 + ph + 14} textAnchor="middle" fontSize="10.5" fill={P.suave}>{d.nome.slice(0, 3)}</text></g>; })}
      </svg>
      {dica && <div style={{ position:"absolute", left:`${Math.min(70, (dica.i + .5) / meses.length * 100)}%`, top:46, background:P.tinta, color:"#fff", borderRadius:8, padding:"6px 9px", fontSize:11.5, pointerEvents:"none", whiteSpace:"nowrap", zIndex:2 }}>
        <b>{dica.d.nome}</b>: {dica.d.at.length} cliente{dica.d.at.length !== 1 ? "s" : ""} · {brl(dica.d.valor)}</div>}
    </div>);
}
function GraficoEntraSai({ meses }) {
  const W = 520, H = 200, x0 = 8, mx = Math.max(1, ...meses.map(d => Math.max(d.entrou.length, d.saiu.length))), meio = 92, un = 66 / mx, gap = (W - x0 - 6) / meses.length, bw = Math.min(36, gap * .62);
  const [dica, setDica] = useState(null);
  const nomes = arr => arr.slice(0, 4).map(c => c.nome).join(", ") + (arr.length > 4 ? "…" : "");
  return (
    <div style={{ border:`1px solid ${P.linha}`, borderRadius:12, padding:"10px 12px", position:"relative" }}>
      <div style={{ fontWeight:900, fontSize:13, color:P.roxo }}>Entraram e saíram</div>
      <div style={{ fontSize:11, color:P.suave, display:"flex", gap:12 }}>
        <span><i style={{ display:"inline-block", width:9, height:9, borderRadius:3, background:"#1E9E4A", marginRight:5 }}/>entraram</span>
        <span><i style={{ display:"inline-block", width:9, height:9, borderRadius:3, background:"#D9534F", marginRight:5 }}/>saíram</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width:"100%", height:"auto", display:"block", marginTop:4 }} onMouseLeave={() => setDica(null)}>
        <line x1={x0} x2={W - 4} y1={meio} y2={meio} stroke={P.lilas}/>
        {meses.map((d, i) => { const x = x0 + i * gap + (gap - bw) / 2, e = d.entrou.length, s = d.saiu.length, he = e * un, hs = s * un;
          return <g key={d.k} onMouseEnter={() => setDica({ i, d })}>
            <rect x={x0 + i * gap} y={0} width={gap} height={H} fill="transparent"/>
            {e > 0 && <><path d={`M${x},${meio - 1} V${meio - 1 - he + 4} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${meio - 1} Z`} fill="#1E9E4A"/>
              <text x={x + bw / 2} y={meio - he - 6} textAnchor="middle" fontSize="11" fontWeight="800" fill={P.tinta}>+{e}</text></>}
            {s > 0 && <><path d={`M${x},${meio + 1} V${meio + 1 + hs - 4} q0,4 4,4 h${bw - 8} q4,0 4,-4 V${meio + 1} Z`} fill="#D9534F"/>
              <text x={x + bw / 2} y={meio + hs + 14} textAnchor="middle" fontSize="11" fontWeight="800" fill={P.tinta}>−{s}</text></>}
            <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fill={P.suave}>{d.nome.slice(0, 3)}</text></g>; })}
      </svg>
      {dica && (dica.d.entrou.length > 0 || dica.d.saiu.length > 0) && <div style={{ position:"absolute", left:`${Math.min(55, (dica.i + .5) / meses.length * 100)}%`, top:46, background:P.tinta, color:"#fff", borderRadius:8, padding:"6px 9px", fontSize:11.5, pointerEvents:"none", maxWidth:260, zIndex:2 }}>
        <b>{dica.d.nome}</b>{dica.d.entrou.length > 0 && <div>+ {nomes(dica.d.entrou)}</div>}{dica.d.saiu.length > 0 && <div>− {nomes(dica.d.saiu)}</div>}</div>}
    </div>);
}

function BalancoAigo({ rows, ano, clientes, onPick, onVerLinhas, onSalvarCliente, onMeta, setMsg }) {
  const raiz = useRef(null);
  const [organizar, setOrganizar] = useState(false), [arrasta, setArrasta] = useState(null), [sobre, setSobre] = useState(null);
  const [juntar, setJuntar] = useState(false), [verTodos, setVerTodos] = useState(false), [seN, setSeN] = useState("1"), [seV, setSeV] = useState("");
  const hoje = new Date(), mesAtual = mesKey(hoje.getFullYear(), hoje.getMonth());
  const mapa = mapaNomes(clientes), nomes = clientes._nomes || {}, foto = new Set(nomes.foto || []), ign = new Set(nomes.ign || []);
  const pag = {}, primeiro = {};   // "id|2026-12" → [ids das receitas]; id → 1º mês com pagamento
  let soltos = new Set(), inicioDados = "";
  rows.filter(ehReceitaAigo).forEach(r => { const k = semAcento(r.descricao), id = mapa[k]; if (!inicioDados || r.mes < inicioDados) inicioDados = r.mes;
    if (id) { (pag[`${id}|${r.mes}`] = pag[`${id}|${r.mes}`] || []).push(r.id); if (!primeiro[id] || r.mes < primeiro[id]) primeiro[id] = r.mes; }
    else if (!foto.has(k) && !ign.has(k)) soltos.add(k); });
  // sem "Início do contrato": usa o 1º mês em que pagou (se for o 1º mês com dados no site, não dá para saber: conta desde sempre)
  const cls = Object.entries(clientes).filter(([id, c]) => !id.startsWith("_") && !c.apagado && c.nome?.trim()).map(([id, c]) => {
    const ini = (c.inicio || "").slice(0, 7) || (primeiro[id] && primeiro[id] > inicioDados ? primeiro[id] : "");
    return { id, ...c, ini, iniAuto: !c.inicio && !!ini };
  });
  const ativoEm = (c, k) => (!c.ini || c.ini <= k) && (!c.fim || c.fim > k);
  const meses = MESES.map((nome, m) => {
    const k = mesKey(ano, m), futuro = k > mesAtual;
    const at = cls.filter(c => ativoEm(c, k));
    const pagaram = at.filter(c => pag[`${c.id}|${k}`]), faltam = at.filter(c => !pag[`${c.id}|${k}`]);
    return { nome, m, k, futuro, at, pagaram, faltam, entrou: cls.filter(c => c.ini === k), saiu: cls.filter(c => c.fim === k),
      valor: at.reduce((t, c) => t + (c.valor || 0), 0) };
  });
  const agora = cls.filter(c => ativoEm(c, mesAtual)), semInicio = cls.filter(c => !c.ini && !c.fim && !primeiro[c.id]);
  const [periodo, setPeriodo] = useState("ano");   // "ano" = só este ano · "tudo" = desde o primeiro cliente
  const noPeriodo = k => !!k && k <= mesAtual && (periodo === "tudo" || k.startsWith(`${ano}-`));
  const entraram = cls.filter(c => noPeriodo(c.ini)).sort((a, b) => a.ini.localeCompare(b.ini)), sairam = cls.filter(c => noPeriodo(c.fim));
  const ficaram = entraram.filter(c => !c.fim || c.fim > mesAtual), foram = entraram.filter(c => c.fim && c.fim <= mesAtual);
  const quando = periodo === "tudo" ? "desde o início" : `em ${ano}`;
  // ── gráficos e análise do ano ──
  const vis = meses.filter(d => !d.futuro && (d.at.length || d.saiu.length));
  const maxN = Math.max(0, ...vis.map(d => d.at.length));
  const mesesMax = vis.filter(d => d.at.length === maxN && maxN > 0);
  const faixaMeses = arr => { if (!arr.length) return ""; const n = arr.map(d => d.nome.toLowerCase());
    const seguido = arr.every((d, i) => !i || d.m === arr[i - 1].m + 1);
    return arr.length === 1 ? `em ${n[0]}` : seguido ? `de ${n[0]} a ${n[n.length - 1]}` : n.slice(0, -1).join(", ") + " e " + n[n.length - 1]; };
  const difMeses = (a, b) => { const [y1, m1] = a.split("-").map(Number), [y2, m2] = b.split("-").map(Number); return (y2 - y1) * 12 + (m2 - m1); };
  const tempoTxt = m => { m = Math.round(m); const a = Math.floor(m / 12), r = m % 12;
    return a ? `${a} ano${a > 1 ? "s" : ""}${r ? ` e ${r} ${r > 1 ? "meses" : "mês"}` : ""}` : `${m} ${m === 1 ? "mês" : "meses"}`; };
  const fimRef = vis.length ? vis[vis.length - 1].k : mesAtual;
  const sairamCom = cls.filter(c => c.ini && c.fim && c.fim <= fimRef), ficamCom = cls.filter(c => c.ini && ativoEm(c, fimRef));
  const mediaSaiu = sairamCom.length ? sairamCom.reduce((t, c) => t + Math.max(1, difMeses(c.ini, c.fim)), 0) / sairamCom.length : 0;
  const mediaFica = ficamCom.length ? ficamCom.reduce((t, c) => t + Math.max(0, difMeses(c.ini, fimRef) + 1), 0) / ficamCom.length : 0;
  const doAno = cls.filter(c => c.ini && c.ini.startsWith(`${ano}-`) && c.ini <= fimRef), doAnoFica = doAno.filter(c => !c.fim || c.fim > fimRef);
  const maisEntrou = vis.reduce((a, d) => d.entrou.length > (a?.entrou.length || 0) ? d : a, null), maisSaiu = vis.reduce((a, d) => d.saiu.length > (a?.saiu.length || 0) ? d : a, null);
  const melhorValor = vis.reduce((a, d) => d.valor > (a?.valor || 0) ? d : a, null);
  const pctTxt = (a, b) => a ? `${b >= a ? "+" : "−"}${Math.abs(Math.round((b - a) / a * 100))}%` : "";
  const analise = [];
  // clientes ativos de hoje, separados pelo ano em que entraram
  const porAno = {}; agora.forEach(c => { const a = c.ini ? c.ini.slice(0, 4) : "sem data"; (porAno[a] = porAno[a] || []).push(c); });
  const anosEnt = Object.keys(porAno).sort((a, b) => (a === "sem data") - (b === "sem data") || b.localeCompare(a));
  anosEnt.forEach(a => porAno[a].sort((x, y) => (x.ini || "").localeCompare(y.ini || "")));
  const maxAno = Math.max(1, ...anosEnt.map(a => porAno[a].length));
  const maisDeAno = agora.filter(c => c.ini && difMeses(c.ini, mesAtual) >= 12).length, desteAno = (porAno[String(hoje.getFullYear())] || []).length;
  // dependência, metas e previsão (com os clientes de hoje)
  const totalHoje = agora.reduce((t, c) => t + (c.valor || 0), 0), ticket = agora.length ? totalHoje / agora.length : 0;
  const pesos = [...agora].sort((a, b) => (b.valor || 0) - (a.valor || 0)), top3 = pesos.slice(0, 3), top3v = top3.reduce((t, c) => t + (c.valor || 0), 0);
  const pctDe = v => totalHoje ? v / totalHoje * 100 : 0, maior = pesos[0];
  const metaValor = clientes._meta?.valor || 0, metaCli = clientes._meta?.clientes || 0;
  const anoProx = hoje.getFullYear() + 1, seNum = Math.max(0, parseInt(seN) || 0), seVal = seV === "" ? Math.round(ticket) : parseValor(seV);
  const mudarMeta = (campo, txt, atual) => { const t = window.prompt(txt, atual ? (campo === "valor" ? num(atual) : String(atual)) : ""); if (t == null) return;
    const v = campo === "valor" ? parseValor(t) : parseInt(t) || 0; onMeta && onMeta(v, campo); setMsg && setMsg(v ? "🎯 Meta salva." : "🎯 Meta apagada."); };
  const mesCurto = ini => `${MESES[+ini.slice(5, 7) - 1].slice(0, 3).toLowerCase()}/${ini.slice(2, 4)}`;
  if (vis.length) { const ini = vis[0], fim = vis[vis.length - 1], d = fim.at.length - ini.at.length;
    if (vis.length > 1) analise.push(<>📈 Você começou {ano} com <b>{ini.at.length}</b> cliente{ini.at.length !== 1 ? "s" : ""} e {fim.k === mesAtual ? "está" : "terminou"} com <b>{fim.at.length}</b>: <b>{d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "o mesmo número"}{d ? " no ano" : ""}</b>.</>);
    if (maxN) analise.push(<>🏆 O auge foi <b>{maxN} cliente{maxN > 1 ? "s" : ""}</b>, {faixaMeses(mesesMax)}{melhorValor ? <> ({brl(melhorValor.valor)} por mês no melhor mês, {melhorValor.nome.toLowerCase()})</> : ""}.</>);
    if (vis.length > 1 && ini.valor) analise.push(<>💰 O valor por mês foi de <b>{brl(ini.valor)}</b> em {ini.nome.toLowerCase()} para <b>{brl(fim.valor)}</b> {fim.k === mesAtual ? "agora" : `em ${fim.nome.toLowerCase()}`}: <b>{pctTxt(ini.valor, fim.valor)}</b>.</>);
    if (maisEntrou || maisSaiu) analise.push(<>🚪 {maisEntrou ? <>{maisEntrou.nome} foi o mês que mais entrou gente (+{maisEntrou.entrou.length}). </> : "Ninguém entrou este ano. "}{maisSaiu ? <>{maisSaiu.nome} foi o que mais saiu (−{maisSaiu.saiu.length}).</> : "Ninguém saiu 🎉"}</>);
    if (sairamCom.length || ficamCom.length) analise.push(<>⏳ {sairamCom.length ? <>Quem saiu ficou, em média, <b>{tempoTxt(mediaSaiu)}</b>. </> : ""}{ficamCom.length ? <>Quem ainda está, está há <b>{tempoTxt(mediaFica)}</b> em média.</> : ""}</>);
    if (doAno.length) analise.push(<>🔁 Dos {doAno.length} que entraram em {ano}, <b>{doAnoFica.length} continua{doAnoFica.length !== 1 ? "m" : ""}</b> ({Math.round(doAnoFica.length / doAno.length * 100)}%).</>);
  }
  const dAtual = meses.find(d => d.k === mesAtual);
  const nomesTxt = arr => arr.slice(0, 4).map(c => c.nome).join(", ") + (arr.length > 4 ? "…" : "");
  const kpi = (l, v, sub, cor = P.roxo) => <div style={{ flex:"1 1 180px", background:"#F7F4FD", borderRadius:12, padding:"10px 14px", minWidth:0 }}>
    <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{l}</div>
    <div style={{ fontSize:19, fontWeight:900, color:cor, marginTop:2 }}>{v}</div>
    <div style={{ fontSize:11, color:P.suave, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }} title={sub}>{sub}</div></div>;
  const chip = (txt, tipo, onClick, key) => { const st = { in:["#E6F5EA", P.verde], out:["#FDECEA", P.vermelho], esp:["#FFF4E0", "#8A6500"] }[tipo];
    return <button key={key || txt} onClick={e => { e.stopPropagation(); onClick && onClick(); }} style={{ display:"block", width:"100%", textAlign:"left", border:"none", fontFamily:FONT,
      fontSize:11, fontWeight:700, padding:"3px 7px", borderRadius:6, marginTop:4, background:st[0], color:st[1], cursor: onClick ? "pointer" : "default" }}>{txt}</button>; };
  const aviso = (txt, botao, acao) => <div className="fin-noprint" style={{ margin:"12px 16px 0", background:"#FFF7E6", border:"1px solid #F2D49B", borderRadius:12, padding:"9px 14px", fontSize:12.5,
    display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}><span style={{ flex:"1 1 300px" }}>{txt}</span>{botao && <Btn primary onClick={acao}>{botao}</Btn>}</div>;
  // ordem dos quadros (↕ Organizar): fica salva em clientes._ordem, igual em todos os aparelhos
  const NOMES_BLOCO = { topo:"Números do topo", metas:"🎯 Suas metas", entraram:"🗓 Quando seus clientes ativos entraram", peso:"⚠️ Quanto cada cliente pesa",
    previsao:"🔮 Previsão", graficos:"📊 Gráficos", analise:"📝 Análise do ano", meses:"📅 Cartões dos meses" };
  const PADRAO_BLOCOS = ["topo", "metas", "entraram", "peso", "graficos", "analise", "previsao", "meses"];
  const salvaOrdem = clientes._ordem || {};
  const ordem = [...(salvaOrdem.ordem || []).filter(k => NOMES_BLOCO[k]), ...PADRAO_BLOCOS.filter(k => !(salvaOrdem.ordem || []).includes(k))];
  const ocultos = new Set(salvaOrdem.ocultos || []);
  const ordemVis = ordem.filter(k => !ocultos.has(k));
  const gravarOrdem = (novaOrdem, novosOcultos) => onSalvarCliente("_ordem", { ordem: novaOrdem, ocultos: [...novosOcultos] });
  const mover = (k, d) => { const o = [...ordem], i = o.indexOf(k), j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; gravarOrdem(o, ocultos); };
  const soltarEm = (de, para) => { if (!de || de === para) return; const o = ordem.filter(k => k !== de); o.splice(o.indexOf(para) + (ordem.indexOf(de) < ordem.indexOf(para) ? 1 : 0), 0, de); gravarOrdem(o, ocultos); };
  const alternar = k => { const n = new Set(ocultos); n.has(k) ? n.delete(k) : n.add(k); gravarOrdem(ordem, n); };
  const seta = (txt, on, fn, titulo) => <button onClick={fn} disabled={!on} title={titulo} style={{ border:`1px solid ${P.lilas}`, borderRadius:8, background:P.papel, color:P.roxo, fontFamily:FONT, fontSize:13, fontWeight:900,
    padding:"3px 10px", cursor: on ? "pointer" : "default", opacity: on ? 1 : .35 }}>{txt}</button>;
  const painelOrganizar = (
    <div style={{ padding:"12px 16px 16px" }}>
      <div style={{ background:P.lilasClaro, borderRadius:10, padding:"8px 12px", fontSize:12.5, color:P.roxo, marginBottom:10 }}>↕ Arraste os quadros pelo <b>⠿</b> ou use as setas. 👁 esconde ou mostra o quadro. Fica salvo nos seus aparelhos.</div>
      {ordem.map((k, i) => { const off = ocultos.has(k);
        return <div key={k} data-bloco={k} draggable onDragStart={e => { setArrasta(k); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", k); } catch {} }}
          onDragOver={e => { e.preventDefault(); if (sobre !== k) setSobre(k); }} onDragEnd={() => { setArrasta(null); setSobre(null); }}
          onDrop={e => { e.preventDefault(); soltarEm(arrasta, k); setArrasta(null); setSobre(null); }}
          style={{ display:"flex", alignItems:"center", gap:10, border:`2px dashed ${sobre === k && arrasta && arrasta !== k ? P.roxo2 : P.lilas}`, borderRadius:12, padding:"9px 12px", marginBottom:8,
            background: arrasta === k ? "#fff" : "#FBFAFE", opacity: arrasta === k ? .5 : off ? .55 : 1 }}>
          <span style={{ fontSize:18, color:P.suave, cursor:"grab", userSelect:"none" }} title="Arraste para mudar de lugar">⠿</span>
          <b style={{ fontSize:13, color: off ? P.suave : P.roxo, textDecoration: off ? "line-through" : "none" }}>{NOMES_BLOCO[k]}</b>
          {off && <span style={{ fontSize:11, color:P.suave }}>(escondido)</span>}
          <span style={{ marginLeft:"auto", display:"flex", gap:6 }}>
            {seta("↑", i > 0, () => mover(k, -1), "Subir")}{seta("↓", i < ordem.length - 1, () => mover(k, 1), "Descer")}
            <button onClick={() => alternar(k)} title={off ? "Mostrar" : "Esconder"} style={{ border:`1px solid ${P.lilas}`, borderRadius:8, background: off ? P.lilasClaro : P.papel, fontFamily:FONT, fontSize:12, padding:"3px 9px", cursor:"pointer" }}>{off ? "🙈" : "👁"}</button></span>
        </div>; })}
      <button onClick={() => gravarOrdem(PADRAO_BLOCOS, new Set())} style={{ border:"none", background:"none", padding:"4px 0", fontFamily:FONT, fontSize:11.5, fontWeight:700, color:P.roxo2, cursor:"pointer" }}>↺ voltar para a ordem original</button>
    </div>);
  const blocos = {
    topo: <>
      <div className="fin-noprint" style={{ display:"flex", gap:6, alignItems:"center", padding:"14px 16px 0", fontSize:11.5, fontWeight:700, color:P.suave }}>Contar:
        {[["ano", `Só ${ano}`], ["tudo", "Desde o início"]].map(([k, t]) => <button key={k} onClick={() => setPeriodo(k)} style={{ border:"none", borderRadius:999, padding:"5px 11px", fontFamily:FONT, fontSize:11.5, fontWeight:800, cursor:"pointer",
          background: periodo === k ? P.roxo : P.lilasClaro, color: periodo === k ? "#fff" : P.roxo }}>{t}</button>)}</div>
      <div style={{ display:"flex", gap:12, flexWrap:"wrap", padding:"10px 16px 14px" }}>
        {kpi("Clientes ativos", agora.length, `${brl(agora.reduce((t, c) => t + (c.valor || 0), 0))} por mês`)}
        {kpi(`Máximo em ${ano}`, maxN || "—", maxN ? faixaMeses(mesesMax) : "")}
        {kpi(`Entraram ${quando}`, `+${entraram.length}`, nomesTxt(entraram) || "ninguém com início nesse período", P.verde)}
        {kpi(`Saíram ${quando}`, sairam.length ? `−${sairam.length}` : "0", nomesTxt(sairam) || "ninguém encerrou 🎉", sairam.length ? P.vermelho : P.verde)}
        {kpi("Dos que entraram, ficaram", entraram.length ? `${ficaram.length} de ${entraram.length}` : "—",
          entraram.length ? `${Math.round(ficaram.length / entraram.length * 100)}% continuam${foram.length ? ` · saíram: ${nomesTxt(foram)}` : " 🎉"}` : "", P.roxo)}
      </div>
    </>,
    metas: <>
      {agora.length > 0 && <div style={{ margin:"0 16px 14px", border:`1px solid ${P.linha}`, borderRadius:12, padding:"10px 16px" }}>
        <div style={{ fontWeight:900, fontSize:13, color:P.roxo }}>🎯 Suas metas</div>
        <div style={{ fontSize:11, color:P.suave, marginBottom:8 }}>você define e o site mostra quanto falta</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))", gap:12 }}>
          {[["clientes", "Meta de clientes", agora.length, metaCli, x => String(x), "Meta de clientes ativos (quantos clientes):"], ["valor", "Meta de valor por mês", totalHoje, metaValor, x => brl(x).replace(/,00$/, ""), "Meta de valor por mês (R$):"]].map(([campo, rot, atual, meta, fmt, perg]) => {
            const pc = meta ? Math.min(100, atual / meta * 100) : 0, falta = Math.max(0, meta - atual);
            return <div key={campo} style={{ background:"#F7F4FD", borderRadius:12, padding:"10px 14px" }}>
              <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{rot}</div>
              {meta ? <>
                <div style={{ fontSize:19, fontWeight:900, color:P.roxo, margin:"2px 0 6px" }}>{fmt(atual)} de {fmt(meta)}</div>
                <div style={{ height:12, background:"#E5DEF6", borderRadius:6, overflow:"hidden" }}><div style={{ height:"100%", width:`${pc}%`, background:"linear-gradient(90deg,#7B4FD6,#3B1C7E)", borderRadius:6 }}/></div>
                <div style={{ fontSize:11.5, color:P.suave, marginTop:5 }}>{falta > 0 ? <>faltam <b style={{ color:P.tinta }}>{campo === "valor" ? brl(falta) : `${falta} cliente${falta > 1 ? "s" : ""}`}</b> · {Math.round(pc)}%{campo === "valor" && ticket ? <> · uns <b style={{ color:P.tinta }}>{Math.ceil(falta / ticket)} cliente{Math.ceil(falta / ticket) > 1 ? "s" : ""}</b> no ticket médio</> : ""}</> : <b style={{ color:P.verde }}>meta batida! 🎉</b>}
                  {" · "}<button onClick={() => mudarMeta(campo, perg, meta)} style={{ border:"none", background:"none", padding:0, fontFamily:FONT, fontSize:11.5, fontWeight:800, color:P.roxo2, cursor:"pointer" }}>✎ mudar meta</button></div>
              </> : <div style={{ marginTop:6 }}><span className="fin-noprint"><Btn onClick={() => mudarMeta(campo, perg, 0)}>+ Definir meta</Btn></span><span className="fin-print-so" style={{ fontSize:12, color:P.suave }}>sem meta definida</span></div>}
            </div>; })}
        </div>
      </div>}
    </>,
    entraram: <>
      {agora.length > 0 && <div style={{ margin:"0 16px 14px", border:`1px solid ${P.linha}`, borderRadius:12, padding:"10px 16px" }}>
        <div style={{ fontWeight:900, fontSize:13, color:P.roxo }}>🗓 Quando seus clientes ativos entraram</div>
        <div style={{ fontSize:11, color:P.suave, marginBottom:6 }}>os {agora.length} clientes de hoje, separados pelo ano em que começaram (com o mês)</div>
        {anosEnt.map(a => { const l = porAno[a]; return (
          <div key={a} className="fin-ano-ent" style={{ display:"grid", gridTemplateColumns:"64px minmax(80px,200px) 64px 1fr", gap:10, alignItems:"center", padding:"7px 0", borderTop:`1px solid ${P.linha}` }}>
            <b style={{ fontSize: a === "sem data" ? 12 : 15, color: a === "sem data" ? P.suave : P.roxo }}>{a}</b>
            <div style={{ height:12, background:P.lilasClaro, borderRadius:4 }}><div style={{ height:"100%", width:`${l.length / maxAno * 100}%`, background: a === "sem data" ? P.suave : "#5B3FB0", borderRadius:4 }}/></div>
            <span><b style={{ fontSize:15 }}>{l.length}</b> <span style={{ fontSize:11, color:P.suave }}>{Math.round(l.length / agora.length * 100)}%</span></span>
            <div style={{ display:"flex", flexWrap:"wrap", gap:5 }}>{l.map(c => <span key={c.id} title={c.iniAuto ? "Sem início do contrato: usei o 1º pagamento" : ""} style={{ fontSize:11.5, fontWeight:700, background:"#F2EEFB", color:P.roxo, borderRadius:6, padding:"3px 8px" }}>
              {c.nome}{c.ini && <span style={{ color:P.suave, fontWeight:600 }}> {mesCurto(c.ini)}</span>}</span>)}</div>
          </div>); })}
        <div style={{ background:"#F7F4FD", borderRadius:10, padding:"7px 12px", fontSize:12.5, marginTop:6 }}>💡 <b>{maisDeAno} dos {agora.length}</b> clientes de hoje estão com você há mais de 1 ano.{desteAno ? <> <b>{desteAno}</b> entraram em {hoje.getFullYear()}.</> : ""}</div>
      </div>}
    </>,
    peso: <>
      {agora.length > 1 && totalHoje > 0 && <div style={{ margin:"0 16px 14px", border:`1px solid ${P.linha}`, borderRadius:12, padding:"10px 16px" }}>
        <div style={{ fontWeight:900, fontSize:13, color:P.roxo }}>⚠️ Quanto cada cliente pesa no faturamento</div>
        <div style={{ fontSize:11, color:P.suave }}>do total de {brl(totalHoje)} por mês</div>
        <div style={{ display:"flex", height:20, borderRadius:6, overflow:"hidden", gap:2, margin:"8px 0 4px" }}>
          {top3.map((c, i) => <div key={c.id} title={`${c.nome}: ${Math.round(pctDe(c.valor || 0))}%`} style={{ width:`${pctDe(c.valor || 0)}%`, background:["#3B1C7E", "#5B3FB0", "#7B62C9"][i] }}/>)}
          <div style={{ flex:1, background:"#D9CFF2" }}/></div>
        <div style={{ fontSize:11.5, color:P.suave, marginBottom:6 }}><b style={{ color:P.roxo }}>{top3.length} maiores: {Math.round(pctDe(top3v))}%</b> ({brl(top3v)}){pesos.length > 3 ? ` · os outros ${pesos.length - 3}: ${Math.round(100 - pctDe(top3v))}%` : ""}</div>
        {(verTodos ? pesos : pesos.slice(0, 5)).map(c => <div key={c.id} className="fin-peso" style={{ display:"grid", gridTemplateColumns:"minmax(110px,200px) 1fr 100px 44px", gap:10, alignItems:"center", padding:"5px 0", borderTop:`1px solid ${P.linha}`, fontSize:12.5, fontWeight:700 }}>
          <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.nome}</span>
          <div style={{ height:10, background:P.lilasClaro, borderRadius:4 }}><div style={{ height:"100%", width:`${(c.valor || 0) / (maior.valor || 1) * 100}%`, background:"#5B3FB0", borderRadius:4 }}/></div>
          <span style={{ textAlign:"right", color:P.suave, fontWeight:600 }}>{brl(c.valor || 0)}</span><b style={{ textAlign:"right", color:P.roxo }}>{Math.round(pctDe(c.valor || 0))}%</b></div>)}
        {pesos.length > 5 && <button className="fin-noprint" onClick={() => setVerTodos(x => !x)} style={{ border:"none", background:"none", padding:"6px 0 0", fontFamily:FONT, fontSize:12, fontWeight:800, color:P.roxo2, cursor:"pointer" }}>{verTodos ? "ver menos" : `+ ver os outros ${pesos.length - 5}`}</button>}
        <div style={{ background: pctDe(maior.valor || 0) > 20 ? "#FDECEA" : "#FFF4E0", color: pctDe(maior.valor || 0) > 20 ? "#9B2C22" : "#6B4A00", borderRadius:10, padding:"7px 12px", fontSize:12.5, marginTop:8 }}>
          💡 Se <b>{maior.nome}</b> sair, o valor por mês cai para <b>{brl(totalHoje - (maior.valor || 0))}</b> (−{Math.round(pctDe(maior.valor || 0))}%).{" "}
          {pctDe(maior.valor || 0) > 20 ? <>Esse cliente passa de 20% sozinho: vale cuidar bem dele e buscar outros para diluir o risco.</> : <>Ninguém passa de 20% sozinho: a carteira está bem dividida 👍</>}</div>
      </div>}
    </>,
    previsao: <>
      {agora.length > 0 && totalHoje > 0 && <div style={{ margin:"0 16px 14px", border:`1px solid ${P.linha}`, borderRadius:12, padding:"10px 16px" }}>
        <div style={{ fontWeight:900, fontSize:13, color:P.roxo }}>🔮 Previsão</div>
        <div style={{ fontSize:11, color:P.suave, marginBottom:8 }}>se os clientes de hoje continuarem</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:12 }}>
          {[[`${anoProx} fatura`, brl(totalHoje * 12), `${brl(totalHoje)} × 12 meses`], ["Cada cliente novo acrescenta", `+${brl(ticket * 12)}`, `no ano, no ticket médio de ${brl(ticket)}`],
            ...(metaValor > totalHoje ? [[`Batendo a meta de ${brl(metaValor).replace(/,00$/, "")}`, brl(metaValor * 12), `em ${anoProx} (+${brl((metaValor - totalHoje) * 12)})`]] : [])].map(([l, v, sub]) =>
            <div key={l} style={{ background:"#F7F4FD", borderRadius:12, padding:"10px 14px" }}>
              <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{l}</div>
              <div style={{ fontSize:20, fontWeight:900, color:P.roxo, marginTop:2 }}>{v}</div><div style={{ fontSize:11.5, color:P.suave }}>{sub}</div></div>)}
        </div>
        <div style={{ marginTop:10, border:`1px dashed ${P.lilas}`, borderRadius:12, padding:"8px 14px", fontSize:13, display:"flex", gap:"6px 10px", alignItems:"center", flexWrap:"wrap" }}>
          🧮 <b>E se…</b> entrarem
          <input value={seN} onChange={e => setSeN(e.target.value)} inputMode="numeric" style={{ width:46, border:`1px solid ${P.lilas}`, borderRadius:8, padding:"5px 8px", fontFamily:FONT, fontSize:13, fontWeight:700, background:P.papel, color:P.tinta }}/>
          cliente{seNum !== 1 ? "s" : ""} de
          <input value={seV} placeholder={num(Math.round(ticket))} onChange={e => setSeV(e.target.value)} inputMode="decimal" style={{ width:100, border:`1px solid ${P.lilas}`, borderRadius:8, padding:"5px 8px", fontFamily:FONT, fontSize:13, fontWeight:700, background:P.papel, color:P.tinta }}/>
          por mês → {anoProx} fatura <b style={{ color:P.verde }}>{brl((totalHoje + seNum * seVal) * 12)}</b> <span style={{ color:P.suave }}>(+{brl(seNum * seVal * 12)})</span>
        </div>
      </div>}
    </>,
    graficos: <>
      {vis.length > 0 && <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))", gap:12, padding:"0 16px 14px" }}>
        <GraficoClientes meses={vis} max={maxN}/>
        <GraficoEntraSai meses={vis}/>
      </div>}
    </>,
    analise: <>
      {analise.length > 0 && <div style={{ margin:"0 16px 14px", border:`1px solid ${P.linha}`, borderRadius:12, padding:"10px 16px" }}>
        <div style={{ fontWeight:900, fontSize:13, color:P.roxo }}>Análise de {ano}</div>
        <ul style={{ margin:"4px 0 0", paddingLeft:20 }}>{analise.map((t, i) => <li key={i} style={{ fontSize:12.5, margin:"6px 0", lineHeight:1.45 }}>{t}</li>)}</ul></div>}
    </>,
    meses: <>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(170px,1fr))", gap:10, padding:"0 16px 16px" }}>
        {meses.filter(d => !d.futuro && (d.at.length || d.saiu.length)).map(d => {
          return (
          <div key={d.m} role="button" tabIndex={0} onClick={() => onPick && onPick(d.m)} onKeyDown={e => { if (e.key === "Enter") onPick && onPick(d.m); }} title={`Abrir ${d.nome}`}
            style={{ border:`1px solid ${P.linha}`, borderRadius:12, padding:10, cursor:"pointer" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", fontSize:12, color:P.suave, fontWeight:700 }}>
              {d.nome.slice(0, 3)}<b style={{ color:P.roxo, fontSize:18 }}>{d.at.length}</b></div>
            <div style={{ fontSize:12.5, fontWeight:800, color:P.tinta, margin:"2px 0 2px" }}>{brl(d.valor)}</div>
            {d.entrou.map(c => chip(`+ ${c.nome}`, "in", pag[`${c.id}|${d.k}`] && (() => onVerLinhas(d.m, pag[`${c.id}|${d.k}`], `${c.nome} em ${d.nome.toLowerCase()}`)), "in" + c.id))}
            {d.saiu.map(c => chip(`− ${c.nome} (encerrou)`, "out", null, "out" + c.id))}
            {!d.entrou.length && !d.saiu.length && <div style={{ fontSize:11, color:P.suave, marginTop:4 }}>sem mudanças</div>}
          </div>); })}
      </div>
      <div style={{ fontSize:10.5, color:P.suave, padding:"0 16px 12px" }}><b>Entrou</b> = mês do “Início do contrato” (se estiver vazio, o mês do primeiro pagamento). <b>Saiu</b> = mês em que você encerrou o contrato (👥 Clientes → ☰ Editar).
        <b> Valor do mês</b> = soma do valor mensal dos clientes ativos naquele mês.</div>
    </>,
  };
  return (
    <div ref={raiz} style={caixaBloco}>
      <Cabeca titulo="💜 Balanço ai.go" sub={`${ano} · baseado na aba Clientes`}>
        {cls.length > 0 && (organizar ? <Btn primary onClick={() => setOrganizar(false)} style={{ padding:"6px 12px" }}>✓ Pronto</Btn> : <HeadBtn onClick={() => setOrganizar(true)}>↕ Organizar</HeadBtn>)}
        {cls.length > 0 && !organizar && <HeadBtn onClick={() => { setVerTodos(true); setTimeout(() => exportarPDF(raiz.current, `Balanco ai.go ${ano}`), 120); }}>📄 Exportar PDF</HeadBtn>}
        <HeadBtn onClick={() => setJuntar(true)}>🔗 Juntar nomes{soltos.size ? ` (${soltos.size})` : ""}</HeadBtn></Cabeca>
      {!cls.length ? <div style={{ padding:22, fontSize:12.5, color:P.suave, textAlign:"center" }}>Cadastre seus clientes na aba 👥 Clientes para ver o balanço.</div> : <>
      {soltos.size > 0 && aviso(<>🔗 <b>{soltos.size} nome{soltos.size > 1 ? "s" : ""} nas receitas</b> ainda não {soltos.size > 1 ? "estão ligados" : "está ligado"} a um cliente. Enquanto isso, esses pagamentos não contam.</>, "Juntar nomes", () => setJuntar(true))}
      {semInicio.length > 0 && aviso(<>🗓 <b>{semInicio.length} cliente{semInicio.length > 1 ? "s" : ""} sem “Início do contrato”</b> e sem nenhuma receita ligada ({nomesTxt(semInicio)}). Preencha o início em 👥 Clientes → ☰ Editar ou junte o nome em 🔗 Juntar nomes.</>)}
      {organizar ? painelOrganizar : ordemVis.map(k => <Fragment key={k}>{blocos[k]}</Fragment>)}
      </>}
      {rodapePDF(`Balanço ai.go ${ano} · ${periodo === "tudo" ? "contando desde o início" : `contando só ${ano}`}`)}
      {juntar && <JuntarNomes clientes={clientes} rows={rows} onSalvarCliente={onSalvarCliente} setMsg={setMsg} onFechar={() => setJuntar(false)}/>}
    </div>
  );
}

// ── 🎄 Datas temáticas (Natal, Páscoa, Dia das Mães…): quanto custou, quanto entrou e o que sobrou ──
const DATAS_PADRAO = ["Natal", "Páscoa", "Dia das Mães", "Dia dos Pais", "Dia das Crianças"];
const ICONE_DATA = { natal:"🎄", pascoa:"🐰", "dia das maes":"💐", "dia dos pais":"👔", "dia das criancas":"🧸", "dia dos namorados":"💘", carnaval:"🎭", halloween:"🎃", "black friday":"🛍️", "festa junina":"🌽" };
const iconeData = n => ICONE_DATA[semAcento(n)] || "📅";
const daData = (r, n) => { const k = semAcento(n);
  return [r.categoria, r.servico, r.tipo, r.classeExtra].some(v => semAcento(v) === k) || ` ${semAcento(r.descricao)} `.includes(` ${k} `); };

// cada data com a sua cor (fundo do destaque, cor forte, cor clara)
const TEMA_DATA = { natal:["#B3261E", "#6E1410", "#FDECEA"], pascoa:["#7B4FC9", "#C46FA8", "#F4EEFD"], "dia das maes":["#C2185B", "#E8709C", "#FDE9F1"],
  "dia dos pais":["#1F4E9A", "#4F7FD9", "#E8F0FD"], "dia das criancas":["#E08A00", "#F2B33D", "#FFF4DE"], "dia dos namorados":["#C62844", "#E9677C", "#FDEAEE"],
  "black friday":["#1E1B24", "#433D4D", "#F1F0F4"], halloween:["#D35400", "#8E3B00", "#FDF0E6"], carnaval:["#8E24AA", "#C2185B", "#F6EAFB"], "festa junina":["#C0582A", "#8A3A16", "#FCF0E8"] };
const temaData = n => TEMA_DATA[semAcento(n)] || [P.roxo, P.roxo2, "#F3EEFD"];

function DatasTematicas({ rows, ano, onPick, clientes, onSalvarDatas, onEditRow, onAddRow, onRemoveRow }) {
  const salvas = clientes._datas?.info;
  const lista = salvas ? salvas.split("|").filter(Boolean) : DATAS_PADRAO;
  // Natal: o que cai em janeiro conta para o Natal do ano anterior (é quando chega a fatura)
  const ehNatal = n => semAcento(n).includes("natal");
  const doAno = (r, n, a) => ehNatal(n) ? (r.mes.startsWith(`${a}-`) && r.mes.slice(5) !== "01") || r.mes === `${a + 1}-01` : r.mes.startsWith(`${a}-`);
  const conta = (n, a) => { const rs = rows.filter(r => doAno(r, n, a) && daData(r, n));
    const gastos = rs.filter(r => r.secao !== "receita"), rec = rs.filter(r => r.secao === "receita");
    const g = gastos.reduce((t, r) => t + r.valor, 0), e = rec.reduce((t, r) => t + r.valor, 0);
    return { n, rs, gastos, rec, g, e, res: e - g }; };
  const dados = lista.map(n => ({ ...conta(n, ano), ant: conta(n, ano - 1) }));
  const primeira = (dados.find(d => d.rs.length) || dados[0])?.n;
  const [aberta, setAberta] = useState(null);
  const det = dados.find(d => d.n === (aberta && lista.includes(aberta) ? aberta : primeira));
  function nova() {
    const n = (window.prompt("Nome da data temática (ex.: Dia dos Namorados, Black Friday):") || "").trim().replace(/\s+/g, " ");
    if (!n || lista.some(x => semAcento(x) === semAcento(n))) return;
    const nome = n[0].toUpperCase() + n.slice(1); onSalvarDatas([...lista, nome]); setAberta(nome);
  }
  const tirar = n => window.confirm(`Tirar "${n}" desta aba? (os lançamentos não são apagados)`) && onSalvarDatas(lista.filter(x => x !== n));
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      {/* escolha da data: chips grandes */}
      <div style={{ display:"flex", gap:10, flexWrap:"wrap", alignItems:"stretch" }}>
        {dados.map(d => { const [c1] = temaData(d.n), on = det?.n === d.n;
          return (
            <button key={d.n} onClick={() => setAberta(d.n)} style={{ border:`2px solid ${on ? c1 : P.linha}`, background: on ? c1 : P.papel, color: on ? "#fff" : P.tinta,
              borderRadius:14, padding:"9px 14px", fontFamily:FONT, cursor:"pointer", textAlign:"left", minWidth:150, opacity: d.rs.length || on ? 1 : .55 }}>
              <div style={{ fontSize:14, fontWeight:800 }}>{iconeData(d.n)} {d.n}</div>
              <div style={{ fontSize:11, fontWeight:700, marginTop:2, color: on ? "rgba(255,255,255,.85)" : d.rs.length ? (d.res >= 0 ? P.verde : P.vermelho) : P.suave }}>
                {d.rs.length ? `${d.res >= 0 ? "sobrou" : "faltou"} ${brl(Math.abs(d.res))}` : "nada lançado"}</div>
            </button>
          ); })}
        <button onClick={nova} style={{ border:`2px dashed ${P.lilas}`, background:"transparent", color:P.roxo, borderRadius:14, padding:"9px 16px", fontFamily:FONT, fontSize:13, fontWeight:800, cursor:"pointer" }}>＋ Nova data</button>
      </div>

      {det && (() => { const [c1, c2, c3] = temaData(det.n), mx = Math.max(det.g, det.e, 1), a = det.ant;
        const chaves = ehNatal(det.n) ? [...MESES.slice(1).map((_, k) => mesKey(ano, k + 1)), mesKey(ano + 1, 0)] : MESES.map((_, k) => mesKey(ano, k));
        const por = chaves.map(mk => { const rs = det.rs.filter(r => r.mes === mk), i = +mk.slice(5) - 1, outroAno = +mk.slice(0, 4) !== ano;
          return { m: MESES[i], i, mk, rot: MESES[i].slice(0, 3) + (outroAno ? `/${mk.slice(2, 4)}` : ""), outroAno,
            g: rs.filter(r => r.secao !== "receita").reduce((t, r) => t + r.valor, 0), e: rs.filter(r => r.secao === "receita").reduce((t, r) => t + r.valor, 0) }; });
        const mxm = Math.max(1, ...por.flatMap(x => [x.g, x.e])), usados = por.filter(x => x.g || x.e);
        return (
        <div style={{ borderRadius:18, overflow:"hidden", border:`1px solid ${P.linha}`, background:P.papel }}>
          <div style={{ background:`linear-gradient(120deg, ${c1}, ${c2})`, color:"#fff", padding:"22px 24px", display:"flex", gap:18, alignItems:"center", flexWrap:"wrap", position:"relative" }}>
            <div style={{ fontSize:58, lineHeight:1 }}>{iconeData(det.n)}</div>
            <div style={{ flex:"1 1 220px" }}>
              <div style={{ fontSize:12, fontWeight:800, letterSpacing:".12em", textTransform:"uppercase", opacity:.85 }}>Data temática · {ano}</div>
              <div style={{ fontSize:30, fontWeight:900, letterSpacing:".02em" }}>{det.n}</div>
              <div style={{ fontSize:12.5, opacity:.9 }}>{det.gastos.length} gasto{det.gastos.length !== 1 ? "s" : ""} · {det.rec.length} entrada{det.rec.length !== 1 ? "s" : ""}</div>
            </div>
            <div style={{ background:"rgba(255,255,255,.16)", borderRadius:14, padding:"12px 18px", textAlign:"right" }}>
              <div style={{ fontSize:11, fontWeight:800, letterSpacing:".1em", textTransform:"uppercase", opacity:.85 }}>{det.res >= 0 ? "Sobrou" : "Faltou"}</div>
              <div style={{ fontSize:30, fontWeight:900 }}>{brl(Math.abs(det.res))}</div>
              {det.g > 0 && det.e > 0 && <div style={{ fontSize:11.5, opacity:.9 }}>cada R$ 1 gasto trouxe {brl(det.e / det.g)}</div>}
            </div>
            <button onClick={() => tirar(det.n)} title="Tirar esta data da aba" style={{ position:"absolute", top:8, right:12, border:"none", background:"none", color:"rgba(255,255,255,.75)", cursor:"pointer", fontFamily:FONT, fontSize:11 }}>✕ tirar</button>
          </div>
          {!det.rs.length ? <div style={{ padding:"22px 24px", fontSize:13, color:P.suave }}>
              Nada lançado em {ano}{a.rs.length ? ` (em ${ano - 1}: gastou ${brl(a.g)}, entrou ${brl(a.e)})` : ""}. Use o botão <b>＋ Adicionar</b> abaixo, ou a categoria <b>{det.n}</b> nos meses.</div> : <>
          <div style={{ display:"flex", flexWrap:"wrap", gap:0, borderBottom:`1px solid ${P.linha}` }}>
            {[["Gastou", det.g, a.g, P.vermelho, true], ["Entrou", det.e, a.e, P.verde, false]].map(([t, v, va, cor, gasto], k) => (
              <div key={t} style={{ flex:"1 1 260px", padding:"16px 24px", borderLeft: k ? `1px solid ${P.linha}` : "none" }}>
                <div style={{ fontSize:11, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{t}</div>
                <div style={{ fontSize:26, fontWeight:900, color:cor }}>{brl(v)}</div>
                <div style={{ height:10, background:c3, borderRadius:99, marginTop:8, overflow:"hidden" }}><div style={{ width:`${v / mx * 100}%`, height:"100%", background:cor, borderRadius:99 }}/></div>
                <div style={{ fontSize:11.5, color:P.suave, marginTop:6 }}>{ano - 1}: <b style={{ color:P.tinta }}>{brl(va)}</b>
                  {va > 0 && <span style={{ fontWeight:800, color: (v > va) === gasto ? P.vermelho : P.verde }}> {v > va ? "▲" : "▼"} {Math.abs((v - va) / va * 100).toFixed(0)}%</span>}</div>
              </div>
            ))}
          </div>
          {usados.length > 0 && <div style={{ padding:"14px 24px", borderBottom:`1px solid ${P.linha}`, background:c3 }}>
            <div style={{ fontSize:11, fontWeight:800, letterSpacing:".08em", color:c1, textTransform:"uppercase", marginBottom:8 }}>Mês a mês</div>
            <div style={{ display:"flex", gap:18, alignItems:"flex-end", flexWrap:"wrap" }}>
              {usados.map(x => (
                <div key={x.mk} onClick={() => !x.outroAno && onPick(x.i)} style={{ cursor: x.outroAno ? "default" : "pointer", textAlign:"center" }} title={x.outroAno ? `${x.m} de ${x.mk.slice(0, 4)}: conta para o Natal de ${ano}` : `Abrir ${x.m}`}>
                  <div style={{ display:"flex", gap:4, alignItems:"flex-end", height:70, justifyContent:"center" }}>
                    <div title={`Gastou ${brl(x.g)}`} style={{ width:16, height:`${x.g / mxm * 100}%`, minHeight: x.g ? 3 : 0, background:P.vermelho, borderRadius:"4px 4px 0 0" }}/>
                    <div title={`Entrou ${brl(x.e)}`} style={{ width:16, height:`${x.e / mxm * 100}%`, minHeight: x.e ? 3 : 0, background:P.verde, borderRadius:"4px 4px 0 0" }}/>
                  </div>
                  <div style={{ fontSize:11, fontWeight:800, color:P.tinta, marginTop:4 }}>{x.rot}</div>
                </div>
              ))}
              <div style={{ fontSize:11, color:P.suave, marginLeft:"auto" }}><span style={{ color:P.vermelho }}>■</span> gastou &nbsp; <span style={{ color:P.verde }}>■</span> entrou</div>
            </div>
          </div>}
          </>}
          <div style={{ display:"flex", flexDirection:"column", gap:14, padding:"16px 18px 18px" }}>
            <TabelaData nome={det.n} ano={ano} l={det.gastos} cor={c1} onEdit={onEditRow} onRemove={onRemoveRow} onAdd={onAddRow}/>
            <TabelaData nome={det.n} ano={ano} l={det.rec} cor={c1} receita onEdit={onEditRow} onRemove={onRemoveRow} onAdd={onAddRow}/>
          </div>
        </div>
      ); })()}

      <div style={{ fontSize:11.5, color:P.suave }}>Somando todas as datas em {ano}: gastou <b style={{ color:P.vermelho }}>{brl(dados.reduce((t, d) => t + d.g, 0))}</b> ·
        entrou <b style={{ color:P.verde }}>{brl(dados.reduce((t, d) => t + d.e, 0))}</b>. Entra aqui tudo que tem a categoria, o serviço ou o nome da data na descrição.</div>
    </div>
  );
}

// Tabela editável de uma data temática: são os mesmos lançamentos dos meses (editar aqui = editar lá)
function TabelaData({ nome, ano, l, cor, receita, onEdit, onRemove, onAdd }) {
  const ordem = [...l].sort((a, b) => a.mes.localeCompare(b.mes) || (+a.dia || 99) - (+b.dia || 99) || (a.ord || 0) - (b.ord || 0));
  const pago = l.filter(r => r.status === "pago").reduce((t, r) => t + r.valor, 0), total = l.reduce((t, r) => t + r.valor, 0);
  const th = { background:"#F1ECFB", color:P.tinta, fontSize:10.5, fontWeight:800, padding:"6px 6px", borderRight:`1px solid ${P.papel}`, whiteSpace:"nowrap", textAlign:"left" };
  const td = { borderBottom:`1px solid ${P.linha}`, borderRight:`1px solid ${P.linha}`, padding:0 };
  function adicionar() {
    const hoje = new Date(), mes = hoje.getFullYear() === ano ? mesKey(ano, hoje.getMonth()) : mesKey(ano, 11);
    if (!receita && !listaCat("empresa").includes(nome)) CAT_EXTRA.empresa = [...CAT_EXTRA.empresa, nome];
    if (receita && !opcoesChip("servico").includes(nome)) CHIP_EXTRA.servico = [...CHIP_EXTRA.servico, nome];
    onAdd(receita ? { secao:"receita", mes, dia: hoje.getFullYear() === ano ? hoje.getDate() : "", status:"pago", servico:nome }
      : { secao:"extra", mes, dia: hoje.getFullYear() === ano ? hoje.getDate() : "", status:"nao_pago", categoria:nome, forma:"Pix" });
  }
  return (
    <div style={{ border:`1px solid ${P.linha}`, borderRadius:12, overflow:"hidden" }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 12px", background: receita ? "#EEF8F0" : "#FFF1F0", flexWrap:"wrap" }}>
        <b style={{ fontSize:12, letterSpacing:".07em", textTransform:"uppercase", color: receita ? P.verde : P.vermelho }}>
          {receita ? `💰 O que entrou com ${nome}` : `🛍️ Compras de ${nome}`}</b>
        <span style={{ fontSize:11, color:P.suave }}>{l.length} {l.length === 1 ? "item" : "itens"}</span>
        {l.length > 0 && (() => { const n = l.filter(r => r.conferido).length;
          return <span style={{ display:"inline-flex", alignItems:"center", gap:8, fontSize:11.5, fontWeight:700, color: n === l.length ? P.verde : P.suave }}>
            <span style={{ background:P.papel, borderRadius:999, padding:"3px 10px" }}>✓ {n} de {l.length} conferidos</span>
            {n > 0 && <button onClick={() => window.confirm(`Desmarcar os ${n} conferidos?`) && l.filter(r => r.conferido).forEach(r => onEdit(r.id, { conferido:false }))}
              style={{ border:"none", background:"none", color:P.roxo2, cursor:"pointer", fontFamily:FONT, fontSize:11, fontWeight:700, padding:0 }}>desmarcar todos</button>}</span>; })()}
        <button onClick={adicionar} style={{ marginLeft:"auto", border:"none", background:cor, color:"#fff", borderRadius:8, padding:"5px 12px",
          fontFamily:FONT, fontSize:11.5, fontWeight:800, cursor:"pointer" }}>＋ Adicionar {receita ? "entrada" : "compra"}</button>
      </div>
      {l.length > 0 && <div style={{ overflowX:"auto" }}>
        <table style={{ borderCollapse:"collapse", width:"100%", minWidth:760, fontFamily:FONT }}>
          <thead><tr>
            <th style={{ ...th, width:38, textAlign:"center" }} title="Marque quando conferir com a agenda">✓</th>
            <th style={{ ...th, width:74 }}>Mês</th><th style={{ ...th, width:44, textAlign:"center" }}>Dia</th><th style={th}>Descrição</th>
            <th style={{ ...th, width:110, textAlign:"right" }}>Valor</th><th style={{ ...th, width:120 }}>Forma</th><th style={{ ...th, width:110 }}>Status</th>
            <th style={{ ...th, width:170 }}>{receita ? "Serviço" : "Categoria"}</th><th style={{ ...th, width:26, borderRight:"none" }}/>
          </tr></thead>
          <tbody>
            {ordem.map(r => { const set = patch => onEdit(r.id, patch);
              return (
                <tr key={r.id} className="fin-row" style={{ background: r.conferido ? "#EFF8F1" : undefined }}>
                  <td style={{ ...td, textAlign:"center", background: r.conferido ? "#EFF8F1" : undefined }}>
                    <input type="checkbox" checked={!!r.conferido} onChange={e => set({ conferido:e.target.checked })} title={r.conferido ? "Conferido com a agenda" : "Marcar como conferido"}
                      aria-label={`Conferido: ${r.descricao || "lançamento"}`} style={{ width:17, height:17, accentColor:"#1E9E4A", cursor:"pointer", verticalAlign:"middle" }}/></td>
                  <td style={td}><select className="fin-cell" value={r.mes.slice(5)} onChange={e => set({ mes:`${r.mes.slice(0, 4)}-${e.target.value}` })} style={{ ...cellBase, cursor:"pointer" }}>
                    {MESES.map((m, i) => <option key={m} value={pad(i + 1)}>{m.slice(0, 3)}{+r.mes.slice(0, 4) !== ano ? `/${r.mes.slice(2, 4)}` : ""}</option>)}</select></td>
                  <td style={td}><TextCell value={r.dia} align="center" placeholder="—" onChange={v => set({ dia:v.replace(/\D/g, "").slice(0, 2) })}/></td>
                  <td style={td}><TextCell value={r.descricao} bold placeholder={receita ? "Ex.: Ensaio família Silva" : "Ex.: Árvore, luzes, figurino…"} onChange={v => set({ descricao:v })}/></td>
                  <td style={td}><MoneyCell value={r.valor} onChange={v => set({ valor:v })}/></td>
                  <td style={td}><ChipSelect field="forma" value={r.forma} onChange={v => set({ forma:v })}/></td>
                  <td style={td}><ChipSelect field="status" value={r.status} onChange={v => set({ status:v })}/></td>
                  <td style={td}>{receita ? <ChipSelect field="servico" value={r.servico} onChange={v => set({ servico:v })}/>
                    : <CatSelect value={r.categoria} espaco="empresa" onChange={v => set({ categoria:v })}/>}</td>
                  <td style={{ ...td, borderRight:"none", textAlign:"center" }}>
                    <button className="fin-del" onClick={() => onRemove(r.id)} title="Excluir (some também do mês)" style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer", fontSize:12, padding:"2px 6px" }}>✕</button></td>
                </tr>
              ); })}
          </tbody>
        </table>
      </div>}
      <div style={{ display:"flex", flexWrap:"wrap", borderTop:`1px solid ${P.linha}` }}>
        <Total label={receita ? "Recebido" : "Pago"} value={pago} color={P.verde}/>
        {!receita && <Total label="Não pago" value={total - pago} color={P.vermelho} highlight={total - pago > 0}/>}
        <Total label={receita ? "Total que entrou" : `Total gasto com ${nome}`} value={total} color={receita ? P.verde : P.tinta}/>
      </div>
    </div>
  );
}


// ── números de anos antigos, colados da planilha ──
const COLS_HIST = [["mkt", "Marketing"], ["foto", "Fotografia"], ["ent", "Entrou (total)"], ["sai", "Saiu"], ["inv", "Investimento"], ["", "não usar"]];
const mesDoTexto = t => { const x = semAcento(t || "").replace(/[^a-z]/g, ""); if (x.length < 3) return -1; return MESES.findIndex(m => semAcento(m).startsWith(x.slice(0, 3)) && semAcento(m).slice(0, x.length) === x.slice(0, Math.min(x.length, semAcento(m).length))); };
const colDoTitulo = t => { const x = semAcento(t || ""); return x.includes("market") ? "mkt" : x.includes("foto") ? "foto" : /entrada|entrou|total|receita|faturamento/.test(x) ? "ent"
  : /said|saiu|gasto|despesa|custo/.test(x) ? "sai" : x.includes("invest") ? "inv" : ""; };
function lerColado(txt) {
  const linhas = String(txt || "").split(/\r?\n/).filter(l => l.trim()).map(l => (l.includes("\t") ? l.split("\t") : l.trim().split(/\s{2,}/)).map(c => c.trim()));
  let titulo = null; const meses = [];
  linhas.forEach(cs => { const i = cs.findIndex(c => mesDoTexto(c) >= 0 && !/\d/.test(c));
    if (i < 0) { if (!meses.length && cs.some(c => colDoTitulo(c))) titulo = cs; return; }
    meses.push({ m: mesDoTexto(cs[i]), i, vals: cs.slice(i + 1) }); });
  if (!meses.length) return null;
  const n = Math.max(...meses.map(x => x.vals.length)), i0 = meses[0].i;
  const padrao = ["mkt", "foto", "ent", "sai", "inv"];
  const cols = Array.from({ length:n }, (_, j) => titulo ? colDoTitulo(titulo[i0 + 1 + j]) : (padrao[j] || ""));
  return { cols, meses: meses.map(x => ({ m: x.m, vals: x.vals.map(v => /\d/.test(v) ? parseValor(v) : null) })), titulo: !!titulo };
}
const entDoMes = o => !o ? null : o.ent != null ? o.ent : (o.mkt != null || o.foto != null) ? (o.mkt || 0) + (o.foto || 0) : null;
function ColarAnos({ hist, onSalvar, onFechar }) {
  const anoHoje = new Date().getFullYear(), anos = [4, 3, 2, 1].map(d => anoHoje - d);
  const [ano, setAno] = useState(anoHoje - 1), [txt, setTxt] = useState(""), [cols, setCols] = useState(null);
  const lido = useMemo(() => lerColado(txt), [txt]);
  useEffect(() => { setCols(lido ? lido.cols : null); }, [lido]);
  const c = cols || lido?.cols || [];
  const dados = lido ? MESES.map((_, m) => { const x = lido.meses.find(y => y.m === m); if (!x) return {}; const o = {};
    c.forEach((k, j) => { if (k && x.vals[j] != null) o[k] = x.vals[j]; }); return o; }) : null;
  const nMeses = dados ? dados.filter(o => Object.keys(o).length).length : 0;
  const temEnt = c.includes("ent") || c.includes("mkt") || c.includes("foto");
  const ja = hist[ano];
  const sel = { border:`1px solid ${P.linha}`, borderRadius:8, fontFamily:FONT, fontSize:11, fontWeight:800, color:P.roxo, padding:"3px 4px", background:P.papel, maxWidth:120 };
  const td = { padding:"5px 8px", borderBottom:`1px solid ${P.linha}`, textAlign:"right", fontSize:12, whiteSpace:"nowrap" };
  return <Janela titulo="📥 Números de anos antigos" onFechar={onFechar} largura={820}>
    <div style={{ fontSize:12.5, color:P.suave, lineHeight:1.5, marginBottom:10 }}>Na planilha, selecione a linha do <b>título</b> (Mês, Marketing, Fotos…) até <b>DEZEMBRO</b>, aperte <b>⌘ C</b> e cole aqui embaixo com <b>⌘ V</b>.</div>
    <div style={{ display:"flex", gap:6, alignItems:"center", marginBottom:10, fontSize:12.5, fontWeight:800, color:P.tinta, flexWrap:"wrap" }}>Ano:
      {anos.map(a => <button key={a} onClick={() => setAno(a)} style={{ border:`1.5px solid ${ano === a ? P.roxo : P.linha}`, background: ano === a ? P.roxo : P.papel, color: ano === a ? "#fff" : P.roxo,
        borderRadius:9, padding:"5px 12px", fontFamily:FONT, fontSize:12.5, fontWeight:800, cursor:"pointer" }}>{a}{hist[a] ? " ✓" : ""}</button>)}
      {ja && <span style={{ fontSize:11.5, color:P.suave, fontWeight:600 }}>({ano} já tem números salvos: colar de novo troca)</span>}</div>
    <textarea value={txt} onChange={e => setTxt(e.target.value)} placeholder={"Cole aqui (⌘ V)\n\nMês        Marketing     Fotos        Entrada …\nJANEIRO    R$ 6.070,00   R$ 3.499,13  …"} rows={5}
      style={{ width:"100%", border:`2px dashed ${P.lilas}`, borderRadius:12, padding:10, fontFamily:"monospace", fontSize:11.5, background:"#FBFAFE", color:P.tinta, resize:"vertical" }}/>
    {txt.trim() && !lido && <div style={{ background:"#FDECEC", color:P.vermelho, borderRadius:10, padding:"8px 12px", fontSize:12.5, fontWeight:700, marginTop:8 }}>Não achei os meses (JANEIRO, FEVEREIRO…). Copie junto a coluna do mês.</div>}
    {lido && <>
      <div style={{ background: nMeses ? "#E8F6EC" : "#FDECEC", color: nMeses ? P.verde : P.vermelho, borderRadius:10, padding:"8px 12px", fontSize:12.5, fontWeight:700, margin:"10px 0 8px" }}>
        {nMeses ? `✅ Entendi ${nMeses} ${nMeses > 1 ? "meses" : "mês"} de ${ano}. Confira se cada coluna está com o nome certo:` : "Não achei números."}</div>
      <div style={{ overflowX:"auto" }}><table style={{ width:"100%", borderCollapse:"collapse", fontFamily:FONT }}><thead><tr>
        <th style={{ ...td, textAlign:"left", background:P.thBg, color:P.roxo, fontSize:11 }}>Mês</th>
        {c.map((k, j) => <th key={j} style={{ ...td, background:P.thBg }}><select value={k} onChange={e => setCols(cs => (cs || c).map((x, i) => i === j ? e.target.value : x))} style={sel}>
          {COLS_HIST.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></th>)}</tr></thead>
        <tbody>{lido.meses.map(x => <tr key={x.m}><td style={{ ...td, textAlign:"left", fontWeight:700 }}>{MESES[x.m]}</td>
          {c.map((k, j) => <td key={j} style={{ ...td, color: k ? P.tinta : P.suave, textDecoration: k ? "none" : "line-through" }}>{x.vals[j] == null ? "—" : brl(x.vals[j])}</td>)}</tr>)}</tbody></table></div>
      {!temEnt && <div style={{ fontSize:11.5, color:P.vermelho, marginTop:6 }}>Escolha qual coluna é o total que entrou (ou Marketing e Fotografia).</div>}
      {!c.includes("ent") && c.includes("mkt") && c.includes("foto") && <div style={{ fontSize:11.5, color:P.suave, marginTop:6 }}>Sem coluna de total: o site soma Marketing + Fotografia.</div>}
    </>}
    <div style={{ display:"flex", gap:8, justifyContent:"flex-end", marginTop:14, flexWrap:"wrap" }}>
      {ja && <Btn onClick={() => { if (window.confirm(`Apagar os números de ${ano}?`)) { onSalvar(ano, null); onFechar(); } }} style={{ marginRight:"auto", color:P.vermelho }}>🗑 Apagar {ano}</Btn>}
      <Btn onClick={onFechar}>Cancelar</Btn>
      <Btn primary disabled={!nMeses || !temEnt} onClick={() => { onSalvar(ano, dados); onFechar(); }}>Salvar {ano}</Btn></div>
  </Janela>;
}

// ── Comparar anos: ai.go e fotografia, um ano por linha ──
function GraficoAnos({ series, fmt }) {
  const [dica, setDica] = useState(null);
  const W = 1100, H = 230, L = 50, R = 10, T = 14, B = 26, mx = Math.max(1, ...series.flatMap(s => s.v.filter(x => x != null)));
  const x = m => L + m * (W - L - R) / 11, y = v => T + (H - T - B) * (1 - v / mx);
  const cores = [P.lilas, "#B9A6E6", P.laranja, P.roxo2, P.roxo];
  return <div style={{ position:"relative" }}>
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width:"100%", height:"auto", display:"block" }} onMouseLeave={() => setDica(null)}>
      {[0, .5, 1].map(f => <g key={f}><line x1={L} x2={W - R} y1={y(mx * f)} y2={y(mx * f)} stroke={P.linha}/>
        <text x={L - 6} y={y(mx * f) + 3} textAnchor="end" fontSize="9" fill={P.suave}>{fmt(mx * f, true)}</text></g>)}
      {MESES.map((n, m) => <text key={n} x={x(m)} y={H - 8} textAnchor="middle" fontSize="9.5" fill={P.suave}>{n.slice(0, 3)}</text>)}
      {series.map((s, i) => { const c = cores[cores.length - series.length + i] || P.roxo, pts = s.v.map((v, m) => v == null ? null : [x(m), y(v)]);
        const d = pts.reduce((a, pt, m) => !pt ? a : a + (a && pts[m - 1] ? " L" : " M") + pt.join(","), "");
        return <g key={s.ano}><path d={d} fill="none" stroke={c} strokeWidth={i === series.length - 1 ? 3 : 2}/>
          {pts.map((pt, m) => pt && <circle key={m} cx={pt[0]} cy={pt[1]} r={i === series.length - 1 ? 3.5 : 2.5} fill={c}/>)}</g>; })}
      {MESES.map((n, m) => <rect key={n} x={x(m) - (W - L - R) / 22} y={0} width={(W - L - R) / 11} height={H} fill="transparent" onMouseEnter={() => setDica(m)}/>)}
      {dica != null && <line x1={x(dica)} x2={x(dica)} y1={T} y2={H - B} stroke={P.lilas} strokeDasharray="3 3"/>}
    </svg>
    <div style={{ display:"flex", gap:14, flexWrap:"wrap", fontSize:11.5, fontWeight:700, color:P.suave, marginTop:4 }}>
      {series.map((s, i) => <span key={s.ano} style={{ display:"inline-flex", alignItems:"center", gap:5 }}><i style={{ width:14, height:4, borderRadius:2, background:cores[cores.length - series.length + i] }}/>{s.ano}</span>)}
      {dica != null && <span style={{ marginLeft:"auto", color:P.tinta }}><b>{MESES[dica]}:</b> {series.map(s => `${s.ano} ${s.v[dica] == null ? "—" : fmt(s.v[dica])}`).join(" · ")}</span>}
    </div>
  </div>;
}

function GraficoBarrasAno({ barras, meta, laranja }) {
  const metas = Array.isArray(meta) ? meta : meta ? [meta] : [];
  const todas = [...barras, ...metas], n = todas.length;
  const W = 560, H = 270, base = H - 30, topo = 46, mx = Math.max(1, ...todas.map(b => b.v)) * 1.02;
  const passo = (W - 40) / n, bw = Math.min(84, passo * .6), x = i => 20 + i * passo + (passo - bw) / 2, h = v => v / mx * (base - topo);
  const mil = v => v >= 1e6 ? `R$ ${(v / 1e6).toFixed(1).replace(".", ",")} mi` : `R$ ${Math.round(v / 1000)} mil`;
  const cores = laranja ? ["#FBE3CF", "#F6C9A4", "#F0AE77", "#E8873C", "#D86E22", "#C45A10"] : ["#D9CEF3", "#B9A6E6", "#9A80DE", P.lilas, P.roxo2, P.roxo];
  return <svg viewBox={`0 0 ${W} ${H}`} style={{ width:"100%", height:"auto", display:"block", fontFamily:FONT }}>
    <line x1={10} x2={W - 10} y1={base} y2={base} stroke={P.linha}/>
    {todas.map((b, i) => { const ehMeta = i >= barras.length, y = base - h(b.v), cor = cores[Math.max(0, cores.length - barras.length + i)] || P.roxo;
      return <g key={b.ano}>
        {ehMeta ? <rect x={x(i)} y={y} width={bw} height={h(b.v)} rx={8} fill="#FFF4E8" stroke={P.laranja} strokeWidth={2} strokeDasharray="6 4"/>
          : <rect x={x(i)} y={y} width={bw} height={h(b.v)} rx={8} fill={cor} opacity={b.parcial ? .85 : 1}/>}
        {ehMeta && metas.length === 1 && <text x={x(i) + bw / 2} y={y - 26} textAnchor="middle" fontSize="12" fontWeight="800" fill={P.laranja}>🎯 meta</text>}
        <text x={x(i) + bw / 2} y={y - 9} textAnchor="middle" fontSize="13" fontWeight="900" fill={ehMeta && metas.length > 1 ? P.laranja : P.tinta}>{mil(b.v)}</text>
        <text x={x(i) + bw / 2} y={H - 10} textAnchor="middle" fontSize="13" fontWeight="800" fill={ehMeta ? P.laranja : P.roxo}>{b.ano}{b.parcial ? "*" : ""}</text>
        {b.pct != null && <g><rect x={x(i) - (passo - bw) / 2 - 24} y={base - h(b.v) / 2 - 12} width={48} height={22} rx={11} fill={b.pct >= 0 ? "#E8F6EC" : "#FDECEC"}/>
          <text x={x(i) - (passo - bw) / 2} y={base - h(b.v) / 2 + 3} textAnchor="middle" fontSize="11" fontWeight="900" fill={b.pct >= 0 ? P.verde : P.vermelho}>{b.pct >= 0 ? "+" : "−"}{Math.abs(Math.round(b.pct))}%</text></g>}
      </g>; })}
  </svg>;
}
function ComparaAnos({ rows, clientes, ano, onSalvarCliente, setMsg }) {
  const raiz = useRef(null);
  const [qual, setQual] = useState("din"), [colar, setColar] = useState(false), [par, setPar] = useState(null), [grafAno, setGrafAno] = useState("ent");   // gráfico: "aigo" (valor por mês) ou "foto" (ensaios)
  const hoje = new Date(), anoHoje = hoje.getFullYear(), mesAtual = mesKey(anoHoje, hoje.getMonth());
  // ai.go
  const mapa = mapaNomes(clientes), primeiro = {}; let inicioDados = "";
  rows.filter(ehReceitaAigo).forEach(r => { const id = mapa[semAcento(r.descricao)]; if (!inicioDados || r.mes < inicioDados) inicioDados = r.mes;
    if (id && (!primeiro[id] || r.mes < primeiro[id])) primeiro[id] = r.mes; });
  const cls = Object.entries(clientes).filter(([id, c]) => !id.startsWith("_") && !c.apagado && c.nome?.trim()).map(([id, c]) =>
    ({ ...c, id, ini: (c.inicio || "").slice(0, 7) || (primeiro[id] && primeiro[id] > inicioDados ? primeiro[id] : "") }));
  const ativoEm = (c, k) => (!c.ini || c.ini <= k) && (!c.fim || c.fim > k);
  const semData = cls.filter(c => !c.ini).length;
  const anoIni = Math.min(anoHoje, ...cls.filter(c => c.ini).map(c => +c.ini.slice(0, 4)));
  const anosA = []; for (let a = anoIni; a <= anoHoje; a++) anosA.push(a);
  const linA = anosA.map(a => {
    const ks = MESES.map((_, m) => mesKey(a, m)).filter(k => k <= mesAtual), fimK = ks[ks.length - 1];
    const porMes = MESES.map((_, m) => { const k = mesKey(a, m); return k > mesAtual ? null : cls.filter(c => ativoEm(c, k)); });
    const fim = cls.filter(c => ativoEm(c, fimK));
    return { ano:a, atual: a === anoHoje, fim: fim.length, max: Math.max(0, ...porMes.filter(Boolean).map(l => l.length)),
      entraram: cls.filter(c => c.ini?.startsWith(`${a}-`)).length, sairam: cls.filter(c => c.fim?.startsWith(`${a}-`)).length,
      valor: fim.reduce((t, c) => t + (c.valor || 0), 0), mesFim: MESES[+fimK.slice(5, 7) - 1],
      serie: porMes.map(l => l == null ? null : l.reduce((t, c) => t + (c.valor || 0), 0)) };
  }).map(l => { const v = l.serie.filter(x => x != null && x > 0); return { ...l, media: v.length ? v.reduce((t, x) => t + x, 0) / v.length : 0, nMed: v.length }; });
  // fotografia (mesma conta do Balanço foto)
  const fotoSet = new Set(clientes._nomes?.foto || []);
  const rsF = rows.filter(r => r.secao === "receita" && (r.servico === "Fotografia" || r.servico === "Natal" || fotoSet.has(semAcento(r.descricao))) && (r.valor || r.descricao));
  const tipoDe = r => PAGTO_FOTO.includes(r.tipo) ? r.tipo : r.servico === "Natal" ? "Natal" : (r.tipo || "Sem tipo");
  const anosF = [...new Set(rsF.map(r => +r.mes.slice(0, 4)))].sort();
  const linF = anosF.map(a => {
    const tipos = {}, porMes = MESES.map((_, m) => { const k = mesKey(a, m), vistos = new Set(); let n = 0;
      rsF.filter(r => r.mes === k).forEach(r => { const t = tipoDe(r); if (PAGTO_FOTO.includes(t)) return; const kk = `${semAcento(r.descricao) || r.id}|${t}`;
        if (vistos.has(kk)) return; vistos.add(kk); n++; tipos[t] = (tipos[t] || 0) + 1; });
      return { n, valor: rsF.filter(r => r.mes === k).reduce((t, r) => t + (r.valor || 0), 0), futuro: k > mesAtual }; });
    const n = porMes.reduce((t, d) => t + d.n, 0), valor = porMes.reduce((t, d) => t + d.valor, 0);
    const melhor = porMes.reduce((b, d, m) => d.n > (b ? porMes[b].n : 0) ? m : b, null);
    const tipo = Object.entries(tipos).filter(([t]) => t !== "Sem tipo").sort((x, y) => y[1] - x[1])[0];
    return { ano:a, atual: a === anoHoje, n, valor, ticket: n ? valor / n : 0, melhor: melhor == null ? "—" : MESES[melhor], tipo: tipo ? tipo[0] : "—",
      serie: porMes.map(d => d.futuro && !d.n ? null : d.n) };
  });
  // ── dinheiro: anos colados da planilha (_hist) + anos lançados no site ──
  const histA = clientes._hist?.anos || {};
  const ehFoto = r => r.servico === "Fotografia" || r.servico === "Natal" || fotoSet.has(semAcento(r.descricao));
  const anosSite = new Set(rows.filter(r => r.secao === "receita" && r.valor > 0).map(r => +r.mes.slice(0, 4)));
  const anosD = [...new Set([...Object.keys(histA).map(Number), ...anosSite])].filter(a => a <= anoHoje).sort();
  const linD = anosD.map(a => {
    const h = histA[a], planilha = !!h;
    const ms = MESES.map((_, m) => { const k = mesKey(a, m);
      if (planilha) { const o = h[m] || {}, ent = entDoMes(o); return ent == null ? null : { ent, mkt: o.mkt ?? (o.foto != null ? ent - o.foto : null), foto: o.foto ?? (o.mkt != null ? ent - o.mkt : null), sai: o.sai ?? null, inv: o.inv ?? null }; }
      if (k > mesAtual) return null;
      const rs = rows.filter(r => r.mes === k), rec = rs.filter(r => r.secao === "receita");
      if (!rec.length && !rs.length) return null;
      const ent = rec.reduce((t, r) => t + (r.valor || 0), 0), foto = rec.filter(ehFoto).reduce((t, r) => t + (r.valor || 0), 0);
      const gastos = rs.filter(r => (r.secao === "fixo" || r.secao === "variavel" || r.secao === "extra") && r.valor > 0);
      return { ent, foto, mkt: ent - foto, sai: gastos.length ? gastos.reduce((t, r) => t + r.valor, 0) : null, inv: null }; });
    const soma = c => { const v = ms.filter(x => x && x[c] != null); return v.length ? v.reduce((t, x) => t + x[c], 0) : null; };
    const ent = soma("ent") || 0, sai = soma("sai"), cheios = ms.filter(Boolean);
    const melhor = cheios.length ? ms.reduce((b, x, m) => x && (b == null || x.ent > ms[b].ent) ? m : b, null) : null;
    return { ano:a, atual: a === anoHoje, planilha, ms, ent, mkt: soma("mkt"), foto: soma("foto"), sai, inv: soma("inv"), sobrou: sai == null ? null : ent - sai, nMeses: cheios.length, melhor };
  });
  const dLin = a => linD.find(l => l.ano === a);
  // compara só os meses que os dois anos têm (o ano atual ainda não acabou)
  const compara = (cur, prev, c = "ent") => { if (!cur || !prev) return null; let a = 0, b = 0, n = 0;
    cur.ms.forEach((x, m) => { const y = prev.ms[m]; if (x && y && x[c] != null && y[c] != null) { a += x[c]; b += y[c]; n++; } });
    return b ? { pct: (a - b) / b * 100, a, b, n } : null; };
  const pctTag = (pc, forte) => pc == null ? <span style={{ color:P.suave }}>—</span> : <b style={{ color: pc >= 0 ? P.verde : P.vermelho, fontSize: forte ? 14 : undefined }}>{pc >= 0 ? "+" : "−"}{Math.abs(Math.round(pc))}%</b>;
  const pares = linD.filter(l => dLin(l.ano - 1)).map(l => l.ano);
  const parAno = pares.includes(par) ? par : pares[pares.length - 1];
  const cur = parAno ? dLin(parAno) : null, prev = parAno ? dLin(parAno - 1) : null;
  const porMesCresc = cur ? MESES.map((nome, m) => { const x = cur.ms[m], y = prev.ms[m]; return { nome, m, a: x?.ent ?? null, b: y?.ent ?? null,
    pct: x && y && y.ent ? (x.ent - y.ent) / y.ent * 100 : null }; }) : [];
  const comPct = porMesCresc.filter(d => d.pct != null);
  const subiram = [...comPct].filter(d => d.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, 3), cairam = [...comPct].filter(d => d.pct < 0).sort((a, b) => a.pct - b.pct).slice(0, 3);
  const topSet = new Set(subiram.map(d => d.m)), caiSet = new Set(cairam.map(d => d.m));
  const mxCresc = Math.max(1, ...comPct.map(d => Math.abs(d.pct)));
  const fraseD = [];
  if (cur && prev) { const g = compara(cur, prev), gm = compara(cur, prev, "mkt"), gf = compara(cur, prev, "foto");
    if (g) fraseD.push(<>📈 Em {cur.ano} a empresa {g.pct >= 0 ? "cresceu" : "caiu"} <b>{pctTag(g.pct)}</b>: entrou {brl(g.a)} contra {brl(g.b)} em {prev.ano}{g.n < 12 ? ` (comparando os mesmos ${g.n} meses)` : ""}.</>);
    if (gm || gf) fraseD.push(<>{gm ? <>💜 Marketing: {pctTag(gm.pct)}. </> : ""}{gf ? <>📸 Fotografia: {pctTag(gf.pct)}.</> : ""}</>);
    if (subiram.length) fraseD.push(<>🚀 Meses que mais cresceram: {subiram.map((d, i) => <Fragment key={d.m}>{i ? ", " : ""}<b>{d.nome.toLowerCase()}</b> ({pctTag(d.pct)})</Fragment>)}.</>);
    if (cairam.length) fraseD.push(<>📉 Meses que ficaram abaixo de {prev.ano}: {cairam.map((d, i) => <Fragment key={d.m}>{i ? ", " : ""}<b>{d.nome.toLowerCase()}</b> ({pctTag(d.pct)})</Fragment>)}.</>);
    if (cur.mkt != null && prev.mkt != null && cur.ent && prev.ent) { const a = Math.round(prev.mkt / prev.ent * 100), b = Math.round(cur.mkt / cur.ent * 100);
      if (a !== b) fraseD.push(<>⚖️ O marketing era <b>{a}%</b> do que entrou em {prev.ano} e foi para <b>{b}%</b> em {cur.ano}{b > 50 && a <= 50 ? ": passou a fotografia" : b <= 50 && a > 50 ? ": a fotografia passou o marketing" : ""}.</>); }
    if (cur.sobrou != null && cur.ent) fraseD.push(<>💰 Sobrou <b>{brl(cur.sobrou)}</b> em {cur.ano} ({Math.round(cur.sobrou / cur.ent * 100)}% do que entrou){prev.sobrou != null ? <>, contra {brl(prev.sobrou)} em {prev.ano}</> : ""}.</>);
    if (cur.melhor != null) fraseD.push(<>🏆 Melhor mês de {cur.ano}: <b>{MESES[cur.melhor].toLowerCase()}</b> ({brl(cur.ms[cur.melhor].ent)}).</>);
  }
  const serieD = linD.slice(-3).map(l => ({ ano:l.ano, v:l.ms.map(x => x ? x.ent : null) }));
  // ── meta do próximo ano ──
  const metaCresc = clientes._meta?.cresc || 20;
  // ano base da meta: o ano atual, ou o anterior enquanto o ano novo ainda tem menos de 2 meses lançados (ex.: janeiro)
  const anoRef = dLin(anoHoje)?.ent > 0 && dLin(anoHoje).nMeses >= 2 ? anoHoje : ([...linD].reverse().find(l => l.ano < anoHoje && l.ent > 0)?.ano ?? anoHoje);
  const linHoje = dLin(anoRef), linAnt = dLin(anoRef - 1);
  const parcialHoje = linHoje && linHoje.nMeses < 12;
  const baseMeta = linHoje ? (parcialHoje && linHoje.nMeses ? linHoje.ent / linHoje.nMeses * 12 : linHoje.ent) : 0;
  const metaAno = baseMeta * (1 + metaCresc / 100), anoMeta = anoRef + 1;
  const shareMkt = linHoje && linHoje.ent && linHoje.mkt != null ? linHoje.mkt / linHoje.ent : 0.5;
  const ativosHoje = cls.filter(c => ativoEm(c, mesAtual)), ticketAigo = ativosHoje.length ? ativosHoje.reduce((t, c) => t + (c.valor || 0), 0) / ativosHoje.length : 0;
  const fotoHoje = linF.find(l => l.ano === anoRef), ticketFoto = fotoHoje?.ticket || 0;
  const mktMeta = metaAno * shareMkt, fotoMeta = metaAno - mktMeta, mktBase = baseMeta * shareMkt, fotoBase = baseMeta - mktBase;
  const cliFaltam = ticketAigo ? Math.max(0, Math.ceil((mktMeta - mktBase) / 12 / ticketAigo)) : 0;
  const ensaiosMeta = ticketFoto ? Math.round(fotoMeta / ticketFoto) : 0;
  // gráfico por ano: Geral (ent), Agência (mkt) ou Fotografia (foto)
  const barrasAno = linD.filter(l => l[grafAno] != null).slice(-4).map(l => { const pv = dLin(l.ano - 1), g = pv ? compara(l, pv, grafAno) : null; return { ano:l.ano, v:l[grafAno], pct: g ? g.pct : null, parcial: l.atual && l.nMeses < 12 }; });
  // projeção dos próximos 3 anos: um % por ano (o 2º e o 3º seguem o 1º até você mudar)
  const tres = !!clientes._meta?.tres;
  const crescAno = [metaCresc, clientes._meta?.cresc2 ?? metaCresc, clientes._meta?.cresc3 ?? metaCresc];
  const salvarMeta = o => onSalvarCliente && onSalvarCliente("_meta", { ...(clientes._meta || {}), ...o });
  const mudarCresc = v => { salvarMeta(tres ? { cresc:v, cresc2:null, cresc3:null } : { cresc:v }); setMsg && setMsg(tres ? `🎯 Projeção: crescer ${v}% por ano.` : `🎯 Meta: crescer ${v}% em ${anoMeta}.`); };
  const mudarCrescAno = k => { const t = window.prompt(`Quanto crescer em ${anoRef + k + 1}? (em %)`, String(crescAno[k])); if (t == null) return; const v = Math.round(parseValor(t));
    if (!(v > -100)) return; salvarMeta(k === 0 ? { cresc:v } : { [`cresc${k + 1}`]:v }); };
  const proj = []; crescAno.reduce((v, c, k) => { const nv = v * (1 + c / 100); proj.push({ ano: anoRef + k + 1, v: nv, pct: c }); return nv; }, baseMeta);
  const margemHoje = linHoje && linHoje.ent && linHoje.sobrou != null ? linHoje.sobrou / linHoje.ent : null;
  const shareGraf = grafAno === "mkt" ? shareMkt : grafAno === "foto" ? 1 - shareMkt : 1;
  const mil = v => `R$ ${Math.round(v / 1000).toLocaleString("pt-BR")} mil`;
  const cardM = (l, v, sub, bg = "#FFF4E8", cor = "#A0560F") => <div style={{ flex:"1 1 150px", background:bg, borderRadius:12, padding:"10px 12px", minWidth:0 }}>
    <div style={{ fontSize:9.5, fontWeight:800, letterSpacing:".07em", color:cor, textTransform:"uppercase" }}>{l}</div>
    <div style={{ fontSize:18, fontWeight:900, color:P.tinta, marginTop:2 }}>{v}</div><div style={{ fontSize:11, color:P.suave }}>{sub}</div></div>;
  const cresc = (lin, i, campo) => { if (!i) return <span style={{ color:P.suave }}>—</span>; const a = lin[i - 1][campo], b = lin[i][campo];
    if (!a) return <span style={{ color:P.suave }}>—</span>; const pc = Math.round((b - a) / a * 100);
    return <b style={{ color: pc >= 0 ? P.verde : P.vermelho }}>{pc >= 0 ? "+" : "−"}{Math.abs(pc)}%</b>; };
  const th = { background:P.thBg, color:P.roxo, fontSize:10.5, fontWeight:800, textAlign:"right", padding:"8px 12px", whiteSpace:"nowrap" };
  const td = { padding:"9px 12px", borderBottom:`1px solid ${P.linha}`, textAlign:"right", fontWeight:600, fontSize:12.5, whiteSpace:"nowrap" };
  const nomeAno = l => <td style={{ ...td, textAlign:"left" }}><b>{l.ano}</b>{l.atual && <small style={{ color:P.suave, fontWeight:600 }}> até hoje</small>}</td>;
  const sinal = (n, c, s) => <b style={{ color: n ? c : P.suave }}>{n ? `${s}${n}` : "0"}</b>;
  const bloco = (titulo, sub, conteudo) => <div style={{ padding:"14px 16px 4px" }}>
    <div style={{ fontWeight:900, fontSize:13.5, color:P.roxo }}>{titulo}</div><div style={{ fontSize:11.5, color:P.suave, marginBottom:8 }}>{sub}</div>{conteudo}</div>;
  const fmtA = (v, curto) => curto ? (v >= 1000 ? `${Math.round(v / 1000)} mil` : String(Math.round(v))) : brl(v);
  const serieA = linA.slice(-3).map(l => ({ ano:l.ano, v:l.serie })), serieF = linF.slice(-3).map(l => ({ ano:l.ano, v:l.serie }));
  // resumo em frases
  const frases = [];
  const ua = linA[linA.length - 1], pa = linA[linA.length - 2];
  if (ua && pa && pa.valor) frases.push(<>💜 A ai.go fatura <b>{brl(ua.valor)}</b> por mês agora, contra <b>{brl(pa.valor)}</b> no fim de {pa.ano}: {cresc(linA, linA.length - 1, "valor")}.</>);
  if (ua && pa) frases.push(<>👥 {ua.entraram} cliente{ua.entraram !== 1 ? "s" : ""} entrara{ua.entraram !== 1 ? "m" : ""} em {ua.ano} (em {pa.ano} foram {pa.entraram}); saíram {ua.sairam} (em {pa.ano}, {pa.sairam}).</>);
  const uf = linF[linF.length - 1], pf = linF[linF.length - 2];
  if (uf && pf && pf.n) frases.push(<>📸 Na fotografia foram <b>{uf.n} ensaios</b> em {uf.ano} contra <b>{pf.n}</b> em {pf.ano} ({cresc(linF, linF.length - 1, "n")} em ensaios), e entrou {brl(uf.valor)} contra {brl(pf.valor)} ({cresc(linF, linF.length - 1, "valor")}).</>);
  return (
    <div ref={raiz} style={caixaBloco}>
      <Cabeca titulo="📈 Comparar anos" sub={`${anosA[0] === anoHoje && !anosF.length ? anoHoje : `${Math.min(anosA[0], anosF[0] || anoHoje)} a ${anoHoje}`}`}>
        <HeadBtn onClick={() => setColar(true)}>📥 Números de anos antigos</HeadBtn>
        <HeadBtn onClick={() => exportarPDF(raiz.current, `Comparar anos ${anoHoje}`)}>📄 Exportar PDF</HeadBtn></Cabeca>
      {colar && <ColarAnos hist={histA} onFechar={() => setColar(false)} onSalvar={(a, dados) => {
        const anos = { ...histA }; if (dados) anos[a] = dados; else delete anos[a];
        onSalvarCliente && onSalvarCliente("_hist", { ...(clientes._hist || {}), anos }); setMsg && setMsg(dados ? `📥 Números de ${a} salvos.` : `🗑 Números de ${a} apagados.`); }}/>}
      {linHoje && baseMeta > 0 && <div className="fin-2col" style={{ padding:"14px 16px 0" }}>
        <div style={{ border:`1px solid ${P.linha}`, borderRadius:14, padding:"12px 14px" }}>
          <div style={{ fontWeight:900, fontSize:13.5, color:P.roxo }}>📊 Quanto entrou por ano + meta</div>
          <div style={{ fontSize:11.5, color:P.suave, marginBottom:8 }}>uma barra por ano, com o % que cresceu · {tres ? `as tracejadas são a projeção de ${anoRef + 1} a ${anoRef + 3}` : `a tracejada é a meta de ${anoMeta}`}</div>
          <div className="fin-noprint" style={{ display:"flex", gap:4, flexWrap:"wrap", background:P.papel, border:`1px solid ${P.linha}`, borderRadius:14, padding:4, width:"fit-content", marginBottom:4 }}>
            {[["ent", "Geral", "grafico"], ["mkt", "Agência", "pessoas"], ["foto", "Fotografia", "camera"]].map(([k, t, ic]) => (
              <button key={k} onClick={() => setGrafAno(k)} aria-pressed={grafAno === k} style={{ border:"none", borderRadius:10, padding:"7px 14px", fontFamily:FONT, fontSize:12.5, fontWeight: grafAno === k ? 800 : 600,
                cursor:"pointer", background: grafAno === k ? P.lilasClaro : "transparent", color: grafAno === k ? P.roxo : P.suave, display:"inline-flex", alignItems:"center", gap:6 }}><Ic n={ic} s={15}/>{t}</button>))}
          </div>
          <div className="fin-print-so" style={{ fontSize:12, fontWeight:800, color:P.roxo }}>{grafAno === "ent" ? "Geral" : grafAno === "mkt" ? "Agência" : "Fotografia"}</div>
          <GraficoBarrasAno barras={tres ? barrasAno.filter(b => b.ano <= anoRef).slice(-2) : barrasAno} laranja={grafAno === "foto"}
            meta={tres ? proj.map(x => ({ ...x, v: x.v * shareGraf })) : { ano:anoMeta, v: grafAno === "mkt" ? mktMeta : grafAno === "foto" ? fotoMeta : metaAno, pct:metaCresc }}/>
          {barrasAno.some(b => b.parcial) && (() => { const nm = dLin(anoHoje)?.nMeses || 0; return <div style={{ fontSize:10.5, color:P.suave }}>* {anoHoje} até hoje ({nm} {nm > 1 ? "meses" : "mês"}); o % compara os mesmos meses.</div>; })()}
        </div>
        <div style={{ border:`1px solid ${P.linha}`, borderRadius:14, padding:"12px 14px" }}>
          <div style={{ display:"flex", alignItems:"flex-start", gap:10, flexWrap:"wrap" }}>
            <div style={{ flex:"1 1 200px", minWidth:0 }}>
              <div style={{ fontWeight:900, fontSize:13.5, color:P.roxo }}>{tres ? "🎯 Projetar a empresa" : `🎯 Traçar a meta de ${anoMeta}`}</div>
              <div style={{ fontSize:11.5, color:P.suave, marginBottom:8 }}>{tres ? "escolha quanto quer crescer por ano e veja onde a empresa chega" : "escolha quanto quer crescer e o site faz as contas"} (a partir de {anoRef}: {brl(baseMeta)}{parcialHoje ? ", contando os 12 meses no ritmo de hoje" : ""})</div>
            </div>
            <div className="fin-noprint" style={{ display:"flex", gap:4, background:P.papel, border:`1px solid ${P.linha}`, borderRadius:14, padding:4 }}>
              {[[false, `Só ${anoRef + 1}`], [true, "Próximos 3 anos"]].map(([v, t]) => <button key={t} onClick={() => salvarMeta({ tres:v })} aria-pressed={tres === v}
                style={{ border:"none", borderRadius:10, padding:"6px 12px", fontFamily:FONT, fontSize:12, fontWeight: tres === v ? 800 : 600, cursor:"pointer",
                  background: tres === v ? P.lilasClaro : "transparent", color: tres === v ? P.roxo : P.suave, whiteSpace:"nowrap" }}>{t}</button>)}
            </div>
          </div>
          <div className="fin-noprint" style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap", fontSize:12.5, fontWeight:700, marginBottom:10 }}>{tres ? "Crescer por ano:" : "Crescer:"}
            {[10, 20, 30, 50].map(v => <button key={v} onClick={() => mudarCresc(v)} style={{ border:`1.5px solid ${metaCresc === v ? P.laranja : P.linha}`, background: metaCresc === v ? P.laranja : P.papel,
              color: metaCresc === v ? "#fff" : P.roxo, borderRadius:999, padding:"5px 12px", fontFamily:FONT, fontSize:12, fontWeight:800, cursor:"pointer" }}>+{v}%</button>)}
            <button onClick={() => { const t = window.prompt("Quanto você quer crescer? (em %)", String(metaCresc)); if (t == null) return; const v = Math.round(parseValor(t)); if (v > 0) mudarCresc(v); }}
              style={{ border:`1.5px solid ${![10, 20, 30, 50].includes(metaCresc) ? P.laranja : P.linha}`, background: ![10, 20, 30, 50].includes(metaCresc) ? P.laranja : P.papel,
              color: ![10, 20, 30, 50].includes(metaCresc) ? "#fff" : P.roxo, borderRadius:999, padding:"5px 12px", fontFamily:FONT, fontSize:12, fontWeight:800, cursor:"pointer" }}>{![10, 20, 30, 50].includes(metaCresc) ? `+${metaCresc}% ✎` : "✎ outro %"}</button></div>
          {tres ? <>
          <div className="fin-noprint" style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap", fontSize:12.5, fontWeight:700, marginBottom:10 }}>Cada ano:
            {proj.map((x, k) => <label key={x.ano} style={{ display:"inline-flex", alignItems:"center", gap:6, background:P.lilasClaro, borderRadius:999, padding:"4px 6px 4px 12px", color:P.roxo, fontWeight:800, fontSize:12 }}>
              {x.ano}
              <span style={{ display:"inline-flex", alignItems:"center", background:P.papel, borderRadius:999, padding:"2px 8px", border:`1.5px solid ${P.laranja}` }}>
                <input key={`${x.ano}-${x.pct}`} defaultValue={x.pct} inputMode="numeric" aria-label={`Crescer em ${x.ano} (%)`}
                  onBlur={e => { const v = Math.round(parseValor(e.target.value)); if (v > -100 && v !== x.pct) salvarMeta(k === 0 ? { cresc:v } : { [`cresc${k + 1}`]:v }); }}
                  onKeyDown={e => e.key === "Enter" && e.target.blur()}
                  style={{ width:34, border:"none", outline:"none", background:"transparent", fontFamily:FONT, fontSize:13, fontWeight:900, color:P.laranja, textAlign:"right", padding:0 }}/>
                <span style={{ color:P.laranja, fontWeight:900 }}>%</span></span></label>)}
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {proj.map((x, k) => { const cli = ticketAigo ? Math.max(0, Math.ceil((x.v * shareMkt - mktBase) / 12 / ticketAigo)) : null, ens = ticketFoto ? Math.round(x.v * (1 - shareMkt) / ticketFoto) : null;
              return <div key={x.ano} style={{ background:"#FFF4E8", borderRadius:12, padding:"10px 12px" }}>
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <span style={{ fontSize:9.5, fontWeight:800, letterSpacing:".07em", color:"#A0560F" }}>{x.ano}</span>
                  <button className="fin-noprint" onClick={() => mudarCrescAno(k)} title="Mudar o % deste ano" style={{ marginLeft:"auto", border:"none", background: x.pct >= 0 ? "#E8F6EC" : "#FDECEC", color: x.pct >= 0 ? P.verde : P.vermelho,
                    borderRadius:999, padding:"3px 9px", fontFamily:FONT, fontSize:11, fontWeight:900, cursor:"pointer" }}>{x.pct >= 0 ? "+" : "−"}{Math.abs(x.pct)}% ✎</button>
                  <span className="fin-print-so" style={{ marginLeft:"auto", fontSize:11, fontWeight:900, color:P.verde }}>{x.pct >= 0 ? "+" : "−"}{Math.abs(x.pct)}%</span>
                </div>
                <div style={{ fontSize:18, fontWeight:900, color:P.tinta, marginTop:2 }}>{x.v >= 1e6 ? `R$ ${(x.v / 1e6).toFixed(2).replace(".", ",")} milhão` : mil(x.v)}</div>
                <div style={{ fontSize:11, color:P.suave }}>{mil(x.v / 12)}/mês{cli != null ? ` · +${cli} cliente${cli !== 1 ? "s" : ""}` : ""}{ens ? ` · ~${ens} ensaios` : ""}</div>
              </div>; })}
          </div>
          <div style={{ background:P.lilasClaro, borderRadius:12, padding:"10px 12px", marginTop:10, fontSize:12, color:P.roxo, lineHeight:1.5 }}>
            <b>Em 3 anos:</b> a empresa fica <b>{(proj[2].v / (baseMeta || 1)).toFixed(1).replace(".", ",").replace(",0", "")}× {proj[2].v >= baseMeta ? "maior" : "menor"}</b> que {anoRef}.
            {margemHoje != null && <> Sobrando {Math.round(margemHoje * 100)}% como hoje, seriam <b>{mil(proj[2].v * margemHoje)}</b> de lucro em {proj[2].ano}.</>}</div>
          <div style={{ fontSize:10.5, color:P.suave, marginTop:8 }}>Mantém a divisão de hoje entre marketing ({Math.round(shareMkt * 100)}%) e fotografia ({100 - Math.round(shareMkt * 100)}%) e os tickets médios de hoje. "Clientes" = quantos a mais que hoje na ai.go. Os botões de cima mudam os 3 anos; em "Cada ano" você escolhe o % de cada um.</div>
          </> : <>
          <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
            {cardM(`Meta de ${anoMeta}`, mil(metaAno), `+${metaCresc}% · ${brl(metaAno - baseMeta)} a mais`)}
            {cardM("Por mês", mil(metaAno / 12), `em média (hoje: ${mil(baseMeta / 12)})`)}
            {cardM("Faltam", ticketAigo ? `+${cliFaltam} cliente${cliFaltam !== 1 ? "s" : ""}` : "—", ticketAigo ? `na ai.go, com o ticket de hoje (${brl(ticketAigo)})` : "sem clientes ativos")}
          </div>
          <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginTop:10 }}>
            {cardM("💜 Marketing", mil(mktMeta), `+${mil(mktMeta - mktBase)} · ${Math.round(shareMkt * 100)}% do total`, "#F7F4FD", P.suave)}
            {cardM("📸 Fotografia", mil(fotoMeta), `+${mil(fotoMeta - fotoBase)}${ensaiosMeta ? ` · ~${ensaiosMeta} ensaios` : ""}`, "#F7F4FD", P.suave)}
          </div>
          <div style={{ fontSize:10.5, color:P.suave, marginTop:8 }}>Mantém a divisão de hoje entre marketing e fotografia. Ensaios pelo ticket médio de {anoRef}{ticketFoto ? ` (${brl(ticketFoto)})` : ""}.</div>
          </>}
        </div>
      </div>}
      {fraseD.length > 0 && <ul style={{ margin:"14px 16px 0", padding:"10px 14px 10px 28px", background:"#EFF8F1", borderRadius:12, fontSize:12.5, lineHeight:1.75 }}>
        {fraseD.map((f, i) => <li key={i}>{f}</li>)}</ul>}
      {bloco("💰 Dinheiro ano a ano", <>quanto entrou e saiu da empresa · {linD.some(l => l.planilha) ? `${linD.filter(l => l.planilha).map(l => l.ano).join(" e ")} da sua planilha, o resto do site` : "tudo do site"}</>, !linD.length
        ? <div style={{ fontSize:12.5, color:P.suave, padding:"8px 0 12px" }}>Sem números ainda. Use 📥 Números de anos antigos para colar a planilha.</div>
        : <div style={{ overflowX:"auto" }}><table style={{ width:"100%", borderCollapse:"collapse", fontFamily:FONT }}><thead><tr>
          <th style={{ ...th, textAlign:"left" }}>Ano</th><th style={th}>Entrou</th><th style={th}>Marketing</th><th style={th}>Fotografia</th><th style={th}>Saiu</th><th style={th}>Sobrou</th><th style={th}>Investiu</th><th style={th}>Cresceu</th></tr></thead>
          <tbody>{linD.map((l, i) => { const g = i && linD[i - 1].ano === l.ano - 1 ? compara(l, linD[i - 1]) : null, v = x => x == null ? <span style={{ color:P.suave }}>—</span> : brl(x);
            return <tr key={l.ano} style={{ background: l.atual ? "#FBFAFE" : undefined }}>
            <td style={{ ...td, textAlign:"left" }}><b>{l.ano}</b> <small style={{ color:P.suave, fontWeight:600 }}>{l.planilha ? "planilha" : l.atual ? "até hoje · site" : "site"}{l.nMeses < 12 && !l.atual ? ` · ${l.nMeses} meses` : ""}</small></td>
            <td style={{ ...td, fontWeight:800 }}>{brl(l.ent)}</td><td style={td}>{v(l.mkt)}</td><td style={td}>{v(l.foto)}</td>
            <td style={{ ...td, color: l.sai != null ? P.vermelho : undefined }}>{v(l.sai)}</td><td style={{ ...td, color: l.sobrou != null ? (l.sobrou >= 0 ? P.verde : P.vermelho) : undefined, fontWeight:800 }}>{v(l.sobrou)}</td>
            <td style={td}>{v(l.inv)}</td><td style={td}>{g ? pctTag(g.pct) : <span style={{ color:P.suave }}>—</span>}</td></tr>; })}</tbody></table>
          <div style={{ fontSize:11, color:P.suave, marginTop:6 }}>Cresceu = quanto entrou a mais que no ano anterior, comparando os mesmos meses. No site, Marketing = tudo que entrou menos a fotografia.</div></div>)}
      {cur && bloco("🚀 Quanto cresceu mês a mês", `cada mês de ${cur.ano} comparado com o mesmo mês de ${prev.ano}`, <>
        {pares.length > 1 && <div className="fin-noprint" style={{ display:"flex", gap:6, marginBottom:8, flexWrap:"wrap" }}>{pares.map(a => <button key={a} onClick={() => setPar(a)} style={{ border:`1.5px solid ${parAno === a ? P.roxo : P.linha}`,
          background: parAno === a ? P.roxo : P.papel, color: parAno === a ? "#fff" : P.roxo, borderRadius:999, padding:"5px 12px", fontFamily:FONT, fontSize:11.5, fontWeight:800, cursor:"pointer" }}>{a} × {a - 1}</button>)}</div>}
        <div style={{ overflowX:"auto" }}><table style={{ width:"100%", borderCollapse:"collapse", fontFamily:FONT }}><thead><tr>
          <th style={{ ...th, textAlign:"left" }}>Mês</th><th style={th}>{prev.ano}</th><th style={th}>{cur.ano}</th><th style={th}>Diferença</th><th style={{ ...th, textAlign:"left", width:"34%" }}>Cresceu</th></tr></thead>
          <tbody>{porMesCresc.map(d => <tr key={d.m} style={{ background: topSet.has(d.m) ? "#EFF8F1" : caiSet.has(d.m) ? "#FDF1F1" : undefined }}>
            <td style={{ ...td, textAlign:"left", fontWeight:700 }}>{d.nome}{topSet.has(d.m) && " 🚀"}</td>
            <td style={{ ...td, color:P.suave }}>{d.b == null ? "—" : brl(d.b)}</td><td style={td}>{d.a == null ? "—" : brl(d.a)}</td>
            <td style={{ ...td, color: d.a != null && d.b != null ? (d.a >= d.b ? P.verde : P.vermelho) : P.suave }}>{d.a != null && d.b != null ? `${d.a >= d.b ? "+" : "−"}${brl(Math.abs(d.a - d.b))}` : "—"}</td>
            <td style={{ ...td, textAlign:"left" }}>{d.pct == null ? <span style={{ color:P.suave }}>—</span> : <span style={{ display:"inline-flex", alignItems:"center", gap:8, width:"100%" }}>
              <span style={{ display:"inline-block", height:10, borderRadius:4, background: d.pct >= 0 ? P.verde : P.vermelho, opacity:.8, width:`${Math.max(2, Math.abs(d.pct) / mxCresc * 70)}%` }}/>{pctTag(d.pct)}</span>}</td></tr>)}</tbody></table></div></>)}
      {frases.length > 0 && <ul style={{ margin:"14px 16px 0", padding:"10px 14px 10px 28px", background:"#F7F4FD", borderRadius:12, fontSize:12.5, lineHeight:1.7 }}>
        {frases.map((f, i) => <li key={i}>{f}</li>)}</ul>}
      {bloco("💜 ai.go: ano a ano", "como a agência cresceu (pela aba Clientes: início e saída de cada um)", !cls.length
        ? <div style={{ fontSize:12.5, color:P.suave, padding:"8px 0 12px" }}>Ainda não tem clientes na aba Clientes.</div>
        : <div style={{ overflowX:"auto" }}><table style={{ width:"100%", borderCollapse:"collapse", fontFamily:FONT }}><thead><tr>
          <th style={{ ...th, textAlign:"left" }}>Ano</th><th style={th}>Clientes no fim do ano</th><th style={th}>Máximo</th><th style={th}>Entraram</th><th style={th}>Saíram</th><th style={th}>Média por mês</th><th style={th}>No fim do ano</th><th style={th}>Cresceu (média)</th></tr></thead>
          <tbody>{linA.map((l, i) => <tr key={l.ano} style={{ background: l.atual ? "#FBFAFE" : undefined }}>{nomeAno(l)}<td style={td}>{l.fim}</td><td style={td}>{l.max}</td>
            <td style={td}>{sinal(l.entraram, P.verde, "+")}</td><td style={td}>{sinal(l.sairam, P.vermelho, "−")}</td>
            <td style={{ ...td, fontWeight:800 }}>{brl(l.media)}{l.nMed < 12 && <small style={{ color:P.suave }}> ({l.nMed} {l.nMed > 1 ? "meses" : "mês"})</small>}</td>
            <td style={{ ...td, color:P.suave }}>{brl(l.valor)} <small>({l.mesFim.slice(0, 3).toLowerCase()})</small></td><td style={td}>{cresc(linA, i, "media")}</td></tr>)}</tbody></table>
          <div style={{ fontSize:11, color:P.suave, marginTop:6 }}>Média por mês = soma do valor dos clientes ativos em cada mês, dividida pelos meses do ano. No fim do ano = quanto estava em dezembro (ou no mês de hoje).</div>
          {semData > 0 && <div style={{ fontSize:11, color:P.suave, marginTop:6 }}>⚠️ {semData} cliente{semData > 1 ? "s" : ""} sem data de início conta{semData > 1 ? "m" : ""} em todos os anos. Coloque o início em 👥 Clientes para ficar certinho.</div>}</div>)}
      {bloco("📸 Fotografia: ano a ano", "ensaios e quanto entrou (sinais e fotos extras entram no valor, não como ensaio)", !linF.length
        ? <div style={{ fontSize:12.5, color:P.suave, padding:"8px 0 12px" }}>Nenhuma receita de Fotografia lançada ainda.</div>
        : <div style={{ overflowX:"auto" }}><table style={{ width:"100%", borderCollapse:"collapse", fontFamily:FONT }}><thead><tr>
          <th style={{ ...th, textAlign:"left" }}>Ano</th><th style={th}>Ensaios</th><th style={th}>Tipo mais feito</th><th style={th}>Melhor mês</th><th style={th}>Entrou</th><th style={th}>Ticket médio</th><th style={th}>Cresceu (valor)</th></tr></thead>
          <tbody>{linF.map((l, i) => <tr key={l.ano} style={{ background: l.atual ? "#FBFAFE" : undefined }}>{nomeAno(l)}<td style={td}>{l.n}</td><td style={td}>{l.tipo}</td><td style={td}>{l.melhor}</td>
            <td style={td}>{brl(l.valor)}</td><td style={td}>{l.n ? brl(l.ticket) : "—"}</td><td style={td}>{cresc(linF, i, "valor")}</td></tr>)}</tbody></table>
          {linF.length === 1 && <div style={{ fontSize:11, color:P.suave, marginTop:6 }}>Só tem {linF[0].ano} lançado. Quando tiver outro ano, aparece a comparação.</div>}</div>)}
      {bloco("📊 Mês a mês", "cada linha é um ano; passe o mouse para ver os números", <>
        <div className="fin-noprint" style={{ display:"flex", gap:6, marginBottom:8 }}>
          {[["din", "💰 Quanto entrou"], ["aigo", "💜 ai.go: valor por mês"], ["foto", "📸 Ensaios por mês"]].map(([k, t]) => <button key={k} onClick={() => setQual(k)} style={{ border:`1.5px solid ${qual === k ? P.roxo : P.linha}`,
            background: qual === k ? P.roxo : P.papel, color: qual === k ? "#fff" : P.roxo, borderRadius:999, padding:"5px 12px", fontFamily:FONT, fontSize:11.5, fontWeight:800, cursor:"pointer" }}>{t}</button>)}</div>
        {qual === "din" ? (linD.length ? <GraficoAnos series={serieD} fmt={fmtA}/> : <div style={{ fontSize:12.5, color:P.suave }}>Sem números.</div>) : qual === "aigo" ? (cls.length ? <GraficoAnos series={serieA} fmt={fmtA}/> : null) : (linF.length ? <GraficoAnos series={serieF} fmt={v => String(Math.round(v))}/> : <div style={{ fontSize:12.5, color:P.suave }}>Sem ensaios lançados.</div>)}
        <div style={{ height:12 }}/></>)}
      {rodapePDF("Comparar anos")}
    </div>
  );
}

const ABAS_BALANCO = [["aigo", "ai.go", "pessoas"], ["foto", "Fotografia", "camera"], ["anos", "Comparar anos", "grafico"], ["retro", "Retrospectiva", "estrela"]];

// ── Retrospectiva do ano: um resumo bonito de tudo que aconteceu ──
function Retrospectiva({ rows, ano, clientes, onComparar }) {
  const raiz = useRef(null), oculto = useContext(OcultarCtx);
  const fotoSet = new Set(clientes?._nomes?.foto || []);
  const ehFoto = r => r.servico === "Fotografia" || r.servico === "Natal" || fotoSet.has(semAcento(r.descricao));
  const doAno = rows.filter(r => r.mes.startsWith(`${ano}-`));
  const rec = doAno.filter(r => r.secao === "receita" && r.valor > 0), gas = doAno.filter(r => ["fixo", "variavel", "extra"].includes(r.secao) && r.valor > 0);
  const soma = l => l.reduce((t, r) => t + (r.valor || 0), 0);
  const ms = MESES.map((nome, m) => { const k = mesKey(ano, m), e = soma(rec.filter(r => r.mes === k)), g = soma(gas.filter(r => r.mes === k));
    return { nome, m, e, g, s: e - g, usado: rows.some(r => r.mes === k) }; });
  const usados = ms.filter(d => d.usado && (d.e || d.g)), n = usados.length || 1;
  const ent = soma(rec), sai = soma(gas), sobrou = ent - sai, foto = soma(rec.filter(ehFoto)), mkt = ent - foto;
  const mv = v => oculto ? "R$ •••" : brl(v);
  const mil = v => oculto ? "R$ •••" : Math.abs(v) >= 10000 ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits:1 })} mil` : brl(v);
  if (!rec.length && !gas.length) return <div style={{ ...caixaBloco, padding:"28px 24px", fontSize:13, color:P.suave }}>Ainda não há lançamentos em {ano} para montar a retrospectiva.</div>;
  // ano anterior: planilha colada (Comparar anos) ou lançamentos do site
  const h = clientes?._hist?.anos?.[ano - 1];
  const entAnt = h ? MESES.reduce((t, _, m) => t + (entDoMes(h[m] || {}) || 0), 0) : soma(rows.filter(r => r.mes.startsWith(`${ano - 1}-`) && r.secao === "receita" && r.valor > 0));
  const cresc = entAnt ? (ent - entAnt) / entAnt * 100 : null;
  const melhor = usados.reduce((b, d) => !b || d.e > b.e ? d : b, null), apertado = usados.reduce((b, d) => !b || d.s < b.s ? d : b, null);
  const mx = Math.max(1, ...ms.map(d => d.e));
  // clientes de marketing (agrupa pelo nome)
  const porCli = {}; rec.filter(r => !ehFoto(r)).forEach(r => { const k = semAcento(r.descricao).trim(); if (!k) return; (porCli[k] = porCli[k] || { nome:r.descricao.trim(), v:0 }).v += r.valor; });
  const top = Object.values(porCli).sort((a, b) => b.v - a.v).slice(0, 5);
  const antes = new Set(rows.filter(r => r.mes < `${ano}-01` && r.secao === "receita" && !ehFoto(r)).map(r => semAcento(r.descricao).trim()));
  const novos = antes.size ? Object.keys(porCli).filter(k => !antes.has(k)).length : null;
  const barbosa = soma(rec.filter(r => !ehFoto(r) && deBarbosa({ nome:r.descricao })));
  // fotografia (mesma conta do Balanço da fotografia)
  const tipoDe = r => PAGTO_FOTO.includes(r.tipo) ? r.tipo : r.servico === "Natal" ? "Natal" : (r.tipo || "Sem tipo");
  const tipos = {}, ensMes = MESES.map((_, m) => { const vistos = new Set(); let c = 0;
    rec.filter(r => ehFoto(r) && r.mes === mesKey(ano, m)).forEach(r => { const t = tipoDe(r); if (PAGTO_FOTO.includes(t)) return;
      const k = `${semAcento(r.descricao) || r.id}|${t}`; if (vistos.has(k)) return; vistos.add(k); c++; tipos[t] = (tipos[t] || 0) + 1; }); return c; });
  const ensaios = ensMes.reduce((a, b) => a + b, 0), mEns = ensMes.indexOf(Math.max(...ensMes));
  const tipoTop = Object.entries(tipos).filter(([t]) => t !== "Sem tipo").sort((a, b) => b[1] - a[1])[0];
  // Natal (o que cai em janeiro do ano seguinte conta para este Natal)
  const natal = rows.filter(r => ((r.mes.startsWith(`${ano}-`) && r.mes.slice(5) !== "01") || r.mes === `${ano + 1}-01`) && daData(r, "Natal"));
  const natalRes = soma(natal.filter(r => r.secao === "receita")) - soma(natal.filter(r => r.secao !== "receita"));
  // destaques
  const porDia = {}; rec.forEach(r => { const k = `${r.mes}-${r.dia || 0}`; porDia[k] = (porDia[k] || 0) + r.valor; });
  const maiorDia = Math.max(0, ...Object.values(porDia));
  const porCat = {}; gas.forEach(r => { const k = r.categoria || "Sem categoria"; porCat[k] = (porCat[k] || 0) + r.valor; });
  const catTop = Object.entries(porCat).filter(([k]) => k !== "Sem categoria").sort((a, b) => b[1] - a[1])[0];
  const card = { ...caixaBloco, padding:"18px 20px" };
  const lab = { fontSize:11, fontWeight:800, letterSpacing:".07em", textTransform:"uppercase", color:P.suave };
  const tit = { fontSize:13.5, fontWeight:800, color:P.tinta, marginBottom:8 };
  const linha = (a, b, cor) => <div key={a} style={{ display:"flex", alignItems:"center", gap:10, fontSize:13, padding:"8px 0", borderBottom:`1px solid ${P.linha}` }}>
    <span style={{ color:P.tinta, minWidth:0 }}>{a}</span><b style={{ marginLeft:"auto", color: cor || P.tinta, whiteSpace:"nowrap" }}>{b}</b></div>;
  const pill = t => <span style={{ display:"inline-block", background:"rgba(255,255,255,.18)", borderRadius:999, padding:"5px 12px", fontSize:12, fontWeight:700 }}>{t}</span>;
  return (
    <div ref={raiz} style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div style={{ borderRadius:24, padding:"28px 30px", color:"#fff", background:"linear-gradient(125deg,#3B1C7E,#6B3FD4 60%,#E07020)", display:"flex", gap:20, flexWrap:"wrap", alignItems:"flex-start" }}>
        <div style={{ flex:"1 1 340px", minWidth:0 }}>
          <div style={{ fontSize:13, fontWeight:700, opacity:.85 }}>ai.go · Retrospectiva</div>
          <div style={{ fontSize:42, fontWeight:900, letterSpacing:"-.02em", margin:"6px 0 4px" }}>Seu {ano}</div>
          <div style={{ fontSize:15, opacity:.92 }}>Entraram <b>{mv(ent)}</b> e {sobrou >= 0 ? "sobraram" : "faltaram"} <b>{mv(Math.abs(sobrou))}</b> no ano.</div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginTop:14 }}>
            {ent > 0 && pill(`margem ${Math.round(sobrou / ent * 100)}%`)}
            {cresc != null && pill(`${cresc >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(cresc))}% vs ${ano - 1}`)}
            {ensaios > 0 && pill(`${ensaios} ensaios`)}
          </div>
        </div>
        {melhor && <div style={{ textAlign:"right", marginLeft:"auto" }}>
          <div style={{ fontSize:11, fontWeight:800, letterSpacing:".08em", opacity:.8 }}>MELHOR MÊS</div>
          <div style={{ fontSize:30, fontWeight:900 }}>{melhor.nome}</div>
          <div style={{ fontSize:13, opacity:.9 }}>{mv(melhor.e)} entraram</div>
        </div>}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))", gap:14 }}>
        {[["Faturamento", mil(ent), `média ${mv(ent / n)}/mês`, P.tinta], ["Gastos", mil(sai), `média ${mv(sai / n)}/mês`, P.tinta],
          ["Lucro bruto", mil(sobrou), `média ${mv(sobrou / n)}/mês`, sobrou >= 0 ? P.verde : P.vermelho],
          ["20% da empresa", mil(ent * .2), "soma da coluna 20%", P.tinta]].map(([a, b, c, cor]) =>
          <div key={a} style={card}><div style={lab}>{a}</div><div style={{ fontSize:25, fontWeight:900, letterSpacing:"-.01em", marginTop:4, color:cor }}>{b}</div><div style={{ fontSize:12, color:P.suave, marginTop:4 }}>{c}</div></div>)}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))", gap:14 }}>
        <div style={card}>
          <div style={tit}>Mês a mês</div>
          <div className="fin-oculto" style={{ display:"flex", alignItems:"flex-end", gap:7, height:130 }}>
            {ms.map(d => <div key={d.m} style={{ flex:1, textAlign:"center" }} title={`${d.nome}: ${brl(d.e)}`}>
              <div style={{ height: d.e / mx * 108, minHeight: d.e ? 3 : 0, background: melhor && d.m === melhor.m ? P.laranja : "#6B3FD4", opacity: melhor && d.m === melhor.m ? 1 : .75, borderRadius:"6px 6px 2px 2px" }}/>
              <div style={{ fontSize:10.5, fontWeight:700, color:P.suave, marginTop:5 }}>{d.nome[0]}</div></div>)}
          </div>
          <div style={{ fontSize:12, color:P.suave, marginTop:8 }}>{melhor ? `${melhor.nome} foi o mês que mais entrou. ` : ""}Em média entraram {mv(ent / n)} por mês.</div>
        </div>
        <div style={card}>
          <div style={tit}>De onde veio</div>
          <div style={{ height:10, borderRadius:999, background:P.linha, overflow:"hidden", display:"flex" }}>
            <div style={{ width:`${ent ? mkt / ent * 100 : 0}%`, background:P.roxo }}/><div style={{ width:`${ent ? foto / ent * 100 : 0}%`, background:P.laranja }}/></div>
          <div style={{ display:"flex", justifyContent:"space-between", marginTop:10, fontSize:13 }}>
            <div><b style={{ color:P.roxo }}>Agência</b><div style={{ fontWeight:800, fontSize:17, color:P.tinta }}>{mil(mkt)}</div><div style={{ fontSize:12, color:P.suave }}>{ent ? Math.round(mkt / ent * 100) : 0}%</div></div>
            <div style={{ textAlign:"right" }}><b style={{ color:P.laranja }}>Fotografia</b><div style={{ fontWeight:800, fontSize:17, color:P.tinta }}>{mil(foto)}</div><div style={{ fontSize:12, color:P.suave }}>{ent ? Math.round(foto / ent * 100) : 0}%</div></div>
          </div>
          {mkt > 0 && <div style={{ borderTop:`1px solid ${P.linha}`, marginTop:12, paddingTop:10, fontSize:12.5, display:"flex", justifyContent:"space-between", color:P.tinta }}>
            <span>Barbosa <b>{mil(barbosa)}</b></span><span>Maringá <b>{mil(mkt - barbosa)}</b></span></div>}
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))", gap:14 }}>
        <div style={card}><div style={tit}>Top 5 clientes</div>
          {top.length ? top.map((c, i) => <div key={c.nome} style={{ display:"flex", alignItems:"center", gap:10, fontSize:13, padding:"7px 0", borderBottom: i < top.length - 1 ? `1px solid ${P.linha}` : "none" }}>
            <span style={{ width:22, height:22, borderRadius:999, background:P.lilasClaro, color:P.roxo, fontWeight:800, fontSize:11, display:"grid", placeItems:"center", flexShrink:0 }}>{i + 1}</span>
            <span style={{ color:P.tinta, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.nome}</span><b style={{ marginLeft:"auto", color:P.tinta }}>{mv(c.v)}</b></div>)
            : <div style={{ fontSize:12.5, color:P.suave }}>Sem receitas de marketing em {ano}.</div>}
        </div>
        <div style={card}><div style={tit}>Fotografia em números</div>
          {linha("Entrou com fotografia", mv(foto))}
          {linha("Ensaios no ano", ensaios)}
          {tipoTop && linha("Mais feito", `${tipoTop[0]} · ${tipoTop[1]}`)}
          {ensaios > 0 && linha("Mês com mais ensaios", `${MESES[mEns]} · ${ensMes[mEns]}`)}
          {ensaios > 0 && linha("Ticket médio", mv(foto / ensaios))}
          {natal.length > 0 && linha(`Natal ${natalRes >= 0 ? "deu de lucro" : "ficou no negativo"}`, mv(Math.abs(natalRes)), natalRes >= 0 ? P.verde : P.vermelho)}
        </div>
        <div style={card}><div style={tit}>Destaques</div>
          {maiorDia > 0 && linha("Maior entrada num dia", mv(maiorDia))}
          {apertado && linha("Mês mais apertado", `${apertado.nome} · ${mv(apertado.s)}`, apertado.s < 0 ? P.vermelho : undefined)}
          {novos != null && linha("Clientes novos", novos)}
          {catTop && linha("Maior gasto", catTop[0])}
          {linha("Meses no azul", `${usados.filter(d => d.s >= 0).length} de ${usados.length}`, P.verde)}
        </div>
      </div>

      <div className="fin-noprint" style={{ display:"flex", justifyContent:"center", gap:10, flexWrap:"wrap" }}>
        <Btn primary onClick={() => exportarPDF(raiz.current, `Retrospectiva ${ano}`)}>Exportar PDF</Btn>
        <button onClick={onComparar} style={{ border:"none", background:P.papel, color:P.roxo, borderRadius:999, padding:"9px 18px", fontFamily:FONT, fontSize:13, fontWeight:800, cursor:"pointer", boxShadow:"0 4px 16px rgba(30,20,60,.06)" }}>Comparar com {ano - 1}</button>
      </div>
      {rodapePDF(`Retrospectiva ${ano}`)}
    </div>
  );
}
const ABAS_GERAL = [["resumo", "Resumo", "grafico"], ["clientes", "Clientes", "pessoas"], ["maringa", "Maringá", "pino"], ["datas", "Datas", "calendario"]];
function Geral({ modo, rows, ano, onPick, onVerLinhas, onRetro, clientes, onCliente, onApagarCliente, onMeta, setMsg, onSalvarAgora, onEditRow, onAddRow, onRemoveRow }) {
  const [hover, setHover] = useState(null);
  // tabela do ano: fechada mostra só receitas, total gastos e saldo; a seta abre os detalhes
  const [det, setDet] = useState(() => { try { return localStorage.getItem("aigo-fin-geral-det") === "1"; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem("aigo-fin-geral-det", det ? "1" : "0"); } catch {} }, [det]);
  const [sub, setSub] = useState(() => { try { const v = localStorage.getItem("aigo-fin-geral-aba"); return ABAS_GERAL.some(([k]) => k === v) ? v : "resumo"; } catch { return "resumo"; } });
  useEffect(() => { try { localStorage.setItem("aigo-fin-geral-aba", sub); } catch {} }, [sub]);
  const [bal, setBal] = useState(() => { try { const v = localStorage.getItem("aigo-fin-balanco-aba"); return ABAS_BALANCO.some(([k]) => k === v) ? v : "aigo"; } catch { return "aigo"; } });
  useEffect(() => { try { localStorage.setItem("aigo-fin-balanco-aba", bal); } catch {} }, [bal]);
  useEffect(() => { if (modo === "balanco" && localStorage.getItem("aigo-fin-abrir-retro") === "1") { localStorage.removeItem("aigo-fin-abrir-retro"); setBal("retro"); } }, [modo]);
  // fotografia = mesma regra do Balanço da fotografia (serviço Fotografia, ensaios de Natal e nomes marcados como foto)
  const fotoSet = new Set(clientes?._nomes?.foto || []);
  const ehFoto = r => r.servico === "Fotografia" || r.servico === "Natal" || fotoSet.has(semAcento(r.descricao));
  const data = MESES.map((nome, m) => {
    const rs = rows.filter(r => r.mes === mesKey(ano, m));
    const sum = f => rs.filter(f).reduce((s, r) => s + r.valor, 0);
    const receitas = sum(r => r.secao === "receita");
    const fixo = sum(r => r.secao === "fixo"), variavel = sum(r => r.secao === "variavel"), extra = sum(r => r.secao === "extra");
    // parcelas separadas: longas (empréstimo e consórcio, em Gastos variáveis) e curtas (em Parcelas e extras)
    const pLonga = sum(r => r.secao === "variavel" && parcela(r)), pCurta = sum(r => r.secao === "extra" && parcela(r));
    const gastos = fixo + variavel + extra;
    return { nome, m, receitas, fixo, variavel, extra, gastos, saldo: receitas - gastos,
      social: sum(r => r.secao === "receita" && r.servico === "Social Media"),
      foto: sum(r => r.secao === "receita" && ehFoto(r)), pLonga, pCurta,
      // clientes de marketing (tudo que não é fotografia) separados por cidade
      barbosa: sum(r => r.secao === "receita" && !ehFoto(r) && deBarbosa({ nome:r.descricao })),
      maringa: sum(r => r.secao === "receita" && !ehFoto(r) && !deBarbosa({ nome:r.descricao })),
      vazio: !rs.length };
  });
  const tot = k => data.reduce((s, d) => s + d[k], 0);
  const max = Math.max(1, ...data.flatMap(d => [d.receitas, d.gastos]));
  const H = 170;
  const th = { background:P.thBg, color:P.suave, fontSize:10, fontWeight:700, letterSpacing:".05em", textTransform:"uppercase", padding:"9px 10px", textAlign:"right", whiteSpace:"nowrap", borderBottom:`1px solid ${P.linha}` };
  const td = { fontSize:12, padding:"7px 10px", textAlign:"right", borderBottom:`1px solid ${P.linha}`, whiteSpace:"nowrap" };

  const abas = (
    <div style={{ display:"flex", gap:4, flexWrap:"wrap", background:P.papel, border:`1px solid ${P.linha}`, borderRadius:14, padding:4, width:"fit-content", maxWidth:"100%" }}>
      {ABAS_GERAL.map(([k, t, ic]) => (
        <button key={k} onClick={() => setSub(k)} aria-pressed={sub === k} style={{ border:"none", borderRadius:10, padding:"8px 16px", fontFamily:FONT, fontSize:13, fontWeight: sub === k ? 800 : 600,
          cursor:"pointer", background: sub === k ? P.lilasClaro : "transparent", color: sub === k ? P.roxo : P.suave, whiteSpace:"nowrap", display:"inline-flex", alignItems:"center", gap:7 }}>
          <Ic n={ic} s={16}/>{t}</button>))}
    </div>
  );
  if (modo === "balanco") return <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
    <div style={{ display:"flex", gap:4, flexWrap:"wrap", background:P.papel, border:`1px solid ${P.linha}`, borderRadius:14, padding:4, width:"fit-content", maxWidth:"100%" }}>
      {ABAS_BALANCO.map(([k, t, ic]) => <button key={k} onClick={() => setBal(k)} aria-pressed={bal === k} style={{ border:"none", borderRadius:10, padding:"8px 16px", fontFamily:FONT, fontSize:13,
        fontWeight: bal === k ? 800 : 600, cursor:"pointer", background: bal === k ? P.lilasClaro : "transparent", color: bal === k ? P.roxo : P.suave, whiteSpace:"nowrap", display:"inline-flex", alignItems:"center", gap:7 }}>
        <Ic n={ic} s={16}/>{t}</button>)}
    </div>
    {bal === "aigo" && <BalancoAigo rows={rows} ano={ano} clientes={clientes} onPick={onPick} onVerLinhas={onVerLinhas} onSalvarCliente={onCliente} onMeta={onMeta} setMsg={setMsg}/>}
    {bal === "foto" && <BalancoFoto rows={rows} ano={ano} fotoNomes={clientes._nomes?.foto} onPick={onPick} onVerLinhas={onVerLinhas}/>}
    {bal === "anos" && <ComparaAnos rows={rows} clientes={clientes} ano={ano} onSalvarCliente={onCliente} setMsg={setMsg}/>}
    {bal === "retro" && <Retrospectiva rows={rows} ano={ano} clientes={clientes} onComparar={() => setBal("anos")}/>}
  </div>;
  if (sub === "clientes") return <div style={{ display:"flex", flexDirection:"column", gap:20 }}>{abas}
    <Clientes clientes={clientes} rows={rows} ano={ano} onSalvar={onCliente} onApagar={onApagarCliente} onMeta={onMeta} setMsg={setMsg} onSalvarAgora={onSalvarAgora}/></div>;
  if (sub === "maringa") return <div style={{ display:"flex", flexDirection:"column", gap:20 }}>{abas}<GastosMaringa rows={rows} ano={ano} onPick={onPick}/></div>;
  if (sub === "datas") return <div style={{ display:"flex", flexDirection:"column", gap:20 }}>{abas}
    <DatasTematicas rows={rows} ano={ano} onPick={onPick} clientes={clientes} onSalvarDatas={l => onCliente("_datas", { info: l.join("|") })}
      onEditRow={onEditRow} onAddRow={onAddRow} onRemoveRow={onRemoveRow}/></div>;
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      {abas}
      {new Date().getMonth() === 0 && onRetro && rows.some(r => r.mes.startsWith(`${new Date().getFullYear() - 1}-`)) &&
        <button onClick={() => { try { localStorage.setItem("aigo-fin-abrir-retro", "1"); } catch {} onRetro(new Date().getFullYear() - 1); }}
          style={{ border:"none", cursor:"pointer", textAlign:"left", borderRadius:18, padding:"14px 18px", color:"#fff", fontFamily:FONT,
            background:"linear-gradient(125deg,#3B1C7E,#6B3FD4 60%,#E07020)", display:"flex", alignItems:"center", gap:12 }}>
          <Ic n="estrela" s={20}/><span style={{ fontSize:14, fontWeight:800 }}>Sua retrospectiva {new Date().getFullYear() - 1} está pronta</span>
          <span style={{ marginLeft:"auto", fontSize:13, fontWeight:700, opacity:.9 }}>ver ›</span></button>}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", gap:12 }}>
        <Kpi label={`Receitas ${ano}`} value={brl(tot("receitas"))} color={P.verde}
          sub={`Social Media ${brl(tot("social"))} · Foto ${brl(tot("foto"))}`}/>
        <Kpi label={`Gastos ${ano}`} value={brl(tot("gastos"))} color={P.vermelho}
          sub={`Fixos ${brl(tot("fixo"))}`}/>
        <Kpi label="Saldo do ano" value={<span style={{ color:tot("saldo") >= 0 ? P.verde : P.vermelho }}>{brl(tot("saldo"))}</span>} color={P.roxo}
          sub={tot("receitas") ? `Margem ${(tot("saldo") / tot("receitas") * 100).toFixed(0)}%` : ""}/>
        <Kpi label="20% empresa" value={brl(tot("receitas") * .2)} color={P.laranja} sub="Soma da coluna 20% das receitas"/>
      </div>

      <MediaMeses data={data} ano={ano}/>

      {tot("barbosa") + tot("maringa") > 0 && (() => {
        const tt = tot("barbosa") + tot("maringa"), mMax = Math.max(1, ...data.flatMap(d => [d.barbosa, d.maringa]));
        const nMeses = data.filter(d => d.barbosa + d.maringa > 0).length || 1;
        return <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))", gap:12 }}>
          {[["Barbosa", "barbosa", P.laranja], ["Maringá", "maringa", P.roxo2]].map(([cid, k, cor]) => (
            <div key={k} style={{ background:P.papel, border:`1px solid ${P.linha}`, borderRadius:12, padding:"12px 16px" }}>
              <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:11, fontWeight:800, letterSpacing:".06em", color:cor, textTransform:"uppercase" }}><Ic n="pino" s={14}/>Clientes de {cid} · {ano}</div>
              <div style={{ display:"flex", alignItems:"baseline", gap:8, flexWrap:"wrap", marginTop:4 }}>
                <b style={{ fontSize:20 }}>{brl(tot(k))}</b>
                <span style={{ fontSize:12, color:P.suave }}>no ano · {Math.round(tot(k) / tt * 100)}% do marketing · média {brl(tot(k) / nMeses)} por mês</span></div>
              <div style={{ display:"flex", alignItems:"flex-end", gap:3, height:46, marginTop:10 }}>
                {data.map(d => <div key={d.m} title={`${d.nome}: ${brl(d[k])}`} onClick={() => onPick(d.m)} style={{ flex:1, cursor:"pointer", height:`${d[k] / mMax * 100}%`, minHeight: d[k] ? 2 : 0, background:cor, opacity:.85, borderRadius:"3px 3px 0 0" }}/>)}
              </div>
              <div style={{ display:"flex", gap:3, marginTop:3 }}>{data.map(d => <span key={d.m} style={{ flex:1, textAlign:"center", fontSize:9, color:P.suave }}>{d.nome[0]}</span>)}</div>
            </div>))}
        </div>; })()}

      <ParaOndeFoi rows={rows.filter(r => r.secao !== "receita" && r.mes.startsWith(`${ano}-`))} titulo={`${ano}`}/>

      <div style={caixaBloco}>
        <div style={{ color:P.tinta, padding:"14px 18px", fontSize:14, fontWeight:800, borderBottom:`1px solid ${P.linha}` }}>
          Receitas x Gastos · {ano}
        </div>
        <div style={{ padding:"16px 16px 12px" }}>
          <div style={{ display:"flex", gap:16, fontSize:11, color:P.suave, marginBottom:12 }}>
            <span style={{ display:"flex", alignItems:"center", gap:6 }}><i style={{ width:10, height:10, borderRadius:2, background:P.roxo2 }}/>Receitas</span>
            <span style={{ display:"flex", alignItems:"center", gap:6 }}><i style={{ width:10, height:10, borderRadius:2, background:P.laranja }}/>Gastos</span>
          </div>
          <div style={{ display:"flex", alignItems:"flex-end", gap:4, height:H, borderBottom:`1px solid ${P.linha}` }}>
            {data.map((d, i) => (
              <div key={d.m} onClick={() => onPick(d.m)} onMouseEnter={() => setHover(d.m)} onMouseLeave={() => setHover(null)}
                style={{ flex:1, minWidth:0, height:"100%", display:"flex", alignItems:"flex-end", justifyContent:"center", gap:2,
                  cursor:"pointer", position:"relative", borderRadius:6, background: hover === d.m ? P.lilasClaro : "transparent" }}>
                <div style={{ width:"36%", maxWidth:20, height:`${d.receitas / max * 100}%`, minHeight:d.receitas ? 2 : 0, background:P.roxo2, borderRadius:"4px 4px 0 0" }}/>
                <div style={{ width:"36%", maxWidth:20, height:`${d.gastos / max * 100}%`, minHeight:d.gastos ? 2 : 0, background:P.laranja, borderRadius:"4px 4px 0 0" }}/>
                {hover === d.m && !d.vazio && (
                  <div style={{ position:"absolute", top:0, ...(i < 6 ? { left:0 } : { right:0 }), background:P.papel,
                    border:`1px solid ${P.linha}`, borderRadius:10, padding:"9px 12px", fontSize:11, whiteSpace:"nowrap",
                    zIndex:5, boxShadow:"0 8px 24px rgba(59,28,126,.15)", color:P.tinta }}>
                    <div style={{ fontWeight:800, marginBottom:4 }}>{d.nome}</div>
                    <div>Receitas {brl(d.receitas)}</div>
                    <div>Gastos {brl(d.gastos)}</div>
                    <div style={{ fontWeight:700, color:d.saldo >= 0 ? P.verde : P.vermelho }}>Saldo {brl(d.saldo)}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div style={{ display:"flex", gap:4, marginTop:6 }}>
            {data.map(d => <div key={d.m} style={{ flex:1, minWidth:0, textAlign:"center", fontSize:10, fontWeight:600, color:P.suave, overflow:"hidden" }}>{d.nome.slice(0, 3)}</div>)}
          </div>
        </div>
      </div>

      <div style={caixaBloco}>
        <div style={{ overflowX:"auto" }}>
          <table className="fin-zebra" style={{ borderCollapse:"collapse", width:"100%", minWidth: det ? 860 : 480, fontFamily:FONT, color:P.tinta }}>
            <thead><tr>
              <th style={{ ...th, textAlign:"left" }}>Mês</th>
              <th style={th}>Receitas</th>
              <th style={{ ...th, width:44, padding:"6px 4px", textAlign:"center" }}>
                <button onClick={() => setDet(x => !x)} aria-expanded={det} title={det ? "Esconder detalhes" : "Ver detalhes dos gastos"} style={{ border:"none", cursor:"pointer",
                  width:28, height:28, borderRadius:"50%", background: det ? P.roxo : P.lilasClaro, color: det ? "#fff" : P.roxo, fontSize:15, fontWeight:900, lineHeight:"28px", padding:0,
                  fontFamily:FONT, transition:"background .2s" }}>{det ? "‹" : "›"}</button></th>
              {det && <>
                <th style={th}>Gastos fixos</th>
                <th style={th} title="Parcelas que estão em Gastos variáveis (empréstimo, consórcio)"><span style={{ color:"#1F5FBF" }}>● Empréstimo e consórcio</span></th>
                <th style={th} title="Parcelas que estão em Parcelas e extras"><span style={{ color:P.laranja }}>● Parcelas</span></th>
              </>}
              <th style={th}>Total gastos</th><th style={th}>Saldo</th>
            </tr></thead>
            <tbody>
              {data.map(d => (
                <tr key={d.m} className="fin-row" onClick={() => onPick(d.m)} style={{ cursor:"pointer", opacity:d.vazio ? .45 : 1 }}>
                  <td style={{ ...td, textAlign:"left", fontWeight:700 }}>{d.nome}</td>
                  <td style={td}>{brl(d.receitas)}</td><td style={{ ...td, padding:0 }}/>
                  {det && <><td style={td}>{brl(d.fixo)}</td>
                  <td style={{ ...td, color: TEMA_ESC ? "#7FB0FF" : "#1F5FBF", fontWeight:700 }}>{brl(d.pLonga)}</td><td style={{ ...td, color:P.laranja, fontWeight:700 }}>{brl(d.pCurta)}</td></>}
                  <td style={{ ...td, fontWeight:700 }}>{brl(d.gastos)}</td>
                  <td style={{ ...td, fontWeight:800, color:d.saldo >= 0 ? P.verde : P.vermelho }}>{brl(d.saldo)}</td>
                </tr>
              ))}
              <tr style={{ background:P.lilasClaro }}>
                <td style={{ ...td, textAlign:"left", fontWeight:800 }}>Total</td>
                {["receitas","seta",...(det ? ["fixo","pLonga","pCurta"] : []),"gastos"].map(k => k === "seta" ? <td key={k} style={{ ...td, padding:0 }}/> : <td key={k} style={{ ...td, fontWeight:800, color: k === "pLonga" ? (TEMA_ESC ? "#7FB0FF" : "#1F5FBF") : k === "pCurta" ? P.laranja : undefined }}>{brl(tot(k))}</td>)}
                <td style={{ ...td, fontWeight:900, color:tot("saldo") >= 0 ? P.verde : P.vermelho }}>{brl(tot("saldo"))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── 💜 Mensagem motivacional: grande na 1ª vez do dia, faixa curta nas outras; some sozinha ──
const FRASES = [   // afirmações no espírito da lei da atração
  "O dinheiro flui para mim com facilidade e alegria.", "Eu sou merecedora de tudo de bom que está chegando.", "Clientes incríveis me encontram todos os dias.",
  "Eu atraio abundância em tudo o que faço.", "Cada dia meu trabalho vale mais e é mais reconhecido.", "Sou grata pelo que tenho e pelo que está vindo.",
  "Oportunidades boas chegam até mim no momento certo.", "Minha energia atrai prosperidade.", "O universo conspira a favor dos meus sonhos.",
  "Eu recebo de braços abertos tudo o que é bom para mim.", "Meu negócio cresce de forma leve e constante.", "Eu mereço ganhar bem fazendo o que amo.",
  "A gratidão multiplica o que eu já tenho.", "Tudo o que eu preciso já está a caminho.", "Sou um ímã para pessoas e projetos maravilhosos.",
  "Meus pensamentos criam a minha realidade, e eu escolho a abundância.", "Hoje é um dia de colheita e de coisas boas.", "O dinheiro que sai volta multiplicado.",
  "Eu confio no meu caminho e no meu talento.", "Minha vida está cheia de bênçãos, e mais estão chegando.", "Atraio clientes que valorizam o meu trabalho.",
  "Eu vibro na frequência da prosperidade.", "Sou próspera, criativa e realizadora.", "Cada conquista abre espaço para uma ainda maior.",
  "A abundância é o meu estado natural.", "Eu me permito receber mais.", "Coisas boas acontecem comigo o tempo todo.",
  "Sou grata pelo dinheiro que entra e pelas portas que se abrem.", "Meus sonhos estão se realizando agora.", "Eu atraio paz, saúde e prosperidade.",
];
const MOTIV_DIA = "aigo-fin-motiv-dia";
const TEMAS_MOTIV = [   // [ícone, fundo] sorteados a cada vez
  ["🌟", "linear-gradient(135deg,#3B1C7E,#6B3FD1)"], ["✨", "linear-gradient(135deg,#4C27A0,#C2185B)"], ["🍀", "linear-gradient(135deg,#145A32,#2E9E5B)"],
  ["🌈", "linear-gradient(135deg,#5B2BA6,#E07020)"], ["🦋", "linear-gradient(135deg,#1F3C88,#6B3FD1)"], ["🌸", "linear-gradient(135deg,#8E2463,#E87BA4)"],
  ["💫", "linear-gradient(135deg,#1F1633,#5B2BA6)"], ["🌻", "linear-gradient(135deg,#A0522D,#EDA100)"], ["💎", "linear-gradient(135deg,#0E5A6B,#2A78D6)"],
  ["🔮", "linear-gradient(135deg,#3B1C7E,#8E44AD)"],
];
function numerosMotiv(rows) {
  const d = new Date(), mk = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const ant = d.getMonth() ? `${d.getFullYear()}-${pad(d.getMonth())}` : `${d.getFullYear() - 1}-12`;
  const nomeMes = n => MESES[+n.slice(5) - 1].toLowerCase();
  const doMes = rows.filter(r => r.mes === mk), doAnt = rows.filter(r => r.mes === ant);
  const soma = (l, f) => l.filter(f).reduce((t, r) => t + (r.valor || 0), 0);
  const empGasto = r => ["fixo", "variavel", "extra"].includes(r.secao);
  const out = [];
  const natal = soma(doMes, r => r.secao === "receita" && r.servico === "Natal");
  if (natal > 0) out.push(`Você já faturou ${brl(natal)} com Natal este mês. Bora buscar mais! 🎄`);
  const rec = soma(doMes, r => r.secao === "receita");
  if (rec > 0) out.push(`Já entraram ${brl(rec)} em ${nomeMes(mk)}. Continua assim! 🚀`);
  const recAnt = soma(doAnt, r => r.secao === "receita"), saldoAnt = recAnt - soma(doAnt, empGasto);
  if (recAnt > 0 && saldoAnt > 0) out.push(`Você fechou ${nomeMes(ant)} no azul: sobraram ${brl(saldoAnt)} 💜`);
  const pagas = doMes.filter(r => r.secao !== "receita" && r.status === "pago" && r.valor > 0).length;
  if (pagas >= 3) out.push(`Você já pagou ${pagas} contas em ${nomeMes(mk)}. Tudo em dia! ✅`);
  return out;
}
function Motivacao({ rows, ocultar }) {
  const [msg, setMsg] = useState(null);
  const rowsRef = useRef(rows); rowsRef.current = rows;
  const sorte = l => l[Math.floor(Math.random() * l.length)];
  useEffect(() => {
    const t = setTimeout(() => {   // espera um pouco: os dados da nuvem chegam primeiro
      // sempre a tela cheia; na 1ª vez do dia vem a frase do dia, nas outras uma frase sorteada (sem repetir a última)
      const hoje = hojeStr(); let primeira = true, ultima = -1;
      try { primeira = localStorage.getItem(MOTIV_DIA) !== hoje; localStorage.setItem(MOTIV_DIA, hoje); ultima = +(localStorage.getItem(MOTIV_DIA + "-ult") ?? -1); } catch {}
      const nums = ocultar ? [] : numerosMotiv(rowsRef.current);
      let i = Math.floor(Date.now() / 864e5) % FRASES.length;
      if (!primeira) do { i = Math.floor(Math.random() * FRASES.length); } while (i === ultima && FRASES.length > 1);
      try { localStorage.setItem(MOTIV_DIA + "-ult", String(i)); } catch {}
      setMsg({ frase: FRASES[i], extra: nums.length ? sorte(nums) : "", tema: sorte(TEMAS_MOTIV) });
    }, 1500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 4500); return () => clearTimeout(t); }, [msg]);
  if (!msg) return null;
  return (
    <div onClick={() => setMsg(null)} className="fin-motiv-fundo" style={{ position:"fixed", inset:0, zIndex:200, background:"rgba(31,22,51,.45)",
      backdropFilter:"blur(3px)", WebkitBackdropFilter:"blur(3px)", display:"flex", alignItems:"center", justifyContent:"center", padding:20, cursor:"pointer" }}>
      <div className="fin-motiv-card" style={{ background:msg.tema[1], color:"#fff", borderRadius:24, padding:"36px 40px", maxWidth:520,
        width:"100%", textAlign:"center", boxShadow:"0 30px 80px rgba(0,0,0,.3)", fontFamily:FONT }}>
        <div style={{ fontSize:46 }}>{msg.tema[0]}</div>
        <div style={{ fontSize:11.5, letterSpacing:".14em", fontWeight:700, opacity:.75, marginTop:6 }}>MENSAGEM DO DIA</div>
        <div style={{ fontSize:22, fontWeight:800, marginTop:10, lineHeight:1.35 }}>“{msg.frase}”</div>
        {msg.extra && <div style={{ fontSize:13.5, opacity:.9, marginTop:14 }}>{msg.extra}</div>}
        <div style={{ height:3, background:"rgba(255,255,255,.2)", borderRadius:3, marginTop:20, overflow:"hidden" }}>
          <div className="fin-motiv-tempo" style={{ height:"100%", background:"#fff", animationDuration:"4.5s" }}/></div>
      </div>
    </div>
  );
}

// ── Página ─────────────────────────────────────────────────────────────────
// Site salvo na Tela de Início (iPhone): nome, ícone e manifest (precisa para os avisos no celular)
if (typeof document !== "undefined" && import.meta.env.VITE_APP === "financeiro" && !document.querySelector('link[rel="manifest"]')) {
  [["link", { rel:"manifest", href:"/manifest-fin.webmanifest" }], ["link", { rel:"apple-touch-icon", href:"/icone-fin-192.png" }],
   ["meta", { name:"apple-mobile-web-app-capable", content:"yes" }], ["meta", { name:"apple-mobile-web-app-title", content:"Financeiro" }],
   ["meta", { name:"theme-color", content:"#3B1C7E" }]].forEach(([tag, at]) => { const el = document.createElement(tag); Object.assign(el, at); document.head.appendChild(el); });
  document.title = "Financeiro ai.go";
}
function FinanceiroApp({ senha, sair }) {
  const now = new Date();
  const [rows, setRows] = useState(load);
  const [ano, setAno] = useState(now.getFullYear());
  const [aba, setAba] = useState(now.getMonth());           // 0-11 ou "geral"
  const [espaco, setEspaco] = useState(() => { try { return localStorage.getItem("aigo-fin-espaco") === "pessoal" ? "pessoal" : "empresa"; } catch { return "empresa"; } });
  useEffect(() => { try { localStorage.setItem("aigo-fin-espaco", espaco); } catch {} }, [espaco]);
  // 👁 Ocultar valores do topo (fica lembrado neste aparelho)
  const [ocultar, setOcultar] = useState(() => { try { return localStorage.getItem("aigo-fin-ocultar") === "1"; } catch { return false; } });
  // 🌙 modo escuro (fica lembrado neste aparelho)
  const [escuro, setEscuro] = useState(() => { try { return localStorage.getItem("aigo-fin-tema") === "escuro"; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem("aigo-fin-tema", escuro ? "escuro" : "claro"); } catch {} }, [escuro]);
  aplicarTema(escuro);
  useEffect(() => { try { localStorage.setItem("aigo-fin-ocultar", ocultar ? "1" : "0"); } catch {} }, [ocultar]);
  const pessoal = espaco === "pessoal";
  const [review, setReview] = useState(() => lerJSON(REVIEW_KEY, []).map(normalize));
  const nRepRev = review.filter(r => r.repetido).length;
  // 💰 investimentos — sincronizam pela nuvem
  const [invest, setInvest] = useState(() => lerJSON("aigo-fin-invest", {}));
  useEffect(() => { try { localStorage.setItem("aigo-fin-invest", JSON.stringify(invest)); } catch {} }, [invest]);
  const [investir, setInvestir] = useState(() => { try { return localStorage.getItem("aigo-fin-investir") === "1"; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem("aigo-fin-investir", investir ? "1" : "0"); } catch {} }, [investir]);
  // 👥 clientes (aba Geral) — sincronizam pela nuvem
  const [clientes, setClientes] = useState(() => lerJSON("aigo-fin-clientes", {}));
  useEffect(() => { try { localStorage.setItem("aigo-fin-clientes", JSON.stringify(clientes)); } catch {} }, [clientes]);
  // 🧾 faturas lidas pela IA (para conferir): { "Sicoob|2026-12": { cartao, mes, total, itens, ok, upd } }
  const [faturas, setFaturas] = useState(() => lerJSON("aigo-fin-faturas", {}));
  useEffect(() => { try { localStorage.setItem("aigo-fin-faturas", JSON.stringify(faturas)); } catch {} }, [faturas]);
  const servicosClientes = Object.entries(clientes).filter(([k, c]) => !k.startsWith("_") && !c.apagado && c.servico).map(([, c]) => ({ secao:"receita", servico:c.servico }));
  atualizarCatExtra([...rows, ...review, ...servicosClientes]);   // categorias e opções criadas (vêm dos lançamentos e clientes)
  // 🎨 cores escolhidas (sincronizam pela nuvem)
  const [cores, setCores] = useState(() => lerJSON("aigo-fin-cores", {}));
  useEffect(() => { try { localStorage.setItem("aigo-fin-cores", JSON.stringify(cores)); } catch {} }, [cores]);
  const [painelCores, setPainelCores] = useState(false);
  // 🔍 busca: botão de lupa ou ⌘/Ctrl + F
  const [busca, setBusca] = useState(false);
  const [gaveta, setGaveta] = useState(false);   // ☰ do topo: mostra/esconde os botões
  useEffect(() => {
    const tecla = e => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "f") { e.preventDefault(); setBusca(true); } };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  Object.keys(COR_USER).forEach(k => delete COR_USER[k]);
  Object.entries(cores).forEach(([k, v]) => { if (v && v.cor) COR_USER[k] = v.cor; });
  ESP_ATUAL = espaco;
  const escolherCor = (k, cor, orig) => setCores(cs => ({ ...cs, [k]: { cor: cor.toLowerCase() === String(orig).toLowerCase() ? null : cor, upd: Date.now() } }));
  const voltarCores = chaves => setCores(cs => { const n = { ...cs }; chaves.forEach(k => { if (n[k]?.cor) n[k] = { cor:null, upd:Date.now() }; }); return n; });
  const [historico, setHistorico] = useState(() => lerJSON(HIST_KEY, []));
  const [sel, setSel] = useState(() => new Set());
  const [destaque, setDestaque] = useState(() => new Set());
  const [ultimaBusca, setUltimaBusca] = useState("");
  // 🔍 possíveis repetidos do mês (pares que você marcou como "não é repetido" ficam guardados neste aparelho)
  const [verRep, setVerRep] = useState(false);
  // "não é repetido": marca as duas linhas (vale em todos os aparelhos) e esconde o par
  const naoRepetido = pares => {
    const ids = new Set(pares.flat().map(r => r.id));
    setRows(rs => rs.map(r => ids.has(r.id) ? marcar(normalize({ ...r, repOk:1 })) : r));
    setRepIgn(sg => new Set([...sg, ...pares.map(([a, b]) => parRep(a, b))]));
  };
  // leva até a dupla na tabela e grifa as duas linhas em amarelo
  const verNaTabela = (r, a, b) => {
    const [y, m] = r.mes.split("-"); setVerRep(false); setAno(+y); setAba(+m - 1); setDestaque(new Set([a.id, b.id]));
    const outro = r.id === a.id ? b : a;
    setMsg(`🔎 Os dois possíveis repetidos estão grifados em amarelo: ${a.descricao} (${a.dia ? pad(a.dia) + "/" + a.mes.slice(5) : ""}) e ${b.descricao} (${b.dia ? pad(b.dia) + "/" + b.mes.slice(5) : ""})`
      + (outro.mes !== r.mes ? ` — o outro está em ${MESES[+outro.mes.slice(5) - 1]}.` : "."));
    setTimeout(() => document.querySelector(`tr[data-id="${r.id}"]`)?.scrollIntoView({ behavior:"smooth", block:"center" }), 350);
  };
  const [repIgn, setRepIgn] = useState(() => new Set(lerJSON("aigo-fin-rep-ign", [])));
  useEffect(() => { try { localStorage.setItem("aigo-fin-rep-ign", JSON.stringify([...repIgn].slice(-500))); } catch {} }, [repIgn]);
  const [salvo, setSalvo] = useState({ ok:true, quando:null });
  const [apagados, setApagados] = useState(() => lerJSON(APAG_KEY, []));
  const [nuvem, setNuvem] = useState({ estado:"conectando", quando:null });   // conectando | enviando | ok | sem | erro
  const [reading, setReading] = useState(false);
  const [msg, setMsg] = useState("");
  const [drag, setDrag] = useState(false);
  const fileRef = useRef();
  const backupRef = useRef();
  const [backupJan, setBackupJan] = useState(null);

  useEffect(() => { document.title = "ai.go — Financeiro"; }, []);
  // Salva e confere lendo de volta; se o navegador não guardar, avisa na tela
  useEffect(() => {
    try {
      const json = JSON.stringify(rows);
      localStorage.setItem(STORAGE_KEY, json);
      setSalvo({ ok: localStorage.getItem(STORAGE_KEY) === json, quando: new Date() });
    } catch { setSalvo({ ok:false, quando: new Date() }); }
  }, [rows]);
  useEffect(() => { try { localStorage.setItem(REVIEW_KEY, JSON.stringify(review)); } catch {} }, [review]);
  useEffect(() => { try { localStorage.setItem(APAG_KEY, JSON.stringify(apagados)); } catch {} }, [apagados]);

  // ── Nuvem: manda o que este aparelho tem e recebe tudo já juntado com os outros aparelhos ──
  const atual = useRef({ rows, apagados, cores, clientes, invest, faturas });
  atual.current = { rows, apagados, cores, clientes, invest, faturas };
  const sync = useRef({ rodando:false, pendente:false, ultimo:null });
  // botão "Salvar": termina o campo que está sendo editado, manda para a nuvem e espera a resposta
  async function salvarAgora() {
    document.activeElement?.blur?.();
    await new Promise(r => setTimeout(r, 400));
    sync.current.ultimo = null;
    await sincronizar();
    for (let i = 0; i < 40 && (sync.current.rodando || sync.current.pendente || !sync.current.ultimo); i++) await new Promise(r => setTimeout(r, 250));
    return sync.current.ultimo || "erro";
  }
  async function sincronizar() {
    if (sync.current.rodando) { sync.current.pendente = true; return; }
    sync.current.rodando = true;
    setNuvem(n => ({ ...n, estado: n.estado === "ok" ? "enviando" : n.estado }));
    try {
      const enviado = atual.current;
      const resp = await fetch("/api/fin-dados", {
        method:"POST", headers:{ "Content-Type":"application/json", "x-fin-senha": senha },
        body: JSON.stringify({ rows: enviado.rows, apagados: enviado.apagados, cores: enviado.cores, clientes: enviado.clientes, invest: enviado.invest, faturas: enviado.faturas }),
      });
      if (resp.status === 401) { sair(); return; }
      const out = await resp.json().catch(() => ({}));
      if (resp.status === 503 && out.semNuvem) { sync.current.ultimo = "sem"; setNuvem({ estado:"sem", quando:null }); return; }
      if (!resp.ok) throw new Error(out.error || `HTTP ${resp.status}`);
      if (atual.current.rows !== enviado.rows || atual.current.apagados !== enviado.apagados || atual.current.cores !== enviado.cores || atual.current.clientes !== enviado.clientes || atual.current.invest !== enviado.invest || atual.current.faturas !== enviado.faturas) {
        sync.current.pendente = true;          // mudou algo enquanto enviava: manda de novo antes de aplicar
      } else {
        const daNuvem = (out.rows || []).map(normalize);
        if (!igual(daNuvem, enviado.rows)) setRows(sortRows(daNuvem));
        if (!igual(out.apagados || [], enviado.apagados)) setApagados(out.apagados || []);
        if (out.cores && typeof out.cores === "object" && JSON.stringify(out.cores) !== JSON.stringify(enviado.cores)) setCores(out.cores);
        if (out.clientes && typeof out.clientes === "object" && JSON.stringify(out.clientes) !== JSON.stringify(enviado.clientes)) setClientes(out.clientes);
        if (out.invest && typeof out.invest === "object" && JSON.stringify(out.invest) !== JSON.stringify(enviado.invest)) setInvest(out.invest);
        if (out.faturas && typeof out.faturas === "object" && JSON.stringify(out.faturas) !== JSON.stringify(enviado.faturas)) setFaturas(out.faturas);
      }
      if (!sync.current.pendente) sync.current.ultimo = "ok";
      setNuvem({ estado:"ok", quando:new Date() });
    } catch {
      sync.current.ultimo = "erro";
      setNuvem({ estado:"erro", quando:null });
    } finally {
      sync.current.rodando = false;
      if (sync.current.pendente) { sync.current.pendente = false; setTimeout(sincronizar, 300); }
    }
  }
  // depois de cada alteração (espera 1 segundo sem mexer)
  useEffect(() => { const t = setTimeout(sincronizar, 1000); return () => clearTimeout(t); }, [rows, apagados, cores, clientes, invest, faturas]);
  // a cada 15 segundos e ao voltar para a aba, para receber o que foi lançado no outro aparelho
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") sincronizar(); }, 15000);
    const ver = () => { if (document.visibilityState === "visible") sincronizar(); };
    document.addEventListener("visibilitychange", ver);
    window.addEventListener("focus", ver);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", ver); window.removeEventListener("focus", ver); };
  }, []);
  useEffect(() => { try { localStorage.setItem(HIST_KEY, JSON.stringify(historico)); } catch {} }, [historico]);
  // Site aberto em outra aba: recebe o que ela salvou, em vez de sobrescrever
  useEffect(() => {
    const onStorage = e => {
      if (!e.newValue) return;
      try {
        if (e.key === STORAGE_KEY) setRows(JSON.parse(e.newValue).map(normalize));
        if (e.key === APAG_KEY) setApagados(JSON.parse(e.newValue));
      } catch {}
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const mes = aba === "geral" || aba === "giro" || aba === "balanco" ? null : mesKey(ano, aba);
  const rowsEsp = useMemo(() => rows.filter(r => ESPACOS[espaco].secoes.includes(r.secao)), [rows, espaco]);
  const doMes = useMemo(() => rowsEsp.filter(r => r.mes === mes), [rowsEsp, mes]);
  // Em Parcelas e Extras e em todas as tabelas do Pessoal, as linhas com parcela no Info (ex.: 3/10) ficam sempre no topo
  // 🔽 Filtro das tabelas do mês (forma de pagamento, categoria, status). Linha recém-criada (vazia) sempre aparece.
  // filtro: em cada grupo dá para marcar várias opções (ex.: Cartão e Nubank) — vale qualquer uma delas
  const [filtro, setFiltro] = useState(FILTRO0);
  const [filtroAberto, setFiltroAberto] = useState(false);
  const filtrando = !!(filtro.forma.length || filtro.categoria.length || filtro.status.length);
  const catDe = r => r.secao === "receita" ? r.servico : r.categoria;
  const passa = r => (!r.descricao && !r.valor) || ((!filtro.forma.length || filtro.forma.includes(r.forma)) && (!filtro.categoria.length || filtro.categoria.includes(catDe(r)))
    && (!filtro.status.length || filtro.status.includes(r.status)));
  const bySec = s => {
    const rs = doMes.filter(r => r.secao === s && (!filtrando || passa(r)));
    if (s !== "extra" && !s.startsWith("p_")) return rs;
    const ordem = sortRows(rs);
    return [...ordem.filter(r => parcela(r)), ...ordem.filter(r => !parcela(r))];
  };

  const resumo = useMemo(() => {
    const sum = f => doMes.filter(f).reduce((s, r) => s + r.valor, 0);
    const receitas = sum(r => r.secao === "receita");
    const recebido = sum(r => r.secao === "receita" && r.status === "pago");
    const gastos = sum(r => r.secao !== "receita");
    const naoPago = sum(r => r.secao !== "receita" && r.status !== "pago");
    const fixos = sum(r => r.secao === "fixo");
    return { receitas, recebido, gastos, naoPago, fixos, saldo: receitas - gastos };
  }, [doMes]);

  // ── análises: mês anterior, últimos 6 meses, avisos ──
  const analise = useMemo(() => {
    if (aba === "geral" || aba === "giro" || aba === "balanco") return null;
    const deslocar = n => { const d = new Date(ano, aba + n, 1); return { ano:d.getFullYear(), m:d.getMonth(), key:mesKey(d.getFullYear(), d.getMonth()) }; };
    const ant = deslocar(-1), prox = deslocar(1);
    const totais = key => {
      const rs = rowsEsp.filter(r => r.mes === key);
      const sum = f => rs.filter(f).reduce((s, r) => s + r.valor, 0);
      return { receitas: sum(r => r.secao === "receita"), gastos: sum(r => r.secao !== "receita"), n: rs.length };
    };
    const serie = [-5, -4, -3, -2, -1, 0].map(n => {
      const d = deslocar(n), t = totais(d.key);
      return { mes:d.m, ano:d.ano, key:d.key, rotulo:MESES[d.m].slice(0, 3), nome:`${MESES[d.m]} ${d.ano}`, ...t };
    });
    const tAnt = totais(ant.key);
    const anteriores = rowsEsp.filter(r => r.mes === ant.key && r.secao !== "receita");
    const gastosMes = doMes.filter(r => r.secao !== "receita");
    const hoje = new Date();
    const hojeDia = hoje.getFullYear() === ano && hoje.getMonth() === aba ? hoje.getDate() : null;
    const abertos = gastosMes.filter(g => g.status !== "pago" && g.valor > 0);
    const proxima = abertos.filter(g => g.dia && (!hojeDia || g.dia >= hojeDia)).sort((a, b) => a.dia - b.dia)[0];
    return {
      serie, tAnt, anteriores, gastosMes, hojeDia, abertos, proxima,
      nomeAnt: MESES[ant.m].toLowerCase(),
      avisos: gerarAvisos({ gastos:gastosMes, anteriores, mes, hojeDia, nomeProximo: MESES[prox.m].toLowerCase() }),
    };
  }, [rowsEsp, doMes, aba, ano, mes]);

  // 💳 quadrinho dos cartões (vai na Análise do mês); clicar filtra a lista por aquele cartão
  const cartoesBox = analise && <CartoesMes gastos={analise.gastosMes} anteriores={analise.anteriores} nomeAnt={analise.nomeAnt}
    todosMes={rows.filter(r => r.mes === mes && r.secao !== "receita")}
    onVer={c => { setFiltro({ ...FILTRO0, forma:[c] }); setFiltroAberto(false);
      setTimeout(() => document.querySelector("[data-filtro]")?.scrollIntoView({ behavior:"smooth", block:"start" }), 50); }}/>;

  // ── edição ──
  const edit = (id, patch) => setRows(rs => rs.map(r => r.id === id ? marcar(normalize({ ...r, ...patch, auto:false })) : r));
  const add = secao => setRows(rs => [...rs, marcar(normalize({ secao, mes, dia:"", status: secao === "receita" ? "pago" : "nao_pago" }))]);
  const registrarApagados = ids => { const agora = Date.now(); setApagados(ap => [...ap.filter(a => !ids.includes(a.id)), ...ids.map(id => ({ id, upd:agora }))]); };
  // ↩ Desfazer: guarda o que acabou de ser excluído por alguns segundos
  const [desfazer, setDesfazer] = useState(null);   // { txt, rows?, invest?, clientes? }
  useEffect(() => { if (!desfazer) return; const t = setTimeout(() => setDesfazer(null), 15000); return () => clearTimeout(t); }, [desfazer]);
  const voltar = () => {
    const d = desfazer; if (!d) return; const agora = Date.now();
    if (d.rows?.length) {
      const ids = new Set(d.rows.map(r => r.id));
      setRows(rs => sortRows([...rs.filter(r => !ids.has(r.id)), ...d.rows.map(r => ({ ...r, upd:agora }))]));
      setApagados(ap => ap.filter(a => !ids.has(a.id)));
    }
    const reviver = obj => { const { apagado, ...resto } = obj; return { ...resto, upd:agora }; };
    if (d.invest) setInvest(cs => ({ ...cs, ...Object.fromEntries(Object.entries(d.invest).map(([id, x]) => [id, reviver(x)])) }));
    if (d.clientes) setClientes(cs => ({ ...cs, ...Object.fromEntries(Object.entries(d.clientes).map(([id, x]) => [id, reviver(x)])) }));
    setDesfazer(null); setMsg(`↩ Voltou: ${d.txt}`);
  };
  const nomeDe = r => `"${r.descricao || brl(r.valor)}"`;
  // 🧾 guarda a fatura lida (lista + total) para a conferência; o mesmo PDF de novo substitui, outra parte da fatura soma
  const [verFatura, setVerFatura] = useState(null);
  const maisComum = l => { const c = {}; l.forEach(x => { if (x) c[x] = (c[x] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || ""; };
  function guardarFatura(fat, itens) {
    const compras = itens.filter(r => r.secao !== "receita" && r.valor > 0);
    if (!compras.length) return "";
    const cartao = maisComum(compras.map(r => r.forma)) || fat.cartao, mesF = (fat.vencimento || "").slice(0, 7) || maisComum(compras.map(r => r.mes));
    const id = CHAVE_FAT(cartao, mesF), velho = faturas[id] && !faturas[id].apagado ? faturas[id] : null;
    const novos = compras.map(itemFat);
    let lista = novos, ok = [];
    if (velho && !(fat.total && Math.abs(fat.total - velho.total) < 0.01)) {   // outra parte da mesma fatura: junta sem repetir
      const resta = [...velho.itens];
      lista = [...velho.itens, ...novos.filter(n => { const k = resta.findIndex(v => Math.abs(v.valor - n.valor) < 0.005 && dataReal(v) === dataReal(n) && pareceMesma(v.descricao, n.descricao));
        if (k >= 0) { resta.splice(k, 1); return false; } return true; })];
      ok = velho.ok || [];
    }
    setFaturas(fs => ({ ...fs, [id]: { cartao, mes:mesF, total: fat.total || velho?.total || 0, vencimento: fat.vencimento || "", itens:lista, ok, upd:Date.now() } }));
    return ` 🧾 Fatura ${cartao} lida (total ${brl(fat.total)}): depois de salvar, clique em "🧾 Conferir fatura" em cima da tabela.`;
  }
  const salvarFatura = (id, f) => { const { id: _, ...resto } = f; setFaturas(fs => ({ ...fs, [id]: { ...resto, upd:Date.now() } })); };
  const remove = id => {
    const r = rows.find(x => x.id === id);
    if ((r.descricao || r.valor) && !window.confirm(`Excluir ${nomeDe(r)}?`)) return;
    setRows(rs => rs.filter(x => x.id !== id));
    registrarApagados([id]);
    if (r.descricao || r.valor) setDesfazer({ txt: nomeDe(r), rows:[r] });
  };
  const sortDia = () => setRows(sortRows);

  function puxarFixos(secao = "fixo") {
    const prev = aba === 0 ? mesKey(ano - 1, 11) : mesKey(ano, aba - 1);
    const atuais = new Set(bySec(secao).map(r => r.descricao.trim().toLowerCase()));
    const novos = rows.filter(r => r.mes === prev && r.secao === secao && !atuais.has(r.descricao.trim().toLowerCase()))
      .map(r => marcar(normalize({ ...r, id: uid(), mes, status:"nao_pago", disp:"", ord:0 })));
    if (!novos.length) { setMsg(`⚠️ Nada para puxar: o mês anterior não tem ${SECTIONS[secao].title.toLowerCase()} (ou eles já estão aqui).`); return; }
    setRows(rs => sortRows([...rs, ...novos]));
    setMsg(`✅ ${novos.length} ${SECTIONS[secao].title.toLowerCase()} copiados do mês anterior, todos como "Não pago".`);
  }


  async function copiarLinhas(lista) {
    const porSecao = Object.keys(SECTIONS).map(k => [k, lista.filter(r => r.secao === k)]).filter(([, rs]) => rs.length);
    if (!porSecao.length) return;
    try {
      await navigator.clipboard.writeText(porSecao.map(([k, rs]) => toTSV(rs, SECTIONS[k].copia)).join("\n\n"));
      const nomes = porSecao.map(([k, rs]) => `${rs.length} de ${SECTIONS[k].title}`).join(", ");
      setMsg(`📋 Copiado: ${nomes}. Na sua planilha, clique na célula da coluna "Dia" da primeira linha vazia e cole (Ctrl+V ou ⌘V).`
        + (porSecao.length > 1 ? " Atenção: você copiou de mais de uma tabela; elas vêm separadas por uma linha em branco." : ""));
    } catch { setMsg("⚠️ Não consegui copiar. Tente de novo clicando no botão."); }
  }
  const copiar = secao => copiarLinhas(bySec(secao));

  const toggleSel = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = (ids, on) => setSel(s => { const n = new Set(s); ids.forEach(id => on ? n.add(id) : n.delete(id)); return n; });
  const selecionados = rows.filter(r => sel.has(r.id));

  function excluirSelecionados() {
    if (!selecionados.length) return;
    if (!window.confirm(`Excluir ${selecionados.length} lançamento${selecionados.length > 1 ? "s" : ""} selecionado${selecionados.length > 1 ? "s" : ""}?`)) return;
    const ids = new Set(selecionados.map(r => r.id));
    setRows(rs => rs.filter(r => !ids.has(r.id)));
    registrarApagados([...ids]);
    setDesfazer({ txt: ids.size === 1 ? nomeDe(selecionados[0]) : `${ids.size} lançamentos`, rows: selecionados });
    setMsg(`🗑 ${ids.size} lançamento${ids.size > 1 ? "s" : ""} excluído${ids.size > 1 ? "s" : ""}.`);
    setSel(new Set());
  }

  // Mudar várias linhas de uma vez (Forma, Status, Categoria, Mover para)
  function emLote(patchDe, aviso) {
    const ids = new Set(selecionados.map(r => r.id));
    setRows(rs => sortRows(rs.map(r => ids.has(r.id) ? marcar(normalize({ ...r, ...patchDe(r) })) : r)));
    setDestaque(ids);
    alterados.current = new Set([...alterados.current, ...ids]);
    setMsg(`✅ ${aviso} em ${ids.size} lançamento${ids.size > 1 ? "s" : ""}.`);
  }
  function moverPara(secao) {
    const outro = espacoDe(secao) !== espaco;
    emLote(() => ({ secao }), `Movido para ${SECTIONS[secao].title}${outro ? ` (${ESPACOS[espacoDe(secao)].icone} ${ESPACOS[espacoDe(secao)].nome})` : ""}`);
    setSel(new Set());
  }
  const comCategoria = selecionados.filter(r => r.secao !== "receita");
  const espLote = comCategoria.length && comCategoria.every(r => espacoDe(r.secao) === "pessoal") ? "pessoal"
    : comCategoria.length && comCategoria.every(r => espacoDe(r.secao) === "empresa") ? "empresa" : null;
  const listaCatLote = espLote ? listaCat(espLote) : null;

  // "✓ Concluir": termina a ação em lote e desmarca tudo (também com Esc)
  const alterados = useRef(new Set());
  function concluir() {
    const n = [...alterados.current].filter(id => sel.has(id)).length;
    setSel(new Set());
    if (n) setMsg(`✅ Pronto! ${n} lançamento${n > 1 ? "s" : ""} atualizado${n > 1 ? "s" : ""}.`);
  }
  useEffect(() => { if (!sel.size) alterados.current = new Set(); }, [sel]);
  useEffect(() => {
    if (!sel.size) return;
    const tecla = e => { if (e.key === "Escape") concluir(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  // Parcelas automáticas: 2,5 s depois da última mudança, cria as próximas parcelas que faltam
  useEffect(() => {
    const t = setTimeout(() => {
      const novos = gerarParcelas(rows, apagados, hojeISO().slice(0, 7));
      if (novos.length) setRows(rs => { const ids = new Set(rs.map(r => r.id)); const n = novos.filter(r => !ids.has(r.id)); return n.length ? sortRows([...rs, ...n]) : rs; });
    }, 2500);
    return () => clearTimeout(t);
  }, [rows, apagados]);

  // limpa a seleção ao trocar de mês/ano
  useEffect(() => { setSel(new Set()); }, [aba, ano]);

  // ── prints ──
  async function handleFiles(files) {
    const todos = [...files];
    const csvs = todos.filter(f => /\.csv$/i.test(f.name) || f.type === "text/csv");
    const pdfArqs = todos.filter(f => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
    files = todos.filter(f => f.type.startsWith("image/"));
    if (csvs.length) await importarCSV(csvs);
    if (!files.length && !pdfArqs.length) { if (fileRef.current) fileRef.current.value = ""; return; }
    if (files.length > 10) { setMsg("⚠️ Envie no máximo 10 prints por vez."); return; }
    if (pdfArqs.length > 3) { setMsg("⚠️ Envie no máximo 3 PDFs por vez."); return; }
    if (pdfArqs.reduce((t, f) => t + f.size, 0) > 3 * 1024 * 1024) { setMsg("⚠️ PDF muito grande (máx. 3 MB). Envie um de cada vez ou só as páginas das compras."); return; }
    setReading(true);
    const oque = [files.length ? `${files.length} print${files.length > 1 ? "s" : ""}` : "", pdfArqs.length ? `${pdfArqs.length} PDF${pdfArqs.length > 1 ? "s" : ""}` : ""].filter(Boolean).join(" e ");
    setMsg(`Lendo ${oque} com IA...`);
    try {
      const images = await Promise.all(files.map(f => compressImage(f, files.length)));
      const pdfs = await Promise.all(pdfArqs.map(lerBase64));
      const resp = await fetch("/api/ler-financeiro", {
        method:"POST", headers:{ "Content-Type":"application/json", "x-fin-senha": senha },
        body: JSON.stringify({ images, pdfs, hoje: hojeISO(), mesAberto: mes || mesKey(ano, now.getMonth()), clientes: CLIENTS, opcoes: { ...OPTS, ...Object.fromEntries(Object.keys(CHIP_EXTRA).map(f => [f, opcoesChip(f)])),
          categoria: listaCat("empresa"), grupo: listaCat("pessoal") }, espaco }),
      });
      if (resp.status === 413) throw new Error("Arquivos muito grandes. Tente com menos prints ou um PDF por vez.");
      if (resp.status === 401) { sair(); return; }
      const out = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(out.error || `HTTP ${resp.status}`);
      const found = (out.lancamentos || []).map(t => fromAI(pessoal && !String(t.secao).startsWith("p_") ? { ...t, secao: t.secao === "fixo" ? "p_fixo" : "p_extra" }
        : !pessoal && String(t.secao).startsWith("p_") ? { ...t, secao:"variavel" } : t, mes || mesKey(ano, now.getMonth())))
        .filter(r => r.descricao.trim() || r.valor > 0);
      if (!found.length) setMsg(`⚠️ Não encontrei lançamentos ${pdfArqs.length && !files.length ? "nesse PDF" : "nesses arquivos"}. Adicione a linha manualmente.`);
      else {
        const { ficam, tirados, marcados } = tirarJaSalvos(found, [...rows.filter(x => !x.auto), ...review.filter(x => !x.repetido)]);
        setReview(r => [...r, ...marcados]);
        const fatTxt = out.fatura ? guardarFatura(out.fatura, found) : "";
        setMsg(!ficam.length ? `✅ Os ${found.length} lançamentos desse print já estavam salvos — estão riscados em vermelho para você conferir.`
          : `🔎 ${ficam.length} lançamento${ficam.length > 1 ? "s" : ""} novo${ficam.length > 1 ? "s" : ""} encontrado${ficam.length > 1 ? "s" : ""}.${repetidosTxt(tirados.length)} Confira abaixo e clique em "Salvar lançamentos" (sem isso eles não são salvos).`
          + (fatTxt || "") + (out.parcial ? " ⚠️ O arquivo era grande e a leitura parou antes do fim: confira os últimos lançamentos e envie o resto separado (ex.: só as últimas páginas)." : ""));
      }
    } catch (e) { setMsg("⚠️ Erro: " + (e.message || String(e))); }
    setReading(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  // CSV do banco → vai para "Confira o que foi lido", igual aos prints (sem IA)
  const repetidosTxt = n => n ? ` 🧹 ${n} repetido${n > 1 ? "s" : ""} (já salvo${n > 1 ? "s" : ""} ou em dobro na leitura): ${n > 1 ? "estão riscados" : "está riscado"} em vermelho e não ${n > 1 ? "serão salvos" : "será salvo"} de novo.` : "";
  async function importarCSV(arqs) {
    let total = [], pag = 0, est = 0, ent = 0, ruins = 0, faturas = [];
    for (const f of arqs) {
      const r = lerCSVBanco(await f.text());
      if (!r) { ruins++; continue; }
      pag += r.pagamentos; est += r.estornos; ent += r.entradas;
      if (r.cartao && r.itens.length) {
        // fatura do cartão: tudo vai para o mês da fatura (o Nubank põe o vencimento no nome do arquivo: Nubank_2026-11-20.csv)
        const venc = (/(\d{4})-(\d{2})-(\d{2})/.exec(f.name) || [])[0] || "";
        const mesFat = venc ? venc.slice(0, 7) : r.itens.map(x => x.data).sort().pop().slice(0, 7);
        const paga = venc ? venc < hojeISO() : mesFat < hojeISO().slice(0, 7);
        faturas.push({ mesFat, venc, paga });
        total = total.concat(r.itens.map(x => normalize({ secao: pessoal ? "p_extra" : "extra", mes:mesFat, dia: venc ? +venc.slice(8, 10) : "",
          compra:x.data, descricao:x.descricao, valor:x.valor, forma:"Nubank", status: paga ? "pago" : "nao_pago", info:x.info, categoria:"" })));
      } else total = total.concat(r.itens.map(x => normalize({ secao: pessoal ? "p_extra" : "extra", mes:x.data.slice(0, 7), dia:+x.data.slice(8, 10),
        descricao:x.descricao, valor:x.valor, forma:"Nubank", status:"pago", info:x.info, categoria:"" })));
    }
    const txtFatura = faturas.map(ft => ` 💳 Fatura de ${MESES[+ft.mesFat.slice(5) - 1]}${ft.venc ? ` (vence ${dataBR(ft.venc).slice(0, 5)})` : ""}: tudo foi para ${MESES[+ft.mesFat.slice(5) - 1]} como ${ft.paga ? "pago" : "não pago"}; a data real de cada compra aparece ao lado do nome.`).join("");
    if (!total.length) { setMsg(ruins ? "⚠️ Não reconheci esse CSV. Ele precisa ter as colunas de data, descrição e valor (como o do Nubank)." : "⚠️ Nenhum gasto encontrado no CSV."); return; }
    const { ficam, tirados, marcados } = tirarJaSalvos(total, [...rows.filter(x => !x.auto), ...review.filter(x => !x.repetido)]);
    setReview(r => [...r, ...marcados]);
    if (!ficam.length) { setMsg(`✅ Todos os ${total.length} gastos desse CSV já estavam salvos — estão riscados em vermelho para você conferir. Pode clicar em "Descartar".`); return; }
    const extras = [pag ? `${pag} pagamento${pag > 1 ? "s" : ""} de fatura ignorado${pag > 1 ? "s" : ""}` : "", est ? `${est} estorno${est > 1 ? "s" : ""} cancelado${est > 1 ? "s" : ""} com a compra` : "",
      ent ? `${ent} entrada${ent > 1 ? "s" : ""} ignorada${ent > 1 ? "s" : ""}` : ""].filter(Boolean).join(", ");
    setMsg(`🔎 CSV lido sem IA: ${ficam.length} gasto${ficam.length > 1 ? "s" : ""} novo${ficam.length > 1 ? "s" : ""}${extras ? ` (${extras})` : ""}.${txtFatura}${repetidosTxt(tirados.length)} Confira abaixo, escolha 🏢 Empresa ou 🏠 Pessoal e clique em "Salvar lançamentos".`);
  }

  function confirmar() {
    const nRep = review.filter(r => r.repetido).length;
    const review_ = review.filter(r => !r.repetido);
    if (!review_.length) { setReview([]); setMsg(`🧹 Nada salvo: os ${nRep} eram repetidos.`); return; }
    const existentes = new Set(rows.map(chave));
    // parcela que já está no mês (ex.: criada automaticamente) → só atualiza valor, status, forma e dia
    const mesmaParcela = r => { const p = parcelaDe(r); if (!p) return null;
      return rows.find(x => x.mes === r.mes && parcelaDe(x)?.n === p.n && serieDe(x) === serieDe(r)) || null; };
    const atualizar = new Map();
    review_.forEach(r => { if (existentes.has(chave(r))) return; const x = mesmaParcela(r); if (x) atualizar.set(x.id, r); });
    const novos = review_.filter(r => !existentes.has(chave(r)) && !mesmaParcela(r)).map((r, i) => marcar({ ...r, ord: Date.now() + i }));
    const repetidos = review_.length - novos.length - atualizar.size;
    setRows(rs => sortRows([...rs.map(x => { const r = atualizar.get(x.id);
      return r ? marcar(normalize({ ...x, valor:r.valor, status:r.status, forma:r.forma, dia:r.dia || x.dia, auto:false })) : x; }), ...novos]));
    setDestaque(new Set([...novos.map(r => r.id), ...atualizar.keys()]));
    const first = novos[0];
    if (first) { const [y, m] = first.mes.split("-"); setAno(+y); setAba(+m - 1); setEspaco(espacoDe(first.secao)); }
    const porMes = {};
    novos.forEach(r => { const [y, m] = r.mes.split("-"); const k = `${MESES[+m - 1]} ${y}`; porMes[k] = (porMes[k] || 0) + 1; });
    const onde = (first && novos.every(r => espacoDe(r.secao) === espacoDe(first.secao)) ? `${ESPACOS[espacoDe(first.secao)].icone} ` : "") + Object.entries(porMes).map(([k, n]) => `${n} em ${k}`).join(", ");
    if (novos.length) setHistorico(h => [{ id: uid(), quando: new Date().toISOString(), ids: novos.map(r => r.id), onde,
      mes: novos[0].mes }, ...h].slice(0, 15));
    const nEmp = novos.filter(r => espacoDe(r.secao) === "empresa").length, nPes = novos.length - nEmp;
    const lados = nEmp && nPes ? ` — ${nEmp} na 🏢 Empresa e ${nPes} no 🏠 Pessoal` : "";
    setMsg(`✅ ${novos.length} lançamento${novos.length !== 1 ? "s" : ""} salvo${novos.length !== 1 ? "s" : ""}${lados}${onde ? ` (${onde})` : ""}. Eles estão destacados em amarelo.`
      + (repetidos ? ` ${repetidos} já existia${repetidos > 1 ? "m" : ""} e não ${repetidos > 1 ? "foram duplicados" : "foi duplicado"}.` : "")
      + (nRep ? ` 🧹 ${nRep} repetido${nRep > 1 ? "s" : ""} (riscado${nRep > 1 ? "s" : ""}) não ${nRep > 1 ? "foram salvos" : "foi salvo"}.` : "")
      + (atualizar.size ? ` ${atualizar.size} parcela${atualizar.size > 1 ? "s" : ""} já estava${atualizar.size > 1 ? "m" : ""} no mês e ${atualizar.size > 1 ? "foram atualizadas" : "foi atualizada"} (sem duplicar).` : ""));
    setReview([]);
  }

  function verImportacao(h) {
    const [y, m] = h.mes.split("-"); setAno(+y); setAba(+m - 1);
    const r = rows.find(x => h.ids.includes(x.id));
    if (r) setEspaco(espacoDe(r.secao));
    setDestaque(new Set(h.ids));
  }

  function desfazerImportacao(h) {
    const ids = new Set(h.ids);
    const n = rows.filter(r => ids.has(r.id)).length;
    if (!window.confirm(`Desfazer esta importação? ${n} lançamento${n !== 1 ? "s" : ""} será${n !== 1 ? "ão" : ""} removido${n !== 1 ? "s" : ""}.`)) return;
    setRows(rs => rs.filter(r => !ids.has(r.id)));
    registrarApagados([...ids]);
    setHistorico(hs => hs.filter(x => x.id !== h.id));
    setMsg(`↩ Importação desfeita: ${n} lançamento${n !== 1 ? "s" : ""} removido${n !== 1 ? "s" : ""}.`);
  }

  // junta o backup com o que já existe: nada é apagado; em cada item vale a versão mais nova
  function aplicarBackup(corpo, cab = {}) {
    const arr = Array.isArray(corpo) ? corpo : corpo.rows || [];
    const ids = new Set(rows.map(r => r.id));
    const novos = arr.map(normalize).filter(r => !ids.has(r.id));
    setRows(rs => { const ja = new Set(rs.map(r => r.id)); return sortRows([...rs, ...novos.filter(r => !ja.has(r.id))]); });
    const juntar = (atual, bk) => { const n = { ...atual }; let k = 0;
      Object.entries(bk || {}).forEach(([id, x]) => { if (x && typeof x === "object" && (!n[id] || (+x.upd || 0) > (+n[id].upd || 0))) { n[id] = x; k++; } }); return [n, k]; };
    let ki = 0, kc = 0;
    if (!Array.isArray(corpo)) {
      const [ni, a] = juntar(invest, corpo.invest); ki = a; if (a) setInvest(ni);
      const [nc, b] = juntar(clientes, corpo.clientes); kc = b; if (b) setClientes(nc);
      const [nr, c] = juntar(cores, corpo.cores); if (c) setCores(nr);
    }
    setBackupJan(null);
    const quando = cab.criado ? ` de ${new Date(cab.criado).toLocaleDateString("pt-BR")}` : "";
    setMsg(`✅ Backup${quando} restaurado: ${novos.length} lançamento${novos.length !== 1 ? "s" : ""} trazido${novos.length !== 1 ? "s" : ""} de volta`
      + (ki ? `, ${ki} ite${ki !== 1 ? "ns" : "m"} de investimentos` : "") + (kc ? `, ${kc} cliente${kc !== 1 ? "s" : ""}` : "")
      + ". O que já estava aqui continua igual.");
  }
  function importBackup(file) {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const o = JSON.parse(fr.result);
        if (Array.isArray(o)) return aplicarBackup(o);
        if (o?.app !== "aigo-financeiro") throw new Error("esse arquivo não é um backup do ai.go Financeiro");
        if (o.cifrado) return setBackupJan({ modo:"restaurar", arquivo:o });
        aplicarBackup(o, o);
      } catch (e) { setMsg("⚠️ Backup inválido: " + e.message); }
    };
    fr.readAsText(file);
  }

  const titulo = aba === "balanco" ? `Balanço ${ano}` : aba === "geral" || aba === "giro" ? `Geral ${ano}` : `${MESES[aba]} ${ano}`;
  // bolinha no mês: vermelha = conta atrasada; verde = tudo pago
  const pontoMes = MESES.map((_, i) => {
    const m = mesKey(ano, i), hj = hojeISO(), gs = rowsEsp.filter(r => r.mes === m && r.secao !== "receita" && r.valor > 0);
    if (!gs.length || m > hj.slice(0, 7)) return null;
    if (gs.some(r => r.status !== "pago" && (m < hj.slice(0, 7) || (r.dia && +r.dia < +hj.slice(8, 10))))) return "atraso";
    return gs.every(r => r.status === "pago") ? "ok" : null;
  });
  const barraBackup = <>
    <span>{nuvem.estado === "ok" ? "Os dados ficam salvos na nuvem e sincronizam entre os seus aparelhos." : "Os dados ficam salvos neste navegador."}</span>
    <Btn onClick={() => setBackupJan({ modo:"fazer" })} style={{ padding:"6px 12px", fontSize:11 }}>💾 Fazer backup completo</Btn>
    <Btn onClick={() => backupRef.current?.click()} style={{ padding:"6px 12px", fontSize:11 }}>Restaurar backup</Btn>
    <input ref={backupRef} type="file" accept="application/json,.json" hidden
      onChange={e => { e.target.files[0] && importBackup(e.target.files[0]); e.target.value = ""; }}/>
  </>;

  const tab = active => ({
    padding:"7px 14px", border:"none", borderRadius:999, boxShadow: active ? "0 2px 8px rgba(30,20,60,.07)" : "none",
    background: active ? P.papel : "transparent", color: active ? P.roxo : P.suave,
    fontFamily:FONT, fontSize:13, fontWeight: active ? 800 : 600, cursor:"pointer", whiteSpace:"nowrap",
  });

  return (
    <OcultarCtx.Provider value={ocultar}><CoresCtx.Provider value={() => setPainelCores(true)}>
    <div className={"fin-app" + (ocultar ? " fin-ocultar" : "")} style={{ minHeight:"100vh", background:P.bg, fontFamily:FONT, color:P.tinta }}
      onDragOver={e => { if (!investir && [...(e.dataTransfer?.types || [])].includes("Files")) { e.preventDefault(); setDrag(true); } }}>
      <style>{CSS()}</style>
      {desfazer && <div role="status" style={{ position:"fixed", left:"50%", bottom:22, transform:"translateX(-50%)", zIndex:200, background:"#1F1633", color:"#fff",
        borderRadius:14, padding:"10px 10px 10px 16px", display:"flex", alignItems:"center", gap:12, boxShadow:"0 10px 30px rgba(31,22,51,.35)",
        fontSize:13, maxWidth:"calc(100vw - 32px)" }}>
        <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>🗑 Excluído: {desfazer.txt}</span>
        <button onClick={voltar} style={{ border:"none", background:"#fff", color:P.roxo, borderRadius:9, padding:"7px 14px", fontFamily:FONT, fontSize:13,
          fontWeight:800, cursor:"pointer", whiteSpace:"nowrap" }}>↩ Desfazer</button>
        <button onClick={() => setDesfazer(null)} aria-label="Fechar" style={{ border:"none", background:"none", color:"#B9AEDB", cursor:"pointer", fontSize:14 }}>✕</button>
      </div>}
      <Motivacao rows={rows} ocultar={ocultar}/>

      {/* menu lateral (computador) */}
      <aside className="fin-side">
        <div style={{ fontWeight:900, fontSize:19, color:P.roxo, padding:"0 8px 16px" }}>ai<span style={{ color:P.laranja }}>.go</span>
          <span style={{ fontWeight:700, fontSize:14, color:P.tinta, marginLeft:6 }}>Financeiro</span></div>
        {[["empresa", "empresa", "Empresa"], ["pessoal", "casa", "Pessoal"], ["invest", "invest", "Investimentos"]].map(([k, ic, t]) => {
          const on = k === "invest" ? investir : !investir && espaco === k;
          return <button key={k} className={"fin-si" + (on ? " on" : "")} onClick={() => { if (k === "invest") { setInvestir(true); setAba(a => a === "balanco" ? "geral" : a); } else { setEspaco(k); setInvestir(false); setAba(a => a === "giro" || (k !== "empresa" && a === "balanco") ? "geral" : a); } setSel(new Set()); }}>
            <Ic n={ic} s={16}/>{t}</button>; })}
        <div style={{ display:"flex", alignItems:"center", gap:4, margin:"18px 10px 6px", fontSize:11, fontWeight:800, letterSpacing:".1em", color:P.suave }}>
          <button onClick={() => setAno(a => a - 1)} style={{ border:"none", background:"none", cursor:"pointer", color:P.suave, fontSize:14, padding:"0 4px" }}>‹</button>
          <span style={{ color:P.roxo2 }}>{ano}</span>
          <button onClick={() => setAno(a => a + 1)} style={{ border:"none", background:"none", cursor:"pointer", color:P.suave, fontSize:14, padding:"0 4px" }}>›</button></div>
        <button className={"fin-si" + (aba === "geral" ? " on" : "")} onClick={() => setAba("geral")}><Ic n="grafico" s={15}/>Geral</button>
        {investir && <button className={"fin-si" + (aba === "giro" ? " on" : "")} onClick={() => setAba("giro")}><span style={{ width:15, textAlign:"center" }}>💰</span>Giro</button>}
        {!investir && !pessoal && <button className={"fin-si" + (aba === "balanco" ? " on" : "")} onClick={() => setAba("balanco")}><span style={{ width:15, textAlign:"center" }}>📊</span>Balanço</button>}
        {MESES.map((m, i) => (
          <button key={m} className={"fin-si sm" + (aba === i ? " on" : "")} onClick={() => setAba(i)}>{m}
            {!investir && pontoMes[i] && <i title={pontoMes[i] === "atraso" ? "Tem conta atrasada" : "Tudo pago"} style={{ width:7, height:7, borderRadius:"50%", marginLeft:"auto",
              background: pontoMes[i] === "atraso" ? P.vermelho : P.verde }}/>}</button>))}
      </aside>

      <div className="fin-conteudo">
      {/* topo */}
      <div style={{ background:P.bg, position:"sticky", top:0, zIndex:15 }}>
        <div className="fin-top" style={{ maxWidth:"none" }}>
          <div className="fin-so-estreito" style={{ fontWeight:900, fontSize:18, color:P.roxo }}>ai<span style={{ color:P.laranja }}>.go</span></div>
          <div className="fin-so-estreito fin-nome" style={{ fontWeight:700, fontSize:15 }}>Financeiro</div>
          <div className="fin-so-estreito" role="tablist" aria-label="Empresa ou pessoal" style={{ display:"inline-flex", background:P.papel, borderRadius:999, padding:4, gap:2, boxShadow:"0 2px 8px rgba(30,20,60,.05)" }}>
            {[["empresa", "empresa", "Empresa"], ["pessoal", "casa", "Pessoal"], ["invest", "invest", "Investimentos"]].map(([k, ic, t]) => {
              const on = k === "invest" ? investir : !investir && espaco === k;
              return <button key={k} role="tab" aria-selected={on} onClick={() => { if (k === "invest") { setInvestir(true); setAba(a => a === "balanco" ? "geral" : a); } else { setEspaco(k); setInvestir(false); setAba(a => a === "giro" || (k !== "empresa" && a === "balanco") ? "geral" : a); } setSel(new Set()); }}
                style={{ border:"none", cursor:"pointer", fontFamily:FONT, fontSize:12.5, padding:"7px 14px", borderRadius:999, whiteSpace:"nowrap", display:"inline-flex", alignItems:"center", gap:6,
                  background: on ? P.roxo : "transparent", color: on ? "#fff" : P.suave, fontWeight: on ? 800 : 600 }}>
                <Ic n={ic} s={14}/><span className="fin-nome">{t}</span></button>; })}
          </div>
          <div className="fin-so-estreito" style={{ display:"flex", alignItems:"center", gap:4, marginLeft:4 }}>
            <button onClick={() => setAno(a => a - 1)} style={{ border:"none", background:"none", cursor:"pointer", color:P.suave, fontSize:14, padding:4 }}>‹</button>
            <span style={{ fontWeight:800, fontSize:15, color:P.roxo2 }}>{ano}</span>
            <button onClick={() => setAno(a => a + 1)} style={{ border:"none", background:"none", cursor:"pointer", color:P.suave, fontSize:14, padding:4 }}>›</button>
          </div>
          <div className="fin-so-largo" style={{ display:"flex", alignItems:"baseline", gap:8 }}>
            <b style={{ fontSize:16 }}>{investir ? (aba === "geral" ? "Investimentos" : aba === "giro" ? "Dinheiro de giro" : `${MESES[aba]} ${ano}`) : titulo}</b>
            <span style={{ fontSize:13, color:P.suave, fontWeight:600 }}>{investir ? (aba === "geral" || aba === "giro" ? new Date().toLocaleDateString("pt-BR", { day:"2-digit", month:"long" }) : "Investimentos") : pessoal ? "Pessoal" : "Empresa"}</span>
          </div>
          <div style={{ marginLeft:"auto" }}/>
          {!investir && reading && <span style={{ fontSize:12, fontWeight:800, color:P.roxo2 }}>Lendo…</span>}
          {(() => {
            const hora = d => d ? " às " + d.toLocaleTimeString("pt-BR", { hour:"2-digit", minute:"2-digit" }) : "";
            const st = !salvo.ok ? ["#FFF0F0", "#C62828", "⚠ Não foi salvo", "O navegador não deixou salvar. Não use janela anônima."]
              : nuvem.estado === "ok" ? [escuro ? "#1B3324" : "#E4F4E8", P.verde, `● Sincronizado${hora(nuvem.quando)}`, "Salvo na nuvem: aparece igual no computador e no iPad"]
              : nuvem.estado === "sem" ? ["#FFF6E5", "#A85A00", "⚠ Nuvem não conectada", "Por enquanto salvo só neste aparelho"]
              : nuvem.estado === "erro" ? ["#FFF6E5", "#A85A00", "⚠ Sem conexão", "Salvo neste aparelho; sincroniza sozinho quando a internet voltar"]
              : [P.lilasClaro, P.roxo2, "● Sincronizando…", "Enviando para a nuvem"];
            return <>
              <div title={st[3]} className="fin-sync-chip" style={{ fontSize:11.5, fontWeight:700, padding:"6px 11px", borderRadius:100, whiteSpace:"nowrap", background:st[0], color:st[1] }}>{st[2]}</div>
              <span title={`${st[2]} — ${st[3]}`} className="fin-sync-ponto" style={{ width:10, height:10, borderRadius:"50%", background:st[1], flex:"0 0 auto" }}/>
            </>;
          })()}
          {(() => { const avisoBk = backupDevido(); return <>
          <button className="fin-ib" onClick={() => setGaveta(g => !g)} aria-expanded={gaveta} aria-label={gaveta ? "Esconder os botões" : "Mostrar os botões"} title={gaveta ? "Esconder" : "Mais opções"}
            style={{ position:"relative", ...(gaveta ? { background:P.roxo, color:"#fff", borderColor:P.roxo } : {}) }}><Ic n={gaveta ? "fechar" : "menu"} s={18}/>
            {avisoBk && !gaveta && <i title="Hora do backup anual" style={{ position:"absolute", top:5, right:5, width:8, height:8, borderRadius:"50%", background:P.laranja, border:`1.5px solid ${P.papel}` }}/>}</button>
          {gaveta && <div className="fin-gaveta" style={{ flexBasis:"100%", display:"flex", alignItems:"center", gap:8, flexWrap:"wrap", background:P.lilasClaro, borderRadius:14, padding:"8px 10px" }}>
            {!investir && <button onClick={() => fileRef.current?.click()} disabled={reading} style={{ display:"inline-flex", alignItems:"center", gap:7, border:"none", background:P.roxo2, color:"#fff",
              borderRadius:10, padding:"9px 14px", fontFamily:FONT, fontSize:12.5, fontWeight:800, cursor:"pointer", whiteSpace:"nowrap" }}>
              <Ic n="camera" s={15}/>{reading ? "Lendo…" : "Enviar prints ou PDF"}</button>}
            <button className="fin-ib" onClick={() => setBusca(true)} aria-label="Buscar lançamentos" title="Buscar (⌘ F)"><IconeLupa/></button>
            <button className="fin-ib" onClick={() => setOcultar(o => !o)} aria-pressed={ocultar} aria-label={ocultar ? "Mostrar os valores" : "Ocultar os valores"}
              title={ocultar ? "Mostrar os valores" : "Ocultar os valores"}><IconeOlho fechado={ocultar}/></button>
            <button className="fin-ib" onClick={() => setEscuro(e => !e)} aria-pressed={escuro} title={escuro ? "Modo claro" : "Modo escuro"}><Ic n={escuro ? "sol" : "lua"} s={17}/></button>
            <button className="fin-ib" onClick={() => setBackupJan({ modo:"fazer" })} title="Fazer backup" style={{ position:"relative" }}><Ic n="disco" s={17}/>
              {avisoBk && <i style={{ position:"absolute", top:5, right:5, width:8, height:8, borderRadius:"50%", background:P.laranja }}/>}</button>
            <button className="fin-ib" onClick={sair} title="Sair (pede a senha de novo)"><Ic n="sair" s={17}/></button>
            {avisoBk && <span style={{ fontSize:11.5, color:"#8A5A00", fontWeight:700 }}>💾 Hora do backup anual: guarde uma cópia no Google Drive</span>}
          </div>}</>; })()}
        </div>
        {/* abas dos meses (iPad e celular) */}
        <div className="fin-tabs fin-so-estreito" style={{ display:"flex", gap:4, overflowX:"auto", padding:"2px 14px 10px", maxWidth:"100%" }}>
          <button onClick={() => setAba("geral")} style={tab(aba === "geral")}>Geral</button>
          {investir && <button onClick={() => setAba("giro")} style={tab(aba === "giro")}>Giro</button>}
          {!investir && !pessoal && <button onClick={() => setAba("balanco")} style={tab(aba === "balanco")}>Balanço</button>}
          {MESES.map((m, i) => <button key={m} onClick={() => setAba(i)} style={tab(aba === i)}>{m.slice(0, 3)}
            {!investir && pontoMes[i] && <i style={{ display:"inline-block", width:6, height:6, borderRadius:"50%", marginLeft:5, verticalAlign:"middle", background: pontoMes[i] === "atraso" ? P.vermelho : P.verde }}/>}</button>)}
        </div>
      </div>

      <div style={{ padding:"18px 16px 60px", maxWidth:1380, margin:"0 auto" }}>
        {investir ? <>
          <div className="fin-so-estreito" style={{ display:"flex", alignItems:"baseline", gap:8, flexWrap:"wrap", marginBottom:14 }}>
            <div style={{ fontSize:22, fontWeight:900, letterSpacing:"-.01em" }}>{aba === "giro" ? "Dinheiro de giro" : "Investimentos"}</div>
            <div style={{ fontSize:16, fontWeight:700, color:P.verde }}>· {aba === "geral" || aba === "giro" ? new Date().toLocaleDateString("pt-BR", { day:"2-digit", month:"long" }) : `${MESES[aba]} ${ano}`}</div>
          </div>
          {msg && <div style={{ background:"#EEF8F0", border:"1px solid #CDEBD3", color:P.verde, borderRadius:12, padding:"10px 14px", fontSize:12.5, marginBottom:12,
            display:"flex", gap:10 }}><span style={{ flex:1 }}>{msg}</span><button onClick={() => setMsg("")} style={{ border:"none", background:"none", cursor:"pointer", color:P.suave }}>✕</button></div>}
          
          <Investimentos invest={invest} setMsg={setMsg} ano={ano} aba={aba} onAba={setAba}
            onSalvar={(id, x) => setInvest(cs => ({ ...cs, [id]: { ...x, upd:Date.now() } }))}
            onApagar={id => { const x = invest[id];
              const nome = !x ? "" : x.nome || x.ticker ? `"${x.nome || x.ticker}"` : x.kind === "giro_cfg" ? `o CDB ${x.instituicao || ""}` : x.kind === "giro" ? "a rodada do giro"
                : x.kind === "mov" ? "a movimentação" : x.kind === "plano" ? "o planejamento" : "o item";
              // vários apagados de uma vez (ex.: CDB com as rodadas) voltam juntos
              if (x) setDesfazer(d => d?.invest && Date.now() - d.t < 1000 ? { ...d, txt:nome, invest:{ ...d.invest, [id]: x } } : { txt:nome, invest:{ [id]: x }, t:Date.now() });
              setInvest(cs => ({ ...cs, [id]: { ...cs[id], apagado:true, upd:Date.now() } })); }}/>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center", marginTop:24, fontSize:11, color:P.suave }}>{barraBackup}</div>
        </> : <>
        {/* faixa do mês + ações */}
        <div className="fin-so-estreito" style={{ display:"flex", alignItems:"baseline", gap:8, flexWrap:"wrap", marginBottom:14 }}>
          <div style={{ fontSize:22, fontWeight:900, letterSpacing:"-.01em" }}>{titulo}</div>
          <div style={{ fontSize:16, fontWeight:700, color:P.roxo2 }}>· {pessoal ? "Pessoal" : "Empresa"}</div>
        </div>
        {reading && <div style={{ background:P.lilasClaro, color:P.roxo2, borderRadius:12, padding:"10px 14px", fontSize:12.5, fontWeight:700, marginBottom:12 }}>Analisando os arquivos…</div>}

        <input ref={fileRef} type="file" accept="image/*,.csv,text/csv,.pdf,application/pdf" multiple hidden onChange={e => handleFiles(e.target.files)}/>
        {drag && <div onDragOver={e => { e.preventDefault(); }} onDragLeave={e => { if (e.target === e.currentTarget) setDrag(false); }}
          onDrop={e => { e.preventDefault(); setDrag(false); handleFiles(e.dataTransfer.files); }}
          style={{ position:"fixed", inset:0, zIndex:60, background:"rgba(76,39,160,.18)", display:"grid", placeItems:"center", padding:20 }}>
          <div style={{ pointerEvents:"none", background:P.papel, border:`2.5px dashed ${P.roxo2}`, borderRadius:20, padding:"34px 46px", textAlign:"center", color:P.roxo2, boxShadow:"0 20px 50px rgba(40,20,80,.25)" }}>
            <Ic n="upload" s={34}/><div style={{ fontSize:18, fontWeight:900, marginTop:8 }}>Solte aqui os prints, o PDF ou o CSV</div>
            <div style={{ fontSize:12.5, color:P.suave, marginTop:4 }}>{pessoal ? "vai para o Pessoal" : "vai para a Empresa"} · {titulo}</div></div>
        </div>}

        
        {msg && (
          <div style={{ fontSize:12, padding:"10px 14px", borderRadius:10, marginBottom:14, wordBreak:"break-word",
            background: msg.startsWith("⚠️") ? "#FFF0F0" : msg.startsWith("🔎") ? P.lilasClaro : "#EEF8F0", color: msg.startsWith("⚠️") ? P.vermelho : msg.startsWith("🔎") ? P.roxo : P.verde,
            border:`1px solid ${msg.startsWith("⚠️") ? "#F5C6C6" : "#C8E6CF"}`, display:"flex", gap:10, alignItems:"flex-start" }}>
            <span style={{ flex:1 }}>{msg}</span>
            <button onClick={() => setMsg("")} style={{ border:"none", background:"none", cursor:"pointer", color:"inherit" }}>✕</button>
          </div>
        )}


        {/* revisão do que a IA leu */}
        {review.length > 0 && (
          <div style={{ background:P.papel, border:`2px solid ${P.roxo2}`, borderRadius:12, marginBottom:20, overflow:"hidden" }}>
            <div style={{ background:P.lilasClaro, color:P.roxo2, padding:"10px 14px", display:"flex", alignItems:"center", gap:8, flexWrap:"wrap", borderBottom:`1px solid ${P.linha}` }}>
              <b style={{ fontSize:13.5 }}>Confira o que a IA leu ({review.filter(r => !r.repetido).length}{nRepRev ? ` · ${nRepRev} repetido${nRepRev > 1 ? "s" : ""}` : ""})</b>
              <div style={{ marginLeft:"auto", display:"flex", gap:6, flexWrap:"wrap", alignItems:"center" }}>
                <select value="" onChange={e => { const v = e.target.value; if (v) setReview(rv => rv.map(r => normalize({ ...r, mes:v }))); }}
                  style={{ background:P.papel, border:`1px solid ${P.linha}`, color:P.roxo2, borderRadius:8,
                    padding:"4px 8px", fontFamily:FONT, fontSize:11, fontWeight:700, cursor:"pointer" }}>
                  <option value="" style={{ color:P.tinta }}>📅 Mudar mês de todos…</option>
                  {MESES.map((m, i) => <option key={m} value={mesKey(ano, i)} style={{ color:P.tinta }}>{m} {ano}</option>)}
                </select>
                <HeadBtn onClick={() => setReview(rv => rv.map(r => trocarLado(r, "empresa")))}>🏢 Tudo Empresa</HeadBtn>
                <HeadBtn onClick={() => setReview(rv => rv.map(r => trocarLado(r, "pessoal")))}>🏠 Tudo Pessoal</HeadBtn>
                {nRepRev > 0 && nRepRev < review.length && <HeadBtn onClick={() => setReview(rv => rv.filter(r => !r.repetido))}>🧹 Tirar repetidos</HeadBtn>}
                <HeadBtn onClick={() => setReview([])}>Descartar</HeadBtn>
                <button onClick={confirmar} style={{ background:P.roxo2, color:"#fff", border:"none", borderRadius:8, padding:"5px 12px",
                  fontFamily:FONT, fontSize:11, fontWeight:800, cursor:"pointer" }}>✓ Salvar lançamentos</button>
              </div>
            </div>
            {nRepRev > 0 && <div style={{ padding:"7px 14px", background:"#FDECEC", color:"#C0392B", fontSize:12, fontWeight:600 }}>
              Riscados em vermelho = já estavam salvos ou vieram duas vezes na leitura, por isso não serão salvos de novo. Passe o mouse para ver qual é o igual. Se não for repetido, clique em <b>↩ Não é repetido</b>.
            </div>}
            <div style={{ overflowX:"auto" }}>
              <table style={{ borderCollapse:"collapse", width:"100%", minWidth:900, fontFamily:FONT }}>
                <thead><tr>
                  {["De quem","Seção","Mês","Dia","Descrição","Valor","Forma de pag.","Status","Categoria / Serviço",""].map((h, i) =>
                    <th key={i} style={{ background:P.thBg, fontSize:11, fontWeight:700, padding:"6px 8px", textAlign:"left", whiteSpace:"nowrap" }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {[...review].sort((a, b) => !!a.repetido - !!b.repetido).map(r => {
                    const set = patch => setReview(rv => rv.map(x => x.id === r.id ? normalize({ ...x, ...patch }) : x));
                    const lado = espacoDe(r.secao);
                    const td = { borderBottom:`1px solid ${P.linha}`, padding:0, ...(lado === "pessoal" ? { background:"#FFF2F7" } : {}) };
                    const pilula = (k, on, cor) => (
                      <button key={k} onClick={() => setReview(rv => rv.map(x => x.id === r.id ? trocarLado(x, k) : x))}
                        disabled={!on && !PARA_LADO[k][r.secao]} aria-pressed={on}
                        title={!on && !PARA_LADO[k][r.secao] ? "Receitas ficam só na Empresa" : undefined}
                        style={{ border:"none", borderRadius:999, padding:"4px 9px", fontFamily:FONT, fontSize:11, fontWeight:700, whiteSpace:"nowrap",
                          background: on ? cor : "transparent", color: on ? "#fff" : P.suave,
                          cursor: on || !PARA_LADO[k][r.secao] ? "default" : "pointer", opacity: !on && !PARA_LADO[k][r.secao] ? .4 : 1 }}>
                        {ESPACOS[k].icone}<span className="fin-nome"> {ESPACOS[k].nome}</span>
                      </button>
                    );
                    return (
                      <tr key={r.id} className={"fin-row" + (r.repetido ? " fin-rep" : "")} title={r.repetido || undefined}>
                        <td style={{ ...td, padding:"3px 6px" }}>
                          <div style={{ display:"inline-flex", background:"#EEE8FB", borderRadius:999, padding:2, gap:2 }}>
                            {pilula("empresa", lado === "empresa", P.roxo)}{pilula("pessoal", lado === "pessoal", "#D9578A")}
                          </div>
                        </td>
                        <td style={td}>
                          <select className="fin-cell" value={r.secao} onChange={e => set({ secao:e.target.value, ...(espacoDe(e.target.value) !== lado ? { categoria:"" } : {}) })}
                            style={{ ...cellBase, fontWeight:700, color:P.roxo, cursor:"pointer" }}>
                            {Object.entries(ESPACOS).map(([k, e]) => (
                              <optgroup key={k} label={`${e.icone} ${e.nome}`}>
                                {e.secoes.map(x => <option key={x} value={x}>{SECTIONS[x].title}</option>)}
                              </optgroup>
                            ))}
                          </select>
                        </td>
                        <td style={td}>
                          <select className="fin-cell" value={r.mes.slice(5)} onChange={e => set({ mes:`${r.mes.slice(0, 4)}-${e.target.value}` })}
                            style={{ ...cellBase, cursor:"pointer" }}>
                            {MESES.map((m, i) => <option key={m} value={pad(i + 1)}>{m.slice(0, 3)}/{r.mes.slice(2, 4)}</option>)}
                          </select>
                        </td>
                        <td style={{ ...td, width:50 }}><TextCell value={r.dia} align="center" onChange={v => set({ dia:v.replace(/\D/g, "").slice(0, 2) })}/></td>
                        <td style={td}><div style={{ display:"flex", alignItems:"center" }}><div style={{ flex:1, minWidth:0 }}><TextCell value={r.descricao} bold onChange={v => set({ descricao:v })}/></div>
                          {r.compra && r.compra.slice(0, 7) !== r.mes && <span title={`Compra feita em ${dataBR(r.compra)}`} style={{ background:"#EEE8FB", color:P.suave,
                            borderRadius:999, padding:"1px 6px", fontSize:10, fontWeight:700, whiteSpace:"nowrap", marginRight:4 }}>🛒 {dataBR(r.compra).slice(0, 5)}</span>}
                          {!r.repetido && parcelaDe(r) && rows.some(x => x.mes === r.mes && parcelaDe(x)?.n === parcelaDe(r).n && serieDe(x) === serieDe(r)) &&
                            <span title="Essa parcela já estava no mês (criada automaticamente). Ao salvar, ela é atualizada — não duplica." style={{ background:"#E4ECFB", color:"#1F5FBF",
                              borderRadius:999, padding:"1px 7px", fontSize:10, fontWeight:700, whiteSpace:"nowrap", marginRight:4 }}>🔁 atualiza a parcela</span>}</div></td>
                        <td style={{ ...td, width:110 }}><MoneyCell value={r.valor} onChange={v => set({ valor:v })}/></td>
                        <td style={td}><ChipSelect field="forma" value={r.forma} onChange={v => set({ forma:v })}/></td>
                        <td style={td}><ChipSelect field="status" value={r.status} onChange={v => set({ status:v })}/></td>
                        <td style={td}>
                          {r.secao === "p_casa" && <ChipSelect field="classeCasa" value={r.classeCasa} onChange={v => set({ classeCasa:v })}/>}
                          {r.secao !== "receita" && <CatSelect value={r.categoria} espaco={espacoDe(r.secao)} onChange={v => set({ categoria:v })}/>}
                          {r.secao === "receita" && <div style={{ display:"flex" }}>
                            <ChipSelect field="servico" value={r.servico} onChange={v => set({ servico:v })}/>
                            <ChipSelect field="tipo" value={r.tipo} onChange={v => set({ tipo:v })}/>
                          </div>}
                        </td>
                        <td style={{ ...td, textAlign:"center", whiteSpace:"nowrap" }}>
                          {r.repetido && <button onClick={() => setReview(rv => rv.map(x => { if (x.id !== r.id) return x; const { repetido, ...resto } = x; return resto; }))}
                            title={r.repetido} style={{ border:`1px solid #E8B4AE`, background:"#fff", color:"#C0392B", borderRadius:999, cursor:"pointer",
                              padding:"3px 9px", fontFamily:FONT, fontSize:11, fontWeight:700, textDecoration:"none" }}>↩ Não é repetido</button>}
                          <button onClick={() => setReview(rv => rv.filter(x => x.id !== r.id))}
                            style={{ border:"none", background:"none", color:P.vermelho, cursor:"pointer", padding:"4px 8px" }}>✕</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ padding:"9px 14px", background:"#F7F4FD", fontSize:12, display:"flex", gap:20, flexWrap:"wrap" }}>
              {Object.entries(ESPACOS).map(([k, e]) => {
                const rs = review.filter(r => !r.repetido && espacoDe(r.secao) === k);
                return <span key={k}>{e.icone} <b>{e.nome}:</b> {rs.length} lançamento{rs.length !== 1 ? "s" : ""} · {brl(rs.reduce((t, r) => t + r.valor, 0))}</span>;
              })}
            </div>
          </div>
        )}

        {aba !== "geral" && aba !== "balanco" && (() => {
          const comDados = doMes.filter(r => r.descricao || r.valor);
          const vizinhos = rowsEsp.filter(r => Math.abs(mesNum(r.mes) - mesNum(mes)) <= 1);
          const paresRep = acharRepetidos(vizinhos, repIgn).filter(([a, b]) => a.mes === mes || b.mes === mes);
          const formas = [...new Set(comDados.map(r => r.forma).filter(Boolean))].sort((a, b) => a.localeCompare(b));
          const cats = [...new Set(comDados.map(catDe).filter(Boolean))].sort((a, b) => a.localeCompare(b));
          const achados = comDados.filter(passa), saiu = achados.filter(r => r.secao !== "receita"), entrou = achados.filter(r => r.secao === "receita");
          const soma = l => l.reduce((t, r) => t + r.valor, 0), aberto = soma(saiu.filter(r => r.status !== "pago"));
          return (
            <div style={{ marginBottom:12, display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
              {(() => { const fatsMes = Object.entries(faturas).filter(([, f]) => !f.apagado && f.mes === mes && f.itens?.length).map(([id, f]) => ({ id, ...f }));
                return <>{fatsMes.length > 0 && <button onClick={() => setVerFatura(fatsMes[0].id)} title="Compara o PDF da fatura com o que está lançado (Empresa e Pessoal)"
                  style={{ border:`1px solid ${P.roxo2}`, background:P.papel, color:P.roxo2, borderRadius:999, padding:"5px 12px", fontFamily:FONT, fontSize:12, fontWeight:800, cursor:"pointer" }}>
                  {fatsMes.length > 1 ? `🧾 Conferir faturas (${fatsMes.filter(f => f.concluida).length}/${fatsMes.length} ✅)`
                    : fatsMes[0].concluida ? `✅ Fatura ${fatsMes[0].cartao} conferida` : `🧾 Conferir fatura ${fatsMes[0].cartao}`}</button>}
                {verFatura && fatsMes.length > 0 && <ConferirFatura faturas={fatsMes} rows={rows} inicial={verFatura} onSalvarFatura={salvarFatura} onFechar={() => setVerFatura(null)}
                  onLancar={it => { const r = marcar(normalize({ ...it, id:uid() })); setRows(rs => sortRows([...rs, r])); setMsg(`✅ Lançado: ${r.descricao} · ${brl(r.valor)} (${espacoDe(r.secao) === "pessoal" ? "🏠 Pessoal" : "🏢 Empresa"})`); }}
                  onTrocarLado={(id, lado) => setRows(rs => rs.map(x => x.id === id ? marcar(trocarLado(x, lado)) : x))}/>}</>; })()}
              {paresRep.length > 0 && <button onClick={() => setVerRep(paresRep)} title="Mesmo valor em até 10 dias" style={{ border:"1px solid #F2C26B", background:"#FFF4E0", color:"#8A5A00",
                borderRadius:999, padding:"5px 12px", fontFamily:FONT, fontSize:12, fontWeight:800, cursor:"pointer" }}>⚠️ {paresRep.length} possíve{paresRep.length > 1 ? "is" : "l"} repetido{paresRep.length > 1 ? "s" : ""}</button>}
              {verRep && <Janela titulo={`⚠️ Possíveis repetidos · ${MESES[aba]}`} onFechar={() => setVerRep(false)}>
                <p style={{ fontSize:12, color:P.suave, marginTop:0 }}>Lançamentos com o <b>mesmo valor</b> em até 10 dias. Confira com o extrato: se for a mesma compra, apague um dos dois (fique com o que tem o nome e a data certos).</p>
                {(() => { const ids = new Set(rows.map(r => r.id));   // a lista fica como estava ao abrir: o que você apagou some, o que ficou aparece com ✓
                  const vis = verRep.filter(([a, b]) => !repIgn.has(parRep(a, b)) && (ids.has(a.id) || ids.has(b.id)));
                  return <>{!vis.length && <div style={{ fontSize:13, padding:"10px 0" }}>✅ Nenhum possível repetido neste mês.</div>}
                {vis.map(([a, b]) => { const fica = [a, b].filter(r => ids.has(r.id)); return fica.length === 1 ? (
                  <div key={parRep(a, b)} style={{ border:"1px solid #BFE3CB", background:"#F1FAF3", borderRadius:10, marginBottom:8, display:"flex", alignItems:"center", gap:8, padding:"7px 10px", fontSize:12.5 }}>
                    <span style={{ color:P.suave, width:40 }}>{fica[0].dia ? `${pad(fica[0].dia)}/${fica[0].mes.slice(5)}` : ""}</span>
                    <span style={{ flex:1, minWidth:0 }}><b>{fica[0].descricao}</b><span style={{ color:P.suave, fontSize:11 }}> · {fica[0].categoria || SECTIONS[fica[0].secao]?.title}</span></span>
                    <b>{brl(fica[0].valor)}</b><span style={{ color:P.verde, fontWeight:800, fontSize:11.5, whiteSpace:"nowrap" }}>✓ ficou · o repetido foi apagado</span>
                  </div>) : (
                  <div key={parRep(a, b)} style={{ border:`1px solid ${P.linha}`, borderRadius:10, marginBottom:8, overflow:"hidden" }}>
                    {[a, b].map(r => (
                      <div key={r.id} onClick={e => { if (e.target.closest("button")) return; verNaTabela(r, a, b); }} title="Clique para ver na tabela"
                        style={{ display:"flex", alignItems:"center", gap:8, padding:"7px 10px", fontSize:12.5, borderBottom:`1px solid ${P.linha}`, cursor:"pointer" }}>
                        <span style={{ color:P.suave, width:40 }}>{r.dia ? `${pad(r.dia)}/${r.mes.slice(5)}` : MESES[+r.mes.slice(5) - 1].slice(0, 3)}</span>
                        <span style={{ flex:1, minWidth:0 }}><b>{r.descricao}</b><span style={{ color:P.suave, fontSize:11 }}> · {r.categoria || SECTIONS[r.secao]?.title} · {r.forma}</span></span>
                        <b>{brl(r.valor)}</b>
                        <button onClick={() => remove(r.id)} style={{ border:"none", background:"#FFE3E3", color:P.vermelho, borderRadius:7, padding:"3px 9px", fontFamily:FONT, fontSize:11, fontWeight:800, cursor:"pointer" }}>Apagar</button>
                      </div>))}
                    <div style={{ display:"flex" }}>
                      <button onClick={() => verNaTabela(a, a, b)} style={{ flex:1, border:"none", borderRight:`1px solid ${P.linha}`, background:"#F7F4FD", color:P.roxo, padding:"6px", fontFamily:FONT, fontSize:11.5, fontWeight:700, cursor:"pointer" }}>
                        👁 Ver os dois na tabela</button>
                      <button onClick={() => naoRepetido([[a, b]])} style={{ flex:1, border:"none", background:"#F7F4FD", color:P.roxo, padding:"6px", fontFamily:FONT, fontSize:11.5, fontWeight:700, cursor:"pointer" }}>
                        Não é repetido</button>
                    </div>
                  </div>); })}
                {vis.some(([a, b]) => ids.has(a.id) && ids.has(b.id)) && <div style={{ display:"flex", marginTop:6 }}>
                  <Btn primary style={{ marginLeft:"auto" }} onClick={() => { naoRepetido(vis.filter(([a, b]) => ids.has(a.id) && ids.has(b.id))); setVerRep(false);
                    setMsg("✓ Conferido: esses lançamentos não são repetidos e saíram do aviso."); }}>✓ OK, já conferi tudo</Btn></div>}</>; })()}
              </Janela>}
              {(() => { const nAtivos = filtro.forma.length + filtro.categoria.length + filtro.status.length;
                return <button data-filtro onClick={() => setFiltroAberto(a => !a)} aria-expanded={filtroAberto} style={{ display:"inline-flex", alignItems:"center", gap:6, borderRadius:999, padding:"6px 13px",
                  border:`1px solid ${filtroAberto || nAtivos ? P.roxo2 : P.linha}`, background: filtroAberto ? P.roxo2 : P.papel, color: filtroAberto ? "#fff" : P.roxo2,
                  fontFamily:FONT, fontSize:12.5, fontWeight:800, cursor:"pointer" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>
                  Filtrar{nAtivos ? <span style={{ background: filtroAberto ? "#fff" : P.roxo2, color: filtroAberto ? P.roxo2 : "#fff", borderRadius:999, padding:"0 6px", fontSize:10.5 }}>{nAtivos}</span> : null}
                </button>; })()}
              {!filtroAberto && ["forma", "categoria", "status"].flatMap(k => filtro[k].map(val => [k, val])).map(([k, val]) => (
                <span key={k + val} style={{ display:"inline-flex", alignItems:"center", gap:6, background:P.lilasClaro, color:P.roxo2, borderRadius:999, padding:"4px 6px 4px 11px", fontSize:12, fontWeight:700 }}>
                  {k === "status" ? (val === "pago" ? "Pago" : "Não pago") : k === "forma" ? chipOf("forma", val)?.[3] || val : val}
                  <button onClick={() => setFiltro(f => ({ ...f, [k]: f[k].filter(x => x !== val) }))} aria-label="Tirar filtro" style={{ border:"none", background:P.papel, color:P.roxo2, borderRadius:"50%", width:18, height:18, cursor:"pointer", fontSize:10, lineHeight:1 }}>✕</button>
                </span>))}
              {filtroAberto && (() => {
                const chip = (k, v, t, cor) => { const on = filtro[k].includes(v);
                  return <button key={v} onClick={() => setFiltro(f => ({ ...f, [k]: on ? f[k].filter(x => x !== v) : [...f[k], v] }))} aria-pressed={on} style={{ display:"inline-flex", alignItems:"center", gap:6, borderRadius:999, padding:"5px 12px",
                    border:`1px solid ${on ? P.roxo2 : P.linha}`, background: on ? P.roxo2 : P.papel, color: on ? "#fff" : P.tinta, fontFamily:FONT, fontSize:12, fontWeight:700, cursor:"pointer" }}>
                    {cor && <i style={{ width:8, height:8, borderRadius:"50%", background: on ? "#fff" : cor }}/>}{t}</button>; };
                const grupo = (titulo, itens) => !itens.length ? null : (
                  <div style={{ display:"flex", gap:10, alignItems:"flex-start" }}>
                    <span style={{ width:86, flex:"0 0 auto", fontSize:10.5, fontWeight:800, letterSpacing:".07em", textTransform:"uppercase", color:P.suave, paddingTop:7 }}>{titulo}</span>
                    <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>{itens}</div></div>);
                return <div style={{ flexBasis:"100%", background:P.papel, border:`1px solid ${P.linha}`, borderRadius:14, padding:"12px 14px", display:"flex", flexDirection:"column", gap:10,
                  boxShadow:"0 6px 20px rgba(40,20,80,.08)" }}>
                  {grupo("Forma", formas.map(f => chip("forma", f, chipOf("forma", f)?.[3] || f, COR_FORMA[f] || corChip("forma", f) || P.suave)))}
                  {grupo(pessoal ? "Categoria" : "Categoria", cats.map(c => chip("categoria", c, c, corCat(c, pessoal ? "pessoal" : "empresa"))))}
                  {grupo("Status", [chip("status", "pago", "Pago", P.verde), chip("status", "nao_pago", "Não pago", P.vermelho)])}
                  <div style={{ display:"flex", alignItems:"center", gap:10, borderTop:`1px solid ${P.linha}`, paddingTop:9, fontSize:12 }}>
                    <span style={{ color:P.suave }}>{filtrando ? `${achados.length} lançamento${achados.length !== 1 ? "s" : ""} encontrado${achados.length !== 1 ? "s" : ""}` : "Escolha uma ou mais opções"}</span>
                    {filtrando && <button onClick={() => setFiltro(FILTRO0)} style={{ border:"none", background:"none", color:P.roxo2, fontFamily:FONT, fontWeight:800, cursor:"pointer" }}>Limpar</button>}
                    <Btn primary style={{ marginLeft:"auto", padding:"6px 14px" }} onClick={() => setFiltroAberto(false)}>Pronto</Btn></div>
                </div>; })()}
              {filtrando && <>
                <span style={{ fontSize:12, color:P.tinta }}>
                  <b>{achados.length}</b> lançamento{achados.length !== 1 ? "s" : ""}
                  {saiu.length > 0 && <> · saiu <b style={{ color:P.vermelho }}>{brl(soma(saiu))}</b>{aberto > 0 && <> (falta pagar {brl(aberto)})</>}</>}
                  {entrou.length > 0 && <> · entrou <b style={{ color:P.verde }}>{brl(soma(entrou))}</b></>}
                </span>
                <button onClick={() => setFiltro(FILTRO0)} style={{ marginLeft:"auto", border:"none", background:P.roxo, color:"#fff",
                  borderRadius:999, padding:"5px 12px", fontFamily:FONT, fontSize:11.5, fontWeight:800, cursor:"pointer" }}>✕ Limpar filtro</button>
              </>}
            </div>
          );
        })()}
        {aba === "geral" || aba === "balanco" ? (pessoal ? <GeralPessoal rows={rowsEsp} ano={ano} onPick={setAba}/> : <Geral modo={aba} rows={rowsEsp} ano={ano} onPick={setAba} onRetro={a => { setAno(a); setAba("balanco"); }} clientes={clientes} setMsg={setMsg} onSalvarAgora={salvarAgora}
          onVerLinhas={(m, ids, txt) => { setAba(m); setDestaque(new Set(ids)); setFiltro(FILTRO0);
            setMsg(`🔎 ${txt}: ${ids.length} lançamento${ids.length > 1 ? "s" : ""} grifado${ids.length > 1 ? "s" : ""} em amarelo nas Receitas.`);
            setTimeout(() => document.querySelector(`tr[data-id="${ids[0]}"]`)?.scrollIntoView({ behavior:"smooth", block:"center" }), 350); }}
          onEditRow={edit} onRemoveRow={remove} onAddRow={r => setRows(rs => [...rs, marcar(normalize(r))])}
          onCliente={(id, c) => setClientes(cs => ({ ...cs, [id]: { ...c, upd:Date.now() } }))}
          onApagarCliente={arg => { const ids = [].concat(arg).filter(id => clientes[id]); if (!ids.length) return; const agora = Date.now();
            setDesfazer({ txt: ids.length > 1 ? `${ids.length} clientes` : clientes[ids[0]].nome ? `"${clientes[ids[0]].nome}"` : "o cliente", clientes: Object.fromEntries(ids.map(id => [id, clientes[id]])) });
            setClientes(cs => ({ ...cs, ...Object.fromEntries(ids.map(id => [id, { ...cs[id], apagado:true, upd:agora }])) })); }}
          onMeta={(v, campo = "valor") => setClientes(cs => ({ ...cs, _meta: { ...(cs._meta || {}), [campo]:v, upd:Date.now() } }))}/>) : pessoal ? (
          <MesPessoal {...{ ano, aba, mes, bySec, analise, edit, add, remove, sortDia, copiar, sel, toggleSel, toggleAll, destaque, puxarFixos, setAno, setAba,
            mudarGrupo: (id, g) => edit(id, { categoria:g }), cartoes: cartoesBox }}/>
        ) : (
          <>
            <div className="fin-kpis fin-kpis5">
              <KpiLinha label="Receitas" value={brl(resumo.receitas)}
                variacao={<Variacao atual={resumo.receitas} anterior={analise.tAnt.receitas}/>}
                serie={analise.serie.map(d => d.receitas)} corLinha={P.verde}/>
              <KpiLinha label="Gastos" value={brl(resumo.gastos)}
                variacao={<Variacao atual={resumo.gastos} anterior={analise.tAnt.gastos} bomSubir={false}/>}
                sub={resumo.receitas ? <>fixos = <b style={{ color:P.tinta }}>{(resumo.fixos / resumo.receitas * 100).toFixed(0)}%</b> do que entrou</> : null}
                serie={analise.serie.map(d => d.gastos)} corLinha={P.vermelho}/>
              <KpiLinha label="Lucro do mês" value={brl(resumo.saldo)} cor={resumo.saldo >= 0 ? P.verde : P.vermelho}
                variacao={<Variacao atual={resumo.saldo} anterior={analise.tAnt.receitas - analise.tAnt.gastos}/>}
                sub={resumo.receitas ? `sobra ${Math.max(0, resumo.saldo / resumo.receitas * 100).toFixed(0)}% do que entrou` : null}
                serie={analise.serie.map(d => d.receitas - d.gastos)} corLinha={P.roxo2}/>
              <KpiLinha label="Falta pagar" value={brl(resumo.naoPago)} cor={resumo.naoPago ? P.vermelho : P.tinta}
                variacao={<span style={{ fontSize:10.5, fontWeight:700, color:P.tinta }}>
                  {analise.abertos.length ? `${analise.abertos.length} conta${analise.abertos.length > 1 ? "s" : ""}` : "Tudo pago ✓"}
                  {analise.proxima ? ` · próxima: ${analise.proxima.descricao || "sem nome"} dia ${analise.proxima.dia}` : ""}</span>}
                sub={resumo.receitas - resumo.recebido > 0 ? `a receber: ${brl(resumo.receitas - resumo.recebido)}` : null}/>
              <KpiParcelas parc={resumoParcelas(analise.gastosMes)}/>
            </div>

            <Avisos avisos={analise.avisos}/>

            <div className="fin-2col">
              <Section secao="fixo" rows={bySec("fixo")} onEdit={edit} onAdd={() => add("fixo")} onRemove={remove}
                onSortDia={sortDia} onCopy={() => copiar("fixo")} sel={sel} onToggle={toggleSel} onToggleAll={toggleAll} destaque={destaque}
                extra={<HeadBtn onClick={() => puxarFixos("fixo")} title="Copia os gastos fixos do mês anterior">↻ Puxar do mês anterior</HeadBtn>}/>
              <Section secao="receita" rows={bySec("receita")} onEdit={edit} onAdd={() => add("receita")} onRemove={remove}
                onSortDia={sortDia} onCopy={() => copiar("receita")} sel={sel} onToggle={toggleSel} onToggleAll={toggleAll} destaque={destaque}/>
            </div>
            <div className="fin-2col" style={{ marginTop:14 }}>
              {["variavel", "extra"].map(s => (
                <Section key={s} secao={s} rows={bySec(s)} onEdit={edit} onAdd={() => add(s)} onRemove={remove}
                  onSortDia={sortDia} onCopy={() => copiar(s)} sel={sel} onToggle={toggleSel} onToggleAll={toggleAll} destaque={destaque}/>
              ))}
            </div>

            <div style={{ display:"flex", alignItems:"center", gap:10, margin:"26px 0 12px" }}>
              <span style={{ fontSize:13, fontWeight:900, color:P.roxo, letterSpacing:".08em", textTransform:"uppercase" }}>📈 Análise do mês</span>
              <span style={{ flex:1, height:1, background:P.lilas }}/>
            </div>
            <div className="fin-2col">
              <ParaOndeFoi key={mes} rows={analise.gastosMes} anteriores={analise.anteriores} compararCom={analise.nomeAnt} atualNome={MESES[aba]?.toLowerCase()}/>
              <div style={{ display:"flex", flexDirection:"column", gap:14, minWidth:0 }}>
                <UltimosMeses serie={analise.serie} onPick={m => { const d = analise.serie.find(x => x.mes === m); if (d) { setAno(d.ano); setAba(d.mes); } }}/>
                <DeOndeVem receitas={bySec("receita")} onMudarServico={(id, v) => edit(id, { servico:v })}/>
                {cartoesBox}
              </div>
            </div>
            <div style={{ marginTop:14 }}>
              <Vencimentos gastos={analise.gastosMes} ano={ano} mesIdx={aba} hojeDia={analise.hojeDia}/>
            </div>
          </>
        )}

        <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center", marginTop:24, fontSize:11, color:P.suave }}>
          {barraBackup}
        </div>
        </>}
        {backupJan && <JanelaBackup modo={backupJan.modo} arquivo={backupJan.arquivo} dados={{ rows, invest, clientes, cores }}
          onRestaurar={aplicarBackup} onFechar={() => setBackupJan(null)}/>}
      </div>

      {selecionados.length > 0 && (
        <div style={{ position:"fixed", left:12, right:12, bottom:12, margin:"0 auto", width:"fit-content", zIndex:20,
          background:P.roxo, color:"#fff", borderRadius:14, padding:"10px 12px 10px 16px", display:"flex", alignItems:"center", gap:7, justifyContent:"center",
          flexWrap:"wrap", boxShadow:"0 10px 30px rgba(59,28,126,.35)", fontSize:13 }}>
          <b style={{ marginRight:6 }}>{selecionados.length} selecionado{selecionados.length > 1 ? "s" : ""}</b>
          <button onClick={() => copiarLinhas(selecionados)} style={{ background:"#fff", color:P.roxo, border:"none", borderRadius:9,
            padding:"7px 12px", fontFamily:FONT, fontSize:12, fontWeight:800, cursor:"pointer" }}>📋 Copiar</button>
          <SelLote rotulo="↪ Mover para" onPick={moverPara}>
            {Object.entries(ESPACOS).map(([k, e]) => (
              <optgroup key={k} label={`${e.icone} ${e.nome}`}>
                {e.secoes.map(s => <option key={s} value={s}>{SECTIONS[s].title}</option>)}
              </optgroup>
            ))}
          </SelLote>
          <SelLote rotulo="📅 Mês" onPick={v => emLote(r => ({ mes:v, ...(!r.compra && r.dia && v !== r.mes ? { compra:`${r.mes}-${pad(r.dia)}` } : {}) }), `Mês → ${MESES[+v.slice(5) - 1]} ${v.slice(0, 4)}`)}>
            {[[ano - 1, 10], [ano - 1, 11], ...MESES.map((_, i) => [ano, i]), [ano + 1, 0], [ano + 1, 1]]
              .map(([a, i]) => <option key={`${a}-${i}`} value={mesKey(a, i)}>{MESES[i]} {a}</option>)}
          </SelLote>
          <SelLote rotulo="💳 Forma" onPick={v => { const f = v === NOVA_CAT ? pedirNovaOpcao("forma") : v;
              if (f) emLote(() => ({ forma:f }), `Forma de pagamento → ${f}`); }}>
            {opcoesChip("forma").map(f => <option key={f} value={f}>{f}</option>)}
            <option value={NOVA_CAT}>＋ Nova forma…</option>
          </SelLote>
          <SelLote rotulo="✓ Status" onPick={v => emLote(() => ({ status:v }), `Status → ${v === "pago" ? "Pago" : "Não pago"}`)}>
            <option value="pago">Pago</option><option value="nao_pago">Não pago</option>
          </SelLote>
          {listaCatLote && (
            <SelLote rotulo="🏷 Categoria" onPick={v => { const c = v === NOVA_CAT ? pedirNovaCategoria(espLote) : v;
                if (c) emLote(r => r.secao === "receita" ? {} : { categoria:c }, `Categoria → ${c}`); }}>
              {listaCatLote.map(c => <option key={c} value={c}>{c}</option>)}
              <option value={NOVA_CAT}>＋ Nova categoria…</option>
            </SelLote>
          )}
          <button onClick={excluirSelecionados} style={{ background:"#FFE3E3", color:P.vermelho, border:"none", borderRadius:9,
            padding:"7px 12px", fontFamily:FONT, fontSize:12, fontWeight:800, cursor:"pointer" }}>🗑 Excluir</button>
          <button onClick={concluir} title="Termina e desmarca tudo (Esc)" style={{ background:"#1E9E4A", color:"#fff", border:"none",
            borderRadius:9, padding:"7px 16px", fontFamily:FONT, fontSize:13, fontWeight:800, cursor:"pointer" }}>✓ Concluir</button>
        </div>
      )}
      {busca && <Busca rows={rows} espacoInicial={espaco} inicial={ultimaBusca} onQ={setUltimaBusca} onFechar={() => setBusca(false)} onIr={(r, achados = [r]) => {
        const [y, m] = r.mes.split("-");
        // grifa todos os resultados do mesmo mês (e do mesmo lado), para conferir se algo está duplicado
        const juntos = achados.filter(x => x.mes === r.mes && espacoDe(x.secao) === espacoDe(r.secao));
        setBusca(false); setEspaco(espacoDe(r.secao)); setAno(+y); setAba(+m - 1); setDestaque(new Set(juntos.map(x => x.id)));
        if (juntos.length > 1) setMsg(`🔎 ${juntos.length} resultados de "${ultimaBusca}" grifados em amarelo em ${MESES[+m - 1]}. Confira se algum está duplicado.`);
        setTimeout(() => document.querySelector(`tr[data-id="${r.id}"]`)?.scrollIntoView({ behavior:"smooth", block:"center" }), 350);
      }}/>}
      {painelCores && <PainelCores espacoInicial={espaco} cores={cores} onCor={escolherCor} onVoltar={voltarCores} onFechar={() => setPainelCores(false)}/>}
    </div>
    </div>
    </CoresCtx.Provider></OcultarCtx.Provider>
  );
}

// Ícone de calculadora (traço fino)
function IconeCalc() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="2.5" width="16" height="19" rx="2.5"/><line x1="8" y1="7" x2="16" y2="7"/>
      <line x1="8" y1="12" x2="8.01" y2="12"/><line x1="12" y1="12" x2="12.01" y2="12"/><line x1="16" y1="12" x2="16.01" y2="12"/>
      <line x1="8" y1="16.5" x2="8.01" y2="16.5"/><line x1="12" y1="16.5" x2="12.01" y2="16.5"/><line x1="16" y1="16.5" x2="16.01" y2="16.5"/>
    </svg>
  );
}

// Ícone de paleta (traço fino)
function IconePaleta() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2z"/>
      <circle cx="7.5" cy="10.5" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>
    </svg>
  );
}

// 🎨 Janelinha para escolher a cor de cada categoria (Empresa e Pessoal)
function PainelCores({ espacoInicial, cores, onCor, onVoltar, onFechar }) {
  const [esp, setEsp] = useState(espacoInicial);
  const [aberta, setAberta] = useState(null);
  const receitas = esp === "receitas";
  // itens da aba: [chave, nome, cor atual, cor original, título da seção]
  const itens = receitas
    ? ABAS_CHIP.flatMap(([f, t]) => opcoesChip(f).map((v, i) => { const o = chipOf(f, v); const orig = o ? o[1] : "#E6DEF7";
        return [`${f}|${v}`, o?.[3] || v, corChip(f, v) || orig, orig, i === 0 ? t : null]; }))
    : listaCat(esp).map(c => [`${esp}|${c}`, c, corCat(c, esp), corPadrao(c), null]);
  const mudou = itens.some(([k]) => cores[k]?.cor);
  return (
    <div onClick={onFechar} style={{ position:"fixed", inset:0, background:"rgba(42,33,64,.35)", zIndex:40, display:"flex",
      alignItems:"center", justifyContent:"center", padding:16 }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label="Cores das categorias"
        style={{ background:P.papel, borderRadius:16, width:"min(440px, 100%)", maxHeight:"88vh", display:"flex", flexDirection:"column",
          boxShadow:"0 18px 40px rgba(59,28,126,.28)", fontFamily:FONT, overflow:"hidden" }}>
        <div style={{ padding:"14px 16px 8px", display:"flex", alignItems:"center", gap:8, color:P.roxo }}>
          <IconePaleta/><b style={{ fontSize:15 }}>Cores das categorias</b>
          <button onClick={onFechar} style={{ marginLeft:"auto", border:"none", background:"none", color:P.suave, fontFamily:FONT, fontSize:12, fontWeight:700, cursor:"pointer" }}>✕ fechar</button>
        </div>
        <div style={{ display:"flex", gap:6, padding:"0 16px 10px" }}>
          {[...Object.entries(ESPACOS), ["receitas", { icone:"💜", nome:"Receitas" }]].map(([k, e]) => (
            <button key={k} onClick={() => { setEsp(k); setAberta(null); }} style={{ border:"none", borderRadius:999, padding:"5px 12px", fontFamily:FONT,
              fontSize:11.5, fontWeight:700, cursor:"pointer", background: esp === k ? P.roxo : P.lilasClaro, color: esp === k ? "#fff" : P.suave }}>
              {e.icone} {e.nome}</button>
          ))}
        </div>
        <div style={{ overflowY:"auto" }}>
          {itens.map(([k, c, cor, orig, secao]) => {
            const open = aberta === k;
            return (
              <div key={k} style={{ borderTop:`1px solid ${P.linha}`, background: open ? "#F5F1FD" : "transparent" }}>
                {secao && <div style={{ padding:"8px 16px 2px", fontSize:10, fontWeight:800, letterSpacing:".08em", color:P.suave, textTransform:"uppercase" }}>{secao}</div>}
                <button onClick={() => setAberta(open ? null : k)} style={{ width:"100%", display:"flex", alignItems:"center", gap:10, padding:"9px 16px",
                  border:"none", background:"none", cursor:"pointer", fontFamily:FONT, fontSize:13, color:P.tinta, textAlign:"left" }}>
                  <span style={{ width:18, height:18, borderRadius:6, background:cor, flex:"0 0 auto" }}/>
                  <span>{c}</span>
                  <span style={{ marginLeft:"auto", fontSize:11, fontWeight:700, color:P.suave }}>{open ? "fechar ▴" : "trocar ▾"}</span>
                </button>
                {open && (
                  <div style={{ display:"flex", flexWrap:"wrap", gap:8, padding:"2px 16px 14px 44px" }}>
                    {PALETA.map(p => (
                      <button key={p} onClick={() => onCor(k, p, orig)} aria-label={`Cor ${p}`} title={p}
                        style={{ width:28, height:28, borderRadius:8, background:p, border:"none", cursor:"pointer",
                          boxShadow: p.toLowerCase() === cor.toLowerCase() ? `0 0 0 2px #fff, 0 0 0 4px ${P.roxo}` : "none" }}/>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div style={{ padding:"10px 16px", borderTop:`1px solid ${P.linha}`, display:"flex", alignItems:"center", gap:8, fontSize:11.5, color:P.suave }}>
          <span>Toque na categoria e escolha a cor</span>
          <button onClick={() => onVoltar(itens.map(([k]) => k))} disabled={!mudou} style={{ marginLeft:"auto", border:"none", background:"none", fontFamily:FONT,
            fontSize:12, fontWeight:800, color: mudou ? P.roxo : "#C8C2D8", cursor: mudou ? "pointer" : "default" }}>↺ Voltar às cores originais</button>
        </div>
      </div>
    </div>
  );
}

// Ícone de lupa (traço fino)
function IconeLupa({ size = 17 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7"/><line x1="20.5" y1="20.5" x2="16" y2="16"/>
    </svg>
  );
}

// 🔍 Busca em todos os lançamentos (todos os meses e anos, Empresa e Pessoal)
function Busca({ rows, espacoInicial, onIr, onFechar, inicial = "", onQ }) {
  const [q, setQ] = useState(inicial);
  useEffect(() => { onQ?.(q); }, [q]);
  const [onde, setOnde] = useState("tudo");
  const ref = useRef();
  useEffect(() => { ref.current?.focus(); ref.current?.select(); const esc = e => { if (e.key === "Escape") onFechar(); }; window.addEventListener("keydown", esc); return () => window.removeEventListener("keydown", esc); }, []);
  const termo = semAcento(q);
  const achados = useMemo(() => {
    if (termo.length < 2) return [];
    const num = termo.replace(/[^\d,]/g, "");
    return rows.filter(r => (onde === "tudo" || espacoDe(r.secao) === onde) && (r.descricao || r.valor) && (
        semAcento([r.descricao, r.info, r.categoria, r.tipo, r.servico, r.forma, SECTIONS[r.secao]?.title].join(" ")).includes(termo)
        || (num.length >= 2 && brl(r.valor).replace(/\./g, "").includes(num.replace(/\./g, "")))))
      .sort((a, b) => b.mes.localeCompare(a.mes) || (b.dia || 0) - (a.dia || 0));
  }, [rows, termo, onde]);
  const soma = f => achados.filter(f).reduce((t, r) => t + r.valor, 0);
  const entrou = soma(r => r.secao === "receita"), saiu = soma(r => r.secao !== "receita");
  return (
    <div onClick={onFechar} style={{ position:"fixed", inset:0, background:"rgba(42,33,64,.35)", zIndex:40, display:"flex", justifyContent:"center",
      alignItems:"flex-start", padding:"7vh 12px 12px" }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label="Buscar lançamentos" style={{ background:P.papel, borderRadius:16, width:"min(680px, 100%)",
        maxHeight:"84vh", display:"flex", flexDirection:"column", boxShadow:"0 18px 40px rgba(59,28,126,.28)", fontFamily:FONT, overflow:"hidden" }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, padding:"12px 16px", borderBottom:`1px solid ${P.linha}`, color:P.roxo }}>
          <IconeLupa size={19}/>
          <input ref={ref} value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar cliente, gasto, categoria ou valor…"
            style={{ flex:1, border:"none", outline:"none", fontFamily:FONT, fontSize:16, color:P.tinta, background:"transparent", minWidth:0 }}/>
          <button onClick={onFechar} style={{ border:"none", background:"none", color:P.suave, fontFamily:FONT, fontSize:12, fontWeight:700, cursor:"pointer" }}>✕ fechar</button>
        </div>
        <div style={{ display:"flex", gap:6, padding:"10px 16px", flexWrap:"wrap", alignItems:"center" }}>
          {[["tudo", "Tudo"], ["empresa", "🏢 Empresa"], ["pessoal", "🏠 Pessoal"]].map(([k, t]) => (
            <button key={k} onClick={() => setOnde(k)} style={{ border:"none", borderRadius:999, padding:"5px 12px", fontFamily:FONT, fontSize:11.5, fontWeight:700,
              cursor:"pointer", background: onde === k ? P.roxo : P.lilasClaro, color: onde === k ? "#fff" : P.suave }}>{t}</button>
          ))}
          {achados.length > 0 && <span style={{ marginLeft:"auto", fontSize:11.5, color:P.suave }}>
            <b style={{ color:P.tinta }}>{achados.length}</b> lançamento{achados.length > 1 ? "s" : ""}
            {entrou > 0 && <> · entrou <b style={{ color:P.verde }}>{brl(entrou)}</b></>}
            {saiu > 0 && <> · saiu <b style={{ color:P.vermelho }}>{brl(saiu)}</b></>}
          </span>}
        </div>
        <div style={{ overflowY:"auto", borderTop:`1px solid ${P.linha}` }}>
          {termo.length < 2 ? <div style={{ padding:"26px 16px", textAlign:"center", fontSize:12.5, color:P.suave }}>Digite pelo menos 2 letras. Procura em todos os meses e anos.</div>
          : !achados.length ? <div style={{ padding:"26px 16px", textAlign:"center", fontSize:12.5, color:P.suave }}>Nada encontrado para "{q}".</div>
          : achados.slice(0, 200).map(r => {
            const [y, m] = r.mes.split("-"), rec = r.secao === "receita";
            const extra = rec ? [r.servico, r.tipo].filter(Boolean).join(" · ") : r.categoria;
            return (
              <button key={r.id} onClick={() => onIr(r, achados)} style={{ width:"100%", display:"flex", alignItems:"center", gap:12, padding:"9px 16px", border:"none",
                borderBottom:`1px solid ${P.linha}`, background:"none", cursor:"pointer", fontFamily:FONT, textAlign:"left", color:P.tinta }}>
                <span style={{ width:58, flex:"0 0 auto", fontSize:11, color:P.suave, lineHeight:1.3 }}>
                  <b style={{ color:P.tinta, fontSize:12 }}>{r.dia ? pad(r.dia) : "—"} {MESES[+m - 1].slice(0, 3).toLowerCase()}</b><br/>{y}</span>
                <span style={{ flex:1, minWidth:0 }}>
                  <span style={{ display:"block", fontSize:13, fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                    {r.descricao || "(sem descrição)"}{r.info ? <span style={{ fontWeight:500, color:P.suave }}> · {r.info}</span> : null}</span>
                  <span style={{ display:"block", fontSize:11, color:P.suave, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                    {ESPACOS[espacoDe(r.secao)].icone} {SECTIONS[r.secao].title}{extra ? ` · ${extra}` : ""}</span>
                </span>
                <span style={{ textAlign:"right", flex:"0 0 auto" }}>
                  <b style={{ display:"block", fontSize:13, color: rec ? P.verde : P.tinta }}>{rec ? "+" : ""}{brl(r.valor)}</b>
                  <span style={{ fontSize:10.5, fontWeight:700, color: r.status === "pago" ? P.verde : P.vermelho }}>{r.status === "pago" ? (rec ? "Recebido" : "Pago") : (rec ? "A receber" : "Não pago")}</span>
                </span>
              </button>
            );
          })}
          {achados.length > 200 && <div style={{ padding:"10px 16px", fontSize:11.5, color:P.suave }}>Mostrando os 200 mais recentes. Digite mais para filtrar.</div>}
        </div>
        <div style={{ padding:"8px 16px", borderTop:`1px solid ${P.linha}`, fontSize:11, color:P.suave }}>Clique num resultado para ir até ele na tabela.</div>
      </div>
    </div>
  );
}

// Ícone de olho (traço fino), aberto ou riscado
function IconeOlho({ fechado }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/>
      <circle cx="12" cy="12" r="3"/>
      {fechado && <line x1="3" y1="3" x2="21" y2="21"/>}
    </svg>
  );
}

// Botão da barra de selecionados que abre uma lista (select nativo: funciona bem no iPad)
function SelLote({ rotulo, onPick, children }) {
  return (
    <label style={{ position:"relative", background:"#fff", color:P.roxo, borderRadius:9, padding:"7px 12px", fontFamily:FONT,
      fontSize:12, fontWeight:800, cursor:"pointer", whiteSpace:"nowrap" }}>
      {rotulo} ▾
      <select value="" aria-label={rotulo.replace(/^\S+\s/, "")} onChange={e => { if (e.target.value) onPick(e.target.value); e.target.value = ""; }}
        style={{ position:"absolute", inset:0, opacity:0, cursor:"pointer", width:"100%", fontSize:16 }}>
        <option value="" disabled>{rotulo.replace(/^\S+\s/, "")}…</option>
        {children}
      </select>
    </label>
  );
}

// ── Senha de acesso ────────────────────────────────────────────────────────
const SENHA_KEY = "aigo-fin-senha";

async function conferirSenha(senha) {
  const r = await fetch("/api/fin-auth", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ senha }) });
  const out = await r.json().catch(() => ({}));
  return { ok: r.ok, erro: out.error || `Erro ${r.status}` };
}

export default function Financeiro() {
  const [senha, setSenha] = useState(() => { try { return localStorage.getItem(SENHA_KEY) || ""; } catch { return ""; } });
  const [estado, setEstado] = useState(senha ? "conferindo" : "login");   // login | conferindo | ok
  const [digitada, setDigitada] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (estado !== "conferindo") return;
    conferirSenha(senha).then(({ ok, erro }) => {
      if (ok) { try { localStorage.setItem(SENHA_KEY, senha); } catch {} setEstado("ok"); }
      else { setErro(erro); setEstado("login"); try { localStorage.removeItem(SENHA_KEY); } catch {} }
    }).catch(() => { setErro("Sem conexão. Tente de novo."); setEstado("login"); });
  }, [estado, senha]);

  const sair = () => { try { localStorage.removeItem(SENHA_KEY); } catch {} setSenha(""); setDigitada(""); setErro(""); setEstado("login"); };

  if (estado === "ok") return <FinanceiroApp senha={senha} sair={sair}/>;

  return (
    <div style={{ minHeight:"100vh", background:P.bg, fontFamily:FONT, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
      <style>{CSS()}</style>
      <form onSubmit={e => { e.preventDefault(); if (digitada) { setErro(""); setSenha(digitada); setEstado("conferindo"); } }}
        style={{ background:P.papel, border:`1px solid ${P.linha}`, borderRadius:16, padding:"28px 24px", width:"100%", maxWidth:340,
          boxShadow:"0 10px 30px rgba(59,28,126,.10)", textAlign:"center" }}>
        <div style={{ fontWeight:900, fontSize:24, color:P.roxo }}>ai<span style={{ color:P.laranja }}>.go</span></div>
        <div style={{ fontWeight:800, fontSize:15, color:P.tinta, marginTop:6 }}>Financeiro Empresa</div>
        <div style={{ fontSize:12, color:P.suave, marginTop:4, marginBottom:20 }}>Acesso restrito</div>
        <input type="password" autoFocus value={digitada} onChange={e => setDigitada(e.target.value)} placeholder="Senha"
          style={{ width:"100%", border:`1px solid ${P.lilas}`, borderRadius:10, padding:"11px 14px", fontFamily:FONT, fontSize:14, outline:"none", color:P.tinta }}/>
        {erro && <div style={{ fontSize:12, color:P.vermelho, marginTop:10 }}>{erro}</div>}
        <button type="submit" disabled={estado === "conferindo"} style={{ width:"100%", marginTop:14, background:P.roxo, color:"#fff", border:"none",
          borderRadius:10, padding:"11px", fontFamily:FONT, fontSize:14, fontWeight:800, cursor:"pointer", opacity: estado === "conferindo" ? .6 : 1 }}>
          {estado === "conferindo" ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
