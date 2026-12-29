import { expect, test } from '@playwright/test';

/* OpenAI is played by this page: no key is needed and nothing is charged. Changes to the wardrobe go through the real server; saving the call is covered in backend/tests/test_voice.py. */
test('the voice agent changes the wardrobe, and the carpenter reads the conversation', async ({ page, browser }) => {
  const name = 'קול ' + Date.now(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const w = window as any; w.sent = [];
    const dc: any = { readyState: 'connecting', send: (t: string) => {
      const e = JSON.parse(t); w.sent.push(e);
      if (e.response?.metadata) setTimeout(() => w.say({ type: 'response.done', response: { status: 'completed', metadata: e.response.metadata, output: [{ content: [{ text: 'רוצה ארון של 300' }] }] } }));
    } };
    w.say = (e: object) => dc.onmessage({ data: JSON.stringify(e) });
    w.hungUp = 0;
    w.RTCPeerConnection = class {
      createDataChannel() { return dc; } addTrack() {} addTransceiver() {} close() { w.hungUp++; }
      async createOffer() { return { type: 'offer', sdp: 'v=0' }; }
      localDescription: any; async setLocalDescription(d: any) { this.localDescription = d; }
      async setRemoteDescription() { dc.readyState = 'open'; dc.onopen(); }
    };
    navigator.mediaDevices.getUserMedia = async () => { const s = new AudioContext().createMediaStreamDestination().stream; w.track = s.getAudioTracks()[0]; return s; };
  });
  await page.route(/\/api\/p\/[^/]+$/, async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, json: { ...(await r.json()), voice: true } }); });
  const saved: any[] = [];
  await page.route('**/voice', (route) => route.fulfill({ json: { id: 'call', sdp: 'v=0', seconds: 480 } }));
  await page.route('**/voice/*', (route) => { saved.push(route.request().postDataJSON()); return route.fulfill({ json: { ok: true } }); });

  await page.goto('/#start');
  await page.fill('#name', name); await page.fill('#phone', '050-1234567'); await page.check('#ok'); await page.click('#begin .go'); await page.click('#noa-skip');
  await page.click('#talk');
  await expect(page.locator('#voice-status')).toHaveText('אפשר לדבר איתי');
  const say = (e: object) => page.evaluate((x) => (window as any).say(x), e);
  const tool = async (tool: string, args: object) => {
    await say({ type: 'response.done', response: { status: 'completed', output: [{ type: 'function_call', name: tool, call_id: 'c', arguments: JSON.stringify(args) }] } });
    await page.waitForFunction(() => { const [a, b] = (window as any).sent.slice(-2); return a?.item?.type === 'function_call_output' && b.type === 'response.create'; });
    return page.evaluate(() => { const { sent } = window as any, { output } = sent.at(-2).item; sent.length = 0; return output as string; });
  };
  // What the customer said is written after the agent already answers, and still comes first.
  await say({ type: 'input_audio_buffer.speech_started', item_id: 'u1' });
  await say({ type: 'response.output_audio_transcript.delta', item_id: 'a1', delta: 'שלוש מאות, נכון?' });
  await say({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'u1', transcript: 'קיר של שלוש מטר <b>' });
  await expect(page.locator('#voice-log p')).toContainText(['קיר של שלוש מטר <b>', 'שלוש מאות, נכון?']);

  expect(await tool('update_wardrobe', { width_cm: 300, doors: 'sliding' })).toMatch(/^בוצע[^]*רוחב 300[^]*טווח מחיר: [\d,]+/);
  await expect(page.locator('#width')).toHaveValue('300');
  expect(await tool('update_wardrobe', { width_cm: 9999 })).toContain('לא בוצע: רוחב הארון צריך להיות בין 60 ל־600');
  await tool('set_section', { number: 2, drawers: 1 }); await expect(page.locator('#drawers1')).toHaveValue('1');
  expect(await tool('set_section', { number: 9, drawers: 1 })).toContain('אין תא כזה');
  await tool('undo', {}); await expect(page.locator('#drawers1')).toHaveValue('0');
  await tool('update_wardrobe', { address: 'הרצל 5', floor: 2 });
  await page.fill('#write input', 'ומה המחיר?'); await page.press('#write input', 'Enter');
  await expect(page.locator('#voice-log p').last()).toContainText('ומה המחיר?');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/voice.png` });

  await page.click('#next'); // leaving the planner ends the call
  await expect(page.locator('#address')).toHaveValue('הרצל 5');
  await expect.poll(() => saved.at(-1)?.summary).toBe('רוצה ארון של 300');
  expect(saved.at(-1).lines).toHaveLength(3);
  expect(await page.evaluate(() => [(window as any).track.readyState, (window as any).hungUp])).toEqual(['ended', 1]);
  expect(errors).toEqual([]);

  const office = await (await browser.newContext()).newPage();
  await office.route(/\/api\/admin\/projects\/[^/]+$/, async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, json: { ...(await r.json()), conversations: [{ started_at: new Date().toISOString(), ...saved.at(-1) }] } }); });
  await office.goto('/admin'); await office.fill('#password', process.env.OWNER_PASSWORD!); await office.press('#password', 'Enter');
  await office.getByRole('link', { name }).click();
  await office.locator('.talk summary').click();
  await expect(office.locator('.talk')).toContainText('סיכום: רוצה ארון של 300');
  await expect(office.locator('.talk')).toContainText('קיר של שלוש מטר <b>');
});

test('without a key there is no agent', async ({ page }) => {
  await page.route(/\/api\/p\/[^/]+$/, async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, json: { ...(await r.json()), voice: false } }); });
  await page.goto('/#start');
  await page.fill('#name', 'בלי קול'); await page.fill('#phone', '050-1234567'); await page.check('#ok'); await page.click('#begin .go'); await page.click('#noa-skip');
  await expect(page.locator('#width')).toBeVisible(); await expect(page.locator('#voice')).toHaveCount(0);
});
