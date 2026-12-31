import assert from 'node:assert/strict';
import test from 'node:test';
import { anyOpen, closed, doorsOf, fit, isOpen, openAll, openParts, target, toggle } from '../src/touch.js';

/* Three cells of 80 cm behind six hinged doors or two sliding ones, as the server describes them. */
const shape = ({ n = 3, doorCount = n * 2, slidingDepth = 0, drawers = [2, 0, 2] } = {}) => ({ width: 2360, board: 18, sectionWidth: (2360 - 18 * (n + 1)) / n, doorCount, slidingDepth,
  sections: Array.from({ length: n }, (_, i) => ({ drawersAt: Array.from({ length: drawers[i] ?? 0 }, (_, k) => k * 200) })) });
const G = shape(), S = shape({ doorCount: 2, slidingDepth: 100 });
const parts = (T) => openParts(T).join(' ');

test('one door opens alone and closes alone', () => {
  const a = toggle(closed(G), 'd3', G); assert.equal(parts(a.state), 'd3'); assert.equal(a.opened, true); assert.equal(a.first, '');
  const b = toggle(a.state, 'd3', G); assert.equal(parts(b.state), ''); assert.equal(b.opened, false);
});
test('several parts stay open together', () => {
  assert.equal(parts(toggle(toggle(openAll(G), 'w0-1', G).state, 'w2-0', G).state), 'd0 d1 d2 d3 d4 d5 w0-1 w2-0');
});
test('a drawer behind closed doors opens them first, and only them', () => {
  const r = toggle(closed(G), 'w2-0', G); assert.equal(parts(r.state), 'd4 d5 w2-0'); assert.equal(r.first, 'doors');
});
test('closing a door closes the drawers behind it, and no others', () => {
  const T = toggle(toggle(openAll(G), 'w0-1', G).state, 'w2-0', G).state, r = toggle(T, 'd1', G);
  assert.equal(parts(r.state), 'd0 d2 d3 d4 d5 w2-0'); assert.equal(r.first, 'drawers');
});
test('a cell may have one door', () => {
  const one = shape({ doorCount: 3 }); assert.deepEqual(doorsOf(one, 2), [2]); assert.equal(parts(toggle(closed(one), 'w2-1', one).state), 'd2 w2-1');
});
test('of two sliding doors one always covers', () => {
  const a = toggle(closed(S), 'd0', S).state; assert.equal(parts(a), 'd0');
  assert.equal(parts(toggle(a, 'd1', S).state), 'd1');
});
test('two sliding doors never stop at the same place on the same rail', () => {
  for (const n of [2, 3, 4, 5]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const wide = shape({ doorCount: n, slidingDepth: 100 }), T = toggle(toggle(closed(wide), 'd' + i, wide).state, 'd' + j, wide).state;
    const at = T.doors.map((o, k) => `${k % 2}:${o ? target(k, n) : k}`);
    assert.equal(new Set(at).size, n, `${n} doors, ${i} then ${j}: ${at}`);
  }
});
test('sliding doors that were hidden come back when one is used', () => {
  assert.equal(openAll(S).away, true); const r = toggle(openAll(S), 'd1', S); assert.equal(r.state.away, false); assert.equal(parts(r.state), 'd1');
});
test('a drawer behind a sliding door opens that door; one that no single door frees hides them all', () => {
  assert.equal(parts(toggle(closed(S), 'w0-0', S).state), 'd0 w0-0'); assert.equal(parts(toggle(closed(S), 'w2-0', S).state), 'd1 w2-0');
  const mid = shape({ doorCount: 2, slidingDepth: 100, drawers: [0, 1, 0] }), r = toggle(closed(mid), 'w1-0', mid); assert.equal(r.state.away, true); assert.equal(isOpen(r.state, 'w1-0'), true);
});
test('moving a sliding door over an open drawer closes the drawer', () => {
  const T = toggle(closed(S), 'w0-0', S).state, r = toggle(T, 'd1', S); assert.equal(parts(r.state), 'd1'); assert.equal(r.first, 'drawers');
});
test('anything open counts, also hidden sliding doors', () => {
  assert.equal(anyOpen(closed(G)), false); assert.equal(anyOpen(toggle(closed(G), 'd0', G).state), true); assert.equal(anyOpen(openAll(S)), true);
});
test('after a change, what still exists stays as it was', () => {
  const T = toggle(toggle(closed(G), 'w0-1', G).state, 'd5', G).state;
  assert.equal(parts(fit(T, G, shape({ drawers: [2, 1, 2] }))), 'd0 d1 d5 w0-1');
  assert.equal(parts(fit(T, G, shape({ drawers: [1, 0, 2] }))), 'd0 d1 d5');
  assert.equal(parts(fit(T, G, shape({ n: 2, drawers: [2, 0] }))), 'd0 d1 w0-1');
  assert.equal(parts(fit(T, G, shape({ doorCount: 3 }))), 'd0 d2 w0-1');
  assert.equal(parts(fit(openAll(G), G, shape({ n: 4 }))), 'd0 d1 d2 d3 d4 d5 d6 d7');
  assert.equal(parts(fit(T, G, shape({ n: 4 }))), 'd0 d1 d5 w0-1');
});
test('another kind of doors: all open stays all open, anything else starts closed', () => {
  assert.equal(fit(openAll(G), G, S).away, true); assert.equal(anyOpen(fit(toggle(closed(G), 'd0', G).state, G, S)), false);
  assert.equal(parts(fit(openAll(S), S, G)), 'd0 d1 d2 d3 d4 d5');
});
