import { expect, test, type Page } from '@playwright/test';

/* OpenAI is replaced by a stand-in: the tests send its events and read what the page answers. The wardrobe itself is the real server's. */
type Fake = { sent: { type: string; item?: { type: string; role?: string; output?: string; content?: { text: string }[] } }[]; stopped: number; emit: (e: object) => void; close: () => void };
const fake = (page: Page) => page.evaluate(() => { const { sent, stopped } = (window as unknown as { fake: Fake }).fake; return { sent, stopped }; });
const emit = (page: Page, ...events: object[]) => page.evaluate((all) => all.forEach((e) => (window as unknown as { fake: Fake }).fake.emit(e)), events);
const outputs = async (page: Page) => (await fake(page)).sent.filter((e) => e.item?.type === 'function_call_output').map((e) => JSON.parse(e.item!.output!));
let calls = 0;
/** The agent asks for a tool; resolves with what it was told. */
async function ask(page: Page, name: string, args: object = {}) {
  const before = (await outputs(page)).length;
  await emit(page, { type: 'response.created' }, { type: 'response.done', response: { output: [{ id: 'f' + ++calls, type: 'function_call', status: 'completed', name, call_id: 'c' + calls, arguments: JSON.stringify(args) }] } });
  await expect.poll(async () => (await outputs(page)).length).toBe(before + 1);
  return (await outputs(page)).at(-1);
}
const say = (page: Page, id: string, transcript: string) => emit(page, { type: 'response.created' }, { type: 'response.output_audio_transcript.done', item_id: id, transcript }, { type: 'output_audio_buffer.started' }, { type: 'response.done', response: { output: [] } });

async function open(page: Page, { mic = true, seconds = 600 } = {}) {
  const ended: { transcript: { who: string; text: string }[] }[] = [];
  await page.addInitScript((allowed) => {
    const state: Fake = { sent: [], stopped: 0, emit: () => undefined, close: () => undefined };
    (window as unknown as { fake: Fake }).fake = state;
    const channel = { readyState: 'connecting', onopen: null as null | (() => void), onmessage: null as null | ((e: object) => void), onclose: null as null | (() => void), send: (t: string) => state.sent.push(JSON.parse(t)), close() { this.readyState = 'closed'; } };
    state.emit = (e) => channel.onmessage?.({ data: JSON.stringify(e) }); state.close = () => channel.onclose?.();
    window.RTCPeerConnection = class { localDescription = { sdp: 'v=0 offer' }; connectionState = 'new'; addTrack() {} addTransceiver() {} createDataChannel() { return channel; } createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {}
      setRemoteDescription() { channel.readyState = 'open'; setTimeout(() => channel.onopen?.()); return Promise.resolve(); } } as unknown as typeof RTCPeerConnection;
    navigator.mediaDevices.getUserMedia = () => (allowed ? Promise.resolve({ getTracks: () => [{ stop: () => { state.stopped++; } }] } as unknown as MediaStream) : Promise.reject(new DOMException('no', 'NotAllowedError')));
  }, mic);
  // The local server may run without a key, so the button is switched on here.
  await page.route(/\/api\/p\//, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/voice')) return route.fulfill({ json: { id: '11111111-1111-4111-8111-111111111111', sdp: 'v=0 answer', seconds } });
    if (path.endsWith('/voice/end')) { ended.push(route.request().postDataJSON()); return route.fulfill({ json: { ok: true } }); }
    const response = await route.fetch(), json = await response.json();
    if (json.design) json.voice = true;
    if (json.project) json.project.voice = true;
    return route.fulfill({ response, json });
  });
  await page.goto('/#start'); await page.fill('#name', 'קול ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok'); await page.click('#begin .go');
  await expect(page.locator('#width')).toHaveValue('240');
  return ended;
}

test('planning by voice, up to the summary', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  const ended = await open(page), log = page.locator('#talk-log'), width = page.locator('#width');
  await page.click('#talk-go'); await expect(page.locator('#talk-notice')).toContainText('OpenAI');
  await expect(page.locator('#talk-notice')).toBeFocused(); await page.click('#talk-no'); await expect(page.locator('#talk-notice')).toBeHidden();
  await page.click('#talk-go'); await page.click('#talk-go');
  await expect(page.locator('#talk-time')).toContainText('9:5'); expect((await fake(page)).sent[0].type).toBe('response.create');

  // The customer's words arrive after the answer has begun, and still come first.
  await emit(page, { type: 'response.done', response: { output: [] } }, { type: 'conversation.item.added', item: { id: 'u1', type: 'message', role: 'user' } });
  const heard = await ask(page, 'update_wardrobe', { width_cm: 270 });
  expect(heard.width_cm).toBe('270'); await expect(width).toHaveValue('270');
  await say(page, 'a1', 'רשמתי רוחב 270 סנטימטר. מה הגובה?');
  await emit(page, { type: 'conversation.item.input_audio_transcription.completed', item_id: 'u1', transcript: 'שניים שבעים <b>' });
  await expect(log.locator('p').first()).toContainText('שניים שבעים <b>'); await expect(log.locator('p').last()).toContainText('רשמתי');
  await expect(page.locator('#talk-state')).toHaveText('מדברת');
  if (process.env.SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SHOTS}/voice.png` }); }
  await page.focus('#talk-hush'); await page.keyboard.press('Enter'); await expect(page.locator('#talk-text')).toBeFocused(); expect((await fake(page)).sent.at(-1)!.type).toBe('output_audio_buffer.clear');
  await log.getByRole('button', { name: /270/ }).click(); await expect(width).toBeFocused();

  // By hand, by voice, and undone by voice: one wardrobe.
  await page.click('[data-tone="walnut"]'); await expect.poll(async () => JSON.stringify((await fake(page)).sent)).toContain('גוון אגוז');
  expect((await ask(page, 'update_wardrobe', { width_cm: 9000 })).error).toContain('בין 60 ל־600'); await expect(width).toHaveValue('270');
  await say(page, 'a2', 'גובה 240, עומק 60'); await expect(log.locator('[data-size-of="height"]')).toHaveText('240'); await expect(log.locator('[data-size-of="depth"]')).toHaveText('60'); await emit(page, { type: 'output_audio_buffer.stopped' });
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
  await page.click('#talk-go'); await page.click('#talk-go'); await expect(page.locator('#talk-state')).toContainText('אין גישה למיקרופון');
  await page.fill('#talk-text', 'שלום'); await page.click('#talk-send'); await expect(page.locator('#talk-log')).toContainText('שלום');
  for (const [w, h] of [[1024, 800], [360, 780]]) { await page.setViewportSize({ width: w, height: h }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/voice-${w}.png` }); }
  await expect(page.locator('#talk-end')).toBeVisible(); // the window became as narrow as a phone, and the call stays in sight
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.close());
  await expect(page.locator('#talk-state')).toContainText('השיחה נותקה'); await expect(page.locator('#talk-go')).toBeVisible(); await expect.poll(() => ended.length).toBe(1);
});

test('on a phone the call goes on while she is folded away, and a lost connection is still told', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 }); const ended = await open(page);
  await page.click('#noa'); await page.click('#talk-go'); await page.click('#talk-go'); await expect(page.locator('#talk-time')).toBeVisible();
  await say(page, 'a1', 'הרוחב 240 סנטימטר'); await page.click('#talk-fold'); await expect(page.locator('#talk')).toBeHidden(); expect(ended).toHaveLength(0);
  // The microphone is on, so the page says so at every height of the sheet, and to a screen reader.
  for (const height of ['half', 'full', 'peek']) { await expect(page.locator('.plan')).toHaveAttribute('data-height', height); await expect(page.locator('#noa-live')).toBeVisible(); await expect(page.locator('#noa')).toHaveAttribute('aria-label', /המיקרופון פועל/); if (process.env.SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.SHOTS}/live-${height}.png` }); } await page.click('#handle'); }
  await page.click('#tabs [data-tab="2"]'); await page.click('[data-tone="walnut"]'); await expect.poll(async () => JSON.stringify((await fake(page)).sent)).toContain('גוון אגוז');
  await page.click('#noa'); await page.locator('#talk-log').getByRole('button', { name: /240/ }).click(); await expect(page.locator('#width')).toBeFocused(); await expect(page.locator('#talk')).toBeHidden();
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.close()); await expect(page.locator('#toast')).toContainText('השיחה נותקה'); await expect.poll(() => ended.length).toBe(1);
});

test('the last minute is announced, and the call ends on time', async ({ page }) => {
  const ended = await open(page, { seconds: 4 });
  await page.click('#talk-go'); await page.click('#talk-go');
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
  await open(page); await page.click('#talk-go'); await page.click('#talk-go'); await expect(page.locator('#talk-time')).toBeVisible();
  await emit(page, { type: 'response.done', response: { output: [] } }, { type: 'input_audio_buffer.speech_started' });
  const creates = async () => (await fake(page)).sent.filter((e) => e.type === 'response.create').length, before = await creates();
  await emit(page, { type: 'response.done', response: { status: 'cancelled', output: [{ id: 'f', type: 'function_call', status: 'completed', name: 'get_wardrobe', call_id: 'late', arguments: '{}' }] } });
  await expect.poll(async () => (await outputs(page)).length).toBe(1); expect(await creates()).toBe(before);
  await emit(page, { type: 'response.created' }, { type: 'response.done', response: { status: 'failed', output: [] } }); await expect(page.locator('#talk-state')).toContainText('לא הצלחתי לענות');
});
