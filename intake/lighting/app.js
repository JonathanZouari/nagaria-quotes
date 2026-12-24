import { QS } from './questions.js';
const $ = (i) => document.getElementById(i), esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KEY = 'nagaria-light-v1', still = matchMedia('(prefers-reduced-motion:reduce)');
let ans = {}, step = 0, db = null, S = null, started = false;
const dirty = new Set();
const picked = (q) => q.o.find((o) => o[0] === ans[q.k]?.choice);
/* An open question shows its recommended option. */
const chosen = (over = {}) => ({ ...Object.fromEntries(QS.map((q) => [q.k, picked(q)?.[0] ?? q.rec])), ...over });
const clean = (a) => ({ choice: typeof a?.choice === 'string' ? a.choice : '', text: typeof a?.text === 'string' ? a.text.slice(0, 2000) : '' });

/* ---------- the live wardrobe ---------- */
const VIEWS = { cell: { az: 0.12, zoom: 2.3, y: 0.45, up: -0.02 }, hang: { az: 0.2, zoom: 1.25, up: 0.03 }, whole: { az: 0.35 }, door: { az: 0.3 }, closed: { az: 0.3 }, fade: { az: 0.05, zoom: 1.25, up: 0.05 } };
let on = 1, onT = 1, u = [2, 2, 2, 2, 2, 2], uT = 2, targets = u.slice(), bare = true, view = { ...VIEWS.cell }, need = true, last = 0, waits = [];
const later = (f, ms) => waits.push(setTimeout(f, still.matches ? 0 : ms));
const want = (list) => { targets = list; if (still.matches) u = list.slice(); need = true; };
const setOn = (v) => { onT = v ? 1 : 0; if (still.matches) on = onT; need = true; ui(); };
const all = (v) => Array(6).fill(v), state = () => ({ ...chosen(), on, u, bare, view });

/* Plays the moment that the open question is about. */
function play() {
  waits.forEach(clearTimeout); waits = [];
  const q = QS[step], c = chosen(), v = q?.view ?? 'whole';
  view = { ...VIEWS[v] }; bare = ['cell', 'hang', 'whole'].includes(v); need = true;
  if (bare) { u = all(2); want(all(2)); if (v === 'whole' && q?.k === 'room' && !still.matches) { on = 0; } setOn(1); return; }
  u = all(0); targets = all(0);
  if (v === 'closed') { if (!still.matches) on = 0; setOn(0); later(() => press(true), 700); return; }
  on = 1; setOn(1);
  later(() => want(v === 'fade' ? [0, 0, 2, 2, 0, 0] : c.door === 'one' ? [0, 0, 2, 0, 0, 0] : all(2)), 700);
}
function press(v) { setOn(v); if (v && !bare && chosen().closed === 'open') want(all(2)); }
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - last) / 1000); last = t; if (!S) return;
  const go = (a, b, s) => (a === b ? a : (need = true, a < b ? Math.min(b, a + s * dt) : Math.max(b, a - s * dt)));
  on = go(on, onT, 1.6); u = u.map((x, i) => go(x, targets[i], targets[i] ? 1.15 : 2.2));
  if (!need || document.hidden) return; need = false; S.render(state(), $('gl').clientWidth, $('gl').clientHeight, Math.min(2, devicePixelRatio || 1));
}
let drag = null, moved = 0;
$('gl').addEventListener('pointerdown', (e) => { drag = e.clientX; moved = 0; $('gl').setPointerCapture(e.pointerId); });
$('gl').addEventListener('pointermove', (e) => { if (drag === null) return; const d = e.clientX - drag; drag = e.clientX; moved += Math.abs(d); view.az = Math.max(-1.05, Math.min(1.05, view.az + d * 0.006)); need = true; });
$('gl').addEventListener('pointercancel', () => { drag = null; });
$('gl').addEventListener('pointerup', (e) => { drag = null; if (moved > 5 || !S || bare) return; const r = $('gl').getBoundingClientRect(); flip(S.doorAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)); });
$('gl').addEventListener('keydown', (e) => { const d = { ArrowLeft: 0.15, ArrowRight: -0.15 }[e.key]; if (d) { e.preventDefault(); view.az = Math.max(-1.05, Math.min(1.05, view.az + d)); need = true; } });
function flip(i) { if (i < 0) return; const v = targets[i] ? 0 : 2; want(chosen().door === 'one' ? targets.map((x, j) => (j === i ? v : x)) : all(v)); }
new ResizeObserver(() => { need = true; }).observe($('gl'));
$('replay').onclick = play;
$('doors').onclick = () => { if (bare) { bare = false; u = all(0); want(all(0)); } else { const v = targets.some(Boolean) ? 0 : 2; want(all(v)); } ui(); };
$('stage').addEventListener('click', (e) => { if (e.target.closest('[data-light]')) press(!onT); });

/* The switch and the price bar follow the answers about them. */
const BAR = { view: 'תאורה להמחשה, לא כלולה במחיר', ask: 'ביקשתם תאורה. הנגר יוסיף מחיר', price: 'כולל תאורה, לפי המחירון של הנגר' };
const LAMP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10l3 9H4zM12 13v7M8 20h8"/></svg>';
const sw = (cls = '') => `<button type="button" class="light ${cls}" data-light aria-pressed="${!!onT}">${LAMP}תאורה</button>`;
function ui() {
  const c = chosen(), had = document.activeElement?.hasAttribute?.('data-light');
  $('tools').innerHTML = c.place === 'tools' ? sw() : ''; $('float').innerHTML = c.place === 'float' ? sw('big') : '';
  $('mini').hidden = c.place !== 'panel'; $('mini').innerHTML = c.place === 'panel' ? `<b>פרזול</b><span>✓ טריקה שקטה</span>${sw()}` : '';
  $('bar').textContent = onT ? BAR[c.price] : 'התאורה כבויה'; $('doors').textContent = bare || !targets.some(Boolean) ? (bare ? 'הצגת הדלתות' : 'פתיחת הדלתות') : 'סגירת הדלתות';
  if (had) document.querySelector('[data-light]')?.focus();
}

/* ---------- small pictures on the cards ---------- */
function thumbState(q, v) {
  const c = chosen({ [q.k]: v }), T = { ...c, on: 1, u: all(2), bare: true, view: VIEWS[q.view] };
  if (q.view === 'whole') T.view = { az: 0.3 };
  if (q.view === 'cell') T.view = { az: 0.12, zoom: 3.6, y: 0.42, up: -0.05 };
  if (q.view === 'door') Object.assign(T, { bare: false, u: v === 'one' ? [0, 0, 2, 0, 0, 0] : v === 'all' ? all(2) : [0.5, 0.5, 2, 2, 0.5, 0.5], closed: 'dark' });
  if (q.view === 'closed') Object.assign(T, { bare: false, u: all(v === 'open' ? 2 : 0) });
  if (q.view === 'fade') Object.assign(T, { bare: false, closed: 'dark', u: [0, 0, 1, 1, 0, 0].map((x) => x * (v === 'along' ? 0.8 : 0.98)), view: { az: 0, zoom: 1.7, up: 0.02 } });
  return T;
}
const over = (q, v) => (q.ui === 'place' ? { tools: `<i class="row"><s></s><s></s><em>${LAMP}תאורה</em></i>`, float: `<i class="corner"><em>${LAMP}תאורה</em></i>`, panel: `<i class="side"><b>פרזול</b><s></s><em>${LAMP}תאורה</em></i>` }[v] : q.ui === 'price' ? `<i class="foot">${BAR[v]}</i>` : '');
function thumbs() {
  const q = QS[step]; if (!q || !S) return;
  q.o.forEach(([v], j) => S.thumb(thumbState(q, v), $(`c${j}`))); need = true;
}

/* ---------- questions ---------- */
function draw(focus) {
  const q = QS[step];
  $('steps').innerHTML = QS.map((x, i) => `<button type="button" data-go="${i}" class="${ans[x.k]?.choice || ans[x.k]?.text ? 'on' : ''}" ${i === step ? 'aria-current="step"' : ''} aria-label="שאלה ${i + 1}: ${esc(x.q)}${picked(x) ? ', נענתה' : ''}">${i + 1}</button>`).join('') + `<button type="button" data-go="${QS.length}" class="end" ${step === QS.length ? 'aria-current="step"' : ''}>סיכום</button>`;
  if (q) {
    $('q').innerHTML = `<p class="part">${q.part}, שאלה ${step + 1} מתוך ${QS.length}</p><h2 id="title" tabindex="-1">${q.q}</h2><p>${q.w}</p>
<div class="cards" role="radiogroup" aria-labelledby="title">${q.o.map(([v, name, what, pro, con], j) => `<label class="card"><span class="vis"><canvas id="c${j}" width="480" height="340"></canvas>${over(q, v)}</span><span class="txt"><span class="name"><input type="radio" name="o" id="o${j}" value="${v}" ${ans[q.k]?.choice === v ? 'checked' : ''}><b>${name}</b>${v === q.rec ? '<small>ההמלצה שלי</small>' : ''}</span><span>${what}</span><span class="pro">${pro}</span><span class="con">${con}</span></span></label>`).join('')}</div>
<label class="free" for="text">משהו להוסיף? שילוב, רעיון אחר או פרטים<textarea id="text" rows="2" maxlength="2000"></textarea></label>
<div class="nav"><button type="button" data-go="${step - 1}" ${step ? '' : 'disabled'}>הקודמת</button><button type="button" class="go" data-go="${step + 1}">${step < QS.length - 1 ? 'לשאלה הבאה' : 'לסיכום'}</button></div>`;
    $('text').value = ans[q.k]?.text ?? '';
  } else {
    const n = QS.filter((x) => picked(x)).length;
    $('q').innerHTML = `<p class="part">סיכום</p><h2 id="title" tabindex="-1">${n === QS.length ? 'הכול נבחר' : `נבחרו ${n} מתוך ${QS.length}`}</h2><p>הדגם מציג את כל הבחירות יחד. ${n === QS.length ? '' : 'במה שלא נבחר מוצגת ההמלצה שלי. '}כשתסיימו, כתבו לי בצ׳אט "סיימנו".</p>
<ul class="sum">${QS.map((x, i) => { const p = picked(x), t = ans[x.k]?.text; return `<li><button type="button" data-go="${i}"><span>${x.q}</span><b class="${p ? '' : 'no'}">${p ? p[1] : 'עוד לא נבחר'}</b>${t ? `<em>${esc(t)}</em>` : ''}</button></li>`; }).join('')}</ul>
<div class="nav"><button type="button" data-go="${QS.length - 1}">חזרה לשאלות</button><button type="button" class="go" id="copy">העתקת הסיכום</button></div><textarea id="out" readonly hidden rows="8" aria-label="הסיכום כטקסט"></textarea>`;
  }
  ui(); thumbs(); play(); if (focus) { $('title').focus({ preventScroll: true }); $('q').scrollIntoView({ block: 'nearest' }); }
}
const summary = () => 'תאורת לילה בארון, הבחירות שלנו\n\n' + QS.map((q, i) => `${i + 1}. ${q.q}\n${picked(q)?.[1] ?? '(עוד לא נבחר)'}${ans[q.k]?.text ? '\n' + ans[q.k].text : ''}`).join('\n\n');
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go !== undefined) { step = Math.max(0, Math.min(QS.length, +b.dataset.go)); keep(); draw(true); }
  if (b.id === 'copy') { try { await navigator.clipboard.writeText(summary()); b.textContent = 'הועתק'; } catch { $('out').hidden = false; $('out').value = summary(); $('out').select(); } }
});
$('q').addEventListener('change', (e) => { if (e.target.name === 'o') { set({ choice: e.target.value }); $('steps').children[step].classList.add('on'); play(); } });
$('q').addEventListener('input', (e) => { if (e.target.id === 'text') set({ text: e.target.value }); });

/* ---------- saving: this browser at once, the shared store after a moment ---------- */
const pack = () => ({ ans, step, dirty: [...dirty] });
const say = (t) => { $('status').textContent = t; };
function keep() { try { localStorage.setItem(KEY, JSON.stringify(pack())); return true; } catch { return false; } }
let timer = 0, busy = false;
function set(part) { const k = QS[step].k; ans[k] = { ...clean(ans[k]), ...part }; dirty.add(k); const ok = keep(); say(db ? 'שומר…' : ok ? 'נשמר בדפדפן הזה' : 'לא נשמר. העתיקו את הסיכום בסוף'); clearTimeout(timer); timer = setTimeout(flush, 600); }
async function flush() {
  if (!db || busy) return; busy = true;
  try { for (const k of [...dirty]) { const a = clean(ans[k]); await db.doc('answers/' + k).set(a); const b = clean(ans[k]); if (a.choice === b.choice && a.text === b.text) dirty.delete(k); } keep(); busy = false; if (dirty.size) return void flush(); say('נשמר'); }
  catch { busy = false; say('השמירה המשותפת נכשלה. הבחירות שמורות בדפדפן הזה'); }
}
async function connect() {
  try { db = await window.claude?.use?.('db') || null; } catch { db = null; }
  if (!db) { say('נשמר בדפדפן הזה'); return; }
  db.collection('answers').onSnapshot((s) => {
    let redraw = false;
    for (const d of s.docs) {
      const q = QS.find((x) => x.k === d.id); if (!q || dirty.has(d.id)) continue;
      const a = clean(d.data()), b = clean(ans[d.id]); if (a.choice === b.choice && a.text === b.text) continue;
      ans[d.id] = a; redraw = true;
    }
    if (redraw) { keep(); if (document.activeElement?.id !== 'text') draw(); }
    if (!dirty.size) say('נשמר');
  }, () => say('אין חיבור לשמירה המשותפת. הבחירות שמורות בדפדפן הזה'));
  void flush();
}
function restore(s) { if (!s || typeof s !== 'object') return; for (const q of QS) if (s.ans?.[q.k]) ans[q.k] = clean(s.ans[q.k]); step = Math.max(0, Math.min(QS.length, s.step | 0)); (Array.isArray(s.dirty) ? s.dirty : []).forEach((k) => QS.some((q) => q.k === k) && dirty.add(k)); }

try { restore(JSON.parse(localStorage.getItem(KEY))); } catch { /* first visit, or storage is blocked */ }
const hot = window.claude?.hot;
hot?.snapshot?.(pack); hot?.ready?.((s) => { restore(s); if (started) draw(); });
if (/^#q\d+$/.test(location.hash)) step = Math.min(QS.length, +location.hash.slice(2) - 1);
$('calm').hidden = !still.matches; still.addEventListener('change', () => { $('calm').hidden = !still.matches; });
started = true; draw(); requestAnimationFrame(frame); void connect();
import('./scene.js').then(({ createScene }) => { S = createScene($('gl')); $('wait').remove(); thumbs(); play(); })
  .catch(() => { $('wait').textContent = 'הדגם התלת־ממדי לא נטען בדפדפן הזה. אפשר לענות לפי התיאורים.'; });
