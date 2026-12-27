import { api } from './api';
import { $, esc, toast } from './ui';

/* The voice agent. Sound goes between the browser and OpenAI; the server opens the call and holds the key.
   The agent asks for a change by name, `run` makes it with the buttons' own actions, and its answer goes back to the agent. */
type Line = { who: 'customer' | 'agent'; text: string };
type Run = (name: string, args: Record<string, unknown>) => Promise<string>;
interface Item { id: string; type: string; name: string; call_id: string; arguments: string; content?: { text?: string }[] }
interface ServerEvent { type: string; item_id?: string; delta?: string; transcript?: string; response?: { status: string; metadata?: { topic?: string } | null; output: Item[] } }

const MIC = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const SUMMARY = 'קיבלת תמלול של שיחה שהסתיימה. כתוב לנגר סיכום בגוף שלישי, בעברית, בשניים או שלושה משפטים: מה הלקוח ביקש, מה חשוב לו ומה עוד לא נקבע. רק דברים שנאמרו בתמלול. לא לענות ללקוח ולא לשאול שאלות.';

let hangUp: () => void = () => {};
/** Leaving the planner ends the call, so the microphone is never left open on another page. */
export const stopVoice = () => hangUp();

export function mountVoice(host: HTMLElement, url: string, run: Run) {
  const box = document.createElement('section');
  box.id = 'voice'; box.setAttribute('aria-label', 'סוכן קולי'); host.append(box);
  box.addEventListener('change', (e) => e.stopPropagation()); // the planner reads every other field as a change to the wardrobe
  idle(box, url, run);
}
function idle(box: HTMLElement, url: string, run: Run, focus = false) {
  if (!box.isConnected) return;
  box.innerHTML = `<button type="button" class="go" id="talk">${MIC}מדברים עם הסוכן</button><p class="small muted">סוכן אוטומטי. הקול נשלח ל־OpenAI לעיבוד. הנגרייה שומרת תמלול וסיכום, לא הקלטה.</p>`;
  $('#talk').onclick = () => void talk(box, url, run);
  if (focus) $('#talk').focus();
}

async function talk(box: HTMLElement, url: string, run: Run) {
  hangUp();
  const pc = new RTCPeerConnection(), dc = pc.createDataChannel('oai-events'), sound = new Audio(), lines = new Map<string, Line>();
  let id = '', mic: MediaStream | null = null, timer = 0, ended = false, answering = false, summarized: (text: string) => void = () => {};
  const send = (event: object) => { if (dc.readyState === 'open') dc.send(JSON.stringify(event)); };
  const said = () => [...lines.values()].filter((x) => x.text.trim()).map((x) => ({ ...x, text: x.text.slice(0, 1000) })).slice(-200);
  const save = async (summary = '') => { if (id && said().length) await api('PUT', `${url}/voice/${id}`, { lines: said(), summary: summary.slice(0, 1000) }).catch(() => null); };
  const status = (text: string) => { if (!ended) $('#voice-status').textContent = text; };
  const show = () => {
    if (ended) return;
    const log = $('#voice-log');
    log.innerHTML = said().map((x) => `<p class="${x.who}"><span class="sr">${x.who === 'agent' ? 'הסוכן' : 'אתם'}: </span>${esc(x.text)}</p>`).join('');
    log.scrollTop = log.scrollHeight;
  };
  const line = (key: string, who: Line['who']) => { if (!lines.has(key)) lines.set(key, { who, text: '' }); return lines.get(key)!; };

  async function end(message = '') {
    if (ended) return;
    const focus = box.contains(document.activeElement);
    ended = true; hangUp = () => {}; clearTimeout(timer);
    mic?.getTracks().forEach((t) => t.stop()); sound.srcObject = null;
    idle(box, url, run, focus);
    if (message) toast(message);
    if (said().length && dc.readyState === 'open') {
      const summary = new Promise<string>((done) => { summarized = done; setTimeout(done, 8000, ''); });
      if (answering) send({ type: 'response.cancel' });
      send({ type: 'response.create', response: { conversation: 'none', metadata: { topic: 'summary' }, output_modalities: ['text'], tool_choice: 'none', instructions: SUMMARY,
        input: [{ type: 'message', role: 'user', content: [{ type: 'input_text', text: said().map((x) => `${x.who === 'agent' ? 'סוכן' : 'לקוח'}: ${x.text}`).join('\n') }] }] } });
      await save(await summary);
    } else await save();
    pc.close();
  }
  hangUp = () => void end();

  async function answer(calls: Item[]) {
    status('רגע, בודק');
    for (const c of calls) {
      let output: string;
      try { output = await run(c.name, JSON.parse(c.arguments)); } catch (e) { output = `לא בוצע: ${(e as Error).message}`; }
      send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: c.call_id, output } });
    }
    if (!answering && !ended) send({ type: 'response.create' });
  }
  function heard(e: ServerEvent) {
    const r = e.response;
    if (r?.metadata?.topic === 'summary') { if (e.type === 'response.done') summarized(r.output[0]?.content?.[0]?.text ?? ''); return; }
    if (ended) return;
    if (e.type === 'input_audio_buffer.speech_started') { if (e.item_id) line(e.item_id, 'customer'); status('מקשיב'); }
    else if (e.type === 'input_audio_buffer.speech_stopped') status('רגע, בודק');
    else if (e.type === 'conversation.item.input_audio_transcription.completed') { line(e.item_id!, 'customer').text = e.transcript ?? ''; show(); }
    else if (e.type === 'response.output_audio_transcript.delta') { line(e.item_id!, 'agent').text += e.delta ?? ''; show(); }
    else if (e.type === 'output_audio_buffer.started') status('מדבר');
    else if (/^output_audio_buffer\.(stopped|cleared)$/.test(e.type)) status('אפשר לדבר איתי');
    else if (e.type === 'response.created') answering = true;
    else if (e.type === 'response.done') {
      answering = false; void save();
      const calls = r?.status === 'completed' ? r.output.filter((x) => x.type === 'function_call') : [];
      if (calls.length) void answer(calls);
    }
  }

  box.innerHTML = `<div class="row"><b id="voice-status" role="status">מתחברים…</b><button type="button" id="mute" aria-pressed="false">השתקת הסוכן</button><button type="button" id="hang">סיום</button></div><div id="voice-log" tabindex="0" role="region" aria-label="מה נאמר בשיחה"></div><form id="write"><input aria-label="אפשר גם להקליד לסוכן" placeholder="אפשר גם להקליד" maxlength="500"><button>שליחה</button></form>`;
  $('#hang').onclick = () => void end();
  $('#hang').focus();
  $('#mute').onclick = () => { sound.muted = !sound.muted; $('#mute').setAttribute('aria-pressed', String(sound.muted)); };
  $('#write').onsubmit = (e) => {
    e.preventDefault(); e.stopPropagation();
    const field = $<HTMLInputElement>('#write input'), text = field.value.trim();
    if (!text || dc.readyState !== 'open') return;
    field.value = ''; line('typed' + lines.size, 'customer').text = text; show();
    if (answering) send({ type: 'response.cancel' });
    send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } });
    send({ type: 'response.create' });
  };
  sound.autoplay = true;
  pc.ontrack = (e) => { sound.srcObject = e.streams[0]; };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') void end('השיחה התנתקה. אפשר להתחיל שוב.'); };
  dc.onclose = () => void end('השיחה הסתיימה.');
  dc.onopen = () => { status('אפשר לדבר איתי'); send({ type: 'response.create' }); }; // the agent speaks first
  dc.onmessage = (e) => heard(JSON.parse(e.data));
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    if (ended) { mic?.getTracks().forEach((t) => t.stop()); pc.close(); return; }
    if (mic) pc.addTrack(mic.getAudioTracks()[0], mic); else { pc.addTransceiver('audio', { direction: 'recvonly' }); toast('אין גישה למיקרופון. אפשר להקליד לסוכן.'); }
    await pc.setLocalDescription(await pc.createOffer());
    const call = await api<{ id: string; sdp: string; seconds: number }>('POST', url + '/voice', { sdp: pc.localDescription!.sdp });
    id = call.id;
    if (ended) { pc.close(); return; }
    timer = window.setTimeout(() => void end('השיחה הגיעה לאורך המרבי. התכנון נשמר, ואפשר להמשיך בכפתורים.'), call.seconds * 1000);
    await pc.setRemoteDescription({ type: 'answer', sdp: call.sdp });
  } catch (e) { void end((e as Error).message); }
}
