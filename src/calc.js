/* Cálculos de Mi presupuesto.
   Solo funciones puras: reciben datos y devuelven resultados, sin tocar la pantalla
   ni el almacenamiento. Así se pueden probar con `npm test`. */
const Calc = (() => {
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const r2 = n => Math.round(n * 100) / 100;
  const pad = n => String(n).padStart(2, "0");
  const ymOf = d => { const x = new Date(d); return x.getFullYear() + "-" + pad(x.getMonth() + 1); };
  const ymShift = (ym, n) => { const [y, m] = ym.split("-").map(Number); const x = new Date(y, m - 1 + n, 1); return x.getFullYear() + "-" + pad(x.getMonth() + 1); };
  const daysIn = ym => { const [y, m] = ym.split("-").map(Number); return new Date(y, m, 0).getDate(); };
  const empty = pct => ({ inc: [], exp: [], tr: [], tm: [], fm: [], fxd: [], pct: pct ? pct.slice() : [] });

  /* Completa un mes con los campos que agregamos con el tiempo y
     convierte formatos antiguos de categorías. Devuelve true si cambió algo. */
  function migrateMonth(x, n) {
    let ch = false;
    for (const k of ["inc", "exp", "tr", "tm", "fm", "fxd"]) if (!Array.isArray(x[k])) { x[k] = []; ch = true; }
    if (!Array.isArray(x.pct)) { x.pct = []; ch = true; }
    if (x.pct.length > 9) {
      x.pct[1] += x.pct[9]; x.pct.length = 9;
      x.exp = x.exp.map(e => e.c >= 9 ? { ...e, c: 1 } : e);
      x.tr = x.tr.filter(t => t.f < 9 && t.to < 9); ch = true;
    }
    if (x.pct.length > 8) {
      const r = c => c === 3 ? 0 : c > 3 ? c - 1 : c;
      x.pct[0] += x.pct[3]; x.pct.splice(3, 1);
      x.exp = x.exp.map(e => ({ ...e, c: r(e.c) }));
      x.tr = x.tr.map(t => ({ ...t, f: r(t.f), to: r(t.to) })).filter(t => t.f !== t.to);
      x.inc = x.inc.map(e => e.c == null ? e : { ...e, c: r(e.c) }); ch = true;
    }
    if (n && x.pct.length < n) { while (x.pct.length < n) x.pct.push(0); ch = true; }
    return ch;
  }

  /* Reparte un ingreso "en general" según los porcentajes con los que entró. */
  function split(e, monthPct, n) {
    const p = Array.isArray(e.p) && e.p.length ? e.p : monthPct;
    const W = sum(p, x => +x || 0);
    return Array.from({ length: n }, (_, i) => W > 0 ? e.a * (+p[i] || 0) / W : 0);
  }

  /* Números de un mes: asignado (A), gastado y lo que queda (L) por categoría. */
  function monthCalc(m, carryIn, n) {
    const base = Array(n).fill(0), dr = Array(n).fill(0), net = Array(n).fill(0), spent = Array(n).fill(0);
    let inc = 0;
    for (const e of m.inc) {
      inc += e.a;
      if (e.c == null) split(e, m.pct, n).forEach((v, i) => base[i] += v);
      else if (e.c >= 0 && e.c < n) dr[e.c] += e.a;
    }
    for (const t of m.tr) { if (t.to < n) net[t.to] += t.a; if (t.f < n) net[t.f] -= t.a; }
    for (const t of m.tm) if (t.f < n) net[t.f] -= t.a;
    for (const t of m.fm) if (t.to < n) net[t.to] += t.a;
    for (const e of m.exp) if (e.c >= 0 && e.c < n) spent[e.c] += e.a;
    const A = base.map((b, i) => b + dr[i] + net[i] + (carryIn[i] || 0));
    const L = A.map((a, i) => a - spent[i]);
    return { base, dr, net, spent, carry: carryIn.slice(), A, L, inc, ts: sum(spent, x => x), tl: sum(L, x => x) };
  }

  /* Recalcula TODOS los meses en orden, pasando el sobrante de un mes al siguiente.
     opts: { n, goals }  cfg: { ro, rs, rsc, ini } */
  function chain(M, cfg, opts, extraYm) {
    const { n, goals } = opts, ro = cfg.ro || {}, rsc = cfg.rsc || {}, ini = cfg.ini || {};
    const keys = [...new Set([...Object.keys(M), ...(extraYm ? [extraYm] : [])])].sort();
    const R = {}; let prev = null;
    for (const k of keys) {
      const carry = Array.from({ length: n }, (_, i) => {
        if (goals.includes(i) || ro[i] === false) return 0;
        if (!prev) return Math.max(0, +ini[i] || 0);
        const start = rsc[i] || cfg.rs || "0000-00";
        return prev >= start ? Math.max(0, R[prev].L[i]) : 0;
      });
      R[k] = monthCalc(M[k] || empty(), carry, n);
      prev = k;
    }
    return R;
  }

  /* Avance de una meta: lo ahorrado antes + lo que sobró en esa categoría cada mes. */
  function goalProgress(R, cfg, i, coins) {
    const g = (cfg.g || {})[i] || {}, gs = (cfg.gs || {})[i] || "0000-00";
    let p = +g.b || 0;
    for (const k of Object.keys(R)) if (k >= gs) p += R[k].L[i];
    if (cfg.mg === i) p += coins || 0;
    return p;
  }

  /* Estimación: cuántos meses faltan al ritmo de los últimos meses completos. */
  function goalEstimate(R, cfg, i, coins, nowYm) {
    const g = (cfg.g || {})[i] || {}, gs = (cfg.gs || {})[i] || "0000-00";
    const p = goalProgress(R, cfg, i, coins), left = (+g.t || 0) - p;
    if (!(g.t > 0)) return { state: "nogoal", p };
    if (left <= 0) return { state: "done", p };
    const done = Object.keys(R).filter(k => k >= gs && k < nowYm).sort().slice(-3);
    const src = done.length ? done : (R[nowYm] ? [nowYm] : []);
    const rate = src.length ? sum(src, k => R[k].L[i]) / src.length : 0;
    if (!(rate > 0.005)) return { state: "norate", p, left };
    const months = Math.ceil(left / rate);
    return { state: "ok", p, left, rate, months, when: ymShift(nowYm, months) };
  }

  /* Estadísticas de ingresos (propinas) del mes y de todo el historial. */
  function incomeStats(M, ym, now) {
    const m = M[ym] || empty(), byDay = {};
    for (const e of m.inc) { const d = new Date(e.d).getDate(); byDay[d] = (byDay[d] || 0) + e.a; }
    const total = sum(m.inc, e => e.a), days = Object.keys(byDay).length, nowYm = ymOf(now);
    const isNow = ym === nowYm, dim = daysIn(ym);
    const elapsed = isNow ? new Date(now).getDate() : dim;
    const perWorked = days ? total / days : 0, perDay = elapsed ? total / elapsed : 0;
    const projection = isNow && total > 0 ? perDay * dim : null;
    const prev = Object.keys(M).filter(k => k < ym).sort().reverse()
      .map(k => sum(M[k].inc, e => e.a)).filter(v => v > 0).slice(0, 6);
    const monthlyAvg = prev.length ? sum(prev, x => x) / prev.length : null;
    const wd = Array.from({ length: 7 }, () => ({ t: 0, days: new Set() }));
    for (const k of Object.keys(M)) for (const e of M[k].inc) {
      const x = new Date(e.d), w = wd[x.getDay()];
      w.t += e.a; w.days.add(x.toDateString());
    }
    let best = null;
    wd.forEach((w, i) => { if (w.days.size >= 2) { const avg = w.t / w.days.size; if (!best || avg > best.avg) best = { day: i, avg }; } });
    return { total, days, perWorked, perDay, projection, monthlyAvg, months: prev.length, best };
  }

  /* Gastos fijos que tocan registrar y aún no se registraron. */
  function fixedDue(items, M, now) {
    const out = [], nowYm = ymOf(now), today = new Date(now).getDate();
    for (const it of items || []) {
      if (!it || it.off || !(it.a > 0)) continue;
      for (let k = it.from; k <= nowYm; k = ymShift(k, 1)) {
        const day = Math.min(Math.max(1, it.day | 0), daysIn(k));
        if (k === nowYm && today < day) break;
        if (M[k] && (M[k].fxd || []).includes(it.id)) continue;
        out.push({ ym: k, id: it.id, c: it.c, a: it.a, n: it.n || "", day });
      }
    }
    return out;
  }

  /* Serie de los últimos meses para el gráfico "Mes a mes". */
  function series(R, M, ym, count) {
    const out = [];
    for (let i = count - 1; i >= 0; i--) {
      const k = ymShift(ym, -i), r = R[k], has = !!M[k];
      out.push({ ym: k, inc: has && r ? r.inc : 0, spent: has && r ? r.ts : 0 });
    }
    return out;
  }

  /* Prepara datos de versiones anteriores: congela los porcentajes de ingresos
     antiguos y calcula desde cuándo se arrastran sobrantes y cuentan las metas. */
  function migrateCfg(cfg, M, nowYm, goals) {
    if (cfg.m3) return false;
    if (cfg.g && cfg.g[8] !== undefined) {
      const mp = o => { const n = {}; if (o) { if (o[7] != null) n[6] = o[7]; if (o[8] != null) n[7] = o[8]; } return n; };
      cfg.g = { 6: cfg.g[7] || { t: 0, b: 0 }, 7: cfg.g[8] || { t: 0, b: 0 } };
      cfg.v = Object.fromEntries(Object.entries(cfg.v || {}).map(([k, x]) => [k, mp(x)]));
      cfg.d = mp(cfg.d);
    }
    cfg.g = cfg.g || {};
    for (const i of goals) cfg.g[i] = cfg.g[i] || { t: 0, b: 0 };
    cfg.ini = cfg.ini || { 6: Math.max(0, +((cfg.g[6] || {}).b) || 0) };
    cfg.rsc = cfg.rsc || { 6: "0000-00" };
    if (!cfg.rs) {
      const ks = Object.keys(cfg.co || {}).filter(k => Object.keys(cfg.co[k] || {}).some(c => c !== "6")).sort();
      cfg.rs = ks[0] || (Object.keys(M).length ? nowYm : "0000-00");
    }
    if (!cfg.gs) {
      const v5 = Object.keys(cfg.v || {}).filter(k => (cfg.v[k] || {})[5] !== undefined).sort();
      cfg.gs = { 7: "0000-00", 5: v5[0] || (Object.keys(M).length ? nowYm : "0000-00") };
    }
    for (const k of Object.keys(M)) {
      const m = M[k];
      m.inc = m.inc.map(e => e.c == null && !Array.isArray(e.p) ? { ...e, p: m.pct.slice() } : e);
    }
    delete cfg.v; delete cfg.co; delete cfg.m2; delete cfg.fx;
    cfg.m3 = 1;
    return true;
  }

  return { sum, r2, pad, ymOf, ymShift, daysIn, empty, migrateMonth, migrateCfg, split, monthCalc, chain, goalProgress, goalEstimate, incomeStats, fixedDue, series };
})();
if (typeof module !== "undefined") module.exports = Calc;
