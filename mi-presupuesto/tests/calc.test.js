// Ejecuta con: npm test   (o: node --test tests/)
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/calc.js");

const N = 8, GOALS = [5, 7], opts = { n: N, goals: GOALS };
const PCT = [12, 20, 3, 8, 9, 8, 10, 30];
const ts = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
const month = parts => Object.assign(C.empty(PCT), parts);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("reparte un ingreso general según sus porcentajes", () => {
  const r = C.monthCalc(month({ inc: [{ a: 100, d: 1 }] }), Array(N).fill(0), N);
  near(r.A[1], 20); near(r.A[7], 30); near(C.sum(r.A, x => x), 100);
});

test("cambiar los porcentajes no altera ingresos que ya tenían los suyos", () => {
  const m = month({ inc: [{ a: 100, d: 1, p: PCT.slice() }] });
  m.pct = [0, 0, 0, 0, 0, 0, 0, 100];
  const r = C.monthCalc(m, Array(N).fill(0), N);
  near(r.A[1], 20); near(r.A[7], 30);
});

test("ingreso a una categoría, gasto y traspasos", () => {
  const m = month({
    inc: [{ a: 50, c: 1, d: 1 }],
    exp: [{ c: 1, a: 10, d: 2 }],
    tr: [{ f: 1, to: 4, a: 5, d: 3 }],
    tm: [{ f: 1, a: 2, d: 4 }],
    fm: [{ to: 3, a: 7, d: 5 }],
  });
  const r = C.monthCalc(m, Array(N).fill(0), N);
  near(r.L[1], 50 - 10 - 5 - 2); near(r.L[4], 5); near(r.L[3], 7); near(r.ts, 10);
});

test("el sobrante pasa al mes siguiente, salvo en metas o si está desactivado", () => {
  const M = {
    "2026-10": month({ inc: [{ a: 100, c: 1, d: ts(2026, 10, 1) }, { a: 40, c: 7, d: ts(2026, 10, 1) }, { a: 30, c: 3, d: ts(2026, 10, 1) }], exp: [{ c: 1, a: 60, d: ts(2026, 10, 2) }] }),
    "2026-11": month({ exp: [{ c: 1, a: 10, d: ts(2026, 11, 2) }] }),
  };
  const R = C.chain(M, { ro: { 3: false } }, opts, "2026-12");
  near(R["2026-11"].carry[1], 40); near(R["2026-11"].L[1], 30);
  near(R["2026-12"].carry[1], 30);
  near(R["2026-11"].carry[7], 0);   // Carro es meta: no arrastra
  near(R["2026-11"].carry[3], 0);   // Ropa desactivada
});

test("corregir un mes pasado actualiza todos los siguientes", () => {
  const M = {
    "2026-09": month({ inc: [{ a: 100, c: 1, d: 1 }] }),
    "2026-10": month({}), "2026-11": month({}),
  };
  near(C.chain(M, {}, opts)["2026-11"].L[1], 100);
  M["2026-09"].exp.push({ c: 1, a: 25, d: 2 });
  near(C.chain(M, {}, opts)["2026-11"].L[1], 75);
});

test("no se arrastra un sobrante negativo y respeta la fecha de inicio", () => {
  const M = {
    "2026-10": month({ exp: [{ c: 1, a: 20, d: 1 }] }),
    "2026-11": month({ inc: [{ a: 10, c: 4, d: 1 }] }),
  };
  const R = C.chain(M, { rs: "2026-11" }, opts, "2026-12");
  near(R["2026-11"].carry[1], 0);
  near(R["2026-12"].carry[4], 10);
  const R2 = C.chain(M, { rs: "2026-12" }, opts, "2026-12");
  near(R2["2026-12"].carry[4], 0);
});

test("avance de meta, monedas y estimación", () => {
  const M = {
    "2026-09": month({ inc: [{ a: 100, c: 7, d: 1 }] }),
    "2026-10": month({ inc: [{ a: 100, c: 7, d: 1 }] }),
    "2026-11": month({ inc: [{ a: 100, c: 7, d: 1 }] }),
  };
  const cfg = { g: { 7: { t: 1000, b: 50 } }, gs: { 7: "0000-00" } };
  const R = C.chain(M, cfg, opts, "2026-12");
  near(C.goalProgress(R, cfg, 7, 0), 350);
  near(C.goalProgress(R, { ...cfg, mg: 7 }, 7, 20), 370);
  const e = C.goalEstimate(R, cfg, 7, 0, "2026-12");
  assert.equal(e.state, "ok"); assert.equal(e.months, 7); assert.equal(e.when, "2027-07");
  const cfg5 = { g: { 5: { t: 100, b: 0 } }, gs: { 5: "2026-11" } };
  M["2026-10"].inc.push({ a: 80, c: 5, d: 1 });
  near(C.goalProgress(C.chain(M, cfg5, opts), cfg5, 5, 0), 0);
});

test("estadísticas de ingresos", () => {
  const M = {
    "2026-11": month({ inc: [{ a: 300, d: ts(2026, 11, 7) }, { a: 300, d: ts(2026, 11, 14) }] }),
    "2026-12": month({ inc: [{ a: 50, d: ts(2026, 12, 1) }, { a: 30, d: ts(2026, 12, 1) }, { a: 100, d: ts(2026, 12, 5) }] }),
  };
  const s = C.incomeStats(M, "2026-12", ts(2026, 12, 9));
  near(s.total, 180); assert.equal(s.days, 2); near(s.perWorked, 90);
  near(s.perDay, 20); near(s.projection, 620); near(s.monthlyAvg, 600);
  assert.equal(s.best.day, 6); // sábado
});

test("gastos fijos: registra los que tocan una sola vez", () => {
  const items = [{ id: "a", c: 0, a: 39.9, day: 5, from: "2026-10" }, { id: "b", c: 1, a: 10, day: 20, from: "2026-12" }];
  const M = { "2026-11": month({ fxd: ["a"] }) };
  const due = C.fixedDue(items, M, ts(2026, 12, 9));
  assert.deepEqual(due.map(x => x.ym + x.id), ["2026-10a", "2026-12a"]);
  const due2 = C.fixedDue([{ id: "c", c: 0, a: 5, day: 31, from: "2027-02" }], {}, ts(2027, 2, 28));
  assert.equal(due2[0].day, 28);
});

test("migración: congela porcentajes y fija inicios", () => {
  const M = { "2026-11": month({ inc: [{ a: 100, d: 1 }, { a: 5, c: 1, d: 2 }] }) };
  const cfg = { g: { 6: { t: 0, b: 40 }, 7: { t: 0, b: 0 } }, m2: 1, co: { "2026-11": { 6: 40 }, "2026-12": { 1: 3, 6: 50 } }, v: { "2026-12": { 5: 0, 7: 0 } } };
  assert.ok(C.migrateCfg(cfg, M, "2026-12", GOALS));
  assert.deepEqual(M["2026-11"].inc[0].p, PCT); assert.equal(M["2026-11"].inc[1].p, undefined);
  assert.equal(cfg.rs, "2026-12"); assert.equal(cfg.gs[5], "2026-12"); assert.equal(cfg.ini[6], 40);
  assert.equal(cfg.co, undefined); assert.ok(!C.migrateCfg(cfg, M, "2026-12", GOALS));
});

test("migración de meses antiguos con 9 categorías", () => {
  const x = { inc: [], exp: [{ c: 5, a: 1 }], tr: [], pct: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
  assert.ok(C.migrateMonth(x, N));
  assert.equal(x.pct.length, 8); assert.equal(x.exp[0].c, 4); assert.deepEqual(x.fm, []);
});
