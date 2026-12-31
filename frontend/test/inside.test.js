import assert from 'node:assert/strict';
import test from 'node:test';
import { eyeOf } from '../src/view3d.js';

test('a person of 1.70 m stands a metre in front of the wardrobe', () => {
  const { y, z } = eyeOf({ H: 2.4, D: 0.6 });
  assert.ok(Math.abs(y + 1.2 - 1.6) < 1e-9); // the floor is at minus half the height, and the eyes are 10 cm below the top of the head
  assert.ok(Math.abs(z - 0.3 - 1) < 1e-9);
});
test('the first look is almost level, and goes down to a low wardrobe', () => {
  const at = (H) => eyeOf({ H, D: 0.6 }).pitch;
  for (const H of [2, 2.4, 3]) assert.ok(at(H) < 0 && at(H) > -0.75, String(at(H)));
  assert.ok(at(1) < -0.7);
});
