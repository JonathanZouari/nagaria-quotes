import { api, type CustomerProject } from './api';
import { $, announce, cm, esc, toast } from './ui';

/* The conversation with the voice agent. Sound goes straight between the browser and OpenAI; every change goes through our server. */
export interface Desk {
  url: string;
  project: () => CustomerProject;
  /** Runs one of the agent's tools and returns what to tell it. */
  tool: (name: string, args: object) => Promise<object>;
}
type State = 'idle' | 'joining' | 'listening' | 'thinking' | 'speaking';
interface Said { id: string; who: 'me' | 'agent'; text: string }
interface Call { pc: RTCPeerConnection; dc: RTCDataChannel; mic: MediaStream | null; audio: HTMLAudioElement; id: string; ends: number; clock: number; warned: boolean; active: boolean; owed: boolean; ready: boolean; hearing: boolean }
interface Item { id: string; type: string; role?: string; status?: string; name?: string; arguments?: string; call_id?: string }
interface Message { type: string; item_id?: string; delta?: string; transcript?: string; item?: Item; response?: { status?: string; output?: Item[] }; error?: { code?: string } }

const KNOWN = 'nagaria-voice', MINUTE = 60_000;
const NOTICE = 'תדברו עם סוכנת אוטומטית, לא עם אדם. הקול והמילים עוברים לחברת OpenAI כדי להבין ולענות, והיא עשויה לשמור אותם עד 30 יום כדי לאתר שימוש לרעה. אצל הנגרייה נשמר תמלול של השיחה, לא הקלטה.';
export const FACE = '<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#e2e1cd"/><circle class="ring" cx="50" cy="50" r="46" fill="none" stroke="#55663a" stroke-width="5"/><clipPath id="fc"><circle cx="50" cy="50" r="46"/></clipPath><g clip-path="url(#fc)"><path d="M27 44c-4-36 50-36 46 0 1 16 5 27 1 36H26c-4-9 0-20 1-36z" fill="#5b3a26"/><path d="M14 104c0-22 14-28 36-28s36 6 36 28z" fill="#f4f1e6"/><path d="M31 79l5 25h28l5-25-8-3v10H39V76z" fill="#55663a"/><path d="M43 64h14v12c0 5-14 5-14 0z" fill="#c98f68"/><path d="M33 44c0-20 34-20 34 0 0 17-7 27-17 27S33 61 33 44z" fill="#dba57e"/><path d="M32 47c-1-23 9-26 20-24 11 1 17 8 16 24-3-8-9-12-16-13-7 0-15 4-20 13z" fill="#5b3a26"/><path d="M64 39l18-10 2 3-18 11z" fill="#d9a441"/><circle cx="43" cy="49" r="2.4" fill="#23291c"/><circle cx="57" cy="49" r="2.4" fill="#23291c"/><path d="M39 43.500q4-2.500 7.500 0M53.500 43.500q4-2.500 7.500 0" stroke="#5b3a26" stroke-width="1.700" fill="none" stroke-linecap="round"/><ellipse class="mouth" cx="50" cy="61" rx="5.500" ry="1.800" fill="#a8483f"/></g></svg>';
export const NOA_NAME = 'שיחה עם נועה, סוכנת אוטומטית';
const WORDS: Record<State, string> = { idle: 'אפשר לתכנן יחד בשיחה', joining: 'מתחברת…', listening: 'מקשיבה', thinking: 'רגע, בודקת', speaking: 'מדברת' };

let desk: Desk | null = null, call: Call | null = null, state: State = 'idle', said: Said[] = [], muted = false, notice = false, all = false, trouble = '', tries = 0, missed: string[] = [];
const dock = Object.assign(document.createElement('section'), { id: 'talk' });
dock.setAttribute('aria-label', 'שיחה עם הסוכנת האוטומטית');
dock.innerHTML = `<div id="talk-top"><b>נועה</b><span>סוכנת אוטומטית</span><button type="button" id="talk-fold">סגירה</button></div><figure>${FACE}<figcaption>סוכנת אוטומטית</figcaption></figure><div class="body"><p id="talk-state" role="status" tabindex="-1"></p><p id="talk-notice" class="small" tabindex="-1"></p><div id="talk-log" role="log" aria-live="off" tabindex="0" aria-label="מה שנאמר בשיחה"></div>
<div class="row" id="talk-type"><input id="talk-text" maxlength="500" autocomplete="off" aria-label="כתיבה לסוכנת" placeholder="אפשר גם לכתוב כאן"><button type="button" id="talk-send">שליחה</button></div>
<div class="row"><button type="button" class="go" id="talk-go"></button><button type="button" id="talk-no">מעדיפים בלי קול</button><button type="button" id="talk-hush">עצירה</button><button type="button" id="talk-mute"></button><button type="button" id="talk-all"></button><button type="button" id="talk-end">סיום השיחה</button><span id="talk-time" class="small nb"></span></div></div>`;
const part = <T extends HTMLElement = HTMLElement>(id: string) => dock.querySelector<T>('#talk-' + id)!;

const SIZES = [['width', 'רוחב'], ['height', 'גובה'], ['depth', 'עומק']] as const;
/** Numbers that match the wardrobe's size are marked, and lead to their field. When two sizes are equal, the word before the number decides. */
function text(t: string): string {
  const d = desk!.project().design; let before = '';
  return t.split(/(\d+(?:\.\d+)?)/).map((x) => {
    const fits = SIZES.filter(([k]) => cm(d[k]) === x && document.getElementById(k)), named = [...SIZES].sort((a, b) => before.lastIndexOf(b[1]) - before.lastIndexOf(a[1]))[0];
    const at = before.includes(named[1]) ? fits.find((f) => f === named) : fits.length === 1 ? fits[0] : undefined;
    before += x;
    return at ? `<button type="button" class="size" data-size-of="${at[0]}" aria-label="${at[1]} ${x}, תיקון המידה">${x}</button>` : esc(x);
  }).join('');
}
function paint() {
  const on = state !== 'idle', live = on && state !== 'joining', spoken = said.filter((s) => s.text.trim());
  const show = (id: string, yes: boolean) => { const e = part(id), had = !yes && e === document.activeElement; e.hidden = !yes; if (had) part(live ? 'text' : on || id === 'end' ? 'state' : 'go').focus(); };
  dock.className = state;
  if (part('state').textContent !== (trouble || WORDS[state])) part('state').textContent = trouble || WORDS[state];
  part('state').classList.toggle('bad', trouble !== '');
  part('notice').textContent = NOTICE;
  part('fold').textContent = on ? 'מזעור' : 'סגירה';
  // Folded away on a phone, the round button is what tells that the microphone is on.
  document.getElementById('noa')?.setAttribute('aria-label', on ? 'חזרה לשיחה עם נועה, סוכנת אוטומטית. השיחה נמשכת והמיקרופון פועל' : NOA_NAME);
  part('go').textContent = notice ? 'הבנתי, מתחילים' : spoken.length ? 'שיחה נוספת' : 'אפשר לדבר איתי';
  part('mute').textContent = muted ? 'החזרת הקול' : 'השתקת הקול';
  part('all').textContent = all ? 'רק האחרונות' : 'כל השיחה';
  part('all').setAttribute('aria-expanded', String(all));
  show('go', !on); show('no', notice && !on); show('notice', notice && !on); show('end', on); show('type', live); show('hush', state === 'speaking'); show('mute', live); show('time', live); show('all', spoken.length > 2); show('log', spoken.length > 0);
  const log = part('log'), end = log.scrollHeight - log.scrollTop - log.clientHeight < 40, rows = all ? spoken : spoken.slice(-2);
  log.classList.toggle('all', all);
  // Only the words that changed are redrawn, so the keyboard and the reading place stay where they are.
  for (const e of [...log.children]) if (!rows.some((s) => s.id === (e as HTMLElement).dataset.id)) e.remove();
  rows.forEach((s, i) => {
    let e = [...log.children].find((x) => (x as HTMLElement).dataset.id === s.id) as HTMLElement | undefined;
    if (!e) { e = document.createElement('p'); e.dataset.id = s.id; e.className = s.who; }
    if (log.children[i] !== e) log.insertBefore(e, log.children[i] ?? null);
    const html = `<span class="sr">${s.who === 'me' ? 'אתם: ' : 'הסוכנת: '}</span>${s.who === 'agent' ? text(s.text) : esc(s.text)}`;
    if (drawn.get(e) !== html) { drawn.set(e, html); e.innerHTML = html; }
  });
  if (end) log.scrollTop = log.scrollHeight;
}
const drawn = new WeakMap<HTMLElement, string>();
function become(next: State) { state = next; paint(); }

const send = (event: object) => { if (call?.dc.readyState === 'open') call.dc.send(JSON.stringify(event)); };
/** Asks for an answer now, or right after the one in progress. While the customer speaks an answer is coming anyway. */
function reply(written = false) { if (!call || (call.hearing && !written)) return; if (call.active) call.owed = true; else { call.active = true; send({ type: 'response.create' }); } }
function item(role: 'user' | 'system', words: string, id?: string) { send({ type: 'conversation.item.create', item: { ...(id && { id }), type: 'message', role, content: [{ type: 'input_text', text: words }] } }); }
function hush() { if (call?.active) send({ type: 'response.cancel' }); send({ type: 'output_audio_buffer.clear' }); if (call) become('listening'); }

function hear(id: string, who: Said['who'], change: (old: string) => string) {
  said = said.some((s) => s.id === id) ? said.map((s) => (s.id === id ? { ...s, text: change(s.text) } : s)) : [...said, { id, who, text: change('') }];
  paint();
}
async function work(mine: Call, items: Item[], answer: boolean) {
  for (const { name = '', call_id, arguments: raw } of items) {
    let result: object;
    try { result = name === 'wait_for_user' ? {} : await desk!.tool(name, JSON.parse(raw || '{}')); } catch (e) { result = { error: (e as Error).message }; }
    if (mine !== call) return;
    send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id, output: JSON.stringify(result) } });
    answer ||= name !== 'wait_for_user';
  }
  if (answer) reply(); else become('listening');
}
function receive(mine: Call, m: Message) {
  if (mine !== call) return;
  const id = m.item_id ?? '';
  switch (m.type) {
    // The customer's words are written down after the answer begins, so their place is kept as soon as they are heard.
    case 'conversation.item.added': if (m.item?.type === 'message' && (m.item.role === 'user' || m.item.role === 'assistant')) hear(m.item.id, m.item.role === 'user' ? 'me' : 'agent', (t) => t); break;
    case 'conversation.item.input_audio_transcription.completed': hear(id, 'me', () => m.transcript ?? ''); break;
    case 'response.output_audio_transcript.delta': hear(id, 'agent', (t) => t + (m.delta ?? '')); break;
    case 'response.output_audio_transcript.done': hear(id, 'agent', () => m.transcript ?? ''); if (muted) announce(m.transcript ?? ''); break; // aloud, a screen reader would talk over her
    case 'input_audio_buffer.speech_started': trouble = ''; mine.hearing = true; become('listening'); break;
    case 'response.created': mine.active = true; mine.hearing = false; become('thinking'); break;
    case 'output_audio_buffer.started': become('speaking'); break;
    case 'output_audio_buffer.stopped': case 'output_audio_buffer.cleared': become(mine.active ? 'thinking' : 'listening'); break;
    case 'response.done': {
      mine.active = false;
      const calls = (m.response?.output ?? []).filter((x) => x.type === 'function_call' && x.status === 'completed');
      const owed = mine.owed; mine.owed = false;
      if (m.response?.status === 'failed') { trouble = 'לא הצלחתי לענות. אפשר לנסות שוב, או להמשיך בכפתורים.'; become('listening'); }
      if (calls.length) void work(mine, calls, owed); else if (owed) reply(); else if (state === 'thinking') become('listening');
      break;
    }
    case 'error': mine.active = mine.owed = m.error?.code === 'conversation_already_has_active_response'; if (!mine.active && state === 'thinking') become('listening'); break;
  }
}
function tick(mine: Call) {
  const left = Math.max(0, mine.ends - Date.now());
  part('time').textContent = `נשארו ${Math.floor(left / MINUTE)}:${String(Math.floor((left % MINUTE) / 1000)).padStart(2, '0')}`;
  if (left <= MINUTE && !mine.warned) { mine.warned = true; item('system', 'נשארה דקה לשיחה. אמרי זאת ללקוח, והציעי להמשיך בכפתורים או לבקש שהנגר יחזור בטלפון.'); reply(); }
  if (!left) stopVoice('הזמן לשיחה נגמר. התכנון נשמר, ואפשר להמשיך בכפתורים.');
}

/** Ends the call and saves what was said. */
export function stopVoice(why = '') {
  tries++;
  const over = call; call = null; trouble = why;
  if (over) {
    clearInterval(over.clock); over.dc.close(); over.pc.close(); over.mic?.getTracks().forEach((t) => t.stop()); over.audio.srcObject = null;
    if (over.id && desk) finish(desk.url, over.id, said);
  }
  become('idle');
  if (why && dock.isConnected && !dock.checkVisibility({ visibilityProperty: true })) toast(why); // on a phone she may be folded away
}
function finish(url: string, id: string, words: Said[]) {
  // The newest words that fit: a request that outlives its page may carry 64 KB.
  let room = 24_000;
  const kept = words.filter((s) => s.text.trim()).slice(-400).reverse().filter((s) => (room -= s.text.length + 40) > 0).reverse().map(({ who, text: t }) => ({ who, text: t.slice(0, 2000) }));
  void fetch(`/api${url}/voice/end`, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, transcript: kept }) }).catch(() => null);
}
addEventListener('pagehide', () => { if (call) stopVoice(); });

async function begin() {
  if (state !== 'idle' || !desk) return;
  if (!known()) { if (!notice) { notice = true; paint(); part('notice').focus(); return; } try { localStorage.setItem(KNOWN, '1'); } catch { /* asked again next time */ } }
  const mine = ++tries, url = desk.url, current = () => mine === tries;
  notice = false; trouble = ''; said = []; missed = []; all = false; become('joining');
  part('state').focus();
  let mic: MediaStream | null = null, pc: RTCPeerConnection | null = null;
  const drop = () => { mic?.getTracks().forEach((t) => t.stop()); pc?.close(); };
  try {
    // Without a microphone the conversation still works, in writing.
    mic = await navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).catch(() => null) ?? null;
    if (!current()) return drop();
    pc = new RTCPeerConnection();
    const audio = new Audio(); audio.autoplay = true; audio.muted = muted;
    pc.ontrack = (e) => { audio.srcObject = e.streams[0]; };
    if (mic) pc.addTrack(mic.getTracks()[0], mic); else pc.addTransceiver('audio', { direction: 'recvonly' });
    const dc = pc.createDataChannel('oai-events');
    await pc.setLocalDescription(await pc.createOffer());
    if (!current()) return drop();
    const made = await api<{ id: string; sdp: string; seconds: number }>('POST', url + '/voice', { sdp: pc.localDescription!.sdp });
    if (!current()) { finish(url, made.id, []); return drop(); }
    const now: Call = { pc, dc, mic, audio, id: made.id, ends: Date.now() + made.seconds * 1000, clock: 0, warned: false, active: false, owed: false, ready: false, hearing: false };
    call = now;
    dc.onmessage = (e) => receive(now, JSON.parse(e.data as string) as Message);
    dc.onopen = () => {
      if (now !== call) return;
      now.ready = true; if (!mic) trouble = 'אין גישה למיקרופון. אפשר לכתוב לי כאן.';
      now.clock = window.setInterval(() => tick(now), 1000); tick(now); become('thinking');
      for (const what of missed) tellVoice(what);
      reply();
    };
    dc.onclose = () => { if (now === call) stopVoice('השיחה נותקה. התכנון נשמר, ואפשר להתחיל שיחה נוספת.'); };
    pc.onconnectionstatechange = () => { if (now === call && now.pc.connectionState === 'failed') stopVoice('השיחה נותקה. בדקו את החיבור ונסו שוב.'); };
    window.setTimeout(() => { if (now === call && !now.ready) stopVoice('לא הצלחנו להתחבר. בדקו את האינטרנט ונסו שוב.'); }, 20_000);
    await pc.setRemoteDescription({ type: 'answer', sdp: made.sdp });
  } catch (e) {
    if (!current()) return drop();
    if (call) stopVoice('לא הצלחנו להתחבר. אפשר לנסות שוב, או להמשיך בכפתורים.');
    else { drop(); stopVoice(e instanceof Error && e.name === 'Error' ? e.message : 'לא הצלחנו להתחבר. אפשר לנסות שוב, או להמשיך בכפתורים.'); }
  }
}
const known = () => { try { return localStorage.getItem(KNOWN) !== null; } catch { return false; } };

function write() {
  const box = part<HTMLInputElement>('text'), words = box.value.trim(); if (!words || !call) return;
  box.value = ''; const id = 'typed' + Date.now();
  if (state === 'speaking') hush();
  hear(id, 'me', () => words); item('user', words, id); reply(true);
}
dock.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  if (b.id === 'talk-go') void begin();
  else if (b.id === 'talk-no') { notice = false; paint(); }
  else if (b.id === 'talk-end') stopVoice();
  else if (b.id === 'talk-hush') hush();
  else if (b.id === 'talk-send') write();
  else if (b.id === 'talk-all') { all = !all; paint(); }
  else if (b.id === 'talk-mute') { muted = !muted; if (call) call.audio.muted = muted; paint(); }
  else if (b.dataset.sizeOf) { const f = document.getElementById(b.dataset.sizeOf) as HTMLInputElement | null; f?.focus(); f?.select(); }
});
dock.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as HTMLElement).id === 'talk-text') write(); });
dock.addEventListener('change', (e) => e.stopPropagation()); // the page would take it for a change to the wardrobe

/** Puts the conversation on the current screen. A call in progress continues. */
export function mountVoice(host: string, to: Desk) {
  if (desk?.url !== to.url) said = [];
  desk = to;
  if (to.project().voice || call) { $(host).append(dock); paint(); }
}
/** The customer changed something by hand; the agent has to know. */
export function tellVoice(what: string) { if (call?.ready) item('system', `הלקוח שינה בכפתורים: ${what}`); else if (state === 'joining') missed.push(what); }
