import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMMANDS, listen, match, plannerAction, stopListening } from '../src/commands.js';

test('every phrasing matches its own command', () => {
  COMMANDS.forEach(([name, phrases], i) => { assert.equal(phrases.length, 10, name); for (const p of phrases) assert.equal(match(`בבקשה ${p}.`), i, p); });
});
test('small words do not matter, a negation cancels', () => {
  assert.equal(match('תפתח לי את הדלתות'), 0);
  assert.equal(match('אל תפתח דלתות'), -1);
  assert.equal(match('שלום'), -1);
});
test('asking for what already is presses nothing', () => {
  assert.equal(plannerAction(0, { doorsShut: false }).press, false);
  assert.equal(plannerAction(1, { doorsShut: false }).press, true);
});

test('listening goes on after silence, and says why it gave up', () => {
  let r, starts = 0; const ends = [];
  globalThis.window = { SpeechRecognition: class { constructor() { r = this; } start() { starts++; } stop() { this.onend(); } } };
  listen(() => {}, (why) => ends.push(why));
  r.onerror({ error: 'no-speech' }); r.onend();
  assert.equal(starts, 2); assert.deepEqual(ends, []);
  r.onerror({ error: 'network' }); r.onend();
  assert.deepEqual(ends, ['network']);
  listen(() => {}, (why) => ends.push(why)); stopListening();
  assert.deepEqual(ends, ['network', '']);
});
