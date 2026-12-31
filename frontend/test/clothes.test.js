import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clothesGroup, clothesLayout, PALETTE, SHIRT } from '../src/clothes.js';

/* One section, sizes in mm, shaped like backend geometry(). */
const cell = (width, { rod = true, shelves = [450, 900], drawers = [], depth = 580 } = {}) => ({
  sectionWidth: width, innerHeight: 2364, innerDepth: depth, shelfBoard: 18,
  sections: [{ rodAt: rod ? 2304 : null, shelvesAt: shelves, drawersAt: drawers }],
});
const one = (width, o) => clothesLayout(cell(width, o))[0];

test('shirt count follows the width', () => {
  assert.deepEqual([250, 400, 800, 1200, 3000].map((w) => one(w).shirts.length), [3, 5, 10, 15, 37]);
});

test('shirts are 80 apart, centred, inside the cell', () => {
  assert.deepEqual(one(800).shirts.map((s) => s.x), [-360, -280, -200, -120, -40, 40, 120, 200, 280, 360]);
  for (const w of [250, 3000]) for (const s of one(w).shirts) assert.ok(Math.abs(s.x) <= w / 2 - 17.5, `${w}: ${s.x}`);
});

test('towel stacks follow the width', () => {
  const floor = (w) => one(w).stacks.filter((s) => s.y === 0);
  assert.equal(floor(250).length, 1); assert.equal(floor(250)[0].w, 220);
  assert.deepEqual([800, 1200, 3000].map((w) => floor(w).length), [2, 3, 8]);
  for (const w of [250, 800, 3000]) for (const s of floor(w)) assert.ok(Math.abs(s.x) + s.w / 2 <= w / 2, `${w}: ${s.x}`);
});

test('towels per stack follow the free height', () => {
  const byY = (y) => one(800).stacks.filter((s) => s.y === y);
  assert.deepEqual(byY(0).map((s) => s.count), [4, 4]);
  assert.deepEqual(byY(468).map((s) => s.count), [4, 4]);
  assert.equal(byY(918).length, 0);
});

test('no towels on drawers or under clothes', () => {
  assert.equal(one(800, { drawers: [0, 200], shelves: [400] }).stacks.length, 0);
});

test('no rod, no shirts', () => {
  const c = one(800, { rod: false });
  assert.equal(c.shirts.length, 0);
  assert.deepEqual(c.stacks.filter((s) => s.y === 918).map((s) => s.count), [4, 4]);
});

test('real size even when shallow', () => {
  const c = one(800, { depth: 300 });
  assert.equal(SHIRT.width, 450);
  assert.ok(c.stacks.length > 0);
  for (const s of c.stacks) assert.equal(s.d, 260);
});

test('colours cycle through the palette', () => {
  assert.equal(one(800).shirts[7].color, PALETTE[1]);
  for (const s of one(800).stacks) assert.equal(s.colors.length, s.count);
});

test('budget on the largest wardrobe', () => {
  const G = { ...cell(576), sections: Array.from({ length: 10 }, () => cell(576).sections[0]) };
  const g = clothesGroup(G, G.sections.map((_, i) => ({ x: i * 0.6, y0: -1.2, z: 0 })));
  assert.equal(g.userData.shirts, 70);
  assert.equal(g.userData.towels, 80);
  assert.ok(g.userData.triangles <= 10000, String(g.userData.triangles));
});
