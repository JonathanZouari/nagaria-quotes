import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reachCheck, reachWords } from '../src/reach.js';

/* The app's starting wardrobe at a given height in cm, as backend geometry() returns it. */
const wardrobe = (cm = 240, shelfBoard = 18) => {
  const inner = cm * 10 - 20 - 36, rod = inner - 60;
  return { board: 18, shelfBoard, sections: [
    { rodAt: rod, shelvesAt: [400], drawersAt: [0, 200] },
    { rodAt: null, shelvesAt: [1, 2, 3, 4, 5].map((i) => inner / 6 * i), drawersAt: [] },
    { rodAt: rod, shelvesAt: [inner - 1000], drawersAt: [] }] };
};
const count = (cm, ...people) => { const r = reachCheck(wardrobe(cm), people.map((p) => p * 10)); return [r.shelves.length, r.rods.length]; };

test('the table of heights in the PRD', () => {
  const people = [140, 160, 169, 170, 180, 191, 192, 210];
  assert.deepEqual(people.map((p) => reachCheck(wardrobe(), [p * 10]).hands[0]), [1680, 1920, 2028, 2040, 2160, 2292, 2304, 2520]);
  assert.deepEqual(people.map((p) => count(240, p)), [[1, 2], [1, 2], [1, 2], [0, 2], [0, 2], [0, 2], [0, 0], [0, 0]]);
});

test('the shortest person who reaches, by wardrobe height', () => {
  for (const [cm, shelf, rod] of [[200, 143, 159], [225, 160, 180], [240, 170, 192], [260, 184, 209], [300, 212, 242]]) {
    const top = (p) => reachCheck(wardrobe(cm), [p * 10]).shelves.some((s) => s.cell === 1 && s.n === 5);
    assert.deepEqual([top(shelf - 1), top(shelf)], [true, false], `shelf at ${cm}`);
    assert.deepEqual([count(cm, rod - 1)[1], count(cm, rod)[1]], [2, 0], `rod at ${cm}`);
  }
});

test('says which shelf, and how high its top is', () => {
  const [s] = reachCheck(wardrobe(), [1600]).shelves;
  assert.deepEqual([s.cell, s.n, Math.round(s.y)], [1, 5, 1989]);
});

test('the shorter of two people decides, in any order', () => {
  assert.deepEqual(count(240, 158, 192), [1, 2]);
  assert.deepEqual(count(240, 192, 158), [1, 2]);
  assert.deepEqual(count(240, 192, 200), [0, 0]);
});

test('a thicker shelf is higher', () => {
  assert.equal(reachCheck(wardrobe(240, 18), [1700]).shelves.length, 0);
  assert.equal(reachCheck(wardrobe(240, 36), [1700]).shelves.length, 1);
});

test('what is shown and what is read out', () => {
  const one = reachWords(wardrobe(), [1600]);
  assert.equal(one.seen, 'הערכה: היד מגיעה עד כ־192 ס״מ. גבוהים מדי: מדף אחד ושני מוטות. המדף העליון מתאים לדברים שמשתמשים בהם לעיתים רחוקות. בארון נמוך יותר גם המוט יורד.');
  assert.match(one.said, /^הערכה: היד מגיעה עד כ־192 ס״מ\. גבוה מדי: תא 1: המוט, תא 2: מדף 5 מלמטה, תא 3: המוט\./);
  assert.match(reachWords(wardrobe(), [1580, 1820]).seen, /^הערכה: היד מגיעה עד כ־190 ס״מ \(158\) ועד כ־218 ס״מ \(182\)\./);
  assert.match(reachWords(wardrobe(), [1600, 1600]).seen, /^הערכה: היד מגיעה עד כ־192 ס״מ\./);
  assert.match(reachWords(wardrobe(), [1750]).seen, /גבוהים מדי: שני מוטות\. בארון/);
  assert.match(reachWords(wardrobe(300), [1400]).seen, /המדפים המסומנים מתאימים/);
  assert.match(reachWords(wardrobe(), [1920]).seen, /כל המדפים והמוטות בהישג יד, לפי ההערכה\.$/);
});

test('nothing to check', () => {
  const G = { board: 18, shelfBoard: 18, sections: [{ rodAt: null, shelvesAt: [], drawersAt: [0] }] };
  assert.deepEqual(reachCheck(G, [1400]), { hands: [1680], shelves: [], rods: [] });
  assert.match(reachWords(G, [1400]).seen, /אין בארון מדפים או מוטות לבדיקה\.$/);
});
