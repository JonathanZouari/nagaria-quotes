import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { clampHeight, figure, reach, tooHigh } from '../src/figure.js';

test('height stays between 140 and 210 cm', () => {
  assert.deepEqual([NaN, 0, 139, 170.4, 500].map(clampHeight), [170, 140, 140, 170, 210]);
});

test('a shelf or rod the hand does not pass by 5 cm is too high', () => {
  const H = 2.4, at = (k, top) => ({ k, s: [1, 0.018, 0.5], p: [0, top - H / 2 - (k === 'shelf' ? 0.009 : 0), 0] });
  const parts = [at('shelf', 1.98), at('shelf', 2.0), at('rod', 1.98), at('rod', 2.0), at('door', 2.3)];
  assert.deepEqual(tooHigh(parts, H, 1.7), [parts[1], parts[3]]); // reach 2.04
});

test('the figure is as tall as asked, and the raised hand reaches the reach', () => {
  const who = figure(), top = () => { who.updateMatrixWorld(true); return new Box3().setFromObject(who, true).max.y; };
  who.scale.setScalar(1.7);
  assert.ok(Math.abs(top() - 1.7) < 0.01, String(top()));
  who.userData.pose(1);
  assert.ok(Math.abs(top() - reach(1.7)) < 0.02, String(top()));
});
