"use strict";
/* ============================================================
   Mi presupuesto — lógica de la app
   Secciones: configuración · utilidades · almacenamiento · datos ·
   pantallas · formulario de movimientos · traspasos · monedas ·
   ajustes · respaldo · bloqueo · arranque
   ============================================================ */

/* ---------- Configuración ---------- */
const DEF = [["Celular", 12, "Necesidades"], ["Comida y bebidas", 20, "Necesidades"], ["Imprevistos pequeños", 3, "Necesidades"], ["Ropa", 8, "Deseos"], ["Salidas", 9, "Deseos"], ["Viajes", 8, "Ahorro"], ["Fondo de emergencia", 10, "Ahorro"], ["Carro", 30, "Ahorro"]];
const IC = ["📱", "🍔", "🔧", "👕", "🎉", "✈️", "🛟", "🚗"];
const GC = { Necesidades: "--b", Deseos: "--o", Ahorro: "--gr" };
const GOALS = [5, 7], FONDO = 6, N = DEF.length, OPTS = { n: N, goals: GOALS };
const TIPS = ["Compara tu plan con lo que realmente usas (datos y minutos), cancela apps y suscripciones que no uses y mira si hay un plan más barato o recargas por paquete.", "Cambia algunas gaseosas por agua, compra en presentaciones grandes y deja la pizza como premio, no como hábito.", "Anota para qué usas este dinero; si se repite, dale su propia categoría con un monto fijo.", "Espera 48 horas antes de comprar, aprovecha ofertas de temporada y elige prendas que combinen con lo que ya tienes.", "Fija un tope por salida, busca planes gratis o con descuento y cuida los gastos pequeños que se suman.", "Reserva con anticipación, viaja en temporada baja y compara transporte y alojamiento.", "Este dinero es para emergencias: úsalo solo si es urgente y repónlo el mes siguiente.", "Retirar de aquí te aleja de tu carro. Si es necesario, repón lo retirado cuanto antes."];
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const ARR = { e: "exp", i: "inc", t: "tr", m: "tm", f: "fm" };
const DAY = 864e5;

/* ---------- Utilidades ---------- */
const $ = id => document.getElementById(id);
const gv = g => `var(${GC[g]})`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => { const v = Math.round(n * 100) / 100; return (v < 0 ? "-" : "") + "S/ " + Math.abs(v).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
const nowYm = () => Calc.ymOf(Date.now());
const monthName = k => { const [y, m] = k.split("-"); return MESES[+m - 1] + " " + y; };
const dateStr = d => { const x = new Date(d); return x.getFullYear() + "-" + Calc.pad(x.getMonth() + 1) + "-" + Calc.pad(x.getDate()); };
const dateLabel = d => new Date(d).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" });
const catName = i => i === "m" ? "Monedas" : DEF[i][0];
const catIcon = i => i === "m" ? "🪙" : IC[i];
const tone = (s, a) => a <= 0 ? (s > 0 ? "var(--bad)" : "var(--ok)") : s > a ? "var(--bad)" : s > a * .8 ? "var(--wn)" : "var(--ok)";
const ring = (p, c) => `<svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="15" fill="none" stroke="var(--sp)" stroke-width="4"/><circle cx="19" cy="19" r="15" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${Math.min(p, 1) * 94.25} 94.25" transform="rotate(-90 19 19)"/></svg>`;
let toastTimer;
function toast(t, undo) {
  const e = $("toast"); e.textContent = t; e.style.pointerEvents = undo ? "auto" : "none";
  if (undo) {
    const b = document.createElement("button"); b.textContent = "Deshacer";
    b.style.cssText = "margin-left:10px;background:none;border:0;color:#6CB4FF;font:inherit;font-weight:700";
    b.onclick = () => { undo(); e.classList.remove("on"); }; e.appendChild(b);
  }
  e.classList.add("on"); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => e.classList.remove("on"), undo ? 6000 : 2800);
}
function confetti() {
  for (let i = 0; i < 28; i++) {
    const s = document.createElement("span"); s.className = "cf"; s.textContent = ["🎉", "✨", "💚", "🎊"][i % 4];
    s.style.left = Math.random() * 100 + "%"; s.style.animationDelay = Math.random() * .8 + "s";
    document.body.appendChild(s); setTimeout(() => s.remove(), 3500);
  }
}
const catOptions = (extra) => DEF.map((c, i) => `<option value="${i}">${IC[i]} ${esc(c[0])}</option>`).join("") + (extra || "");

/* ---------- Almacenamiento ----------
   GitHub: todo en este dispositivo (localStorage).
   Claude: en tu cuenta (base de datos del artefacto), con copia local. */
let col = null;
const Store = {
  async init() {
    if (TARGET !== "claude") return;
    try {
      const u = await claude.use("user"), db = await claude.use("db");
      if (u && db) { const id = await u.id(); if (id) col = db.collection("data/users/" + id); }
    } catch (e) { col = null; }
  },
  async readAll() {
    const months = {}; let c = null;
    if (col) {
      try {
        const sn = await col.get();
        for (const d of sn.docs) {
          try {
            const j = (d.data() || {}).json; if (!j) continue;
            if (d.id === "cfg") c = JSON.parse(j);
            else if (/^m-\d{4}-\d{2}$/.test(d.id)) months[d.id.slice(2)] = JSON.parse(j);
          } catch (e) { }
        }
      } catch (e) { }
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (/^m-\d{4}-\d{2}$/.test(k) && !months[k.slice(2)]) { try { months[k.slice(2)] = JSON.parse(localStorage.getItem(k)); } catch (e) { } }
      }
      if (!c) { const l = localStorage.getItem("cfg"); if (l) c = JSON.parse(l); }
    } catch (e) { }
    return { cfg: c, months };
  },
  wipe() {
    try {
      const ks = []; for (let i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i));
      ks.filter(k => /^m-\d{4}-\d{2}$/.test(k) || ["cfg", "pct", "lock", "lockWait"].includes(k)).forEach(k => localStorage.removeItem(k));
    } catch (e) { }
  }
};

/* ---------- Datos en memoria ---------- */
let M = {}, cfg = null, ym = nowYm(), R = {}, cur = null;
const dirty = new Set(); let cfgDirty = false, saveTimer = null;
const defaultCfg = () => ({ g: { 5: { t: 0, b: 0 }, 7: { t: 0, b: 0 } }, d: {}, ro: {}, mn: [], fij: [] });
const markMonth = k => { dirty.add(k); schedule(); };
const markCfg = () => { cfgDirty = true; schedule(); };
function schedule() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 300); }
async function flush() {
  clearTimeout(saveTimer);
  const ks = [...dirty]; dirty.clear(); const wc = cfgDirty; cfgDirty = false;
  if (!ks.length && !wc) return;
  try { ks.forEach(k => M[k] && localStorage.setItem("m-" + k, JSON.stringify(M[k]))); if (wc) localStorage.setItem("cfg", JSON.stringify(cfg)); }
  catch (e) { if (!col) toast("No se pudo guardar en este dispositivo."); }
  if (col) {
    try { for (const k of ks) if (M[k]) await col.doc("m-" + k).set({ json: JSON.stringify(M[k]) }); if (wc) await col.doc("cfg").set({ json: JSON.stringify(cfg) }); }
    catch (e) { toast("No se pudo sincronizar; queda guardado en este dispositivo."); }
  }
}
function lastPctBefore(k) {
  const ks = Object.keys(M).filter(x => x <= k).sort().concat(Object.keys(M).filter(x => x > k).sort());
  for (let i = ks.length - 1; i >= 0; i--) { const p = M[ks[i]].pct; if (p && p.length === N && Calc.sum(p, x => +x || 0) > 0) return p.slice(); }
  return DEF.map(c => c[1]);
}
/* Mes guardado, o uno vacío de muestra (create=true lo guarda). */
function month(k, create) {
  if (M[k]) return M[k];
  const m = Calc.empty(lastPctBefore(k));
  if (create) M[k] = m;
  return m;
}
function uniq(d) {
  const used = new Set();
  for (const k in M) for (const a of Object.values(ARR)) for (const x of M[k][a]) used.add(x.d);
  for (const c of cfg.mn) used.add(c.d);
  while (used.has(d)) d++;
  return d;
}
/* Momento para un movimiento creado mientras ves el mes k. */
function stampFor(k) {
  if (k === nowYm()) return uniq(Date.now());
  const [y, m] = k.split("-").map(Number);
  return uniq(new Date(y, m - 1, k < nowYm() ? Calc.daysIn(k) : 1, 12).getTime());
}
function stampDate(s) {
  const [y, m, d] = s.split("-").map(Number), n = new Date();
  return uniq(new Date(y, m - 1, d, n.getHours(), n.getMinutes(), n.getSeconds(), n.getMilliseconds()).getTime());
}
const coinsTotal = () => Calc.sum(cfg.mn, e => e.a);
function compute() { R = Calc.chain(M, cfg, OPTS, ym); cur = R[ym]; }

async function loadAll() {
  const { cfg: c, months } = await Store.readAll();
  cfg = Object.assign(defaultCfg(), c || {});
  M = {};
  const changed = new Set();
  for (const k of Object.keys(months)) {
    const x = months[k];
    if (!x || typeof x !== "object" || !Array.isArray(x.inc) || !Array.isArray(x.exp)) continue;
    if (!Array.isArray(x.pct) || !x.pct.length) { x.pct = DEF.map(c => c[1]); changed.add(k); }
    if (Calc.migrateMonth(x, N)) changed.add(k);
    M[k] = x;
  }
  normalizeCfg(changed);
  changed.forEach(k => dirty.add(k));
  if (dirty.size || cfgDirty) schedule();
}
function normalizeCfg(changed) {
  if (Calc.migrateCfg(cfg, M, nowYm(), GOALS)) { Object.keys(M).forEach(k => changed.add(k)); cfgDirty = true; }
  cfg.g = cfg.g || {}; for (const i of GOALS) cfg.g[i] = cfg.g[i] || { t: 0, b: 0 };
  for (const k of ["d", "ro", "gs", "rsc", "ini"]) cfg[k] = cfg[k] || {};
  for (const k of ["mn", "fij"]) if (!Array.isArray(cfg[k])) cfg[k] = [];
  if (!cfg.fu) { cfg.fu = Date.now(); cfgDirty = true; }
}

/* Registra los gastos fijos que tocan (también los de meses en que no abriste la app). */
function runFixed() {
  const due = Calc.fixedDue(cfg.fij, M, Date.now());
  for (const x of due) {
    const m = month(x.ym, true), [y, mo] = x.ym.split("-").map(Number);
    m.exp.push({ c: x.c, a: x.a, n: x.n || "Gasto fijo", d: uniq(new Date(y, mo - 1, x.day, 9).getTime()), fx: x.id });
    m.fxd.push(x.id); markMonth(x.ym);
  }
  return due;
}

/* Quita un movimiento (y su moneda enlazada) y devuelve cómo restaurarlo. */
function removeRecord(k, type, d) {
  const m = M[k]; if (!m) return null;
  const arr = m[ARR[type]], idx = arr.findIndex(x => x.d === d); if (idx < 0) return null;
  const [rec] = arr.splice(idx, 1); let ci = -1, coin = null;
  if (type === "m" || type === "f") { ci = cfg.mn.findIndex(c => c.d === d && c.ym === k); if (ci >= 0) { [coin] = cfg.mn.splice(ci, 1); markCfg(); } }
  markMonth(k);
  return () => {
    arr.splice(Math.min(idx, arr.length), 0, rec);
    if (coin) { cfg.mn.splice(Math.min(ci, cfg.mn.length), 0, coin); markCfg(); }
    markMonth(k);
  };
}

/* ---------- Pantallas ---------- */
function render() {
  compute();
  $("mes").textContent = monthName(ym);
  renderSummary(); renderGoals(); renderSaved(); renderIncomeStats(); renderChart();
  renderTransferSelects(); renderCats(); renderCoins();
  renderList(); renderSpendTips();
  renderFixed(); renderPcts(); bkCheck();
}

const lastHero = { ym: null, t: null };
function renderSummary() {
  const inc = cur.inc;
  $("inc").textContent = fmt(inc); $("totSpent").textContent = fmt(cur.ts);
  const tlEl = $("totLeft"), tlTxt = fmt(cur.tl);
  if (lastHero.ym === ym && lastHero.t !== null && lastHero.t !== tlTxt) { tlEl.classList.remove("pop"); void tlEl.offsetWidth; tlEl.classList.add("pop"); }
  tlEl.textContent = tlTxt; lastHero.ym = ym; lastHero.t = tlTxt;
  $("hmsg").textContent = inc <= 0 ? "Toca “+ Gasto”, elige Ingreso y anota tu primera propina." : cur.tl < 0 ? "Te pasaste del presupuesto este mes." : `Llevas gastado el ${Math.round(cur.ts / inc * 100)}% de tu ingreso.`;
  const gp = { Necesidades: 0, Deseos: 0, Ahorro: 0 };
  DEF.forEach((c, i) => gp[c[2]] += cur.base[i] + cur.dr[i]);
  const tot = Object.values(gp).reduce((a, b) => a + b, 0) || 1; let off = 0;
  const segs = Object.keys(gp).map(k => { const f = gp[k] / tot * 251.33, s = `<circle cx="60" cy="60" r="40" fill="none" stroke="${gv(k)}" stroke-width="18" stroke-dasharray="${f} ${251.33 - f}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`; off += f; return s; }).join("");
  $("dn").innerHTML = `<div style="display:flex;align-items:center;gap:10px"><svg width="112" height="112" viewBox="0 0 120 120" style="flex:none" aria-hidden="true">${segs}<text x="60" y="57" text-anchor="middle" font-size="10" fill="var(--mu)">Ingreso</text><text x="60" y="73" text-anchor="middle" font-size="12" font-weight="700" fill="var(--tx)">${fmt(inc)}</text></svg><div style="flex:1">${Object.keys(gp).map(k => `<div class="rw" style="gap:8px"><span style="width:10px;height:10px;border-radius:50%;background:${gv(k)};flex:none"></span><div class="gr" style="font-size:14px">${k}</div><div style="text-align:right;flex:none;font-size:15px"><b>${fmt(gp[k])}</b><div class="mu">${Math.round(gp[k] / tot * 100)}%</div></div></div>`).join("")}</div></div>`;
}

function renderGoals() {
  const coins = coinsTotal(), now = nowYm();
  $("goals").innerHTML = [7, 5].map(i => {
    const G = cfg.g[i], e = Calc.goalEstimate(R, cfg, i, coins, now), p = e.p;
    const pc = G.t > 0 ? Math.max(0, Math.min(1, p / G.t)) : 0;
    if (G.t > 0 && p >= G.t && !cfg.d[i]) { cfg.d[i] = 1; markCfg(); setTimeout(() => { confetti(); toast("¡Meta lograda: " + DEF[i][0] + "! 🎉"); }, 300); }
    const est = e.state === "ok" ? `A este ritmo (${fmt(e.rate)} al mes) la alcanzas en ${e.months} ${e.months === 1 ? "mes" : "meses"}, hacia ${monthName(e.when).toLowerCase()}.`
      : e.state === "done" ? "¡Meta lograda! 🎉" : e.state === "norate" ? `Te faltan ${fmt(e.left)}. Cuando ahorres aquí te diré cuánto tardarás.` : "Pon una meta para ver cuánto te falta.";
    return `<div style="padding:6px 0 12px"><div style="display:flex;justify-content:space-between"><b>${IC[i]} ${esc(DEF[i][0])}</b><span>${fmt(p)}${G.t > 0 ? " / " + fmt(G.t) : ""}</span></div><div class="bar" style="margin:8px 0"><i class="fill" style="width:${pc * 100}%"></i></div><div class="mu" style="margin-bottom:8px">${est}</div><div class="row"><input data-g="${i}" data-k="t" type="number" inputmode="decimal" placeholder="Meta" value="${G.t || ""}" aria-label="Meta de ${esc(DEF[i][0])}"><input data-g="${i}" data-k="b" type="number" inputmode="decimal" placeholder="Ya ahorrado antes" value="${G.b || ""}" aria-label="Ya ahorrado antes"></div></div>`;
  }).join("") + `<div class="row" style="border-top:.5px solid var(--sp);padding-top:10px"><span class="mu" style="flex:1">Las monedas cuentan para</span><select id="mgSel" style="width:auto"><option value="">Ninguna meta</option><option value="7"${cfg.mg === 7 ? " selected" : ""}>🚗 Carro</option><option value="5"${cfg.mg === 5 ? " selected" : ""}>✈️ Viajes</option></select></div>`;
}

function renderSaved() {
  const coins = coinsTotal(), p7 = Calc.goalProgress(R, cfg, 7, coins), p5 = Calc.goalProgress(R, cfg, 5, coins);
  const fondo = Math.max(0, cur.L[FONDO]), coinsApart = cfg.mg == null ? coins : 0;
  const total = p7 + p5 + fondo + coinsApart;
  const row = (l, v, note) => `<div class="stat"><span>${l}${note ? `<span class="tag">${note}</span>` : ""}</span><span>${fmt(v)}</span></div>`;
  $("saved").innerHTML = `<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px"><b>Tienes ahorrado</b><b style="font-size:22px;color:var(--ok)">${fmt(total)}</b></div>`
    + row("🚗 Carro", p7, cfg.mg === 7 ? "con monedas" : "") + row("✈️ Viajes", p5, cfg.mg === 5 ? "con monedas" : "")
    + row("🛟 Fondo de emergencia", fondo) + (cfg.mg == null ? row("🪙 Monedas", coins) : "");
}

function renderIncomeStats() {
  const s = Calc.incomeStats(M, ym, Date.now());
  if (!s.total && !s.months) { $("istats").innerHTML = '<div class="empty">Cuando registres ingresos verás aquí tus promedios y tu mejor día.</div>'; return; }
  const row = (l, v) => `<div class="stat"><span>${l}</span><span>${v}</span></div>`;
  $("istats").innerHTML = row("Ingresos de " + MESES[+ym.split("-")[1] - 1].toLowerCase(), fmt(s.total))
    + row("Días con ingreso", s.days)
    + (s.days ? row("Promedio por día con ingreso", fmt(s.perWorked)) : "")
    + (s.projection != null ? row("Proyección del mes", fmt(s.projection)) : "")
    + (s.monthlyAvg != null ? row(`Promedio mensual (${s.months} ${s.months === 1 ? "mes" : "meses"} antes)`, fmt(s.monthlyAvg)) : "")
    + (s.best ? row("Tu mejor día", `${DIAS[s.best.day]} · ${fmt(s.best.avg)}`) : "");
}

function renderChart() {
  const ser = Calc.series(R, M, ym, 6), max = Math.max(1, ...ser.map(x => Math.max(x.inc, x.spent)));
  const W = 320, H = 150, top = 14, bottom = 22, ch = H - top - bottom, slot = W / ser.length, bw = Math.min(16, slot / 3);
  const bars = ser.map((x, j) => {
    const cx = slot * j + slot / 2, hi = x.inc / max * ch, hs = x.spent / max * ch, lab = MESES[+x.ym.split("-")[1] - 1].slice(0, 3);
    return `<rect x="${cx - bw - 1}" y="${top + ch - hi}" width="${bw}" height="${Math.max(hi, 0)}" rx="3" fill="var(--ac)"/><rect x="${cx + 1}" y="${top + ch - hs}" width="${bw}" height="${Math.max(hs, 0)}" rx="3" fill="var(--o)"/><text x="${cx}" y="${H - 6}" text-anchor="middle" font-size="11" fill="${x.ym === ym ? "var(--tx)" : "var(--mu)"}" font-weight="${x.ym === ym ? 700 : 400}">${lab}</text>`;
  }).join("");
  const c = ser[ser.length - 1], diff = c.inc - c.spent, past = ser.slice(0, -1).filter(x => x.inc || x.spent);
  const avgDiff = past.length ? Calc.sum(past, x => x.inc - x.spent) / past.length : null;
  $("chart").innerHTML = `<svg width="100%" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ingresos y gastos de los últimos 6 meses"><line x1="0" x2="${W}" y1="${top + ch}" y2="${top + ch}" stroke="var(--sp)"/>${bars}</svg>`
    + `<div class="legend"><span><i style="background:var(--ac)"></i>Ingreso</span><span><i style="background:var(--o)"></i>Gastado</span></div>`
    + `<div class="mu" style="margin-top:8px">${c.inc || c.spent ? `En ${MESES[+ym.split("-")[1] - 1].toLowerCase()} ${diff >= 0 ? "ingresaste " + fmt(diff) + " más de lo que gastaste" : "gastaste " + fmt(-diff) + " más de lo que ingresaste"}.` : "Aún no hay movimientos este mes."}${avgDiff != null ? ` En los meses anteriores, en promedio: ${fmt(avgDiff)}.` : ""}</div>`;
}

function renderTransferSelects() {
  const extra = '<option value="m">🪙 Monedas</option>';
  ["trFrom", "trTo"].forEach(id => { const v = $(id).value; $(id).innerHTML = catOptions(extra); if (v) $(id).value = v; });
  if (!$("trTo").dataset.s) { $("trTo").value = "1"; $("trTo").dataset.s = 1; }
}

function renderCats() {
  const grp = {};
  DEF.forEach((c, i) => {
    const al = cur.A[i], sp = cur.spent[i], left = cur.L[i], G = grp[c[2]] = grp[c[2]] || { h: "", l: 0, s: 0, a: 0 };
    G.l += left; G.s += sp; G.a += al;
    const cl = tone(sp, al), p = al > 0 ? sp / al : (sp > 0 ? 1 : 0);
    G.h += `<div class="rw"><div class="ic" style="background:color-mix(in srgb,${gv(c[2])} 18%,transparent)">${IC[i]}</div><div class="gr"><b>${esc(c[0])}</b>${cur.carry[i] > 0.005 ? `<div class="mu">Incluye ${fmt(cur.carry[i])} del mes anterior</div>` : ""}</div><div style="font-weight:600;color:${cl}">${fmt(left)}</div>${ring(p, cl)}</div>`;
  });
  $("cats").innerHTML = Object.keys(grp).map(k => { const G = grp[k]; return `<div class="cap" style="color:${gv(k)}">${k}</div><div class="card">${G.h}<div class="rw" style="font-weight:700"><div class="gr">Total ${k}<div class="mu" style="font-weight:400">Gastado ${fmt(G.s)} de ${fmt(G.a)}</div></div><div style="color:${G.l < 0 ? "var(--bad)" : gv(k)}">${fmt(G.l)}</div></div></div>`; }).join("");
}

function renderCoins() {
  const mt = coinsTotal();
  $("coins").innerHTML = `<div class="rw"><div class="ic" style="background:var(--bg)">🪙</div><div class="gr"><b>Monedas</b><div class="mu">Para moverlas desde o hacia una categoría, usa “Pasar dinero”.</div></div><div style="font-weight:700;font-size:20px">${fmt(mt)}</div></div>`
    + `<div class="row" style="margin-top:10px"><input id="mnAmt" type="number" inputmode="decimal" placeholder="Monto"><button class="btn" style="width:auto;padding:11px 14px" data-mn="1">Agregar</button><button class="btn" style="width:auto;padding:11px 14px;background:var(--sp);color:var(--tx)" data-mn="-1">Retirar</button></div>`
    + cfg.mn.map((e, i) => ({ ...e, i })).slice(-5).reverse().map(e => {
      const from = e.f != null && DEF[e.f] ? " · desde " + esc(DEF[e.f][0]) : e.to != null && DEF[e.to] ? " · a " + esc(DEF[e.to][0]) : "";
      return `<div class="rw"><div class="gr mu">${dateLabel(e.d)}${from}</div><b class="${e.a < 0 ? "neg" : "pos"}">${e.a > 0 ? "+" : ""}${fmt(e.a)}</b><button class="ib" data-md="${e.i}" aria-label="Borrar">✕</button></div>`;
    }).join("");
}

/* Movimientos con búsqueda y filtros */
function listItems() {
  const scope = $("fs").value, ft = $("ft").value, q = $("fq").value.trim().toLowerCase();
  const keys = scope === "all" ? Object.keys(M) : [ym], out = [];
  for (const k of keys) {
    const m = M[k]; if (!m) continue;
    for (const t of Object.keys(ARR)) for (const r of m[ARR[t]]) out.push({ k, t, r });
  }
  const cats = x => x.t === "e" ? [x.r.c] : x.t === "i" ? (x.r.c != null ? [x.r.c] : []) : x.t === "t" ? [x.r.f, x.r.to] : x.t === "m" ? [x.r.f] : [x.r.to];
  return out.filter(x => {
    if (ft === "e" && x.t !== "e") return false;
    if (ft === "i" && x.t !== "i") return false;
    if (ft === "x" && !["t", "m", "f"].includes(x.t)) return false;
    if (ft[0] === "c" && !cats(x).includes(+ft.slice(1))) return false;
    if (q) {
      const hay = [x.r.n || "", ...cats(x).map(c => DEF[c] ? DEF[c][0] : ""), x.t === "i" ? "ingreso propina" : "", x.t === "m" || x.t === "f" ? "monedas" : "", x.r.fx ? "fijo" : ""].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => b.r.d - a.r.d);
}
function renderList() {
  const all = listItems(), items = all.slice(0, 150);
  const row = x => {
    const r = x.r, t = x.t, ex = t === "e", tr = ["t", "m", "f"].includes(t);
    const icon = ex ? IC[r.c] : t === "m" || t === "f" ? "🪙" : t === "t" ? "⇄" : "💵";
    const title = ex ? esc(DEF[r.c][0]) : t === "t" ? esc(DEF[r.f][0]) + " → " + esc(DEF[r.to][0]) : t === "m" ? esc(DEF[r.f][0]) + " → Monedas" : t === "f" ? "Monedas → " + esc(DEF[r.to][0]) : r.c != null ? "Ingreso → " + esc(DEF[r.c][0]) : "Ingreso";
    const amt = `<b class="${ex ? "neg" : tr ? "" : "pos"}">${ex ? "-" : tr ? "" : "+"}${fmt(r.a)}</b>`;
    const key = `data-k="${x.k}" data-ty="${t}" data-d="${r.d}"`;
    return `<div class="rw"><div class="ic" style="background:var(--bg)">${icon}</div><div class="gr"><b>${title}</b>${r.fx ? '<span class="tag">fijo</span>' : ""}<div class="mu">${dateLabel(r.d)} ${esc(r.n || "")}</div></div>${amt}<button class="ib ed" data-act="ed" ${key} aria-label="Editar">✎</button><button class="ib" data-act="rm" ${key} aria-label="Borrar">✕</button></div>`;
  };
  const filtered = $("fq").value.trim() || $("ft").value !== "all" || $("fs").value !== "m";
  $("list").innerHTML = items.length
    ? (all.length > items.length || filtered ? `<div class="mu" style="margin-bottom:4px">${all.length > items.length ? `Mostrando ${items.length} de ${all.length}` : `${all.length} ${all.length === 1 ? "movimiento" : "movimientos"}`}</div>` : "") + items.map(row).join("")
    : `<div class="empty">${filtered ? "No hay movimientos con ese filtro." : "Aún no hay movimientos este mes."}</div>`;
}

function renderSpendTips() {
  const ts = cur.ts, rk = DEF.map((c, i) => ({ i, s: cur.spent[i] })).filter(x => x.s > 0).sort((a, b) => b.s - a.s), pc = x => Math.round(x / ts * 100);
  $("sum").innerHTML = "<b>¿En qué gastaste más?</b>" + (rk.length ? `<div class="mu" style="margin:4px 0 8px">Este mes gastaste más en ${IC[rk[0].i]} ${esc(DEF[rk[0].i][0])}: ${fmt(rk[0].s)} (${pc(rk[0].s)}% de tus gastos).</div>` + rk.map(x => `<div style="display:flex;justify-content:space-between;margin-top:8px"><span>${IC[x.i]} ${esc(DEF[x.i][0])}</span><span>${fmt(x.s)} · ${pc(x.s)}%</span></div><div class="bar" style="margin-top:4px"><i style="width:${x.s / rk[0].s * 100}%;background:var(--ac)"></i></div>`).join("") : '<div class="empty">Cuando registres gastos verás aquí tu resumen.</div>');
  $("tips").innerHTML = "<b>Cómo podrías ahorrar más</b>" + (rk.length ? rk.map(x => {
    const al = cur.A[x.i], over = x.s - al;
    const s1 = over > 0 ? `<span class="neg">Te pasaste por ${fmt(over)} de lo asignado.</span>` : (al > 0 && x.s > al * .8 ? `Ya usaste ${Math.round(x.s / al * 100)}% de lo asignado.` : "");
    return `<div class="rw" style="display:block"><div style="display:flex;justify-content:space-between"><b>${IC[x.i]} ${esc(DEF[x.i][0])}</b><span>${fmt(x.s)}</span></div>${s1 ? `<div class="mu">${s1}</div>` : ""}<div>${esc(TIPS[x.i])}</div><div class="mu">Recortando 10% aquí ahorrarías ${fmt(x.s * .1)}.</div></div>`;
  }).join("") : '<div class="empty">Registra gastos y te daré ideas para cada uno.</div>');
}

function renderFixed() {
  $("fxList").innerHTML = cfg.fij.length ? cfg.fij.map(f => `<div class="rw"><div class="ic" style="background:var(--bg)">${IC[f.c]}</div><div class="gr"><b>${esc(f.n || DEF[f.c][0])}</b><div class="mu">${esc(DEF[f.c][0])} · cada mes el día ${f.day}</div></div><b>${fmt(f.a)}</b><button class="ib" data-fx="${f.id}" aria-label="Quitar">✕</button></div>`).join("") : '<div class="empty">Aún no tienes gastos fijos.</div>';
}

function renderPcts() {
  const m = month(ym), W = Calc.sum(m.pct, x => +x || 0);
  $("pcts").innerHTML = `<div class="mu" style="margin-bottom:2px">Porcentajes de ${monthName(ym).toLowerCase()}</div>` + DEF.map((c, i) => `<div class="rw"><div class="gr">${IC[i]} ${esc(c[0])}</div><input style="width:80px;text-align:right" type="number" inputmode="decimal" data-p="${i}" value="${m.pct[i]}" aria-label="Porcentaje de ${esc(c[0])}"><span>%</span></div>`).join("");
  $("pctSum").textContent = "Suma: " + W + "%" + (W === 100 ? " ✔" : " (debería sumar 100%)");
  $("ros").innerHTML = '<b>Arrastrar sobrante al mes siguiente</b><div class="mu" style="margin:2px 0 4px">Lo que no gastes se suma al mes siguiente. Carro y Viajes ya se acumulan en sus metas.</div>' + DEF.map((c, i) => GOALS.includes(i) ? `<div class="rw"><div class="gr">${IC[i]} ${esc(c[0])}</div><span class="mu">En su meta</span></div>` : `<div class="rw"><div class="gr">${IC[i]} ${esc(c[0])}</div><input type="checkbox" data-r="${i}" style="width:24px;height:24px;padding:0;flex:none"${cfg.ro[i] === false ? "" : " checked"} aria-label="Arrastrar sobrante de ${esc(c[0])}"></div>`).join("");
}

/* ---------- Formulario de gasto / ingreso ---------- */
const sh = { m: "e", a: "", c: 0, t: -1, edit: null };
function defaultDate() {
  const now = nowYm();
  if (ym === now) return dateStr(Date.now());
  const [y, m] = ym.split("-").map(Number);
  return dateStr(new Date(y, m - 1, ym < now ? Calc.daysIn(ym) : 1).getTime());
}
function shRender() {
  $("amt").textContent = "S/ " + (sh.a || "0");
  $("cgAll").style.display = sh.m === "e" ? "none" : "block";
  document.querySelectorAll(".seg button").forEach(b => b.classList.toggle("on", b.dataset.m === sh.m));
  const sel = sh.m === "e" ? sh.c : sh.t;
  document.querySelectorAll("#cg button").forEach(b => b.classList.toggle("on", +b.dataset.c === sel));
  $("ok").textContent = sh.edit ? "Guardar cambios" : sh.m === "e" ? "Guardar gasto" : "Guardar ingreso";
  document.querySelector(".seg").style.display = sh.edit ? "none" : "";
}
const showSh = () => { shRender(); $("bk").classList.add("on"); $("sh").classList.add("on"); };
const closeSh = () => { $("bk").classList.remove("on"); $("sh").classList.remove("on"); sh.edit = null; };
function openSh() { sh.edit = null; sh.m = "e"; sh.a = ""; $("exNote").value = ""; $("shDate").value = defaultDate(); showSh(); }
function openEdit(k, type, r) {
  sh.edit = { k, type, d: r.d }; sh.m = type; sh.a = String(r.a);
  if (type === "e") sh.c = r.c; else sh.t = r.c != null ? r.c : -1;
  $("exNote").value = r.n || ""; $("shDate").value = dateStr(r.d); showSh();
}
function saveSheet() {
  const a = parseFloat(sh.a); if (!(a > 0)) return toast("Escribe un monto válido");
  const ds = /^\d{4}-\d{2}-\d{2}$/.test($("shDate").value) ? $("shDate").value : dateStr(Date.now());
  const tk = ds.slice(0, 7), note = $("exNote").value.trim();
  if (sh.edit) {
    const { k, type, d } = sh.edit, old = (M[k] && M[k][ARR[type]].find(x => x.d === d));
    if (!old) return closeSh();
    const restore = removeRecord(k, type, d);
    const nd = dateStr(d) === ds ? d : stampDate(ds), tm = month(tk, true);
    const rec = type === "e" ? { c: sh.c, a, n: note, d: nd } : { a, n: note, d: nd, ...(sh.t >= 0 ? { c: sh.t } : { p: Array.isArray(old.p) ? old.p : tm.pct.slice() }) };
    if (old.fx) rec.fx = old.fx;
    tm[ARR[type]].push(rec); markMonth(tk); closeSh(); render();
    toast(tk !== k ? "Movido a " + monthName(tk) + " ✏️" : "Movimiento actualizado ✏️", () => { removeRecord(tk, type, nd); restore(); render(); });
    return;
  }
  const d = stampDate(ds), tm = month(tk, true);
  if (sh.m === "e") {
    const i = sh.c; tm.exp.push({ c: i, a, n: note, d }); markMonth(tk); closeSh(); render();
    const rr = Calc.chain(M, cfg, OPTS, tk)[tk], al = rr.A[i], l = rr.L[i], U = () => { removeRecord(tk, "e", d); render(); };
    const where = tk !== ym ? ` (guardado en ${monthName(tk)})` : "";
    toast((l < 0 ? `Te pasaste en ${DEF[i][0]} por ${fmt(-l)}` : al > 0 && l < al * .2 ? `Ojo, en ${DEF[i][0]} solo te quedan ${fmt(l)}` : `Vas muy bien en ${DEF[i][0]} 👍`) + where, U);
  } else {
    const t = sh.t; tm.inc.push({ a, n: note, d, ...(t >= 0 ? { c: t } : { p: tm.pct.slice() }) }); markMonth(tk); closeSh(); render();
    const where = tk !== ym ? ` (guardado en ${monthName(tk)})` : "";
    toast((t >= 0 ? `Agregué ${fmt(a)} a ${DEF[t][0]} 💸` : "¡Buena propina! Ya repartí el dinero por ti 💸") + where, () => { removeRecord(tk, "i", d); render(); });
  }
}

/* ---------- Traspasos (entre categorías y monedas) ---------- */
let trEdit = null;
function trEditEnd() { trEdit = null; $("trTitle").textContent = "Pasar dinero"; $("trBtn").textContent = "Pasar"; $("trCancel").style.display = "none"; $("trAmt").value = ""; }
function openTrEdit(k, type, r) {
  if (k !== ym) { ym = k; render(); }
  trEdit = { type, d: r.d };
  $("trFrom").value = type === "f" ? "m" : String(r.f);
  $("trTo").value = type === "m" ? "m" : String(r.to);
  $("trAmt").value = r.a;
  $("trTitle").textContent = "Editar traspaso"; $("trBtn").textContent = "Guardar"; $("trCancel").style.display = "block";
  showTab("t2");
}
function doTransfer() {
  const fv = $("trFrom").value, tv = $("trTo").value, a = parseFloat($("trAmt").value), m = $("trMsg");
  const say = t => { m.textContent = t; setTimeout(() => { if (m.textContent === t) m.textContent = ""; }, 4000); };
  if (!(a > 0)) return say("Escribe un monto válido.");
  if (fv === tv) return say("Elige dos lugares distintos.");
  const restore = trEdit ? removeRecord(ym, trEdit.type, trEdit.d) : null;
  compute();
  const fromM = fv === "m", toM = tv === "m", f = +fv, to = +tv;
  const fail = msg => { if (restore) restore(); compute(); say(msg); };
  if (fromM && a > coinsTotal() + 0.001) return fail("Solo tienes " + fmt(coinsTotal()) + " en monedas.");
  if (!fromM && a > cur.L[f] + 0.001) return fail("En " + DEF[f][0] + " solo hay " + fmt(Math.max(cur.L[f], 0)) + " disponibles.");
  const mo = month(ym, true), d = trEdit ? trEdit.d : stampFor(ym);
  if (toM) { mo.tm.push({ f, a, d }); cfg.mn.push({ a, d, f, ym }); markCfg(); }
  else if (fromM) { mo.fm.push({ to, a, d }); cfg.mn.push({ a: -a, d, to, ym }); markCfg(); }
  else mo.tr.push({ f, to, a, d });
  markMonth(ym);
  const was = !!trEdit; trEditEnd(); render();
  say(was ? "Traspaso actualizado ✔" : `Pasaste ${fmt(a)} de ${catName(fromM ? "m" : f)} a ${catName(toM ? "m" : to)} ✔`);
}

/* ---------- Respaldo ---------- */
function bkCheck() {
  const w = $("bkWarn"), last = cfg.lb || cfg.fu || 0, days = Math.floor((Date.now() - last) / DAY), sn = cfg.sn && Date.now() < cfg.sn;
  if (last && days >= 30 && !sn) { $("bkWarnTx").textContent = cfg.lb ? `Hace ${days} días que no haces un respaldo de tus datos.` : "Aún no has guardado ningún respaldo de tus datos."; w.style.display = "block"; }
  else w.style.display = "none";
}
function bkDone() { cfg.lb = Date.now(); delete cfg.sn; markCfg(); bkCheck(); bkPersist(); }
async function bkPersist() {
  const el = $("bkPersist");
  if (col) { el.textContent = "☁️ Tus datos se guardan en tu cuenta de Claude."; return; }
  try {
    if (!(navigator.storage && navigator.storage.persist)) { el.textContent = ""; return; }
    let p = await navigator.storage.persisted(); if (!p) p = await navigator.storage.persist();
    el.textContent = p ? "🔒 Almacenamiento protegido: el navegador no borrará tus datos por su cuenta." : "⚠️ El navegador aún no protege tus datos. Agrega la app a la pantalla de inicio y haz respaldos seguido.";
  } catch (e) { el.textContent = ""; }
}
async function doExport() {
  const m = $("bkMsg"); m.textContent = "Preparando…"; $("bkTxt").style.display = "none";
  await flush();
  const data = { app: "mi-presupuesto", v: 2, exportado: new Date().toISOString(), cfg, months: M };
  const txt = JSON.stringify(data), n = Object.keys(M).length, name = "mi-presupuesto-" + dateStr(Date.now()) + ".json";
  const msg = "Respaldo listo ✔ (" + n + (n === 1 ? " mes)" : " meses)");
  if (TARGET === "claude") {
    let dl = null; try { dl = await claude.use("downloads"); } catch (e) { }
    if (dl) {
      try { await dl.save({ filename: name, data: txt }); bkDone(); m.textContent = msg; }
      catch (e) { m.textContent = e && e.code === "declined" ? "Cancelaste la descarga." : "No se pudo guardar el archivo."; }
      return;
    }
  }
  try {
    const file = new File([txt], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "Mi presupuesto" }); bkDone(); m.textContent = msg; return; }
      catch (e) { if (e && e.name === "AbortError") { m.textContent = "Cancelaste la descarga."; return; } }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    bkDone(); m.textContent = msg; return;
  } catch (e) { }
  const t = $("bkTxt"); t.value = txt; t.style.display = "block"; t.focus(); t.select();
  m.textContent = "No se pudo descargar aquí. Copia este texto y guárdalo en un archivo .json.";
}
let bkPend = null;
async function onImportFile(f) {
  const m = $("bkMsg");
  try {
    const d = JSON.parse(await f.text());
    if (!d || d.app !== "mi-presupuesto" || !d.months || typeof d.months !== "object" || !d.cfg || typeof d.cfg !== "object") throw 0;
    const ms = {};
    for (const k of Object.keys(d.months)) {
      const x = d.months[k];
      if (/^\d{4}-\d{2}$/.test(k) && x && Array.isArray(x.inc) && Array.isArray(x.exp)) { if (!Array.isArray(x.pct) || !x.pct.length) x.pct = DEF.map(c => c[1]); ms[k] = x; }
    }
    const n = Object.keys(ms).length; if (!n) throw 0;
    bkPend = { cfg: d.cfg, months: ms }; m.textContent = ""; $("bkAsk").style.display = "block";
    $("bkAskTx").textContent = `El respaldo tiene ${n} ${n === 1 ? "mes" : "meses"}. Reemplazarán a los de este dispositivo; los demás meses se conservan.`;
  } catch (err) { bkPend = null; $("bkAsk").style.display = "none"; m.textContent = "Ese archivo no es un respaldo válido de Mi presupuesto."; }
}
async function applyImport() {
  if (!bkPend) return;
  const p = bkPend; bkPend = null; $("bkAsk").style.display = "none";
  const m = $("bkMsg"); m.textContent = "Importando…";
  try {
    const ks = Object.keys(p.months).sort();
    for (const k of ks) { const x = p.months[k]; Calc.migrateMonth(x, N); M[k] = x; dirty.add(k); }
    cfg = Object.assign(defaultCfg(), p.cfg);
    const changed = new Set(); normalizeCfg(changed); changed.forEach(k => dirty.add(k));
    cfgDirty = true; runFixed(); await flush(); bkDone(); trEditEnd(); render();
    m.textContent = "Respaldo importado ✔ (" + ks.length + (ks.length === 1 ? " mes)" : " meses)");
  } catch (e) { m.textContent = "No se pudo importar el respaldo completo."; }
}

/* ---------- Bloqueo con PIN y huella / Face ID (solo versión de GitHub) ---------- */
const Lock = {
  get() { try { return JSON.parse(localStorage.getItem("lock") || "null"); } catch (e) { return null; } },
  set(v) { try { v ? localStorage.setItem("lock", JSON.stringify(v)) : localStorage.removeItem("lock"); } catch (e) { } },
  async hash(pin, salt) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pin)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); },
  async check(pin) { const l = this.get(); return !!l && (await this.hash(pin, l.salt)) === l.hash; },
  async create(pin) { const salt = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join(""); const prev = this.get() || {}; this.set({ salt, hash: await this.hash(pin, salt), len: pin.length, bio: prev.bio || null }); },
  bioOk: false,
  async bioCheck() { try { this.bioOk = TARGET === "github" && !!window.PublicKeyCredential && window.isSecureContext && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (e) { this.bioOk = false; } },
  b64: buf => btoa(String.fromCharCode(...new Uint8Array(buf))),
  unb64: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
  async bioRegister() {
    const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: "Mi presupuesto" }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "presupuesto", displayName: "Mi presupuesto" }, pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, timeout: 60000 } });
    const l = this.get(); l.bio = this.b64(cred.rawId); this.set(l);
  },
  async bioVerify() {
    const l = this.get(); if (!l || !l.bio) return false;
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: "public-key", id: this.unb64(l.bio) }], userVerification: "required", timeout: 60000 } });
    return true;
  }
};
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
const keypadHtml = () => KEYS.map(k => k ? `<button data-k="${k}" aria-label="${k === "⌫" ? "Borrar" : k}">${k}</button>` : "<span></span>").join("");
const dotsHtml = (len, filled) => Array.from({ length: len }, (_, i) => `<i class="${i < filled ? "on" : ""}"></i>`).join("");

let lockPin = "", lockCb = null, lockBusy = false;
function showLock(cb) {
  const l = Lock.get(); if (!l) { cb && cb(); return; }
  lockCb = cb || null; lockPin = ""; $("lockWipe").style.display = "none"; $("lockForgot").style.display = "";
  $("lockMsg").textContent = "Escribe tu PIN"; $("lockDots").innerHTML = dotsHtml(l.len, 0);
  $("lockBio").style.display = l.bio && Lock.bioOk ? "block" : "none";
  $("lock").classList.add("on");
}
function unlock() { $("lock").classList.remove("on"); lockPin = ""; const cb = lockCb; lockCb = null; cb && cb(); }
async function lockKey(k) {
  const l = Lock.get(); if (!l || lockBusy) return;
  const wait = +(localStorage.getItem("lockWait") || 0);
  if (Date.now() < wait) { $("lockMsg").textContent = `Demasiados intentos. Espera ${Math.ceil((wait - Date.now()) / 1000)} s.`; return; }
  if (k === "⌫") lockPin = lockPin.slice(0, -1); else if (lockPin.length < l.len) lockPin += k;
  $("lockDots").innerHTML = dotsHtml(l.len, lockPin.length);
  if (lockPin.length === l.len) {
    lockBusy = true; const ok = await Lock.check(lockPin); lockBusy = false;
    if (ok) { localStorage.removeItem("lockFails"); unlock(); return; }
    const fails = +(localStorage.getItem("lockFails") || 0) + 1; localStorage.setItem("lockFails", fails);
    if (fails >= 5) { localStorage.setItem("lockWait", Date.now() + 30000); localStorage.setItem("lockFails", 0); }
    lockPin = ""; $("lockDots").innerHTML = dotsHtml(l.len, 0);
    $("lockMsg").textContent = fails >= 5 ? "Demasiados intentos. Espera 30 s." : "PIN incorrecto. Inténtalo de nuevo.";
  }
}

/* Ventana para crear o confirmar un PIN */
let pinState = null;
function pinAsk({ title, msg, len, onDone }) {
  pinState = { title, len, val: "", onDone };
  $("pinTitle").textContent = title; $("pinMsg").textContent = msg;
  $("pinDots").innerHTML = dotsHtml(len || 6, 0); $("pinOk").style.display = len ? "none" : "";
  $("pinBox").classList.add("on");
}
function pinClose() { $("pinBox").classList.remove("on"); pinState = null; }
function pinKey(k) {
  const s = pinState; if (!s) return;
  const max = s.len || 6;
  if (k === "⌫") s.val = s.val.slice(0, -1); else if (s.val.length < max) s.val += k;
  $("pinDots").innerHTML = dotsHtml(max, s.val.length);
  if (s.len && s.val.length === s.len) { const v = s.val; s.val = ""; s.onDone(v); }
}
function pinNewFlow(after) {
  pinAsk({ title: "Crea un PIN", msg: "De 4 a 6 números", onDone: null });
  pinState.onDone = null;
  $("pinOk").onclick = () => {
    const first = pinState && pinState.val;
    if (!first || first.length < 4) { $("pinMsg").textContent = "Usa al menos 4 números"; return; }
    pinAsk({
      title: "Repite el PIN", msg: "Para confirmar", len: first.length, onDone: async v => {
        if (v !== first) { pinClose(); toast("Los PIN no coinciden. Inténtalo de nuevo."); return; }
        await Lock.create(v); pinClose(); renderSecurity(); toast(after || "Bloqueo activado 🔒");
      }
    });
  };
}
function pinVerifyFlow(title, then) {
  const l = Lock.get(); if (!l) return;
  pinAsk({ title, msg: "Escribe tu PIN actual", len: l.len, onDone: async v => { if (await Lock.check(v)) { pinClose(); then(); } else { $("pinMsg").textContent = "PIN incorrecto"; $("pinDots").innerHTML = dotsHtml(l.len, 0); } } });
}
function renderSecurity() {
  if (TARGET !== "github") return;
  $("secWrap").style.display = "";
  const l = Lock.get();
  const note = '<div class="mu" style="margin-top:10px">El PIN evita que otra persona abra la app en tu celular. Si lo olvidas, tendrás que borrar los datos de este dispositivo y recuperarlos con un respaldo.</div>';
  if (!l) { $("sec").innerHTML = '<div>Protege tu app con un PIN para que nadie más vea tus finanzas.</div><button class="btn" id="secOn" style="margin-top:10px">Activar PIN</button>' + note; return; }
  $("sec").innerHTML = '<div>🔒 Bloqueo activado. Se pide el PIN al abrir la app y al volver después de 1 minuto.</div>'
    + (Lock.bioOk ? `<div class="rw"><div class="gr">Desbloquear con huella o Face ID</div><input type="checkbox" id="secBio" style="width:24px;height:24px;padding:0;flex:none"${l.bio ? " checked" : ""}></div>` : "")
    + '<div class="row" style="margin-top:10px"><button class="btn btn2" id="secChange" style="flex:1">Cambiar PIN</button><button class="btn btn2" id="secOff" style="flex:1;color:var(--bad)">Quitar bloqueo</button></div>' + note;
}

/* ---------- Navegación ---------- */
function showTab(id) {
  document.querySelectorAll(".tb button").forEach(x => x.classList.toggle("on", x.dataset.t === id));
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t.id === id));
  window.scrollTo(0, 0);
}
function shiftMonth(n) { ym = Calc.ymShift(ym, n); trEditEnd(); render(); }

/* ---------- Eventos ---------- */
function bindEvents() {
  $("cg").innerHTML = '<button data-c="-1" id="cgAll"><i>💰</i>En general</button>' + DEF.map((c, i) => `<button data-c="${i}"><i>${IC[i]}</i>${esc(c[0])}</button>`).join("");
  $("kp").innerHTML = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"].map(k => `<button data-k="${k}">${k}</button>`).join("");
  $("ft").innerHTML = '<option value="all">Todo</option><option value="e">Gastos</option><option value="i">Ingresos</option><option value="x">Traspasos y monedas</option>' + DEF.map((c, i) => `<option value="c${i}">${IC[i]} ${esc(c[0])}</option>`).join("");
  $("fxCat").innerHTML = catOptions();

  $("prev").onclick = () => shiftMonth(-1); $("next").onclick = () => shiftMonth(1);
  document.querySelectorAll(".tb button").forEach(b => b.onclick = () => showTab(b.dataset.t));

  $("fab").onclick = openSh; $("bk").onclick = closeSh; $("cx").onclick = closeSh; $("ok").onclick = saveSheet;
  $("kp").onclick = e => {
    const b = e.target.closest("button"); if (!b) return; const k = b.dataset.k;
    if (k === "⌫") sh.a = sh.a.slice(0, -1);
    else if (k === ".") { if (!sh.a.includes(".")) sh.a = (sh.a || "0") + "."; }
    else if (!/\.\d\d$/.test(sh.a) && sh.a.length < 9) sh.a += k;
    shRender();
  };
  $("cg").onclick = e => { const b = e.target.closest("button"); if (b) { if (sh.m === "e") sh.c = +b.dataset.c; else sh.t = +b.dataset.c; shRender(); } };
  document.querySelector(".seg").onclick = e => { const b = e.target.closest("button"); if (b) { sh.m = b.dataset.m; shRender(); } };

  $("trBtn").onclick = doTransfer; $("trCancel").onclick = () => { trEditEnd(); };

  $("coins").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.mn) {
      const s = +b.dataset.mn, a = parseFloat($("mnAmt").value), tot = coinsTotal();
      if (!(a > 0)) return toast("Escribe un monto válido");
      if (s < 0 && a > tot + 0.001) return toast("Solo tienes " + fmt(tot) + " en monedas");
      const d = uniq(Date.now()); cfg.mn.push({ a: a * s, d }); markCfg(); render();
      toast(s > 0 ? "Monedas agregadas 🪙" : "Monedas retiradas", () => { const i = cfg.mn.findIndex(c => c.d === d); if (i >= 0) { cfg.mn.splice(i, 1); markCfg(); render(); } });
    } else if (b.dataset.md != null) {
      const i = +b.dataset.md, c = cfg.mn[i]; if (!c) return;
      let restore;
      if (c.ym && M[c.ym]) restore = removeRecord(c.ym, c.f != null ? "m" : "f", c.d);
      if (!restore) { cfg.mn.splice(i, 1); markCfg(); restore = () => { cfg.mn.splice(Math.min(i, cfg.mn.length), 0, c); markCfg(); }; }
      render(); toast("Movimiento de monedas borrado", () => { restore(); render(); });
    }
  };

  ["fq", "ft", "fs"].forEach(id => $(id).addEventListener("input", renderList));
  $("list").onclick = e => {
    const b = e.target.closest("button"); if (!b || !b.dataset.act) return;
    const k = b.dataset.k, t = b.dataset.ty, d = +b.dataset.d, r = M[k] && M[k][ARR[t]].find(x => x.d === d); if (!r) return;
    if (b.dataset.act === "ed") { if (t === "e" || t === "i") openEdit(k, t, r); else openTrEdit(k, t, r); return; }
    const restore = removeRecord(k, t, d); render();
    toast("Movimiento borrado", () => { restore && restore(); render(); });
  };

  $("goals").addEventListener("change", e => {
    const t = e.target;
    if (t.id === "mgSel") { if (t.value === "") delete cfg.mg; else cfg.mg = +t.value; markCfg(); render(); return; }
    if (t.dataset.g == null) return;
    cfg.g[t.dataset.g][t.dataset.k] = parseFloat(t.value) || 0; cfg.d[t.dataset.g] = 0; markCfg(); render();
  });

  $("pcts").oninput = e => { const i = e.target.dataset.p; if (i == null) return; const m = month(ym, true); m.pct[+i] = parseFloat(e.target.value) || 0; markMonth(ym); const W = Calc.sum(m.pct, x => +x || 0); $("pctSum").textContent = "Suma: " + W + "%" + (W === 100 ? " ✔" : " (debería sumar 100%)"); };
  $("pcts").onchange = () => render();
  $("pctApply").onclick = () => {
    const m = month(ym, true), old = m.inc.map(e => e.p);
    m.inc.forEach(e => { if (e.c == null) e.p = m.pct.slice(); }); markMonth(ym); render();
    toast("Apliqué los porcentajes a los ingresos de " + monthName(ym).toLowerCase(), () => { m.inc.forEach((e, i) => { if (old[i] === undefined) delete e.p; else e.p = old[i]; }); markMonth(ym); render(); });
  };
  $("ros").onchange = e => { const i = e.target.dataset.r; if (i == null) return; if (e.target.checked) delete cfg.ro[i]; else cfg.ro[i] = false; markCfg(); render(); };

  $("fxAdd").onclick = () => {
    const c = +$("fxCat").value, a = parseFloat($("fxAmt").value), day = parseInt($("fxDay").value, 10), n = $("fxNote").value.trim(), msg = $("fxMsg");
    if (!(a > 0)) { msg.textContent = "Escribe un monto válido."; return; }
    if (!(day >= 1 && day <= 31)) { msg.textContent = "El día debe ser un número del 1 al 31."; return; }
    const id = "f" + Date.now().toString(36);
    cfg.fij.push({ id, c, a, day, n, from: nowYm() }); markCfg();
    const due = runFixed(); render();
    $("fxAmt").value = ""; $("fxDay").value = ""; $("fxNote").value = "";
    msg.textContent = "Listo. Se registrará cada mes el día " + day + "." + (due.some(x => x.id === id) ? " Ya lo anoté en este mes." : "");
  };
  $("fxList").onclick = e => {
    const b = e.target.closest("button[data-fx]"); if (!b) return;
    const i = cfg.fij.findIndex(f => f.id === b.dataset.fx); if (i < 0) return;
    const [f] = cfg.fij.splice(i, 1); markCfg(); render();
    toast("Gasto fijo quitado. Lo ya registrado se mantiene.", () => { cfg.fij.splice(i, 0, f); markCfg(); render(); });
  };

  $("bkExp").onclick = doExport; $("bkImp").onclick = () => $("bkFile").click();
  $("bkFile").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) onImportFile(f); };
  $("bkNo").onclick = () => { bkPend = null; $("bkAsk").style.display = "none"; };
  $("bkYes").onclick = applyImport;
  $("bkWarnGo").onclick = () => { showTab("t4"); doExport(); };
  $("bkWarnLater").onclick = () => { cfg.sn = Date.now() + 7 * DAY; markCfg(); bkCheck(); };

  // Bloqueo
  $("lockKp").innerHTML = keypadHtml(); $("pinKp").innerHTML = keypadHtml();
  $("lockKp").onclick = e => { const b = e.target.closest("button"); if (b) lockKey(b.dataset.k); };
  $("pinKp").onclick = e => { const b = e.target.closest("button"); if (b) pinKey(b.dataset.k); };
  $("pinCancel").onclick = pinClose;
  $("lockBio").onclick = async () => { try { if (await Lock.bioVerify()) unlock(); } catch (e) { $("lockMsg").textContent = "No se pudo usar la huella o Face ID. Usa tu PIN."; } };
  $("lockForgot").onclick = () => { $("lockWipe").style.display = "block"; $("lockForgot").style.display = "none"; };
  $("lockWipeNo").onclick = () => { $("lockWipe").style.display = "none"; $("lockForgot").style.display = ""; };
  $("lockWipeYes").onclick = () => { Store.wipe(); location.reload(); };
  $("sec").onclick = e => {
    const id = e.target.id;
    if (id === "secOn") pinNewFlow();
    if (id === "secChange") pinVerifyFlow("Cambiar PIN", () => pinNewFlow("PIN cambiado 🔒"));
    if (id === "secOff") pinVerifyFlow("Quitar bloqueo", () => { Lock.set(null); renderSecurity(); toast("Bloqueo quitado"); });
  };
  $("sec").onchange = async e => {
    if (e.target.id !== "secBio") return;
    if (e.target.checked) { try { await Lock.bioRegister(); toast("Huella o Face ID activado"); } catch (err) { toast("No se pudo activar la huella o Face ID."); } }
    else { const l = Lock.get(); if (l) { l.bio = null; Lock.set(l); } }
    renderSecurity();
  };

  // Al salir y volver a la app
  let hiddenAt = 0, lastDay = new Date().toDateString();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); flush(); return; }
    if (TARGET === "github" && Lock.get() && hiddenAt && Date.now() - hiddenAt > 60000) showLock();
    if (cfg && new Date().toDateString() !== lastDay) { lastDay = new Date().toDateString(); runFixed(); render(); }
  });
  addEventListener("pagehide", () => { flush(); });
}

/* ---------- Arranque ---------- */
async function start() {
  await Store.init();
  await loadAll();
  runFixed();
  render();
  bkPersist();
}
async function boot() {
  bindEvents();
  if (TARGET === "github") {
    await Lock.bioCheck(); renderSecurity();
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      const reg = () => navigator.serviceWorker.register("sw.js").catch(() => { });
      if (document.readyState === "complete") reg(); else addEventListener("load", reg);
    }
    if (Lock.get()) { showLock(start); return; }
  }
  await start();
}
boot();
