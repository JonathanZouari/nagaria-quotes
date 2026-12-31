import { expect, test } from '@playwright/test';
import { ask, emit, fake, open, outputs, say, type Fake } from './agent';

test('planning by voice, up to the summary', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  const ended = await open(page), log = page.locator('#talk-log'), width = page.locator('#width');
  await page.click('#talk-go'); await expect(page.locator('#talk-notice')).toContainText('OpenAI');
  await expect(page.locator('#talk-notice')).toBeFocused(); await page.click('#talk-no'); await expect(page.locator('#talk-notice')).toBeHidden();
  await page.click('#talk-go'); await page.click('#talk-ok');
  await expect(page.locator('#talk-time')).toContainText('9:5'); expect((await fake(page)).sent[0].type).toBe('response.create');

  // The customer's words arrive after the answer has begun, and still come first.
  await emit(page, { type: 'response.done', response: { output: [] } }, { type: 'conversation.item.added', item: { id: 'u1', type: 'message', role: 'user' } });
  const heard = await ask(page, 'update_wardrobe', { width_cm: 270 });
  expect(heard.width_cm).toBe('270'); await expect(width).toHaveValue('270');
  await say(page, 'a1', 'רשמתי רוחב 270 סנטימטר. מה הגובה?');
  await emit(page, { type: 'conversation.item.input_audio_transcription.completed', item_id: 'u1', transcript: 'שניים שבעים <b>' });
  await expect(log.locator('p').first()).toContainText('שניים שבעים <b>'); await expect(page.locator('#man-say')).toContainText('רשמתי'); // her words are above the wardrobe, the customer's stay below
  await expect(page.locator('#talk-state')).toHaveText('מדברת');
  if (process.env.SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SHOTS}/voice.png` }); }
  await page.focus('#talk-hush'); await page.keyboard.press('Enter'); await expect(page.locator('#talk-text')).toBeFocused(); expect((await fake(page)).sent.at(-1)!.type).toBe('output_audio_buffer.clear');
  await page.locator('#man-say').getByRole('button', { name: /270/ }).click(); await expect(width).toBeFocused();

  // By hand, by voice, and undone by voice: one wardrobe.
  await page.click('[data-tone="walnut"]'); await expect.poll(async () => JSON.stringify((await fake(page)).sent)).toContain('גוון אגוז');
  expect((await ask(page, 'update_wardrobe', { width_cm: 9000 })).error).toContain('בין 60 ל־600'); await expect(width).toHaveValue('270');
  await say(page, 'a2', 'גובה 240, עומק 60'); await expect(page.locator('#man-say [data-size-of="height"]')).toHaveText('240'); await expect(page.locator('#man-say [data-size-of="depth"]')).toHaveText('60'); await emit(page, { type: 'output_audio_buffer.stopped' });
  expect((await ask(page, 'undo')).tone).toBe('oak'); expect((await ask(page, 'undo')).width_cm).toBe('240'); await expect(width).toHaveValue('240');
  expect((await ask(page, 'undo')).error).toContain('אין שינוי');
  const before = (await fake(page)).sent.length;
  await ask(page, 'wait_for_user'); expect((await fake(page)).sent.length).toBe(before + 1);
  await page.fill('#talk-text', 'גובה 230'); await page.press('#talk-text', 'Enter'); await expect(log).toContainText('גובה 230');

  await ask(page, 'update_details', { address: 'הרצל 1', floor: 2, budget_unknown: true });
  expect((await ask(page, 'open_summary')).missing_details).toEqual(['מועד רצוי']);
  await expect(page.locator('#address')).toHaveValue('הרצל 1'); await expect(page.locator('#talk-end')).toBeVisible();
  await page.fill('#measure', 'ראשון'); await ask(page, 'update_details', { target_date: 'מרץ' });
  await expect(page.locator('#targetDate')).toHaveValue('מרץ'); await expect(page.locator('#measure')).toHaveValue('ראשון');
  if (process.env.SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SHOTS}/voice-summary.png` }); }
  expect(ended).toHaveLength(0);
  await page.click('.side .go'); await expect(page.locator('h1')).toContainText('קיבלנו');
  await expect.poll(() => ended.length).toBe(1); expect(ended[0].transcript.map((s) => s.who)).toEqual(['me', 'agent', 'agent', 'me']); expect((await fake(page)).stopped).toBe(1);
  expect(errors).toEqual([]);
});

test('without a microphone, in writing; and a lost connection', async ({ page }) => {
  const ended = await open(page, { mic: false });
  await page.click('#talk-go'); await page.click('#talk-ok'); await expect(page.locator('#talk-state')).toContainText('אין גישה למיקרופון');
  await page.fill('#talk-text', 'שלום'); await page.click('#talk-send'); await expect(page.locator('#talk-log')).toContainText('שלום');
  for (const [w, h] of [[1024, 800], [360, 780]]) { await page.setViewportSize({ width: w, height: h }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/voice-${w}.png` }); }
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.close());
  await expect(page.locator('#talk-state')).toContainText('השיחה נותקה'); await expect(page.locator('#talk-go')).toBeVisible(); await expect.poll(() => ended.length).toBe(1);
});

test('the last minute is announced, and the call ends on time', async ({ page }) => {
  const ended = await open(page, { seconds: 4 });
  await page.click('#talk-go'); await page.click('#talk-ok');
  await expect.poll(async () => JSON.stringify((await fake(page)).sent)).toContain('נשארה דקה');
  await expect(page.locator('#talk-state')).toContainText('הזמן לשיחה נגמר', { timeout: 8000 }); expect(ended).toHaveLength(1);
  await page.click('#talk-go'); await expect(page.locator('#talk-time')).toBeVisible(); await page.click('a.logo'); await expect(page.locator('#talk')).toHaveCount(0); await expect.poll(() => ended.length).toBe(2);
});

test('two quick undos never bring back the default wardrobe', async ({ page }) => {
  await open(page);
  await page.fill('#width', '300'); await page.press('#width', 'Enter'); await expect(page.locator('#width')).toHaveValue('300');
  await page.reload(); await expect(page.locator('#width')).toHaveValue('300');
  await page.click('[data-tone="walnut"]'); await expect(page.locator('#undo')).toBeEnabled();
  await page.evaluate(() => { const undo = document.getElementById('undo')!; undo.click(); undo.click(); });
  await expect(page.locator('#undo')).toBeDisabled(); await expect(page.locator('[data-tone="oak"]')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(500); await page.reload(); await expect(page.locator('#width')).toHaveValue('300');
});

test('she stays quiet while the customer speaks, and says when an answer failed', async ({ page }) => {
  await open(page); await page.click('#talk-go'); await page.click('#talk-ok'); await expect(page.locator('#talk-time')).toBeVisible();
  await emit(page, { type: 'response.done', response: { output: [] } }, { type: 'input_audio_buffer.speech_started' });
  const creates = async () => (await fake(page)).sent.filter((e) => e.type === 'response.create').length, before = await creates();
  await emit(page, { type: 'response.done', response: { status: 'cancelled', output: [{ id: 'f', type: 'function_call', status: 'completed', name: 'get_wardrobe', call_id: 'late', arguments: '{}' }] } });
  await expect.poll(async () => (await outputs(page)).length).toBe(1); expect(await creates()).toBe(before);
  await emit(page, { type: 'response.created' }, { type: 'response.done', response: { status: 'failed', output: [] } }); await expect(page.locator('#talk-state')).toContainText('לא הצלחתי לענות');
});
