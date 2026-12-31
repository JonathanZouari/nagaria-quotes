import { api, type CustomerProject } from './api';
import { acts, box, deaf, listenTo, onStage, seat, words as bubble } from './figure';
import { cues, pace, settled, type Cue, type Part } from './mentions';
import { $, announce, cm, esc } from './ui';

/* The conversation with the voice agent. Sound goes straight between the browser and OpenAI; every change goes through our server. */
export interface Desk {
  url: string;
  project: () => CustomerProject;
  /** Runs one of the agent's tools and returns what to tell it. */
  tool: (name: string, args: object) => Promise<object>;
  /** Lights what she talks about, on a screen that shows the inside of the wardrobe. `topic` is the same for one sentence. */
  point?: (cue: Cue | null, topic: string) => void;
  /** Where the wardrobe stands, with room for her words above it and for the carpenter who shows what she means. */
  stage?: HTMLElement;
}
type State = 'idle' | 'joining' | 'listening' | 'thinking' | 'speaking';
/** `near`: the cell the conversation was about when this was said. */
interface Said { id: string; who: 'me' | 'agent'; text: string; near: number | null }
interface Call { pc: RTCPeerConnection; dc: RTCDataChannel; mic: MediaStream | null; audio: HTMLAudioElement; id: string; ends: number; clock: number; warned: boolean; active: boolean; owed: boolean; ready: boolean; hearing: boolean }
interface Item { id: string; type: string; role?: string; status?: string; name?: string; arguments?: string; call_id?: string }
interface Message { type: string; item_id?: string; delta?: string; transcript?: string; item?: Item; response_id?: string; response?: { id?: string; status?: string; output?: Item[] }; error?: { code?: string } }

const KNOWN = 'nagaria-voice', MINUTE = 60_000;
const notes = () => `תדברו עם ${AGENTS[who].name}, ${AGENTS[who].role}, לא עם אדם. הקול והמילים עוברים לחברת OpenAI כדי להבין ולענות, והיא עשויה לשמור אותם עד 30 יום כדי לאתר שימוש לרעה. אצל הנגרייה נשמר תמלול של השיחה, לא הקלטה.`;
/* The customer chooses whom to talk with. Both do the same; the server gives each a voice and the right grammar. */
type Who = 'noa' | 'noam';
const AGENTS: Record<Who, { name: string; role: string; short: string; listening: string; thinking: string; speaking: string; joining: string; warn: string; face: string }> = {
  noa: { name: 'נועה', role: 'סוכנת אוטומטית', short: 'הסוכנת', joining: 'מתחברת…', listening: 'מקשיבה', thinking: 'רגע, בודקת', speaking: 'מדברת', warn: 'אמרי זאת ללקוח, והציעי',
    face: '<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#e2e1cd"/><circle class="ring" cx="50" cy="50" r="46" fill="none" stroke="#55663a" stroke-width="5"/><clipPath id="fc"><circle cx="50" cy="50" r="46"/></clipPath><g clip-path="url(#fc)"><path d="M27 44c-4-36 50-36 46 0 1 16 5 27 1 36H26c-4-9 0-20 1-36z" fill="#5b3a26"/><path d="M14 104c0-22 14-28 36-28s36 6 36 28z" fill="#f4f1e6"/><path d="M31 79l5 25h28l5-25-8-3v10H39V76z" fill="#55663a"/><path d="M43 64h14v12c0 5-14 5-14 0z" fill="#c98f68"/><path d="M33 44c0-20 34-20 34 0 0 17-7 27-17 27S33 61 33 44z" fill="#dba57e"/><path d="M32 47c-1-23 9-26 20-24 11 1 17 8 16 24-3-8-9-12-16-13-7 0-15 4-20 13z" fill="#5b3a26"/><path d="M64 39l18-10 2 3-18 11z" fill="#d9a441"/><circle cx="43" cy="49" r="2.4" fill="#23291c"/><circle cx="57" cy="49" r="2.4" fill="#23291c"/><path d="M39 43.500q4-2.500 7.500 0M53.500 43.500q4-2.500 7.500 0" stroke="#5b3a26" stroke-width="1.700" fill="none" stroke-linecap="round"/><ellipse class="mouth" cx="50" cy="61" rx="5.500" ry="1.800" fill="#a8483f"/></g></svg>' },
  noam: { name: 'נועם', role: 'סוכן אוטומטי', short: 'הסוכן', joining: 'מתחבר…', listening: 'מקשיב', thinking: 'רגע, בודק', speaking: 'מדבר', warn: 'אמור זאת ללקוח, והצע',
    face: '<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#e2e1cd"/><circle class="ring" cx="50" cy="50" r="46" fill="none" stroke="#55663a" stroke-width="5"/><clipPath id="fc"><circle cx="50" cy="50" r="46"/></clipPath><g clip-path="url(#fc)"><path d="M14 104c0-22 14-28 36-28s36 6 36 28z" fill="#e4dcc9"/><path d="M31 79l5 25h28l5-25-8-3v10H39V76z" fill="#55663a"/><path d="M43 64h14v12c0 5-14 5-14 0z" fill="#c98f68"/><path d="M33 44c0-20 34-20 34 0 0 17-7 27-17 27S33 61 33 44z" fill="#dba57e"/><path d="M32 45c-2-21 8-26 19-24 11-2 18 7 17 24-2-7-5-11-9-12-8 2-17 1-21-1-3 2-5 7-6 13z" fill="#4a2f20"/><path d="M64 39l18-10 2 3-18 11z" fill="#e8a020"/><circle cx="43" cy="49" r="2.4" fill="#23291c"/><circle cx="57" cy="49" r="2.4" fill="#23291c"/><ellipse class="mouth" cx="50" cy="61" rx="5.500" ry="1.800" fill="#7d3a30"/></g></svg>' } };
let who: Who = 'noa';
/** Each drawing needs a name of its own for its round cut. */
const face = (of: Who, id: string) => AGENTS[of].face.replaceAll('fc"', `${id}"`).replaceAll('#fc)', `#${id})`);
const card = (of: Who, id: string) => `<button type="button" class="go" id="talk-${id}">${face(of, 'c-' + of)}<span>לדבר עם ${AGENTS[of].name}</span></button>`;

let desk: Desk | null = null, call: Call | null = null, state: State = 'idle', said: Said[] = [], muted = false, notice = false, all = false, trouble = '', tries = 0, missed: string[] = [];
const dock = Object.assign(document.createElement('section'), { id: 'talk' });
dock.setAttribute('aria-label', 'שיחה עם סוכן אוטומטי');
dock.innerHTML = `<figure id="talk-who"></figure><div class="body"><p id="talk-state" role="status" tabindex="-1"></p><p id="talk-notice" class="small" tabindex="-1"></p><div id="talk-log" role="log" aria-live="off" tabindex="0" aria-label="מה שנאמר בשיחה"></div>
<div class="row" id="talk-type"><input id="talk-text" maxlength="500" autocomplete="off" aria-label="כתיבה בשיחה" placeholder="אפשר גם לכתוב כאן"><button type="button" id="talk-send">שליחה</button></div>
<div class="row">${card('noa', 'go')}${card('noam', 'noam')}<button type="button" class="go" id="talk-ok">הבנתי, מתחילים</button><button type="button" id="talk-no">מעדיפים בלי קול</button><button type="button" id="talk-hush">עצירה</button><button type="button" id="talk-mute"></button><button type="button" id="talk-all"></button><button type="button" id="talk-end">סיום השיחה</button><span id="talk-time" class="small nb"></span></div></div>`;
const part = <T extends HTMLElement = HTMLElement>(id: string) => dock.querySelector<T>('#talk-' + id)!;

const SIZES = [['width', 'רוחב'], ['height', 'גובה'], ['depth', 'עומק']] as const;
/** Numbers that match the wardrobe's size are marked, and lead to their field. When two sizes are equal, the word before the number decides.
    Names of parts are marked too, and show the part in the picture. */
function text({ text: t, near: cell }: Said): string {
  const d = desk!.project().design; let before = '';
  const plain = (s: string) => s.split(/(\d+(?:\.\d+)?)/).map((x) => {
    const fits = SIZES.filter(([k]) => cm(d[k]) === x && document.getElementById(k)), named = [...SIZES].sort((a, b) => before.lastIndexOf(b[1]) - before.lastIndexOf(a[1]))[0];
    const at = before.includes(named[1]) ? fits.find((f) => f === named) : fits.length === 1 ? fits[0] : undefined;
    before += x;
    return at ? `<button type="button" class="size" data-size-of="${at[0]}" aria-label="${at[1]} ${x}, תיקון המידה">${x}</button>` : esc(x);
  }).join('');
  let html = '', done = 0;
  for (const { from, to, part: p } of desk!.point ? cues(t, d, cell).flatMap((c) => c.words) : []) {
    const name = t.slice(from, to);
    html += `${plain(t.slice(done, from))}<button type="button" class="size part" data-part="${p.kind}:${p.cell ?? ''}" aria-label="${name}, הצגה בארון">${name}</button>`;
    before += name; done = to;
  }
  return html + plain(t.slice(done));
}

/* ---------- the picture follows her words ---------- */
const rate = pace(), lines = new Map<string | undefined, string[]>(), complete = new Set<string>();
let near: number | null = null, playing: { ids: string[]; from: number; clock: number; shown: string } | null = null, clicks = 0;
/** Which items one answer is made of, in the order they are heard. */
function lineOf(answer: string | undefined) { let ids = lines.get(answer); if (!ids) lines.set(answer, ids = []); return ids; }
function point(cue: Cue, topic: string) { if (cue.parts.length === 1 && cue.parts[0].cell !== null) near = cue.parts[0].cell; desk?.point?.(cue, topic); }
/** Shows the last thing she has already said. The text arrives before the sound, so the place in it is worked out from her pace. */
function follow(whole = false) {
  if (!playing || !desk?.point) return;
  const letters = whole ? Infinity : rate.letters(Date.now() - playing.from);
  let start = 0, last: { cue: Cue; topic: string } | null = null;
  for (const id of playing.ids) {
    const s = said.find((x) => x.id === id); if (!s) continue;
    for (const cue of cues(s.text, desk.project().design, s.near)) if (start + cue.at <= letters && (whole || complete.has(id) || settled(s.text, cue))) last = { cue, topic: `${id}:${cue.at}` };
    start += s.text.length;
  }
  if (!last) return;
  const key = last.topic + JSON.stringify([last.cue.parts, last.cue.sizes]); if (key === playing.shown) return;
  playing.shown = key; point(last.cue, last.topic);
}
function heard(ended: boolean) {
  if (!playing) return;
  if (ended) { follow(true); rate.learn(playing.ids.reduce((n, id) => n + (said.find((s) => s.id === id)?.text.length ?? 0), 0), Date.now() - playing.from); }
  clearInterval(playing.clock); playing = null;
}
function starts(answer: string | undefined) { heard(false); playing = { ids: lineOf(answer), from: Date.now(), clock: window.setInterval(follow, 80), shown: '' }; follow(); }
function paint() {
  const on = state !== 'idle', live = on && state !== 'joining', spoken = said.filter((s) => s.text.trim());
  const show = (id: string, yes: boolean) => { const e = part(id), had = !yes && e === document.activeElement; e.hidden = !yes; if (had) part(live ? 'text' : on || id === 'end' ? 'state' : 'go').focus(); };
  // On the planner her last words are above the wardrobe, unless the whole conversation is open; the customer's stay here.
  const staged = onStage(), above = staged && on && !all, last = above ? spoken.findLast((s) => s.who === 'agent') : undefined;
  const agent = AGENTS[who], word = state === 'idle' ? (notice ? 'לפני שמתחילים' : 'עם מי תרצו לתכנן?') : agent[state];
  if (faced !== who) { faced = who; part('who').innerHTML = `${face(who, 'f-' + who)}<figcaption><b>${agent.name}</b><br>${agent.role}</figcaption>`; }
  dock.className = `${state}${staged ? ' wide' : ''}${on || notice ? '' : ' choose'}`; bubble.hidden = !last; if (last) fill(bubble, last, `<b>${agent.name}:</b> `);
  acts(state === 'listening' ? (call?.hearing ? 'write' : 'listen') : state === 'thinking' ? 'think' : state === 'speaking' ? 'talk' : 'rest', above, who === 'noam');
  if (part('state').textContent !== (trouble || word)) part('state').textContent = trouble || word;
  part('state').classList.toggle('bad', trouble !== '');
  part('notice').textContent = notes();
  part('mute').textContent = muted ? 'החזרת הקול' : 'השתקת הקול';
  part('all').textContent = all ? 'רק האחרונות' : 'כל השיחה';
  part('all').setAttribute('aria-expanded', String(all));
  show('who', on || notice); show('ok', notice && !on); show('go', !on && !notice); show('noam', !on && !notice); show('no', notice && !on); show('notice', notice && !on); show('end', on); show('type', live); show('hush', state === 'speaking'); show('mute', live); show('time', live); show('all', spoken.length > (staged && on ? 1 : 2));
  const log = part('log'), end = log.scrollHeight - log.scrollTop - log.clientHeight < 40, rows = all ? spoken : above ? spoken.filter((s) => s.who === 'me').slice(-1) : spoken.slice(-2);
  show('log', rows.length > 0);
  log.classList.toggle('all', all);
  // Only the words that changed are redrawn, so the keyboard and the reading place stay where they are.
  for (const e of [...log.children]) if (!rows.some((s) => s.id === (e as HTMLElement).dataset.id)) e.remove();
  rows.forEach((s, i) => {
    let e = [...log.children].find((x) => (x as HTMLElement).dataset.id === s.id) as HTMLElement | undefined;
    if (!e) { e = document.createElement('p'); e.dataset.id = s.id; e.className = s.who; }
    if (log.children[i] !== e) log.insertBefore(e, log.children[i] ?? null);
    fill(e, s, `<span class="sr">${s.who === 'me' ? 'אתם: ' : agent.short + ': '}</span>`);
  });
  if (end) log.scrollTop = log.scrollHeight;
}
let faced: Who | '' = '';
const drawn = new WeakMap<HTMLElement, string>();
function fill(e: HTMLElement, s: Said, name: string) {
  const html = name + (s.who === 'agent' ? text(s) : esc(s.text));
  if (drawn.get(e) !== html) { drawn.set(e, html); e.innerHTML = html; }
}
function become(next: State) { state = next; paint(); }

const send = (event: object) => { if (call?.dc.readyState === 'open') call.dc.send(JSON.stringify(event)); };
/** Asks for an answer now, or right after the one in progress. While the customer speaks an answer is coming anyway. */
function reply(written = false) { if (!call || (call.hearing && !written)) return; if (call.active) call.owed = true; else { call.active = true; send({ type: 'response.create' }); } }
function item(role: 'user' | 'system', words: string, id?: string) { send({ type: 'conversation.item.create', item: { ...(id && { id }), type: 'message', role, content: [{ type: 'input_text', text: words }] } }); }
function hush() { if (call?.active) send({ type: 'response.cancel' }); send({ type: 'output_audio_buffer.clear' }); if (call) become('listening'); }

function hear(id: string, who: Said['who'], change: (old: string) => string) {
  said = said.some((s) => s.id === id) ? said.map((s) => (s.id === id ? { ...s, text: change(s.text) } : s)) : [...said, { id, who, text: change(''), near }];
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
function speaks({ response_id: answer, item_id: id = '' }: Message) { const ids = lineOf(answer); if (!ids.includes(id)) ids.push(id); }
function receive(mine: Call, m: Message) {
  if (mine !== call) return;
  const id = m.item_id ?? '';
  switch (m.type) {
    // The customer's words are written down after the answer begins, so their place is kept as soon as they are heard.
    case 'conversation.item.added': if (m.item?.type === 'message' && (m.item.role === 'user' || m.item.role === 'assistant')) hear(m.item.id, m.item.role === 'user' ? 'me' : 'agent', (t) => t); break;
    case 'conversation.item.input_audio_transcription.completed': hear(id, 'me', () => m.transcript ?? ''); break;
    case 'response.output_audio_transcript.delta': speaks(m); hear(id, 'agent', (t) => t + (m.delta ?? '')); break;
    case 'response.output_audio_transcript.done': speaks(m); complete.add(id); hear(id, 'agent', () => m.transcript ?? ''); if (muted) announce(m.transcript ?? ''); break; // aloud, a screen reader would talk over her
    case 'input_audio_buffer.speech_started': trouble = ''; mine.hearing = true; become('listening'); break;
    case 'response.created': lines.delete(m.response?.id); mine.active = true; mine.hearing = false; become('thinking'); break;
    case 'output_audio_buffer.started': starts(m.response_id); become('speaking'); break;
    case 'output_audio_buffer.stopped': case 'output_audio_buffer.cleared': heard(m.type.endsWith('stopped')); become(mine.active ? 'thinking' : 'listening'); break;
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
  if (left <= MINUTE && !mine.warned) { mine.warned = true; item('system', `נשארה דקה לשיחה. ${AGENTS[who].warn} להמשיך בכפתורים או לבקש שהנגר יחזור בטלפון.`); reply(); }
  if (!left) stopVoice('הזמן לשיחה נגמר. התכנון נשמר, ואפשר להמשיך בכפתורים.');
}

/** Ends the call and saves what was said. */
export function stopVoice(why = '') {
  tries++;
  const over = call; call = null; trouble = why;
  heard(false); lines.clear(); complete.clear(); near = null; if (over) desk?.point?.(null, 'over');
  if (over) {
    clearInterval(over.clock); over.dc.close(); over.pc.close(); over.mic?.getTracks().forEach((t) => t.stop()); over.audio.srcObject = null; deaf();
    if (over.id && desk) finish(desk.url, over.id, said);
  }
  become('idle');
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
    pc.ontrack = (e) => { audio.srcObject = e.streams[0]; if (who === 'noam' && (current() || call?.pc === pc)) listenTo(e.streams[0]); };
    if (mic) pc.addTrack(mic.getTracks()[0], mic); else pc.addTransceiver('audio', { direction: 'recvonly' });
    const dc = pc.createDataChannel('oai-events');
    await pc.setLocalDescription(await pc.createOffer());
    if (!current()) return drop();
    const made = await api<{ id: string; sdp: string; seconds: number }>('POST', url + '/voice', { sdp: pc.localDescription!.sdp, agent: who });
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
function press(e: Event) {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  if (b.id === 'talk-go' || b.id === 'talk-noam') { who = b.id === 'talk-go' ? 'noa' : 'noam'; void begin(); }
  else if (b.id === 'talk-ok') void begin();
  else if (b.id === 'talk-no') { notice = false; paint(); part(who === 'noam' ? 'noam' : 'go').focus(); }
  else if (b.id === 'talk-end') stopVoice();
  else if (b.id === 'talk-hush') hush();
  else if (b.id === 'talk-send') write();
  else if (b.id === 'talk-all') { all = !all; paint(); }
  else if (b.id === 'talk-mute') { muted = !muted; if (call) call.audio.muted = muted; paint(); }
  else if (b.dataset.part) { const [kind, cell] = b.dataset.part.split(':'); point({ at: 0, parts: [{ kind: kind as Part['kind'], cell: cell === '' ? null : +cell }], sizes: [], words: [] }, `word${++clicks}`); }
  else if (b.dataset.sizeOf) { const f = document.getElementById(b.dataset.sizeOf) as HTMLInputElement | null; f?.focus(); f?.select(); }
}
dock.addEventListener('click', press); box.addEventListener('click', press);
dock.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as HTMLElement).id === 'talk-text') write(); });
dock.addEventListener('change', (e) => e.stopPropagation()); // the page would take it for a change to the wardrobe

/** Puts the conversation on the current screen. A call in progress continues. */
export function mountVoice(host: string, to: Desk) {
  if (desk?.url !== to.url) said = [];
  desk = to;
  if (to.project().voice || call) { $(host).append(dock); seat(to.stage ?? null, paint); paint(); }
}
/** The customer changed something by hand; the agent has to know. */
export function tellVoice(what: string) { if (call?.ready) item('system', `הלקוח שינה בכפתורים: ${what}`); else if (state === 'joining') missed.push(what); }
export const isTalking = () => call?.ready === true;
/** The cell that "the drawers" now means, when nobody says which. */
export function nearVoice(cell: number) { near = cell; }
/** The customer touched a part in the picture; now "here" means that part. */
export function touchVoice(name: string) { if (call?.ready) item('system', `הלקוח לחץ בארון על ${name}. אם הוא אומר "פה" או "זה", הכוונה לחלק הזה. לא עונים על הלחיצה עצמה.`); }
