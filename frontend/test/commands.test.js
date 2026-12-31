import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMMANDS, match, plannerAction } from '../src/commands.js';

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
