import { useState, useRef, useEffect } from "react";

const CLIENTS = [
  "Aline","Americana","AP Engenharia","Bioessência","Coperfarma",
  "Doma Cosméticos","Dra. Gisele","Fran Cendron","Ingalimp",
  "Leda","Manu Arquitetura","Marcela - Lash e Brown","Murilo Bianco",
  "Petshop","Suellem","Vikce","Wood",
];

const PALETTE = [
  "#7C3AED","#DC6B2F","#059669","#DB2777","#2563EB",
  "#D97706","#4F46E5","#EA580C","#0D9488","#9333EA",
  "#CA8A04","#1D4ED8","#B91C1C","#16A34A","#92400E",
  "#0891B2","#BE185D","#4338CA","#B45309","#047857",
];

const EMPTY = {
  mesAno:"", seguidores:"", seguidoresNovos:"", unfollow:"",
  visualizacoes:"", alcance:"", visitas:"", links:"",
  reels:"", carrosseis:"", likes:"", comentarios:"", salvamentos:"", compartilhamentos:"", repost:"",
  topPost:"", topPostViews:"", topPostLikes:"",
  stories:"", storiesViews:"", storiesRespostas:"", storiesDays:[], observacoes:"", posts:[]
};

const clr = i => PALETTE[i % PALETTE.length];
const ini = n => n.split(" ").slice(0,2).map(w => w[0].toUpperCase()).join("");
const fmt = v => {
  const n = parseFloat(String(v||0).replace(/\./g,"").replace(",","."));
  if(isNaN(n) || !v) return "—";
  if(n >= 1000000) return (n/1000000).toFixed(1).replace(".",",") + " M";
  if(n >= 1000) return (n/1000).toFixed(1).replace(".",",") + " K";
  return n.toLocaleString("pt-BR");
};

function Avatar({ name, idx, size=40 }) {
  const c = clr(idx);
  return (
    <div style={{
      width:size, height:size, borderRadius:size*0.28,
      background:`linear-gradient(135deg,${c},${c}88)`,
      display:"flex", alignItems:"center", justifyContent:"center",
      fontSize:size*0.3, fontWeight:700, color:"#fff",
      fontFamily:"'Montserrat',sans-serif", flexShrink:0,
      boxShadow:`0 4px 12px ${c}44`
    }}>{ini(name)}</div>
  );
}

function Field({ label, value, onChange, placeholder, span3 }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:5, gridColumn: span3 ? "span 3" : "span 1" }}>
      <label style={{ fontSize:10, fontWeight:600, color:"rgba(255,255,255,.32)", textTransform:"uppercase", letterSpacing:".07em", fontFamily:"'Montserrat',sans-serif" }}>{label}</label>
      <input
        value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder||"—"}
        style={{ background:"rgba(255,255,255,.05)", border:"1px solid rgba(255,255,255,.1)", borderRadius:10,
          padding:"9px 13px", color:"#fff", fontFamily:"'Montserrat',sans-serif", fontSize:13, outline:"none", width:"100%" }}
        onFocus={e => e.target.style.borderColor = "rgba(160,100,255,.6)"}
        onBlur={e => e.target.style.borderColor = "rgba(255,255,255,.1)"}
      />
    </div>
  );
}

function buildPDF(clientName, clientIdx, d) {
  const now  = new Date().toLocaleDateString("pt-BR");
  const saldo = (+d.seguidoresNovos||0) - (+d.unfollow||0);

  // ── Parse mesAno ──────────────────────────────────────────────────────────
  const MESES = {
    "janeiro":1,"fevereiro":2,"março":3,"marco":3,"abril":4,"maio":5,
    "junho":6,"julho":7,"agosto":8,"setembro":9,"outubro":10,"novembro":11,"dezembro":12,
    "jan":1,"fev":2,"mar":3,"abr":4,"mai":5,"jun":6,
    "jul":7,"ago":8,"set":9,"out":10,"nov":11,"dez":12,
  };
  const MES_NOME = ["","Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  let mesNum = 0, ano = 0;
  const tokens = (d.mesAno||"").toLowerCase().split(/[\s\-\/\.]+/);
  for (const t of tokens) {
    if (!mesNum && MESES[t]) { mesNum = MESES[t]; continue; }
    const n = parseInt(t);
    if (!ano && n >= 1900 && n <= 2100) { ano = n; continue; }
    if (!mesNum && n >= 1 && n <= 12 && t.length <= 2) mesNum = n;
  }

  // ── Inventory posts ───────────────────────────────────────────────────────
  let calDays = {}, postList = [];
  if (mesNum && ano) {
    try {
      const inv = JSON.parse(localStorage.getItem("aigo-inventory-v1")||"{}");
      const slugFn = s => s.toLowerCase().replace(/\s+/g,"-").replace(/[^a-z0-9-]/g,"");
      const monthKey = `${ano}-${String(mesNum).padStart(2,"0")}`;
      (inv[slugFn(clientName)]?.[monthKey]||[])
        .filter(it => ["Post","Carrossel","Reels","Foto"].includes(it.type) && it.status==="postado" && it.scheduledDate)
        .forEach(it => {
          const day = parseInt((it.scheduledDate||"").split("-")[2]);
          if (!day) return;
          if (!calDays[day]) calDays[day] = [];
          calDays[day].push({ name: it.name||it.type, type: it.type });
          postList.push({ day, name: it.name||"(sem título)", type: it.type, posted: true });
        });
    } catch(e) {}
    (d.posts||[]).forEach(p => {
      const day = parseInt(p.day);
      if (!day) return;
      if (p.posted) {
        if (!calDays[day]) calDays[day] = [];
        calDays[day].push({ name: p.title||p.type||"Post", type: p.type||"Post" });
      }
      postList.push({ day, name: p.title||"(sem título)", type: p.type||"Post", posted: !!p.posted });
    });
    postList.sort((a,b) => a.day - b.day);
  }

  // ── Type colors ───────────────────────────────────────────────────────────
  const typeColor = t => {
    if (t==="Reels")               return { bg:"#DCFCE7", tx:"#15803D", bd:"#BBF7D0" };
    if (t==="Carrossel")           return { bg:"#DBEAFE", tx:"#1E40AF", bd:"#BFDBFE" };
    if (t==="Story"||t==="Stories") return { bg:"#FEF3C7", tx:"#92400E", bd:"#FDE68A" };
    return                                { bg:"#EDE9FE", tx:"#5B21B6", bd:"#DDD6FE" };
  };

  // ── Calendar HTML ─────────────────────────────────────────────────────────
  let calHtml = "";
  if (mesNum && ano) {
    const firstDay   = new Date(ano, mesNum-1, 1).getDay();
    const daysInMonth = new Date(ano, mesNum, 0).getDate();
    const cells = [];
    for (let i=0; i<firstDay; i++) cells.push(null);
    for (let dd=1; dd<=daysInMonth; dd++) cells.push(dd);
    while (cells.length%7!==0) cells.push(null);
    const rows = [];
    for (let i=0; i<cells.length; i+=7) rows.push(cells.slice(i,i+7));
    const HDRS = ["S","T","Q","Q","S","S","D"];
    calHtml = `
      <div style="font-size:9px;font-weight:700;color:#9CA3AF;letter-spacing:2px;text-transform:uppercase;display:flex;align-items:center;gap:10px;margin-top:28px;margin-bottom:16px">
        <span>Calendário de Posts</span><div style="flex:1;height:1px;background:#F3F4F6"></div>
      </div>
      <div style="background:#F9FAFB;border:1px solid #F3F4F6;border-radius:16px;padding:20px">
        <div style="text-align:center;font-size:12px;font-weight:700;color:#374151;margin-bottom:14px;letter-spacing:2px;text-transform:uppercase">${MES_NOME[mesNum]} ${ano}</div>
        <table style="width:100%;border-collapse:collapse">
          <thead><tr>${HDRS.map(h=>`<th style="text-align:center;font-size:9px;font-weight:600;color:#9CA3AF;letter-spacing:1px;padding:3px 0">${h}</th>`).join("")}</tr></thead>
          <tbody>${rows.map(row=>`<tr>${row.map(day=>{
            const posts = day && calDays[day];
            const mainType = posts ? (posts[0].type||"Post") : null;
            const c = mainType ? typeColor(mainType) : null;
            return `<td style="padding:2px;text-align:center"><div style="width:28px;height:28px;border-radius:7px;margin:0 auto;display:flex;align-items:center;justify-content:center;${c?`background:${c.bg};border:1px solid ${c.bd};`:""}">${day?`<span style="font-size:10px;font-weight:${c?700:400};color:${c?c.tx:"#D1D5DB"}">${day}</span>`:""}</div></td>`;
          }).join("")}</tr>`).join("")}</tbody>
        </table>
        ${postList.length>0?`
        <div style="border-top:1px solid #EFEFEF;margin-top:14px;padding-top:12px;display:flex;flex-wrap:wrap;gap:6px">
          ${postList.map(p=>{
            const c=typeColor(p.type);
            return `<div style="display:inline-flex;align-items:center;gap:5px;background:${p.posted?c.bg:"#F9FAFB"};border:1px solid ${p.posted?c.bd:"#E5E7EB"};border-radius:50px;padding:4px 10px 4px 5px"><div style="background:${p.posted?c.tx:"#9CA3AF"};color:#fff;font-size:7px;font-weight:700;padding:2px 7px;border-radius:50px;white-space:nowrap">${String(p.day).padStart(2,"0")}/${String(mesNum).padStart(2,"0")}</div><span style="font-size:9px;font-weight:600;color:${p.posted?"#111827":"#9CA3AF"}">${p.name.length>22?p.name.slice(0,22)+"…":p.name}</span></div>`;
          }).join("")}
        </div>`:""}
        <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:14px">
          ${[["Feed / Foto","Post"],["Reel","Reels"],["Carrossel","Carrossel"],["Story","Story"]].map(([label,type])=>{
            const c=typeColor(type);
            return `<div style="display:flex;align-items:center;gap:4px;font-size:9px;color:#6B7280"><div style="width:10px;height:10px;border-radius:3px;background:${c.bg};border:1px solid ${c.bd}"></div>${label}</div>`;
          }).join("")}
        </div>
      </div>`;
  }

  // ── Stories heatmap ───────────────────────────────────────────────────────
  const storiesDaysSet = new Set((d.storiesDays||[]).map(n=>parseInt(n)).filter(n=>n>0));
  let storiesHtml = "";
  if (d.stories && mesNum && ano && storiesDaysSet.size > 0) {
    const sfirstDay   = new Date(ano, mesNum-1, 1).getDay();
    const sdaysInMonth = new Date(ano, mesNum, 0).getDate();
    const sCells = [];
    for (let i=0; i<sfirstDay; i++) sCells.push(null);
    for (let dd=1; dd<=sdaysInMonth; dd++) sCells.push(dd);
    while (sCells.length%7!==0) sCells.push(null);
    const sRows = [];
    for (let i=0; i<sCells.length; i+=7) sRows.push(sCells.slice(i,i+7));
    storiesHtml = `
      <div style="font-size:9px;font-weight:700;color:#9CA3AF;letter-spacing:2px;text-transform:uppercase;display:flex;align-items:center;gap:10px;margin-top:28px;margin-bottom:16px">
        <span>Stories</span><div style="flex:1;height:1px;background:#F3F4F6"></div>
        <span style="font-size:9px;font-weight:600;color:#374151">${d.stories} publicações &nbsp;·&nbsp; ${fmt(d.storiesViews)} visualizações${d.storiesRespostas?` &nbsp;·&nbsp; ${fmt(d.storiesRespostas)} respostas`:""}</span>
      </div>
      <table style="width:100%;border-collapse:separate;border-spacing:3px">
        <thead><tr>${["D","S","T","Q","Q","S","S"].map(h=>`<th style="text-align:center;font-size:8px;font-weight:600;color:#9CA3AF;padding:2px 0">${h}</th>`).join("")}</tr></thead>
        <tbody>${sRows.map(row=>`<tr>${row.map(day=>{
          const has=day&&storiesDaysSet.has(day);
          return `<td style="text-align:center;padding:1px 0">${day?`<div style="width:22px;height:22px;border-radius:50%;margin:0 auto;background:${has?"#7C3AED":"#F3F4F6"};display:flex;align-items:center;justify-content:center"><span style="font-size:8px;font-weight:${has?700:400};color:${has?"#fff":"#D1D5DB"}">${day}</span></div>`:""}</td>`;
        }).join("")}</tr>`).join("")}</tbody>
      </table>`;
  }

  // ── Sparkline ─────────────────────────────────────────────────────────────
  const sparkPts = [];
  for (let i = 0; i < 30; i++) {
    const progress = i / 29;
    const noise = Math.sin(i * 2.3 + ((+d.seguidoresNovos||1) % 11) * 0.9) * 7;
    const baseY = 72 - progress * (saldo >= 0 ? 58 : 10);
    sparkPts.push({ x: (i/29)*390+5, y: Math.max(4, Math.min(78, baseY + noise)) });
  }
  const sparkPolyline = sparkPts.map(p=>`${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const sparkArea = `M5,82 ${sparkPts.map(p=>`L${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")} L395,82 Z`;
  const sparkEnd  = sparkPts[sparkPts.length-1];

  // ── Donut chart ───────────────────────────────────────────────────────────
  const likesN = +d.likes||0, comsN = +d.comentarios||0;
  const salvN  = +d.salvamentos||0, compN = +d.compartilhamentos||0;
  const totalEng = likesN + comsN + salvN + compN;
  const CIRC = 345.57;
  const ENG = [
    { label:"Curtidas",          value:likesN, color:"#7C3AED" },
    { label:"Comentários",       value:comsN,  color:"#F472B6" },
    { label:"Salvamentos",       value:salvN,  color:"#34D399" },
    { label:"Compartilhamentos", value:compN,  color:"#FBBF24" },
  ];
  let donutArcs = `<circle cx="80" cy="80" r="55" fill="none" stroke="#F3F4F6" stroke-width="20"/>`;
  if (totalEng > 0) {
    let cf = 0;
    donutArcs += ENG.map(s => {
      if (!s.value) return "";
      const frac = s.value / totalEng;
      const len  = (frac * CIRC).toFixed(1);
      const ang  = (-90 + cf * 360).toFixed(1);
      cf += frac;
      return `<circle cx="80" cy="80" r="55" fill="none" stroke="${s.color}" stroke-width="20" stroke-dasharray="${len} ${(CIRC+1).toFixed(1)}" transform="rotate(${ang} 80 80)"/>`;
    }).join("");
  }
  const donutLegend = ENG.filter(s=>s.value>0).map(s=>{
    const pct = totalEng ? Math.round(s.value/totalEng*100) : 0;
    return `<div style="display:flex;align-items:center;gap:10px"><div style="width:12px;height:12px;border-radius:3px;background:${s.color};flex-shrink:0"></div><span style="flex:1;font-size:12px;color:#374151;font-weight:500">${s.label}</span><span style="font-size:14px;font-weight:700;color:#111">${fmt(s.value)}</span><span style="font-size:11px;color:#9CA3AF;min-width:32px;text-align:right">${pct}%</span></div>`;
  }).join("");

  // ── Format bars ───────────────────────────────────────────────────────────
  const repostN = +d.repost||0;
  const fmtItems = [
    { label:"Curtidas",          value:likesN, g:"#6B21A8,#9333EA" },
    { label:"Comentários",       value:comsN,  g:"#4F46E5,#6B21A8" },
    { label:"Salvamentos",       value:salvN,  g:"#0EA5E9,#4F46E5" },
    { label:"Compartilhamentos", value:compN,  g:"#10B981,#0EA5E9" },
  ];
  if (repostN) fmtItems.push({ label:"Repost", value:repostN, g:"#F59E0B,#10B981" });
  const maxFmt = Math.max(...fmtItems.map(x=>x.value), 1);
  const fmtBars = fmtItems.filter(x=>x.value>0).map(x=>`
    <div style="display:flex;align-items:center;gap:12px">
      <div style="font-size:11px;color:#6B7280;font-weight:500;width:120px;text-align:right;flex-shrink:0">${x.label}</div>
      <div style="flex:1;height:10px;background:#F3F4F6;border-radius:50px;overflow:hidden">
        <div style="height:100%;width:${(x.value/maxFmt*100).toFixed(0)}%;background:linear-gradient(90deg,${x.g});border-radius:50px"></div>
      </div>
      <div style="font-size:12px;font-weight:700;color:#374151;width:60px">${fmt(x.value)}</div>
    </div>`).join("");

  // ── HTML ──────────────────────────────────────────────────────────────────
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet"/>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Inter',sans-serif;background:#EEF1F7;color:#111827;width:794px}.page{width:794px}</style>
</head><body>
<div class="page">

  <div style="background:linear-gradient(135deg,#1D2B64 0%,#3B1F8C 55%,#6B21A8 100%);padding:36px 48px 32px;position:relative;overflow:hidden">
    <div style="display:flex;align-items:flex-start;justify-content:space-between;position:relative;z-index:1">
      <div>
        <div style="width:52px;height:52px;background:rgba(255,255,255,.18);border:2px solid rgba(255,255,255,.25);border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;color:#fff;margin-bottom:14px">${ini(clientName)}</div>
        <div style="font-size:26px;font-weight:900;color:#fff;letter-spacing:-.5px">${clientName}</div>
        <div style="font-size:11px;color:rgba(255,255,255,.5);margin-top:3px;letter-spacing:.5px">Relatório mensal de performance</div>
      </div>
      <div style="text-align:right">
        <div style="background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);color:#fff;font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;padding:7px 16px;border-radius:50px;display:inline-block">${d.mesAno||"—"}</div>
        <div style="font-size:11px;color:rgba(255,255,255,.35);margin-top:10px">Instagram · Meta Business Suite</div>
      </div>
    </div>
  </div>

  <div style="background:#fff;padding:32px 48px 40px">

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:28px">
      <div style="background:linear-gradient(135deg,#1D2B64,#6B21A8);border-radius:14px;padding:18px 20px">
        <div style="font-size:10px;font-weight:600;color:rgba(255,255,255,.5);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:8px">Seguidores</div>
        <div style="font-size:28px;font-weight:800;color:#fff;letter-spacing:-1px">${fmt(d.seguidores)}</div>
        <div style="display:inline-flex;align-items:center;gap:4px;margin-top:6px;font-size:11px;font-weight:600;padding:3px 8px;border-radius:50px;background:rgba(255,255,255,.12);color:rgba(255,255,255,.8)">${saldo>=0?"▲":"▼"} ${saldo>=0?"+":""}${fmt(saldo)} mês</div>
      </div>
      <div style="background:#F9FAFB;border:1px solid #F3F4F6;border-radius:14px;padding:18px 20px">
        <div style="font-size:10px;font-weight:600;color:#9CA3AF;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:8px">Ganhos</div>
        <div style="font-size:28px;font-weight:800;color:#15803D;letter-spacing:-1px">${fmt(d.seguidoresNovos)}</div>
        <div style="display:inline-flex;align-items:center;gap:4px;margin-top:6px;font-size:11px;font-weight:600;padding:3px 8px;border-radius:50px;background:#DCFCE7;color:#16A34A">▲ novos seguidores</div>
      </div>
      <div style="background:#F9FAFB;border:1px solid #F3F4F6;border-radius:14px;padding:18px 20px">
        <div style="font-size:10px;font-weight:600;color:#9CA3AF;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:8px">Unfollows</div>
        <div style="font-size:28px;font-weight:800;color:#DC2626;letter-spacing:-1px">${fmt(d.unfollow)}</div>
        <div style="display:inline-flex;align-items:center;gap:4px;margin-top:6px;font-size:11px;font-weight:600;padding:3px 8px;border-radius:50px;background:#FEE2E2;color:#DC2626">▼ perdidos</div>
      </div>
    </div>

    <div style="font-size:9px;font-weight:700;color:#9CA3AF;letter-spacing:2px;text-transform:uppercase;display:flex;align-items:center;gap:10px;margin-bottom:16px">
      <span>Crescimento do mês</span><div style="flex:1;height:1px;background:#F3F4F6"></div>
    </div>
    <div style="background:#F9FAFB;border:1px solid #F3F4F6;border-radius:16px;padding:20px 24px;display:flex;align-items:center;gap:24px;margin-bottom:28px">
      <div style="flex-shrink:0">
        <div style="font-size:11px;color:#6B7280;margin-bottom:4px;font-weight:500">Crescimento líquido</div>
        <div style="font-size:36px;font-weight:900;letter-spacing:-1.5px;color:#111">${saldo>=0?"+":""}${fmt(saldo)}</div>
        <div style="font-size:12px;color:${saldo>=0?"#16A34A":"#DC2626"};margin-top:4px">${saldo>=0?"▲ Saldo positivo no mês":"▼ Saldo negativo no mês"}</div>
      </div>
      <div style="flex:1">
        <svg viewBox="0 0 400 86" width="100%" height="86" preserveAspectRatio="none">
          <defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7C3AED" stop-opacity="0.18"/><stop offset="100%" stop-color="#7C3AED" stop-opacity="0"/></linearGradient></defs>
          <path d="${sparkArea}" fill="url(#sg)"/>
          <polyline points="${sparkPolyline}" fill="none" stroke="#7C3AED" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="${sparkEnd.x.toFixed(1)}" cy="${sparkEnd.y.toFixed(1)}" r="4.5" fill="#7C3AED" stroke="#fff" stroke-width="2"/>
          <text x="5" y="84" font-size="8" fill="#9CA3AF" font-family="Inter">1</text>
          <text x="130" y="84" font-size="8" fill="#9CA3AF" font-family="Inter">10</text>
          <text x="263" y="84" font-size="8" fill="#9CA3AF" font-family="Inter">20</text>
          <text x="383" y="84" font-size="8" fill="#9CA3AF" font-family="Inter">30</text>
        </svg>
      </div>
    </div>

    <div style="font-size:9px;font-weight:700;color:#9CA3AF;letter-spacing:2px;text-transform:uppercase;display:flex;align-items:center;gap:10px;margin-bottom:16px">
      <span>Alcance</span><div style="flex:1;height:1px;background:#F3F4F6"></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:28px">
      <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:14px;padding:20px">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1D4ED8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:10px;display:block;opacity:.8"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        <div style="font-size:10px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:#1D4ED8;margin-bottom:6px">Alcance total</div>
        <div style="font-size:26px;font-weight:800;letter-spacing:-1px;color:#1E3A8A">${fmt(d.alcance)}</div>
      </div>
      <div style="background:#EEF2FF;border:1px solid #C7D2FE;border-radius:14px;padding:20px">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#4338CA" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:10px;display:block;opacity:.8"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1" fill="#4338CA" stroke="none"/></svg>
        <div style="font-size:10px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:#4338CA;margin-bottom:6px">Visualizações</div>
        <div style="font-size:26px;font-weight:800;letter-spacing:-1px;color:#312E81">${fmt(d.visualizacoes)}</div>
      </div>
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:14px;padding:20px">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:10px;display:block;opacity:.8"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        <div style="font-size:10px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:#475569;margin-bottom:6px">Visitas ao perfil</div>
        <div style="font-size:26px;font-weight:800;letter-spacing:-1px;color:#0F172A">${fmt(d.visitas)}</div>
      </div>
    </div>

    <div style="font-size:9px;font-weight:700;color:#9CA3AF;letter-spacing:2px;text-transform:uppercase;display:flex;align-items:center;gap:10px;margin-bottom:16px">
      <span>Engajamento total</span><div style="flex:1;height:1px;background:#F3F4F6"></div>
    </div>
    <div style="display:flex;align-items:center;gap:28px;margin-bottom:28px">
      <div style="flex-shrink:0;position:relative;width:160px;height:160px">
        <svg viewBox="0 0 160 160" width="160" height="160">${donutArcs}</svg>
        <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);text-align:center">
          <div style="font-size:22px;font-weight:900;letter-spacing:-1px;color:#111">${fmt(totalEng||0)}</div>
          <div style="font-size:9px;color:#9CA3AF;letter-spacing:1px;text-transform:uppercase;margin-top:2px">interações</div>
        </div>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;gap:12px">${donutLegend}</div>
    </div>

    ${fmtBars?`
    <div style="font-size:9px;font-weight:700;color:#9CA3AF;letter-spacing:2px;text-transform:uppercase;display:flex;align-items:center;gap:10px;margin-bottom:16px">
      <span>Engajamento por tipo</span><div style="flex:1;height:1px;background:#F3F4F6"></div>
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:28px">${fmtBars}</div>`:""}

    ${d.topPost?`
    <div style="font-size:9px;font-weight:700;color:#9CA3AF;letter-spacing:2px;text-transform:uppercase;display:flex;align-items:center;gap:10px;margin-bottom:16px">
      <span>Top Post do Mês</span><div style="flex:1;height:1px;background:#F3F4F6"></div>
    </div>
    <div style="background:linear-gradient(135deg,#1D2B64,#6B21A8);border-radius:16px;padding:20px 24px;display:flex;align-items:center;gap:20px;margin-bottom:28px">
      <div style="width:60px;height:60px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);border-radius:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3" fill="rgba(255,255,255,0.15)"/></svg>
      </div>
      <div style="flex:1">
        <div style="font-size:9px;font-weight:700;letter-spacing:2px;color:rgba(255,255,255,.5);text-transform:uppercase;margin-bottom:5px">Melhor performance</div>
        <div style="font-size:14px;font-weight:600;color:#fff;margin-bottom:10px">${d.topPost}</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
          ${d.topPostViews?`<div style="background:rgba(255,255,255,.08);border-radius:8px;padding:7px 10px;text-align:center"><div style="font-size:15px;font-weight:800;color:#fff">${fmt(d.topPostViews)}</div><div style="font-size:9px;color:rgba(255,255,255,.45);letter-spacing:1px;text-transform:uppercase">Visualizações</div></div>`:""}
          ${d.topPostLikes?`<div style="background:rgba(255,255,255,.08);border-radius:8px;padding:7px 10px;text-align:center"><div style="font-size:15px;font-weight:800;color:#fff">${fmt(d.topPostLikes)}</div><div style="font-size:9px;color:rgba(255,255,255,.45);letter-spacing:1px;text-transform:uppercase">Curtidas</div></div>`:""}
          ${d.links?`<div style="background:rgba(255,255,255,.08);border-radius:8px;padding:7px 10px;text-align:center"><div style="font-size:15px;font-weight:800;color:#fff">${fmt(d.links)}</div><div style="font-size:9px;color:rgba(255,255,255,.45);letter-spacing:1px;text-transform:uppercase">Toques Link</div></div>`:""}
        </div>
      </div>
    </div>`:""}

    ${storiesHtml}
    ${calHtml}

  </div>

  <div style="padding:14px 48px;background:#1D2B64;display:flex;justify-content:space-between;align-items:center">
    <div style="font-size:14px;font-weight:800;color:rgba(255,255,255,.55)">ai<span style="color:#F97316">.go</span></div>
    <div style="font-size:9px;font-weight:500;color:rgba(255,255,255,.32);letter-spacing:.06em">Gerado em ${now} · ai.go agência digital</div>
  </div>

</div>
</body></html>`;
}

const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700;800;900&display=swap');`;
const BASE = `${FONTS}*{box-sizing:border-box;margin:0;padding:0}::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:rgba(160,100,255,.2);border-radius:4px}input::placeholder,textarea::placeholder{color:rgba(255,255,255,.18)}`;

export default function App() {
  const [screen, setScreen] = useState("home");
  const [clientIdx, setClientIdx] = useState(0);
  const [data, setData] = useState(() => {
    try { return JSON.parse(localStorage.getItem("aigo-data") || "{}"); } catch { return {}; }
  });
  const [form, setForm] = useState({...EMPTY});
  const [search, setSearch] = useState("");
  const [pdfHtml, setPdfHtml] = useState("");
  const [reading, setReading] = useState(false);
  const [readMsg, setReadMsg] = useState("");
  const fileRef = useRef();

  useEffect(() => {
    localStorage.setItem("aigo-data", JSON.stringify(data));
  }, [data]);

  const cName = CLIENTS[clientIdx];
  const cColor = clr(clientIdx);
  const cData = data[clientIdx] || {};
  const months = Object.keys(cData).sort().reverse();
  const setF = (k, v) => setForm(f => ({...f, [k]: v}));

  async function handleImages(files) {
    if(!files.length) return;
    if(files.length > 15) {
      setReadMsg("⚠️ Envie no máximo 15 prints por vez.");
      return;
    }
    setReading(true);
    setReadMsg("Analisando prints com IA...");
    try {
      const compress = file => new Promise((res,rej)=>{
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          const maxW = 750, maxH = 1300;
          let scale = Math.min(1, maxW / img.width);
          let w = Math.round(img.width * scale);
          let h = Math.round(img.height * scale);
          if(h > maxH) { scale = maxH / h; w = Math.round(w * scale); h = maxH; }
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.5);
          res(dataUrl.split(",")[1]);
        };
        img.onerror = rej;
        img.src = url;
      });
      const imgs = await Promise.all([...files].map(async f=>({
        type:"image",
        source:{ type:"base64", media_type:"image/jpeg", data: await compress(f) }
      })));
      const resp = await fetch("/api/ler-prints",{
        method:"POST",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({
          messages:[{
            role:"user",
            content:[
              ...imgs,
              {type:"text",text:`Analise estes prints de insights do Instagram e retorne APENAS um JSON válido sem markdown com estes campos (string vazia se não encontrar). "reels" deve ser a QUANTIDADE (número inteiro) de Reels publicados no mês, não porcentagem. "carrosseis" deve ser a QUANTIDADE de posts do tipo carrossel publicados. "storiesDays" deve ser um array com os NÚMEROS DOS DIAS do mês em que houve stories publicados — extraia do print de calendário de stories (os dias que aparecem com foto/círculo destacado). Exemplo: [3,9,10,17,18,20,24,25,30]:
{"mesAno":"","seguidores":"","seguidoresNovos":"","unfollow":"","visualizacoes":"","alcance":"","visitas":"","links":"","reels":"","carrosseis":"","likes":"","comentarios":"","salvamentos":"","compartilhamentos":"","repost":"","topPost":"","topPostViews":"","topPostLikes":"","stories":"","storiesViews":"","storiesRespostas":"","storiesDays":[]}`}
            ]
          }]
        })
      });
      if(!resp.ok) {
        if(resp.status === 413) throw new Error("Imagens muito grandes para enviar. Tente com menos prints.");
        throw new Error("Erro ao enviar prints (HTTP " + resp.status + "). Tente novamente.");
      }
      const wrapper = await resp.json();
      if (!wrapper.ok) {
        setReadMsg("⚠️ Anthropic respondeu com erro " + wrapper.status + ": " + wrapper.raw);
        setReading(false);
        return;
      }
      const json = JSON.parse(wrapper.raw);
      const raw = (json.content||[]).map(b=>b.text||"").join("");
      const match = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
      const clean = (match ? match[1] : raw).trim();
      const parsed = JSON.parse(clean);
      setForm(f=>({...f,...parsed}));
      setReadMsg("✅ Dados preenchidos automaticamente! Confira e ajuste se necessário.");
    } catch(e) {
      setReadMsg("⚠️ Erro: " + String(e));
    }
    setReading(false);
  }

  function handleSave() {
    if(!form.mesAno) return;
    setData(d => ({...d, [clientIdx]: {...(d[clientIdx]||{}), [form.mesAno]: {...form}}}));
  }

  function handleGenPDF(d) {
    const html = buildPDF(cName, clientIdx, d || form);
    setPdfHtml(html);
    setScreen("preview");
  }

  function handleDownload() {
    const blob = new Blob([pdfHtml], {type:"text/html"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-${cName.replace(/\s+/g,"-")}-${form.mesAno||"sem-data"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function openPrint() {
    const w = window.open("","_blank");
    w.document.write(pdfHtml);
    w.document.close();
    setTimeout(() => w.print(), 1800);
  }

  const filtered = CLIENTS.map((n,i) => ({n,i})).filter(({n}) => n.toLowerCase().includes(search.toLowerCase()));

  const topbar = (title, back, backLabel) => (
    <div style={{height:52,borderBottom:"1px solid rgba(255,255,255,.05)",display:"flex",alignItems:"center",padding:"0 28px",gap:14,flexShrink:0}}>
      <div style={{fontWeight:800,fontSize:17,fontFamily:"'Montserrat',sans-serif"}}>
        ai<span style={{color:cColor}}>.go</span>
      </div>
      {back && <button onClick={back} style={{background:"none",border:"none",color:"rgba(255,255,255,.4)",fontFamily:"'Montserrat',sans-serif",fontSize:13,cursor:"pointer"}}>← {backLabel}</button>}
      {title && <div style={{fontWeight:700,fontSize:14,color:"rgba(255,255,255,.65)",fontFamily:"'Montserrat',sans-serif"}}>{title}</div>}
      <a href="/estoque" style={{
        marginLeft:"auto",display:"flex",alignItems:"center",gap:6,
        background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.08)",
        borderRadius:10,padding:"6px 14px",color:"rgba(255,255,255,.45)",
        fontFamily:"'Montserrat',sans-serif",fontSize:12,fontWeight:600,
        textDecoration:"none",cursor:"pointer",transition:"all .15s",whiteSpace:"nowrap",
      }}
      onMouseEnter={e=>{e.currentTarget.style.background="rgba(255,255,255,.08)";e.currentTarget.style.color="rgba(255,255,255,.7)";}}
      onMouseLeave={e=>{e.currentTarget.style.background="rgba(255,255,255,.04)";e.currentTarget.style.color="rgba(255,255,255,.45)";}}>
        📦 Estoque
      </a>
    </div>
  );

  const btn = (label, onClick, bg, fg="#fff", extra={}) => (
    <button onClick={onClick} style={{background:bg,border:"none",borderRadius:10,padding:"10px 20px",color:fg,
      fontFamily:"'Montserrat',sans-serif",fontSize:13,fontWeight:700,cursor:"pointer",letterSpacing:".01em",...extra}}>
      {label}
    </button>
  );

  if(screen === "home") return (
    <div style={{minHeight:"100vh",background:"#07010f",fontFamily:"'Montserrat',sans-serif",color:"#fff",display:"flex",flexDirection:"column"}}>
      <style>{BASE}</style>
      {topbar()}
      <div style={{padding:"28px 32px",maxWidth:1100,margin:"0 auto",width:"100%"}}>
        <div style={{marginBottom:24}}>
          <div style={{fontWeight:800,fontSize:26,letterSpacing:"-.02em",marginBottom:4}}>Selecione o cliente</div>
          <div style={{fontSize:12,fontWeight:500,color:"rgba(255,255,255,.3)"}}>Escolha para inserir dados e gerar o relatório em PDF</div>
        </div>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍  Buscar cliente..."
          style={{background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.09)",borderRadius:10,
            padding:"10px 14px",color:"#fff",fontFamily:"'Montserrat',sans-serif",fontSize:14,outline:"none",
            maxWidth:300,display:"block",marginBottom:24,width:"100%"}}/>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(190px,1fr))",gap:12}}>
          {filtered.map(({n,i}) => {
            const cd = data[i]||{};
            const ms = Object.keys(cd).sort().reverse();
            const c = clr(i);
            return (
              <div key={i} onClick={()=>{setClientIdx(i);setScreen("client");}}
                style={{background:"rgba(255,255,255,.03)",border:`1px solid ${c}22`,borderRadius:14,
                  padding:"16px 18px",cursor:"pointer",transition:"all .2s"}}
                onMouseEnter={e=>{e.currentTarget.style.background=`${c}10`;e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.borderColor=`${c}55`;}}
                onMouseLeave={e=>{e.currentTarget.style.background="rgba(255,255,255,.03)";e.currentTarget.style.transform="";e.currentTarget.style.borderColor=`${c}22`;}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
                  <Avatar name={n} idx={i} size={36}/>
                  <div>
                    <div style={{fontWeight:700,fontSize:13}}>{n}</div>
                    {ms[0] && <div style={{fontSize:10,color:"rgba(255,255,255,.3)",marginTop:2}}>{ms[0]}</div>}
                  </div>
                </div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span style={{fontSize:10,fontWeight:600,color:c}}>{ms.length} relatório{ms.length!==1?"s":""}</span>
                  <span style={{opacity:.35,fontSize:16}}>→</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  if(screen === "client") return (
    <div style={{minHeight:"100vh",background:"#07010f",fontFamily:"'Montserrat',sans-serif",color:"#fff",display:"flex",flexDirection:"column"}}>
      <style>{BASE}</style>
      {topbar(cName, ()=>setScreen("home"), "Clientes")}
      <div style={{padding:"28px 32px",maxWidth:1100,margin:"0 auto",width:"100%"}}>
        <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:32}}>
          <Avatar name={cName} idx={clientIdx} size={50}/>
          <div>
            <div style={{fontWeight:800,fontSize:24,letterSpacing:"-.02em"}}>{cName}</div>
            <div style={{fontSize:12,color:"rgba(255,255,255,.3)",marginTop:3}}>{months.length} relatório{months.length!==1?"s":""} cadastrado{months.length!==1?"s":""}</div>
          </div>
          <div style={{marginLeft:"auto"}}>{btn("+ Novo Relatório", ()=>{setForm({...EMPTY});setReadMsg("");setScreen("input");}, cColor)}</div>
        </div>
        {months.length === 0 ? (
          <div style={{background:"rgba(255,255,255,.02)",border:"1px dashed rgba(255,255,255,.08)",borderRadius:18,padding:"60px 40px",textAlign:"center"}}>
            <div style={{fontSize:36,marginBottom:14}}>📊</div>
            <div style={{fontWeight:700,fontSize:16,marginBottom:8}}>Nenhum relatório ainda</div>
            <div style={{fontSize:12,color:"rgba(255,255,255,.3)",marginBottom:22}}>Clique em "Novo Relatório" para começar</div>
            {btn("+ Novo Relatório", ()=>{setForm({...EMPTY});setReadMsg("");setScreen("input");}, cColor)}
          </div>
        ) : (
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:14}}>
            {months.map(m => {
              const d = cData[m];
              return (
                <div key={m} style={{background:"rgba(255,255,255,.03)",border:`1px solid ${cColor}22`,borderRadius:14,padding:"18px 20px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
                    <div style={{background:`${cColor}22`,color:cColor,fontWeight:700,fontSize:11,padding:"4px 12px",borderRadius:100}}>{m}</div>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:16}}>
                    {[["Seguidores",d.seguidores],["Novos",d.seguidoresNovos],["Alcance",d.alcance],["Likes",d.likes]].map(([l,v])=>(
                      <div key={l}>
                        <div style={{fontSize:9,fontWeight:600,color:"rgba(255,255,255,.3)",textTransform:"uppercase",letterSpacing:".07em"}}>{l}</div>
                        <div style={{fontSize:18,fontWeight:700,marginTop:3}}>{fmt(v)}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{display:"flex",gap:8}}>
                    {btn("Editar", ()=>{setForm({...EMPTY,...d});setReadMsg("");setScreen("input");}, "rgba(255,255,255,.06)", "rgba(255,255,255,.7)", {flex:1,fontSize:12})}
                    {btn("📄 Gerar PDF", ()=>{setForm({...EMPTY,...d});handleGenPDF(d);}, cColor, "#fff", {flex:1,fontSize:12})}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  if(screen === "input") return (
    <div style={{minHeight:"100vh",background:"#07010f",fontFamily:"'Montserrat',sans-serif",color:"#fff",display:"flex",flexDirection:"column"}}>
      <style>{BASE}</style>
      {topbar("Novo Relatório · " + cName, ()=>setScreen("client"), cName)}
      <div style={{padding:"28px 32px",maxWidth:900,margin:"0 auto",width:"100%"}}>

        <input ref={fileRef} type="file" accept="image/*" multiple style={{display:"none"}} onChange={e=>handleImages(e.target.files)}/>

        <div
          onClick={()=>!reading && fileRef.current.click()}
          style={{
            border:`2px dashed ${reading?"#7C3AED":"rgba(255,255,255,.15)"}`,
            borderRadius:14, padding:"28px 24px", textAlign:"center",
            background: reading?`${cColor}08`:"rgba(255,255,255,.02)",
            cursor: reading?"default":"pointer", marginBottom:20, transition:"all .2s",
          }}
          onMouseEnter={e=>{ if(!reading){ e.currentTarget.style.borderColor=cColor; e.currentTarget.style.background=`${cColor}08`; }}}
          onMouseLeave={e=>{ if(!reading){ e.currentTarget.style.borderColor="rgba(255,255,255,.15)"; e.currentTarget.style.background="rgba(255,255,255,.02)"; }}}
        >
          {reading ? (
            <div>
              <div style={{fontSize:28,marginBottom:8}}>⏳</div>
              <div style={{fontWeight:700,fontSize:14,color:cColor}}>Analisando prints com IA...</div>
            </div>
          ) : (
            <div>
              <div style={{fontSize:32,marginBottom:8}}>📲</div>
              <div style={{fontWeight:700,fontSize:14,marginBottom:4}}>Clique para enviar os prints dos insights</div>
              <div style={{fontSize:12,color:"rgba(255,255,255,.35)"}}>A IA lê automaticamente e preenche os campos</div>
            </div>
          )}
        </div>

        {readMsg && (
          <div style={{background: readMsg.startsWith("✅") ? "rgba(5,150,105,.15)" : "rgba(220,107,47,.15)",
            border:`1px solid ${readMsg.startsWith("✅") ? "rgba(5,150,105,.4)" : "rgba(220,107,47,.4)"}`,
            borderRadius:10, padding:"12px 16px", marginBottom:20,
            fontSize:13, fontWeight:600, color: readMsg.startsWith("✅") ? "#34d399" : "#fb923c"}}>
            {readMsg}
          </div>
        )}

        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:14}}>
          <Field label="Mês / Ano" value={form.mesAno} onChange={v=>setF("mesAno",v)} placeholder="Maio 2026" span3/>
          <div style={{gridColumn:"span 3",paddingTop:8,borderTop:"1px solid rgba(255,255,255,.06)",fontSize:10,fontWeight:700,color:"rgba(255,255,255,.28)",textTransform:"uppercase",letterSpacing:".1em"}}>👥 Seguidores</div>
          <Field label="Total de Seguidores" value={form.seguidores} onChange={v=>setF("seguidores",v)} placeholder="48.986"/>
          <Field label="Novos Seguidores" value={form.seguidoresNovos} onChange={v=>setF("seguidoresNovos",v)} placeholder="1.844"/>
          <Field label="Deixaram de Seguir" value={form.unfollow} onChange={v=>setF("unfollow",v)} placeholder="458"/>
          <div style={{gridColumn:"span 3",paddingTop:8,borderTop:"1px solid rgba(255,255,255,.06)",fontSize:10,fontWeight:700,color:"rgba(255,255,255,.28)",textTransform:"uppercase",letterSpacing:".1em"}}>📡 Alcance</div>
          <Field label="Visualizações" value={form.visualizacoes} onChange={v=>setF("visualizacoes",v)} placeholder="319.410"/>
          <Field label="Contas Alcançadas" value={form.alcance} onChange={v=>setF("alcance",v)} placeholder="93.687"/>
          <Field label="Visitas ao Perfil" value={form.visitas} onChange={v=>setF("visitas",v)} placeholder="8.218"/>
          <div style={{gridColumn:"span 3",paddingTop:8,borderTop:"1px solid rgba(255,255,255,.06)",fontSize:10,fontWeight:700,color:"rgba(255,255,255,.28)",textTransform:"uppercase",letterSpacing:".1em"}}>❤ Engajamento</div>
          <Field label="Reels Publicados" value={form.reels} onChange={v=>setF("reels",v)} placeholder="5"/>
          <Field label="Carrosseis Publicados" value={form.carrosseis} onChange={v=>setF("carrosseis",v)} placeholder="3"/>
          <Field label="Likes" value={form.likes} onChange={v=>setF("likes",v)} placeholder="6.896"/>
          <Field label="Comentários" value={form.comentarios} onChange={v=>setF("comentarios",v)} placeholder="178"/>
          <Field label="Salvamentos" value={form.salvamentos} onChange={v=>setF("salvamentos",v)} placeholder="2.797"/>
          <Field label="Compartilhamentos" value={form.compartilhamentos} onChange={v=>setF("compartilhamentos",v)} placeholder="2.835"/>
          <Field label="Repost (feed)" value={form.repost} onChange={v=>setF("repost",v)} placeholder="94"/>
          <Field label="Toques em Links" value={form.links} onChange={v=>setF("links",v)} placeholder="56"/>
          <div style={{gridColumn:"span 3",paddingTop:8,borderTop:"1px solid rgba(255,255,255,.06)",fontSize:10,fontWeight:700,color:"rgba(255,255,255,.28)",textTransform:"uppercase",letterSpacing:".1em"}}>⭐ Top Post</div>
          <Field label="Título / Descrição" value={form.topPost} onChange={v=>setF("topPost",v)} placeholder="Nome do post com melhor performance..." span3/>
          <Field label="Visualizações do Top Post" value={form.topPostViews} onChange={v=>setF("topPostViews",v)} placeholder="76.914"/>
          <Field label="Likes do Top Post" value={form.topPostLikes} onChange={v=>setF("topPostLikes",v)} placeholder="2.600"/>
          <div/>
          <div style={{gridColumn:"span 3",paddingTop:8,borderTop:"1px solid rgba(255,255,255,.06)",fontSize:10,fontWeight:700,color:"rgba(255,255,255,.28)",textTransform:"uppercase",letterSpacing:".1em"}}>📲 Stories (opcional)</div>
          <Field label="Publicações de Stories" value={form.stories} onChange={v=>setF("stories",v)} placeholder="14"/>
          <Field label="Visualizações Stories" value={form.storiesViews} onChange={v=>setF("storiesViews",v)} placeholder="2.248"/>
          <Field label="Respostas nos Stories" value={form.storiesRespostas} onChange={v=>setF("storiesRespostas",v)} placeholder="187"/>
          <div style={{display:"flex",flexDirection:"column",gap:5}}>
            <label style={{fontSize:10,fontWeight:600,color:"rgba(255,255,255,.32)",textTransform:"uppercase",letterSpacing:".07em",fontFamily:"'Montserrat',sans-serif"}}>Dias com Stories</label>
            <input
              value={(form.storiesDays||[]).join(", ")}
              onChange={e=>setF("storiesDays",e.target.value.split(",").map(s=>parseInt(s.trim())).filter(n=>!isNaN(n)&&n>0))}
              placeholder="3, 9, 10, 17, 18..."
              style={{background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:10,padding:"9px 13px",color:"#fff",fontFamily:"'Montserrat',sans-serif",fontSize:13,outline:"none",width:"100%"}}
              onFocus={e=>e.target.style.borderColor="rgba(160,100,255,.6)"}
              onBlur={e=>e.target.style.borderColor="rgba(255,255,255,.1)"}
            />
          </div>
          <div style={{gridColumn:"span 3",paddingTop:8,borderTop:"1px solid rgba(255,255,255,.06)"}}>
            <label style={{fontSize:10,fontWeight:700,color:"rgba(255,255,255,.28)",textTransform:"uppercase",letterSpacing:".1em",display:"block",marginBottom:10}}>📝 Observações (opcional)</label>
            <textarea value={form.observacoes} onChange={e=>setF("observacoes",e.target.value)}
              placeholder="Destaques do mês, contexto, próximos passos..."
              style={{background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:10,
                padding:"10px 13px",color:"#fff",fontFamily:"'Montserrat',sans-serif",fontSize:13,outline:"none",
                width:"100%",minHeight:80,resize:"vertical",lineHeight:1.65}}/>
          </div>
          <div style={{gridColumn:"span 3",paddingTop:8,borderTop:"1px solid rgba(255,255,255,.06)"}}>
            <div style={{fontSize:10,fontWeight:700,color:"rgba(255,255,255,.28)",textTransform:"uppercase",letterSpacing:".1em",marginBottom:14}}>📅 Calendário de Posts (manual)</div>
            {(form.posts||[]).map((p,idx)=>(
              <div key={idx} style={{display:"flex",gap:8,marginBottom:10,alignItems:"center"}}>
                <input
                  type="number" min="1" max="31" value={p.day} placeholder="Dia"
                  onChange={e=>setF("posts",(form.posts||[]).map((x,i)=>i===idx?{...x,day:e.target.value}:x))}
                  style={{width:58,background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:8,
                    padding:"8px 10px",color:"#fff",fontFamily:"'Montserrat',sans-serif",fontSize:13,outline:"none",textAlign:"center"}}/>
                <input
                  value={p.title} placeholder="Título do post"
                  onChange={e=>setF("posts",(form.posts||[]).map((x,i)=>i===idx?{...x,title:e.target.value}:x))}
                  style={{flex:1,background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:8,
                    padding:"8px 12px",color:"#fff",fontFamily:"'Montserrat',sans-serif",fontSize:13,outline:"none"}}/>
                <select
                  value={p.type||"Post"}
                  onChange={e=>setF("posts",(form.posts||[]).map((x,i)=>i===idx?{...x,type:e.target.value}:x))}
                  style={{background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:8,
                    padding:"8px 10px",color:"#fff",fontFamily:"'Montserrat',sans-serif",fontSize:12,outline:"none",cursor:"pointer"}}>
                  <option value="Reels">Reels</option>
                  <option value="Carrossel">Carrossel</option>
                  <option value="Foto">Foto</option>
                </select>
                <button
                  onClick={()=>setF("posts",(form.posts||[]).map((x,i)=>i===idx?{...x,posted:!x.posted}:x))}
                  style={{background:p.posted?"#E07020":"rgba(255,255,255,.06)",border:"none",borderRadius:8,
                    padding:"8px 14px",color:p.posted?"#fff":"rgba(255,255,255,.45)",
                    fontFamily:"'Montserrat',sans-serif",fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>
                  {p.posted?"✓ Postado":"Pendente"}
                </button>
                <button
                  onClick={()=>setF("posts",(form.posts||[]).filter((_,i)=>i!==idx))}
                  style={{background:"rgba(220,50,50,.15)",border:"1px solid rgba(220,50,50,.3)",borderRadius:8,
                    padding:"8px 12px",color:"#f87171",fontFamily:"'Montserrat',sans-serif",fontSize:13,cursor:"pointer"}}>
                  ✕
                </button>
              </div>
            ))}
            <button
              onClick={()=>setF("posts",[...(form.posts||[]),{day:"",title:"",type:"Post",posted:true}])}
              style={{background:"rgba(255,255,255,.04)",border:"1px dashed rgba(255,255,255,.15)",borderRadius:8,
                padding:"8px 16px",color:"rgba(255,255,255,.45)",fontFamily:"'Montserrat',sans-serif",
                fontSize:12,fontWeight:600,cursor:"pointer",marginTop:4}}>
              + Adicionar post
            </button>
          </div>
          <div style={{gridColumn:"span 3",display:"flex",gap:10,justifyContent:"flex-end",paddingTop:8}}>
            {btn("Cancelar", ()=>setScreen("client"), "rgba(255,255,255,.05)", "rgba(255,255,255,.55)")}
            {btn("Salvar", ()=>{
              if(!form.mesAno){ setReadMsg("⚠️ Preencha o campo Mês / Ano antes de salvar."); return; }
              handleSave(); setScreen("client");
            }, "rgba(255,255,255,.08)", "rgba(255,255,255,.8)")}
            {btn("📄 Salvar e Gerar PDF", ()=>{
              if(!form.mesAno){ setReadMsg("⚠️ Preencha o campo Mês / Ano antes de salvar."); return; }
              handleSave(); handleGenPDF();
            }, cColor)}
          </div>
        </div>
      </div>
    </div>
  );

  if(screen === "preview") return (
    <div style={{minHeight:"100vh",background:"#0d0010",fontFamily:"'Montserrat',sans-serif",color:"#fff",display:"flex",flexDirection:"column"}}>
      <style>{BASE}</style>
      <div style={{height:52,borderBottom:"1px solid rgba(255,255,255,.05)",display:"flex",alignItems:"center",padding:"0 28px",gap:14,flexShrink:0}}>
        <div style={{fontWeight:800,fontSize:17,fontFamily:"'Montserrat',sans-serif"}}>ai<span style={{color:cColor}}>.go</span></div>
        <button onClick={()=>setScreen("input")} style={{background:"none",border:"none",color:"rgba(255,255,255,.4)",fontFamily:"'Montserrat',sans-serif",fontSize:13,cursor:"pointer"}}>← Editar</button>
        <div style={{fontWeight:700,fontSize:14,color:"rgba(255,255,255,.65)",fontFamily:"'Montserrat',sans-serif"}}>Preview — {cName} · {form.mesAno}</div>
        <div style={{marginLeft:"auto",display:"flex",gap:10}}>
          {btn("⬇ Baixar HTML", handleDownload, "rgba(255,255,255,.07)", "rgba(255,255,255,.8)")}
          {btn("🖨 Imprimir / Salvar PDF", openPrint, cColor)}
        </div>
      </div>
      <div style={{flex:1,background:"#111",display:"flex",flexDirection:"column",alignItems:"center",padding:"24px 20px"}}>
        <div style={{fontSize:12,color:"rgba(255,255,255,.35)",marginBottom:18,textAlign:"center"}}>
          Clique em <strong style={{color:cColor}}>Imprimir / Salvar PDF</strong> → escolha <strong style={{color:"#fff"}}>"Salvar como PDF"</strong>
        </div>
        <div style={{width:"100%",maxWidth:794,borderRadius:10,overflow:"hidden",boxShadow:"0 24px 80px rgba(0,0,0,.7)"}}>
          <iframe srcDoc={pdfHtml} style={{width:"100%",height:1150,border:"none",display:"block"}} title="Preview"
            onLoad={e=>{ try{ e.target.style.height = e.target.contentWindow.document.body.scrollHeight + "px"; }catch(_){} }}/>
        </div>
      </div>
    </div>
  );
}
