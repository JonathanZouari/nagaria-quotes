import { expect, type Page } from '@playwright/test';

/* OpenAI is replaced by a stand-in: the tests send its events and read what the page answers. The wardrobe itself is the real server's. */
export type Fake = { sent: { type: string; item?: { type: string; role?: string; output?: string; content?: { text: string }[] } }[]; stopped: number; emit: (e: object) => void; close: () => void };
export const fake = (page: Page) => page.evaluate(() => { const { sent, stopped } = (window as unknown as { fake: Fake }).fake; return { sent, stopped }; });
export const emit = (page: Page, ...events: object[]) => page.evaluate((all) => all.forEach((e) => (window as unknown as { fake: Fake }).fake.emit(e)), events);
export const outputs = async (page: Page) => (await fake(page)).sent.filter((e) => e.item?.type === 'function_call_output').map((e) => JSON.parse(e.item!.output!));
let calls = 0;
/** The agent asks for a tool; resolves with what it was told. */
export async function ask(page: Page, name: string, args: object = {}) {
  const before = (await outputs(page)).length;
  await emit(page, { type: 'response.created' }, { type: 'response.done', response: { output: [{ id: 'f' + ++calls, type: 'function_call', status: 'completed', name, call_id: 'c' + calls, arguments: JSON.stringify(args) }] } });
  await expect.poll(async () => (await outputs(page)).length).toBe(before + 1);
  return (await outputs(page)).at(-1);
}
export const say = (page: Page, id: string, transcript: string) => emit(page, { type: 'response.created' }, { type: 'response.output_audio_transcript.done', item_id: id, transcript }, { type: 'output_audio_buffer.started' }, { type: 'response.done', response: { output: [] } });

export async function open(page: Page, { mic = true, seconds = 600 } = {}) {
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
