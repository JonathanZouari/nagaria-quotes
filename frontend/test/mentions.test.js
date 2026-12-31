import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cues, pace, partName, settled } from '../src/mentions.ts';

const W = { width: 2400, height: 2400, depth: 600, sections: [{ rod: true, shelves: 1, drawers: 2 }, { rod: false, shelves: 5, drawers: 0 }, { rod: true, shelves: 1, drawers: 0 }] };
const show = (text, near = null, w = W) => cues(text, w, near).map((c) => [...c.parts.map((p) => `${p.kind}:${p.cell ?? '*'}`), ...c.sizes].join(' ') || 'whole');

for (const [text, want, near] of [
  ['במגירות שבתא הימני יש מקום ללבנים', ['drawers:0']],
  ['המדפים בתא 2 קרובים', ['shelves:1']], ['המדפים בתא האמצעי', ['shelves:1']], ['המדף בתא השלישי', ['shelves:2']], ['המדף בתא הראשון משמאל', ['shelves:2']],
  ['בתא השני מימין יש מדפים', ['shelves:1']],
  ['מגירות למטה בתא הימני, ומוט תלייה בצד שמאל', ['drawers:0 rod:2']],
  ['מגירות בתא הימני ומדפים בתא השמאלי', ['drawers:0 shelves:2']],
  ['בתא הימני מגירות ובתא השמאלי מדף', ['drawers:0 shelves:2']],
  ['בתא הימני שמתי מגירות ומדף', ['drawers:0 shelves:0']], ['מגירות ומדף בתא הימני', ['drawers:0 shelves:0']],
  ['המגירות נוחות', ['drawers:0']], // only one cell has them
  ['המדפים נוחים', ['shelves:*']], ['המדפים נוחים', ['shelves:2'], 2],
  ['בתא 1 יש מדף. גם המוט שם גבוה', ['shelves:0', 'rod:0']], // the conversation stays in the same cell
  ['להוסיף מגירות בתא 2?', ['cell:1']], ['מה תשימו בתא השמאלי?', ['cell:2']],
  ['רשמתי רוחב 240 סנטימטר. מה הגובה?', ['width', 'height']], ['כל מדף ברוחב 78 סנטימטר בתא 2', ['shelves:1']],
  ['באיזה גוון תרצו את הארון?', ['whole']], ['הדלתות ייפתחו בנוחות', ['whole']], ['שלום, ספרו לי על הקיר', []], ['מה יש בתא 9?', []], ['תאמרו לי', []], ['בצד השני יש מקום', []]]) test(text, () => assert.deepEqual(show(text, near), want));

test('a part nobody has is not pointed at', () => assert.deepEqual(show('רוצים מגירות?', null, { ...W, sections: [{ rod: true, shelves: 0, drawers: 0 }] }), []));
test('a size with a decimal point stays one sentence', () => assert.deepEqual(show('רוחב 271.5 סנטימטר', null, { ...W, width: 2715 }), ['width']));
test('the words can be found in the text', () => {
  const text = 'נוסיף. והמגירות בתא הימני', [c] = cues(text, W); assert.equal(text.slice(c.words[0].from, c.words[0].to), 'והמגירות'); assert.equal(c.at, text.indexOf('והמגירות'));
});
test('half a sentence is not acted on', () => {
  const ready = (text) => settled(text, cues(text, W)[0]);
  assert.equal(ready('המדפים'), false); assert.equal(ready('המדפים בתא'), false); assert.equal(ready('המדפים בתא 2.'), true); assert.equal(ready('המדפים בתא 2 מתאימים לבגדים'), true);
});
test('names', () => { assert.equal(partName({ kind: 'drawers', cell: 0 }), 'המגירות, תא 1'); assert.equal(partName({ kind: 'cell', cell: 2 }), 'תא 3'); });
test('the pace is learnt, within reason', () => {
  const p = pace(), first = p.letters(1000); p.learn(100, 10_000); assert.ok(p.letters(1000) < first); const was = p.letters(1000);
  p.learn(5, 100); assert.equal(p.letters(1000), was); for (let i = 0; i < 20; i++) p.learn(1000, 1000); assert.ok(p.letters(1000) <= 22);
});
