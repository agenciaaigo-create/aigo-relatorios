// 🔔 Avisos no celular: quando uma ação fica abaixo (ou até 2% acima) do preço médio que a Dani pagou.
// Notificação Web Push: no iPhone, funciona com o site salvo na Tela de Início; no computador, direto no navegador.
// GET  /api/fin-avisos?chave=1                      → chave pública para o navegador se inscrever (pede a senha)
// POST /api/fin-avisos { acao:"inscrever", sub }    → guarda o aparelho
// POST /api/fin-avisos { acao:"sair", endpoint }    → tira o aparelho
// POST /api/fin-avisos { acao:"testar" }            → manda agora um aviso de teste (ou o de hoje, se houver ação perto do preço)
// GET  (Vercel Cron, dias úteis)                    → confere as cotações e avisa, no máximo uma vez por dia
// Required env vars: VITE_APP=financeiro, FIN_SENHA, banco Upstash (KV_REST_API_*). Opcional: CRON_SECRET.
// As chaves do Web Push são criadas sozinhas na primeira vez e ficam guardadas no banco.
import webpush from "web-push";
import { bloquear } from "./fin-auth.js";
import { acaoYahoo, acaoBrapi } from "./fin-mercado.js";

const URL_ = process.env.KV_REST_API_URL || process.env.STORAGE_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.STORAGE_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const VAPID = "fin:push:vapid", SUBS = "fin:push:subs", ULTIMO = "fin:push:ultimo", INVEST = "fin:invest";
const LIMITE = .02;   // mesmo limite da etiqueta 🛒 no card da ação

async function redis(comandos) {
  const r = await fetch(`${URL_}/pipeline`, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(comandos) });
  if (!r.ok) throw new Error(`Banco de dados respondeu ${r.status}`);
  const out = await r.json();
  const erro = out.find(x => x && x.error);
  if (erro) throw new Error(erro.error);
  return out.map(x => x.result);
}
const ler = v => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
const brl = n => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hojeBR = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

async function chaves() {
  let [v] = await redis([["GET", VAPID]]);
  if (!ler(v)) { await redis([["SET", VAPID, JSON.stringify(webpush.generateVAPIDKeys()), "NX"]]); [v] = await redis([["GET", VAPID]]); }
  const k = ler(v);
  webpush.setVapidDetails("https://aigo-financeiro.vercel.app", k.publicKey, k.privateKey);
  return k;
}

// Mesma conta do site (Financeiro.jsx): preço médio pelas compras; a venda não muda o médio.
const depoisDaBase = (m, it) => m.data > it.dataBase || (m.data === it.dataBase && (!it.saldoEm || (m.upd || 0) > it.saldoEm));
const expandirTransf = arr => arr.flatMap(m => m.tipo === "transf" && m.para ? [
  { ...m, tipo: "resgate", qtd: m.qtdDe || 0 }, { ...m, inv: m.para, tipo: "aporte", qtd: m.qtd || 0 }] : [m]);
function medioAcao(it, movs) {
  const ops = [];
  if ((it.qtd || 0) > 0 && (it.custo || 0) > 0) ops.push({ data: it.dataBase, qtd: it.qtd, valor: it.custo, venda: false, upd: 0 });
  movs.filter(m => m.inv === it.id && depoisDaBase(m, it) && (m.qtd || 0) > 0)
    .forEach(m => ops.push({ data: m.data, qtd: m.qtd, valor: m.valor || 0, venda: m.tipo === "resgate", upd: m.upd || 0 }));
  ops.sort((a, b) => a.data.localeCompare(b.data) || a.upd - b.upd);
  let q = 0, custo = 0;
  ops.forEach(o => { if (o.venda) { const pm = q ? custo / q : 0; q = Math.max(0, q - o.qtd); custo = pm * q; } else { q += o.qtd; custo += o.valor; } });
  return { q, medio: q ? custo / q : 0 };
}

// Ações que estão abaixo ou perto do preço médio hoje
async function oportunidades() {
  const [txt] = await redis([["GET", INVEST]]);
  const inv = ler(txt) || {};
  const lista = Object.entries(inv).filter(([id, x]) => id !== "_meta" && !x.apagado).map(([id, x]) => ({ id, ...x }));
  const movs = expandirTransf(lista.filter(x => x.kind === "mov"));
  const acoes = lista.filter(x => !x.kind && x.tipo === "acao" && /^[A-Z]{4}\d{1,2}$/.test(x.ticker || ""));
  const desde = new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10);
  const out = [];
  await Promise.all(acoes.map(async it => {
    const { q, medio } = medioAcao(it, movs);
    if (!q || !medio) return;
    let preco = null;
    try { preco = (await acaoYahoo(it.ticker, desde).catch(() => acaoBrapi(it.ticker, desde))).preco; } catch { return; }
    if (preco && preco <= medio * (1 + LIMITE)) out.push({ nome: it.nome || it.ticker, ticker: it.ticker, preco, medio, abaixo: preco < medio });
  }));
  return out.sort((a, b) => a.preco / a.medio - b.preco / b.medio);
}

function mensagem(ops) {
  if (ops.length === 1) {
    const o = ops[0];
    return { title: `🛒 ${o.nome} ${o.abaixo ? "abaixo" : "perto"} do seu preço`, body: `${o.ticker} está ${brl(o.preco)} hoje. Você pagou em média ${brl(o.medio)}.` };
  }
  return { title: `🛒 ${ops.length} ações perto do seu preço`, body: ops.map(o => `${o.ticker} ${brl(o.preco)} (pagou ${brl(o.medio)})`).join(" · ") };
}

async function enviar(payload) {
  await chaves();
  const [txt] = await redis([["GET", SUBS]]);
  const subs = ler(txt) || [];
  const ficam = [];
  let enviados = 0;
  for (const s of subs) {
    try { await webpush.sendNotification(s, JSON.stringify(payload), { TTL: 6 * 3600 }); enviados++; ficam.push(s); }
    catch (e) { if (e.statusCode !== 404 && e.statusCode !== 410) ficam.push(s); }   // 404/410 = aparelho não existe mais
  }
  if (ficam.length !== subs.length) await redis([["SET", SUBS, JSON.stringify(ficam)]]);
  return { enviados, aparelhos: ficam.length };
}

async function lerCorpo(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const raw = await new Promise((resolve, reject) => { let d = ""; req.on("data", c => { d += c; }); req.on("end", () => resolve(d)); req.on("error", reject); });
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  if (process.env.VITE_APP !== "financeiro") return res.status(404).json({ error: "Não encontrado" });
  if (!URL_ || !TOKEN) return res.status(503).json({ error: "Banco de dados não conectado" });
  try {
    const url = new URL(req.url, "http://x");
    // Vercel Cron (dias úteis): confere e avisa uma vez por dia
    const cron = process.env.CRON_SECRET ? req.headers.authorization === `Bearer ${process.env.CRON_SECRET}` : /vercel-cron/i.test(req.headers["user-agent"] || "");
    if (req.method === "GET" && !url.searchParams.get("chave")) {
      if (!cron) return res.status(401).json({ error: "Só o agendamento pode chamar" });
      const hoje = hojeBR();
      const [ult] = await redis([["GET", ULTIMO]]);
      if (ult === hoje) return res.status(200).json({ ok: true, jaAvisou: true });
      await redis([["SET", ULTIMO, hoje]]);
      const ops = await oportunidades();
      if (!ops.length) return res.status(200).json({ ok: true, nada: true });
      return res.status(200).json({ ok: true, ...(await enviar({ ...mensagem(ops), url: "/" })) });
    }
    if (bloquear(req, res, req.headers["x-fin-senha"])) return;
    if (req.method === "GET") return res.status(200).json({ publicKey: (await chaves()).publicKey });
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    const b = await lerCorpo(req);
    if (b.acao === "inscrever") {
      const s = b.sub;
      if (!s || typeof s.endpoint !== "string" || !/^https:\/\//.test(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth) return res.status(400).json({ error: "Inscrição inválida" });
      const [txt] = await redis([["GET", SUBS]]);
      const subs = (ler(txt) || []).filter(x => x.endpoint !== s.endpoint).slice(-9);   // até 10 aparelhos
      subs.push({ endpoint: s.endpoint.slice(0, 1000), keys: { p256dh: String(s.keys.p256dh).slice(0, 200), auth: String(s.keys.auth).slice(0, 100) } });
      await redis([["SET", SUBS, JSON.stringify(subs)]]);
      return res.status(200).json({ ok: true, aparelhos: subs.length });
    }
    if (b.acao === "sair") {
      const [txt] = await redis([["GET", SUBS]]);
      const subs = (ler(txt) || []).filter(x => x.endpoint !== b.endpoint);
      await redis([["SET", SUBS, JSON.stringify(subs)]]);
      return res.status(200).json({ ok: true, aparelhos: subs.length });
    }
    if (b.acao === "testar") {
      const ops = await oportunidades().catch(() => []);
      const msg = ops.length ? mensagem(ops) : { title: "🔔 Avisos ligados!", body: "Quando uma ação ficar perto do preço que você pagou, eu te aviso aqui." };
      return res.status(200).json({ ok: true, ...(await enviar({ ...msg, url: "/" })), oportunidades: ops.length });
    }
    return res.status(400).json({ error: "Ação desconhecida" });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
