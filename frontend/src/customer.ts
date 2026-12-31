import { api, type Action, type CustomerProject, type Design } from './api';
import { isStill } from './access';
import { COMMANDS, listen, match, plannerAction, speechAvailable, stopListening } from './commands.js';
import { noa } from './chat';
import { PRIVACY } from './home';
import { $, announce, arrive, clothesPref, clothesShown, cm, dl, DOORS, draw, esc, facts, FINISHES, inside, issueNotes, MATERIALS, money, mount, nav, range, samePage, setClothes, toast, val, view, type Handlers } from './ui';
import { ROOMS, TONES } from './view3d.js';
import { clampHeight, HEIGHT, reach, tooHigh } from './figure.js';
import { mountVoice, stopVoice, tellVoice } from './voice';

let P: CustomerProject, url = '', past: Design[] = [], cell = 0, doors = 0, error: { id: string; text: string; value: string } | null = null, hot = '', hotTimer = 0;
/* The woman beside the wardrobe. Kept in memory only: her height is never sent or stored. */
let person = { shown: true, cm: HEIGHT.start, up: false, doorsBefore: 0 };

export async function customer(token: string): Promise<Handlers> {
  const current = samePage(), path = '/p/' + token, loaded = await api<CustomerProject>('GET', path);
  if (!current()) return {};
  url = path; P = loaded; past = []; cell = 0; doors = 0; error = null; person = { shown: true, cm: HEIGHT.start, up: false, doorsBefore: 0 }; typing = ''; handlers = none;
  return screen();
}
const none: Handlers = {};
let handlers = none;
/** One set of listeners that always points at the screen now showing. */
const live: Handlers = { click: (e) => handlers.click?.(e), change: (e) => handlers.change?.(e), submit: (e) => handlers.submit?.(e) };
function show(next: () => Handlers): Handlers { const again = handlers !== none; scrollTo(0, 0); handlers = next(); arrive(again); return live; }
function callButton() {
  nav(P.consent && P.status !== 'rejected' ? `<button type="button" class="end" id="call" ${P.callAsked ? 'aria-disabled="true"' : ''}>${P.callAsked ? 'נחזור אליכם בטלפון' : 'רוצים שנתקשר?'}</button>` : '');
  document.getElementById('call')?.addEventListener('click', async () => {
    if (P.callAsked) return;
    // Only the button changes, so whatever is typed on the page stays.
    try { P = { ...P, callAsked: (await api<CustomerProject>('POST', url + '/call', {})).callAsked }; callButton(); $('#call').focus(); toast('קיבלנו. נחזור אליכם בטלפון.'); } catch (e) { toast((e as Error).message); }
  });
}
function screen(): Handlers {
  callButton();
  if (!['draft', 'changes'].includes(P.status)) stopVoice();
  if (!P.consent) return show(consent);
  if (P.status === 'draft' && P.noa && !noaSeen()) return show(askNoa);
  return show({ draft: plan, changes: plan, waiting, rejected: waiting, sent: quote, approved: quote }[P.status]);
}
/* Noa opens once by herself. After that she is one button away on the planning screen. */
const noaSeen = () => { try { return sessionStorage.getItem('noa:' + url) !== null; } catch { return true; } };
function askNoa(): Handlers {
  stopVoice();
  return noa({
    project: P, url,
    async apply(patch) {
      await change(() => ({ type: 'set', patch }));
      return Object.entries(patch).every(([k, v]) => JSON.stringify(P.design[k as keyof Design]) === JSON.stringify(v));
    },
    done() { try { sessionStorage.setItem('noa:' + url, '1'); } catch { /* she will open again, and can be skipped */ } show(plan); },
  });
}
async function send(path: string, body: object, done = '') {
  const current = samePage();
  try { const next = await api<CustomerProject>('POST', url + path, body); if (!current()) return; P = next; screen(); if (done) toast(done); } catch (e) { toast((e as Error).message); }
}

function consent(): Handlers {
  $('#app').innerHTML = `<form class="narrow"><h1>שלום ${esc(P.name)}</h1><p>הנגרייה פתחה לכם דף לתכנון הארון.</p><p class="small muted">${PRIVACY}</p><button class="go">קראתי, אפשר להתחיל</button></form>`;
  return { submit: () => void send('/consent', {}) };
}

/* ---------- plan ---------- */
const NUMS = { width: 'רוחב', height: 'גובה', depth: 'עומק' } as const;
const isNum = (id: string): id is keyof typeof NUMS => id in NUMS;
const num = (id: string, label: string, v: string | number, sub = '') => {
  const bad = error?.id === id ? error : null;
  return `<div class="num"><label for="${id}">${label}${sub && `<small>${sub}</small>`}</label><button type="button" data-step="${id}:1" aria-label="${label}, יותר">+</button><input id="${id}" data-num inputmode="decimal" value="${esc(bad?.value ?? v)}" ${bad ? 'aria-invalid="true"' : ''}><button type="button" data-step="${id}:-1" aria-label="${label}, פחות">−</button></div>${bad ? `<p class="note block" role="alert">${esc(bad.text)}</p>` : ''}`;
};
const seg = (key: 'doors' | 'material' | 'finish', label: string, options: Record<string, string>) => `<div class="seg" role="group" aria-label="${label}" style="margin-bottom:14px">${Object.entries(options).map(([v, t]) => `<button type="button" data-set="${key}:${v}" aria-pressed="${P.design[key] === v}">${t}</button>`).join('')}</div>`;
const notes = (match: RegExp) => P.issues.map((x, i) => (match.test(x.code) ? `<div class="note ${x.level}"><b>${x.level === 'block' ? 'אי אפשר לבנות כך. ' : 'כדאי לדעת: '}</b>${esc(x.message)}<div>${x.fixes.map((f, j) => `<button type="button" data-fix="${i}:${j}">${esc(f.label)}</button>`).join('')}</div></div>` : '')).join('');

/** What is different between two designs, in the words a screen reader says. */
function whatChanged(a: Design, b: Design): string {
  const said = Object.entries(NUMS).filter(([k]) => a[k as keyof typeof NUMS] !== b[k as keyof typeof NUMS]).map(([k, t]) => `${t} ${cm(b[k as keyof typeof NUMS])} ס״מ`);
  const named = [['doors', DOORS], ['material', MATERIALS], ['finish', FINISHES]] as const;
  for (const [k, names] of named) if (a[k] !== b[k]) said.push(`${k === 'finish' ? 'חזית: ' : ''}${(names as Record<string, string>)[b[k]]}`);
  if (a.tone !== b.tone) said.push(`גוון ${TONES[b.tone as keyof typeof TONES].name}`);
  if (a.softClose !== b.softClose) said.push(b.softClose ? 'נוספה טריקה שקטה' : 'הוסרה טריקה שקטה');
  if (a.thickShelves !== b.thickShelves) said.push(b.thickShelves ? 'מדפים מחוזקים' : 'מדפים רגילים');
  if (a.sections.length !== b.sections.length) said.push(b.sections.length === 1 ? 'תא אחד' : `${b.sections.length} תאים`);
  else b.sections.forEach((s, i) => { if (JSON.stringify(s) !== JSON.stringify(a.sections[i])) said.push(`תא ${i + 1}: ${inside(s)}`); });
  return said.join(', ');
}
const rangeText = (d: CustomerProject) => Object.assign(document.createElement('span'), { innerHTML: range(d) }).textContent;

/* Changes run one after another, each on the result of the one before, so fast clicks are never lost. */
let line: Promise<unknown> = Promise.resolve();
const change = (make: () => Action | Design, id = '', undo = false) => step(() => { const what = make(); return 'type' in what ? api('POST', url + '/action', what) : api('PUT', url + '/design', what); }, id, undo);
/** With `quiet` the voice agent is the one who asked: it says what happened, and gets the error instead of the page. */
function step(run: () => Promise<CustomerProject>, id = '', undo = false, quiet = false): Promise<string> {
  const current = samePage();
  const done = line.then(async (): Promise<string> => {
    if (!current()) return 'הדף נסגר.';
    let failed = '';
    const before = P.design, warned = P.issues.map((x) => x.message);
    try {
      const next = await run();
      if (!current()) return 'הדף נסגר.';
      P = next;
      error = null;
      const said = whatChanged(before, P.design), news = P.issues.filter((x) => !warned.includes(x.message)).map((x) => ` שימו לב: ${x.message}`).join('');
      if (said && !quiet) tellVoice(said + news);
      if (quiet) for (const k of Object.keys(NUMS)) if (before[k as keyof typeof NUMS] !== P.design[k as keyof typeof NUMS]) mark(k);
      if (said && !quiet) announce(`${said}. ${P.range ? 'טווח מחיר: ' : ''}${rangeText(P)}.${news}`);
      if (!undo && said) past = [...past, before].slice(-30);
      cell = Math.min(cell, P.design.sections.length - 1);
    } catch (e) {
      const text = failed = (e as Error).message;
      const field = document.getElementById(id) as HTMLInputElement | null;
      if (quiet) { /* the agent explains it */ } else if (field) error = { id, text, value: field.value }; else toast(text);
    }
    if (document.getElementById('panel')) panel(); else if (quiet && !failed) refill(before);
    return failed;
  });
  line = done;
  return done;
}
/** Looks at the history only when its turn comes, and forgets a step only once it is really undone. */
const undoLast = (quiet = false) => step(async () => {
  const last = past.at(-1);
  if (!last) { if (quiet) throw new Error('אין שינוי לבטל.'); return P; }
  const { address, floor, elevator, targetDate, budget, budgetUnknown, notes: text } = P.design;
  const next = await api<CustomerProject>('PUT', url + '/design', { ...last, address, floor, elevator, targetDate, budget, budgetUnknown, notes: text });
  past = past.slice(0, -1);
  return next;
}, '', true, quiet);

/* ---------- voice agent ---------- */
async function voiceTool(name: string, args: object): Promise<object> {
  if (name === 'undo') { const failed = await undoLast(true); if (failed) return { error: failed }; }
  if (name === 'open_summary') {
    await line;
    if (error || typing) return { error: 'הלקוח עוד ממלא שדה במסך, או שיש בו ערך לא תקין. צריך לסיים אותו קודם.' };
    if (document.getElementById('panel')) show(summary);
  }
  const local = name === 'undo' || name === 'open_summary';
  let result: object = {};
  const failed = await step(async () => { const r = await api<{ project: CustomerProject; result: object }>('POST', url + '/voice/tool', { name: local ? 'get_wardrobe' : name, args: local ? {} : args }); result = r.result; return r.project; }, '', false, true);
  if (failed) return { error: failed };
  if (name === 'request_call') callButton();
  return result;
}
const voice = (host: string) => mountVoice(host, { url, project: () => P, tool: voiceTool });
function valueOf(id: string, d: Design): number {
  if (isNum(id)) return d[id] / 10;
  const m = /^(shelves|drawers)(\d+)$/.exec(id);
  if (!m) return d.sections.length;
  const s = d.sections[+m[2]];
  if (!s) throw new Error('התא הזה כבר הוסר.');
  return s[m[1] as 'shelves' | 'drawers'];
}
function numberAction(id: string, v: number): Action {
  if (isNum(id)) return { type: 'set', patch: { [id]: Math.round(v * 10) } };
  const m = /^(shelves|drawers)(\d+)$/.exec(id);
  return m ? { type: 'section', index: +m[2], patch: { [m[1]]: Math.round(v) } } : { type: 'sectionCount', count: Math.round(v) };
}
function mark(id: string) { if (!isNum(id)) return; hot = id; clearTimeout(hotTimer); hotTimer = window.setTimeout(() => { hot = ''; draw(P); }, 1500); }

/* The panel is rebuilt after every answer, but never under a finger or over a half-typed number. */
let typing = '', held = false, waitingToDraw = false;
addEventListener('pointerdown', () => { held = true; }, true);
for (const up of ['pointerup', 'pointercancel']) addEventListener(up, () => { held = false; catchUp(); }, true);
function catchUp() { if (waitingToDraw) setTimeout(() => { if (waitingToDraw && document.getElementById('panel')) panel(); }); }

function panel() {
  const undo = $<HTMLButtonElement>('#undo'); $('#pricebar strong').innerHTML = range(P);
  if (!past.length && document.activeElement === undo) $('#doors').focus(); // a disabled button drops the keyboard
  undo.disabled = !past.length;
  draw(P); reachText();
  waitingToDraw = held || typing !== '';
  if (waitingToDraw) return;
  const d = P.design, focused = document.activeElement as HTMLElement | null, p = $('#panel'), had = p.contains(focused), key = ['step', 'set', 'tone'].find((k) => focused?.dataset[k]), id = focused?.id, top = p.scrollTop;
  p.innerHTML = `<section><h2 class="h3">מידות</h2>${Object.entries(NUMS).map(([k, t]) => num(k, t, cm(d[k as keyof typeof NUMS]), 'ס״מ, משוערת')).join('')}${notes(/^(tall|hang)$/)}</section>
<section><h2 class="h3">דלתות</h2>${seg('doors', 'דלתות', DOORS)}${notes(/^sliding$/)}</section>
<section><h2 class="h3">חומר וגוון</h2><div class="tiles" role="group" aria-label="גוון">${Object.entries(TONES).map(([k, t]) => `<button type="button" data-tone="${k}" aria-pressed="${d.tone === k}"><i aria-hidden="true" style="background:repeating-linear-gradient(91deg,#0000 0 7px,#00000012 7px 9px,#0000 9px 16px),${t.c}">${d.tone === k ? '✓' : ''}</i>${t.name}</button>`).join('')}</div><b>סוג הלוח</b>${seg('material', 'סוג הלוח', MATERIALS)}<b>חזית</b>${seg('finish', 'חזית', FINISHES)}</section>
<section><h2 class="h3">חלוקה פנימית</h2>${num('count', 'תאים', d.sections.length)}${notes(/^(span|narrow|full)/)}
${d.sections.map((s, i) => `<div class="cell${cell === i ? ' on' : ''}" id="cell${i}" role="group" aria-labelledby="cellname${i}"><b id="cellname${i}">תא ${i + 1}${i ? '' : ' (מימין)'}</b><label class="chk"><input type="checkbox" id="rod${i}" ${s.rod ? 'checked' : ''}>תלייה</label>${num('shelves' + i, 'מדפים', s.shelves)}${num('drawers' + i, 'מגירות', s.drawers)}</div>`).join('')}</section>
<section style="border:0"><h2 class="h3">פרזול</h2><label class="chk"><input type="checkbox" id="softClose" ${d.softClose ? 'checked' : ''}>טריקה שקטה לדלתות ולמגירות</label><label class="chk"><input type="checkbox" id="thickShelves" ${d.thickShelves ? 'checked' : ''}>מדפים מחוזקים</label></section>`;
  p.scrollTop = top;
  // The button that was pressed is a new element now. One that is gone, such as a fix that worked, hands over to the panel.
  if (had) ((key ? p.querySelector<HTMLElement>(`[data-${key}="${focused!.dataset[key]}"]`) : id ? document.getElementById(id) : null) ?? p).focus({ preventScroll: true });
}
function dims(project: (x: number, y: number, z: number) => [number, number]) {
  const svg = document.querySelector('.dims'), i = view?.info; if (!svg || !i) return;
  const { W, H, D } = i, z = D / 2, o = 0.14, d = P.design;
  const lines: [string, [number, number, number], [number, number, number], string][] = [
    ['width', [-W / 2, -H / 2 - o, z], [W / 2, -H / 2 - o, z], cm(d.width)],
    ['height', [W / 2 + o, -H / 2, z], [W / 2 + o, H / 2, z], cm(d.height)],
    ['depth', [-W / 2 - o * 0.6, -H / 2 - o * 0.4, z], [-W / 2 - o * 0.6, -H / 2 - o * 0.4, -z], cm(d.depth)]];
  svg.innerHTML = lines.map(([k, a, b, t]) => {
    const [x1, y1] = project(...a), [x2, y2] = project(...b), x = (x1 + x2) / 2, y = (y1 + y2) / 2, len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 46) return '';
    const nx = (-(y2 - y1) / len) * 6, ny = ((x2 - x1) / len) * 6;
    return `<g class="${hot === k ? 'hot' : ''}"><path d="M${x1} ${y1}L${x2} ${y2}M${x1 - nx} ${y1 - ny}l${2 * nx} ${2 * ny}M${x2 - nx} ${y2 - ny}l${2 * nx} ${2 * ny}"/><rect x="${x - 24}" y="${y - 12}" width="48" height="24"/><text x="${x}" y="${y}">${t}</text></g>`;
  }).join('') + marks(project);
}
const high = () => { const i = view?.info; return i && person.shown ? tooHigh(i.parts, i.H, person.cm / 100) : []; };
/* A striped band on the front edge of every shelf and rod out of reach, while the inside can be seen. */
function marks(project: (x: number, y: number, z: number) => [number, number]) {
  if (doors) return '';
  return '<defs><pattern id="stripes" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8"/><path d="M0 0V8"/></pattern></defs>' + high().map(({ s, p }: { s: number[]; p: number[] }) => {
    const y = p[1] + s[1] / 2, z = p[2] + s[2] / 2, at = [[-1, 0.02], [1, 0.02], [1, -0.05], [-1, -0.05]].map(([q, dy]) => project(p[0] + q * s[0] / 2, y + dy, z));
    const x = (at[0][0] + at[1][0]) / 2, mid = (at[0][1] + at[1][1] + at[2][1] + at[3][1]) / 4, wide = Math.abs(at[1][0] - at[0][0]) > 56;
    return `<g class="high"><polygon points="${at.join(' ')}"/>${wide ? `<rect x="${x - 36}" y="${mid - 10}" width="72" height="20" rx="4"/><text x="${x}" y="${mid}">גבוה מדי</text>` : ''}</g>`;
  }).join('');
}
function reachText() {
  const out = document.getElementById('reach'); if (!out) return;
  const n = high().length;
  out.textContent = `הישג כ־${Math.round(reach(person.cm))} ס״מ. ${n ? `מדפים ומוטות גבוהים מדי: ${n}` : 'הכול בהישג יד'}`;
}
/* Shows her, or takes her away, with the buttons that go with her. */
function setPerson() {
  view?.person(person.shown ? { h: person.cm / 100, up: person.up } : null);
  $('#woman').textContent = person.shown ? 'הסתרת הדמות' : 'הצגת הדמות';
  $('#hand').textContent = person.up ? 'להוריד יד' : 'להרים יד';
  $('#person').hidden = !person.shown || !view; $('#woman').hidden = !view;
  reachText();
}
/* One sentence, one command: it presses the matching button and lights it up. */
function command(said: string) {
  if (!document.getElementById('commands')) return stopListening(); // the customer left the planner
  const i = match(said);
  if (i < 0) return toast(`לא זוהתה פקודה: "${said.trim()}"`);
  runCommand(i);
}
/* Lights the command's own button and presses the planner's. */
function runCommand(i: number) {
  const { button, press } = plannerAction(i, { doorsShut: !!doors, clothes: clothesShown(), light: $('#light').getAttribute('aria-pressed') === 'true' });
  const b = $<HTMLButtonElement>(button), name = COMMANDS[i][0] as string;
  if (b.hidden || b.disabled) return toast(`${name}: אי אפשר כרגע`);
  for (const e of [b, $(`[data-cmd="${i}"]`)]) { e.classList.add('lit'); setTimeout(() => e.classList.remove('lit'), 2000); }
  toast('זוהתה: ' + name);
  // Leaving the screen waits a moment, so the light is seen.
  if (press) button === '#next' ? setTimeout(() => { if (b.isConnected) b.click(); }, 900) : b.click();
}
function toggleCommands(b: HTMLElement) {
  if (b.getAttribute('aria-pressed') === 'true') return stopListening();
  stopVoice(); // two listeners would both act on the same words
  listen(command, (why: string) => {
    b.setAttribute('aria-pressed', 'false'); const list = document.getElementById('cmds'); if (list) list.hidden = true;
    if (why && why !== 'aborted') toast(['not-allowed', 'service-not-allowed'].includes(why) ? 'אין גישה למיקרופון.' : `ההאזנה נעצרה. קוד השגיאה: ${why}`);
  });
  b.setAttribute('aria-pressed', 'true'); $('#cmds').hidden = false;
  toast('מקשיבים לפקודות. הדיבור נשלח לשירות הזיהוי של הדפדפן.');
}
function plan(): Handlers {
  $('#app').innerHTML = `<div class="plan"><h1 class="sr">תכנון הארון</h1><div id="panel" tabindex="-1" role="region" aria-label="אפשרויות הארון"></div><div id="right"><div id="view"><div class="tools"><button type="button" data-turn="0">מלפנים</button><button type="button" data-turn=".5">בזווית</button><button type="button" id="doors"></button><button type="button" id="clothes"></button><button type="button" id="pet">ליטוף החתול</button><button type="button" id="light" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10l3 9H4zM12 13v7M8 20h8"/></svg>תאורה</button><div id="room" hidden><label for="dark">החדר: <b id="roomname"></b></label><input type="range" id="dark" min="0" max="2" step="1" value="1"><small id="lightnote">להמחשה, לא כלול במחיר</small></div><button type="button" id="commands" aria-pressed="false">פקודות בקול</button><button type="button" id="woman"></button><button type="button" id="undo" class="undo">ביטול פעולה</button>${P.noa ? '<button type="button" id="noa-open">לדבר עם נועה</button>' : ''}</div><div class="stage" id="stage"><svg class="dims" aria-hidden="true"></svg></div></div><div id="cmds" role="group" aria-label="פקודות קוליות" hidden>${COMMANDS.map(([name], i) => `<button type="button" data-cmd="${i}">${name}</button>`).join('')}</div><div id="person"><button type="button" id="hand"></button><label for="tall">גובה (ס״מ)</label><input type="number" id="tall" min="${HEIGHT.min}" max="${HEIGHT.max}" value="${person.cm}"><small id="reach"></small></div></div><div id="pricebar"><span>טווח מחיר</span><strong></strong><span class="small">כולל מע״מ. סופי אחרי מדידה ואישור הנגר</span><button type="button" class="btn" id="next">לסיכום</button></div></div>`;
  const setDoors = (v: number) => { doors = v; view?.doors(v); $('#doors').textContent = v ? 'הצגת הפנים' : 'עם דלתות'; };
  const clothesText = () => { $('#clothes').textContent = clothesShown() ? 'הסתרת בגדים' : 'הצגת בגדים'; $('#pet').hidden = !view || !clothesShown(); };
  /* Only a picture: it is never saved, sent or priced. */
  const setLight = (on: boolean) => {
    const range = $<HTMLInputElement>('#dark'), room = (Object.keys(ROOMS) as (keyof typeof ROOMS)[])[+range.value];
    $('#light').setAttribute('aria-pressed', String(on)); $('#room').hidden = !on;
    $('#roomname').textContent = ROOMS[room].name; range.setAttribute('aria-valuetext', ROOMS[room].name);
    if (on) $('#stage').dataset.room = room; else delete $('#stage').dataset.room;
    view?.light(on ? room : null);
  };
  mount($('#stage'), { doors, swing: true, az: 0.5, zoom: true, after: dims, pick: (i: number) => { cell = i; panel(); $('#cell' + i).scrollIntoView({ block: 'center', behavior: isStill() ? 'auto' : 'smooth' }); } }, P, clothesPref());
  typing = ''; setDoors(doors); setLight(false); clothesText(); $('#clothes').hidden = !view; $('#commands').hidden = !speechAvailable(); stopListening(); setPerson(); panel(); voice('#right');
  $('#right').addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('#talk')) stopListening(); });
  $('#dark').addEventListener('input', () => setLight(true));
  $('#tall').addEventListener('change', (e) => { const t = e.target as HTMLInputElement; person.cm = clampHeight(t.valueAsNumber); t.value = String(person.cm); setPerson(); announce($('#reach').textContent!); });
  $('#panel').addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if ('num' in t.dataset) typing = t.id; });
  $('#panel').addEventListener('focusin', (e) => {
    const at = (e.target as HTMLElement).closest('.cell'); if (!at) return;
    cell = +at.id.slice(4); document.querySelectorAll('.cell').forEach((c) => c.classList.toggle('on', c === at));
  });
  $('#panel').addEventListener('focusout', () => { typing = ''; catchUp(); });
  return {
    click(e) {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      const D = b.dataset;
      if (D.step) { const [id, s] = D.step.split(':'); mark(id); void change(() => numberAction(id, valueOf(id, P.design) + Number(s)), id); }
      else if (D.set) { const [k, v] = D.set.split(':'); if (k === 'doors') setDoors(1); void change(() => ({ type: 'set', patch: { [k]: v } })); }
      else if (D.tone) { setDoors(1); void change(() => ({ type: 'set', patch: { tone: D.tone! } })); }
      else if (D.fix) { const [i, j] = D.fix.split(':').map(Number), { action } = P.issues[i].fixes[j]; void change(() => action); }
      else if (b.id === 'noa-open') void line.then(() => show(askNoa));
      else if (D.turn) view?.turn(+D.turn);
      else if (b.id === 'doors') setDoors(doors ? 0 : 1);
      else if (b.id === 'woman') {
        person.shown = !person.shown;
        if (person.shown) { person.doorsBefore = doors; setDoors(0); } else setDoors(person.doorsBefore);
        setPerson();
      } else if (b.id === 'hand') { person.up = !person.up; setPerson(); }
      else if (b.id === 'clothes') { setClothes(!clothesShown(), P); clothesText(); }
      else if (b.id === 'commands') toggleCommands(b);
      else if (D.cmd) runCommand(+D.cmd);
      else if (b.id === 'pet') {
        if ($('canvas.gl').dataset.cat === 'shelf') setDoors(0); // a cat behind shut doors cannot be seen
        if (view?.pet()) announce(isStill() ? 'החתול פוקח עין וחוזר לישון' : 'החתול פוקח עין, מתמתח וחוזר לישון');
      }
      else if (b.id === 'light') { const on = b.getAttribute('aria-pressed') !== 'true'; setLight(on); if (on) announce('להמחשה, לא כלול במחיר'); }
      else if (b.id === 'undo' && past.length) void undoLast();
      else if (b.id === 'next') void line.then(() => { if (error) toast(error.text); else show(summary); });
    },
    change(e) {
      const t = e.target as HTMLInputElement;
      if (t.id === 'dark' || t.id === 'tall') return; // neither the room nor the woman is part of the design
      if ('num' in t.dataset) {
        typing = '';
        const v = parseFloat(t.value.replace(',', '.'));
        if (!Number.isFinite(v)) { error = { id: t.id, text: 'צריך להקליד מספר', value: t.value }; panel(); return; }
        mark(t.id); void change(() => numberAction(t.id, v), t.id);
      } else if (t.id.startsWith('rod')) void change(() => ({ type: 'section', index: +t.id.slice(3), patch: { rod: t.checked } }));
      else void change(() => ({ type: 'set', patch: { [t.id]: t.checked } }));
    },
  };
}

/* ---------- summary ---------- */
/** The agent filled something in while the form is open. What the customer typed stays, unless the agent changed that very field. */
function refill(before: Design) {
  if (!document.getElementById('measure') || JSON.stringify(before) === JSON.stringify(P.design)) return;
  const typed = [...document.querySelectorAll<HTMLInputElement>('#app form :is(input,textarea)')].map(({ id, value, checked }) => ({ id, value, checked })), at = document.activeElement?.id, top = scrollY;
  handlers = summary();
  for (const { id, value, checked } of typed) if (before[id as keyof Design] === P.design[id as keyof Design]) Object.assign($(`#${id}`), { value, checked });
  scrollTo(0, top); if (at) document.getElementById(at)?.focus({ preventScroll: true });
}
function summary(): Handlers {
  const d = P.design, blocks = P.issues.filter((x) => x.level === 'block');
  $('#app').innerHTML = `<div class="split"><form class="side"><h1>עוד כמה פרטים, ושולחים</h1>${dl(facts(P))}<div><span class="muted">טווח מחיר</span><div class="big" style="font-size:2.25rem">${range(P)}</div><p class="small muted">כולל מע״מ. המחיר סופי רק אחרי מדידה ואישור הנגר.</p></div>
<label class="f">כתובת<input id="address" autocomplete="street-address" required maxlength="200" value="${esc(d.address)}"></label>
<div class="row"><label class="f" style="width:7rem">קומה<input id="floor" type="number" min="-2" max="60" required value="${d.floor ?? ''}"></label><label class="chk"><input type="checkbox" id="elevator" ${d.elevator ? 'checked' : ''}>יש מעלית שהארון נכנס אליה</label></div>
<label class="f">מתי תרצו אותו?<input id="targetDate" required maxlength="80" placeholder="למשל: אמצע מרץ" value="${esc(d.targetDate)}"></label>
<label class="f">תקציב בשקלים, אם יש<input id="budget" type="number" min="0" max="1000000" value="${d.budget ?? ''}"></label>
<label class="f">מתי נוח שנבוא למדוד?<input id="measure" maxlength="1000" placeholder="למשל: ראשון או שלישי אחרי 17:00"></label>
<label class="f">משהו שחשוב שנדע?<textarea id="notes" maxlength="1000">${esc(d.notes)}</textarea></label>
${issueNotes(blocks)}<div class="row"><button class="go" ${blocks.length ? 'disabled' : ''}>שליחה לנגרייה</button><button type="button" id="back">חזרה לתכנון</button></div></form><div class="stage"></div></div>`;
  mount($('.stage'), { doors: 1, az: 0.45 }, P); voice('.split');
  const details = (): Action => {
    const budget = val('#budget');
    return { type: 'set', patch: { address: val('#address'), floor: val('#floor') === '' ? null : Number(val('#floor')), elevator: $<HTMLInputElement>('#elevator').checked,
      targetDate: val('#targetDate'), budget: budget === '' ? null : Math.round(Number(budget)), budgetUnknown: budget === '', notes: val('#notes') } };
  };
  // In line with the agent's changes: each saves the whole wardrobe, so two at once would erase one another.
  const save = () => (line = line.then(async () => { P = await api('POST', url + '/action', details()); })) as Promise<void>;
  const settle = () => { line = line.catch(() => null); };
  return {
    async click(e) {
      if ((e.target as HTMLElement).id !== 'back') return;
      const saved = save(); settle();
      try { await saved; } catch (x) { toast((x as Error).message); return; }
      show(plan);
    },
    async submit() {
      $<HTMLButtonElement>('.side .go').disabled = true;
      const saved = save(), sent = saved.then(async () => { P = await api('POST', url + '/submit', { text: val('#measure') }); }); line = sent; settle();
      try { await sent; screen(); }
      catch (x) { toast((x as Error).message); const button = $<HTMLButtonElement>('.side .go'); button.disabled = false; button.focus(); }
    },
  };
}

/* ---------- after sending ---------- */
function waiting(): Handlers {
  const no = P.status === 'rejected';
  $('#app').innerHTML = `<div class="split"><div class="side"><h1>${no ? 'לא נוכל לבצע את ההזמנה הזאת' : 'קיבלנו, הנגר בודק את הארון'}</h1><p>${no ? 'אפשר להתקשר לנגרייה כדי לחשוב יחד על פתרון אחר.' : 'ניצור קשר כדי לתאם מדידה. המחיר הסופי יופיע בקישור הזה, אז כדאי לשמור אותו.'}</p>${dl(facts(P))}</div><div class="stage"></div></div>`;
  mount($('.stage'), { doors: 1, az: 0.45 }, P);
  return {};
}
function quote(): Handlers {
  const done = P.status === 'approved', total = P.total ?? 0;
  $('#app').innerHTML = `<div class="split"><div class="side"><h1>${done ? 'תודה, ההזמנה אצל הנגר' : `הארון של ${esc(P.name)}`}</h1><div><div class="big">${money(total)}</div><p class="muted">מחיר סופי, כולל מע״מ, הובלה והתקנה</p></div>
${done ? '<p>ניצור קשר כדי לתאם מועד התקנה.</p>' : '<div class="row"><button class="go" id="yes" style="font-size:1.25rem;padding:13px 28px">מאשרים ומתחילים</button><button type="button" id="edit">אני רוצה לשנות משהו</button></div><form id="changes" hidden style="display:none"><label class="f">מה לשנות?<textarea id="what" required maxlength="1000"></textarea></label><button style="margin-top:10px">שליחה לנגר</button></form>'}</div><div class="stage"></div></div>
<section class="in more"><div><h2 class="h3">מה כלול</h2>${dl(facts(P))}</div><div>${P.note ? `<h2 class="h3">הערת הנגר</h2><p style="white-space:pre-line">${esc(P.note)}</p>` : ''}</div><div><h2 class="h3">מה קורה עכשיו</h2><p>מאשרים, מתאמים מועד, והנגר מתחיל לחתוך.</p></div></section>`;
  mount($('.stage'), { doors: 1, az: 0.55 }, P);
  return {
    click(e) {
      const { id } = e.target as HTMLElement;
      if (id === 'yes') void send('/approve', { total });
      if (id === 'edit') { $('#changes').hidden = false; $('#changes').style.display = ''; $('#what').focus(); }
    },
    submit: () => void send('/changes', { text: val('#what') }, 'הבקשה נשלחה לנגר. אפשר גם לשנות את הארון כאן ולשלוח שוב.'),
  };
}
