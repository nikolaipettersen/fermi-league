// Run from the repo root with: node --test   (or: node tests/parse.test.js)
// No install or build step: uses Node's built-in test runner (Node 18+).
const test = require('node:test');
const assert = require('node:assert/strict');
const { avg3, parseFermiText } = require('../parse.js');
const { pastes } = require('./pastes.js');

function scores(r) { return r && [r.q1, r.q2, r.q3]; }

for (const p of pastes) {
  test(p.name, () => {
    assert.deepEqual(scores(parseFermiText(p.text)), p.expect);
  });
}

test('avg3 is the geometric mean', () => {
  assert.equal(avg3(2, 4, 8), 4);
  assert.ok(Math.abs(avg3(1.2, 3.5, 40) - 5.52) < 0.005);
});

test('avg3 caps each factor at 1000x like fermi.gg', () => {
  assert.equal(avg3(1000, 1000, 1000), 1000);
  assert.equal(avg3(5000, 1, 1), 10);
  assert.ok(Math.abs(avg3(5000, 2.5, 1.01) - 13.6) < 0.05);
});

test('fallback drops a geometric-mean summary that leads the paste', () => {
  // Arithmetic mean of these is 14.9, so the old parser missed the summary
  // and returned [5.52, 40, 1.2].
  assert.deepEqual(scores(parseFermiText('Fermi 5.52\u00d7 | 40\u00d7 1.2\u00d7 3.5\u00d7')), [40, 1.2, 3.5]);
});

test('fallback drops a summary in the middle', () => {
  assert.deepEqual(scores(parseFermiText('2.00x 2.52x 8.00x 1.00x')), [2, 8, 1]);
});

test('fallback with exactly three numbers keeps them in order', () => {
  assert.deepEqual(scores(parseFermiText('scores: 1.45x, 2.18x, 3.02x')), [1.45, 2.18, 3.02]);
});

test('text with no scores returns null', () => {
  assert.equal(parseFermiText('hello'), null);
  assert.equal(parseFermiText('1.5x 2x'), null);
});
