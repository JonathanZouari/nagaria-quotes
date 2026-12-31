import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, catSpots, pickSpot } from '../src/cat.js';
import { clothesGroup } from '../src/clothes.js';

/* Sizes in mm, shaped like backend geometry(). */
const geo = (...sections) => ({ sectionWidth: 800, innerHeight: 2364, innerDepth: 580, shelfBoard: 18, sections });
const s = (o = {}) => ({ rodAt: null, shelvesAt: [], drawersAt: [], ...o });

test('every shelf with room offers a place per towel slot', () => {
  assert.deepEqual(catSpots(geo(s({ shelvesAt: [450] }))).map((p) => [p.sec, p.shelf, p.y]), [[0, 0, 0], [0, 0, 0], [0, 1, 468], [0, 1, 468]]);
});

test('no place where the cat does not fit', () => {
  assert.equal(catSpots(geo(s({ shelvesAt: [2250], drawersAt: [0] }), s({ shelvesAt: [2250], rodAt: 700 }))).length, 0); // drawers below, too low above, shirts reach the floor
  assert.equal(catSpots({ ...geo(s()), sectionWidth: CAT.w }).length, 0);
  assert.equal(catSpots({ ...geo(s()), innerDepth: CAT.d }).length, 0);
});

test('stays while there is room, moves when there is not, roof when there is none', () => {
  const G = geo(s({ shelvesAt: [450, 900] }), s()), first = pickSpot(catSpots(G), null, () => 0.99);
  assert.deepEqual(pickSpot(catSpots(G), first, () => 0), first);
  assert.equal(pickSpot(catSpots(geo(s())), first, () => 0).sec, 0);
  assert.equal(pickSpot([], first, () => 0), null);
});

test('the cat takes the place of one towel stack', () => {
  const G = geo(s({ shelvesAt: [450] })), cells = [{ x: 0, y0: 0, z: 0 }];
  assert.equal(clothesGroup(G, cells, catSpots(G)[0]).userData.towels, clothesGroup(G, cells).userData.towels - 4);
});
