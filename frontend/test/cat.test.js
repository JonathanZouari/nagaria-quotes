import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { CAT, catGroup, catSpots, pickSpot } from '../src/cat.js';

/* Sizes in mm, shaped like backend geometry(). */
const G = (sections, o = {}) => ({ sectionWidth: 762, innerHeight: 2364, innerDepth: 600, shelfBoard: 18, sections, ...o });
const rod = { rodAt: 2304, shelvesAt: [400], drawersAt: [0, 200] }, shelves = { rodAt: null, shelvesAt: [391, 782, 1173, 1564, 1955], drawersAt: [] };
const ids = (g, clothes) => catSpots(g, clothes).map((s) => s.id);

test('without clothes every shelf with room is free', () => {
  assert.deepEqual(ids(G([rod, shelves]), false), ['0:0', '1:0', '1:1', '1:2', '1:3', '1:4', '1:5']);
});
test('with clothes only the space under the shirts is free', () => {
  assert.deepEqual(ids(G([rod, shelves]), true), ['0:0']);
  assert.deepEqual(ids(G([shelves]), true), []);
});
test('no room under shirts that hang low', () => {
  const low = { rodAt: 2304, shelvesAt: [1364], drawersAt: [0, 200] }; // 142 mm are left
  assert.deepEqual(ids(G([low]), true), []);
  assert.deepEqual(ids(G([low]), false), ['0:0']);
});
test('never in a cell that is too low, narrow or shallow', () => {
  assert.deepEqual(ids(G([{ rodAt: null, shelvesAt: [200, 400], drawersAt: [] }], { innerHeight: 600 }), false), []);
  assert.deepEqual(ids(G([shelves], { sectionWidth: 400 }), false), []);
  assert.deepEqual(ids(G([shelves], { innerDepth: 300 }), false), []);
});
test('another shelf each time, if there is one', () => {
  const spots = catSpots(G([shelves]), false);
  for (const r of [0, 0.3, 0.6, 0.999]) assert.notEqual(pickSpot(spots, '0:2', () => r).id, '0:2');
  assert.equal(pickSpot(spots.slice(0, 1), '0:0', () => 0.5).id, '0:0');
  assert.equal(pickSpot([], '0:0'), null);
});
const box = (cat) => new Box3().setFromObject(cat.group, true), height = (cat) => { const b = box(cat); return b.max.y - b.min.y; };
test('the drawn cat stays in the room it asks for, all the way', () => {
  const cat = catGroup();
  for (let t = 0; t < CAT.awake; t += 0.1) {
    cat.pose(t, false); const { min, max } = box(cat), at = `at ${t.toFixed(1)}: ${JSON.stringify([min, max])}`;
    assert.ok(Math.max(max.x, -min.x) <= CAT.width / 2000, `width ${at}`);
    assert.ok(max.y <= CAT.room / 1000 && min.y >= -0.001, `height ${at}`);
    assert.ok(max.z - min.z <= CAT.depth / 1000 && max.z <= CAT.depth / 2000 + 0.02, `depth ${at}`);
  }
});
test('it stands on four legs, then stretches, then curls up again', () => {
  const cat = catGroup(), feet = () => cat.legs.filter((l) => l.visible).length;
  assert.equal(cat.pose(0, false), false); const curled = box(cat), low = height(cat); assert.equal(feet(), 0);
  assert.equal(cat.pose(1.4, false), true); const standing = box(cat); assert.equal(feet(), 4); assert.ok(height(cat) > low + 0.04);
  cat.pose(2.6, false); const long = box(cat); assert.equal(feet(), 4); assert.ok(long.min.x < standing.min.x - 0.01, 'the front feet reach forward');
  assert.equal(cat.pose(CAT.awake, false), false); assert.equal(feet(), 0); assert.deepEqual(box(cat), curled);
});
test('budget: cheap to draw without a graphics card', () => {
  let n = 0; catGroup().group.traverse((o) => { if (o.isMesh) n += o.geometry.index.count / 3; });
  assert.ok(n <= 14000, String(n));
});
test('without motion only the eye opens', () => {
  const cat = catGroup(), curled = box(cat);
  assert.equal(cat.pose(1.4, true), true); assert.equal(cat.legs.some((l) => l.visible), false); assert.deepEqual(box(cat).max.y, curled.max.y);
});
