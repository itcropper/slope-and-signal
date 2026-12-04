// node --test tests/ab-calc.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// calc.js is a plain browser script; run it with a CommonJS-style module object.
const src = readFileSync(new URL('../public/tools/ab-test-calculator/calc.js', import.meta.url), 'utf8');
const mod = { exports: {} };
new Function('module', src)(mod);
const C = mod.exports;
const rel = (a, b) => Math.abs(a - b) / b;

test('inverse normal matches known quantiles', () => {
  assert.ok(Math.abs(C.zq(0.975) - 1.959963984540054) < 1e-8);
  assert.ok(Math.abs(C.zq(0.8) - 0.8416212335729143) < 1e-8);
  assert.ok(Math.abs(C.zq(0.995) - 2.5758293035489) < 1e-8);
  assert.ok(Math.abs(C.zq(0.001) + 3.090232306167813) < 1e-8);
});

// Examples from R's own docs for power.prop.test (stats package, strict = FALSE default):
// https://stat.ethz.ch/R-manual/R-devel/library/stats/html/power.prop.test.html
test("matches R's documented power.prop.test examples", () => {
  assert.equal(C.nPerVariant(0.5, 0.5, 0.05, 0.9).toFixed(1), '76.7');                 // n = 76.7
  assert.equal((0.5 * (1 + C.mdeForN(0.5, 50, 0.05, 0.9))).toFixed(4), '0.8026');   // p2 = 0.8026
  assert.equal(Math.round(C.nPerVariant(0.5, 0.002, 0.001, 0.9)), 10451937);         // n = 10451937
});

test('288 random cases match an independent scipy re-implementation of power.prop.test', () => {
  const cases = JSON.parse(readFileSync(new URL('./reference-cases.json', import.meta.url)));
  let worst = 0;
  for (const c of cases) worst = Math.max(worst, rel(C.nPerVariant(c.p1, c.lift, c.alpha, c.power, c.sides), c.n));
  assert.ok(worst < 1e-6, `worst relative error ${worst}`);
});

test('mdeForN inverts nPerVariant', () => {
  for (const [p, n] of [[0.02, 5000], [0.035, 40000], [0.2, 800], [0.005, 100000]]) {
    const m = C.mdeForN(p, n);
    assert.ok(rel(C.nPerVariant(p, m), n) < 1e-6);
  }
});

test('verdict buckets', () => {
  assert.equal(C.verdict(20000, 0.03, 0.10).bucket, 'run');      // ~53k per variant, ~5.3 weeks
  assert.equal(C.verdict(4000, 0.03, 0.10).bucket, 'big_only');  // needs months, but a ~22% lift fits in 6 weeks
  assert.equal(C.verdict(500, 0.02, 0.10).bucket, 'dont');
});

test('bad inputs throw', () => {
  assert.throws(() => C.nPerVariant(0, 0.1));
  assert.throws(() => C.nPerVariant(0.6, 0.8));
  assert.throws(() => C.nPerVariant(0.1, 0));
});
