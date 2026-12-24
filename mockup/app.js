import { applyAction, cm, DEFAULT_DESIGN, DEFAULT_RULES, DOORS, FINISHES, findIssues, geometry, LIMITS, MATERIALS, RULE_DEFS } from './engine/design.js';
import { calcLines, DEFAULT_PRICES, lineTotal, missingPrices, PRICE_DEFS, priceRange, sanityGap, totals } from './engine/pricing.js';
import { createView, TONES } from './view3d.js';

const $ = (q, r = document) => r.querySelector(q), app = $('#app');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const money = (n) => `<span class="nb">${n.toLocaleString('he-IL')} ₪</span>`;
const side = { rod: true, shelves: 1, drawers: 2 }, HERO = { ...DEFAULT_DESIGN, sections: [side, { rod: false, shelves: 5, drawers: 0 }, side] };
const fresh = () => ({ name: 'דנה', design: { ...HERO, address: 'הרצל 12, רמת גן', floor: 2, elevator: true, targetDate: 'אמצע מרץ', budget: 15000 }, tone: 'oak', past: [], cell: 0, doors: 0, lines: null, margin: DEFAULT_PRICES.marginPct, prices: DEFAULT_PRICES, rules: DEFAULT_RULES, status: 'draft', msgs: [{ who: 'it', t: 'שלום, אני סוכן אוטומטי של הנגרייה. ספרו לי על הקיר: כמה רוחב יש לכם?' }] });
let S = fresh();
const KEY = 'nagaria-mock-v1';
try { const saved = JSON.parse(localStorage.getItem(KEY)); if (saved?.design) S = { ...S, ...saved }; } catch {}
const set = (p) => { S = { ...S, ...p }; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const view = createView();
const say = (d) => `ארון ${cm(d.width)} על ${cm(d.height)} על ${cm(d.depth)} ס״מ, ${d.sections.length} תאים, ${geometry(d, S.rules).doorCount} ${DOORS[d.doors]}`;
const mount = (host, mode, d = S.design, tone = S.tone) => { if (!view) { host.innerHTML = '<p style="padding:40px">הדפדפן הזה לא מציג תלת־ממד.</p>'; return; } view.mount(host, mode); view.update(d, S.rules, tone, !mode.hero, say(d)); };
let toastT; const toast = (t) => { $('#toast')?.remove(); const e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); e.textContent = t; document.body.append(e); clearTimeout(toastT); toastT = setTimeout(() => e.remove(), 4500); };
const quote = () => { const lines = S.lines ?? calcLines(S.design, S.rules, S.prices); return { lines, ...totals(lines, S.margin, S.prices.vatPct ?? 0), missing: missingPrices(lines) }; };
const range = () => { const r = priceRange(S.design, S.rules, S.prices); return r ? `<span class="nb">${r.low.toLocaleString('he-IL')} עד ${r.high.toLocaleString('he-IL')} ₪</span>` : 'הנגר ייתן מחיר לארון הזה'; };
const facts = () => { const d = S.design; return [['מידות', `רוחב ${cm(d.width)}, גובה ${cm(d.height)}, עומק ${cm(d.depth)} ס״מ`], ['דלתות', `${geometry(d, S.rules).doorCount} ${DOORS[d.doors]}`], ['חומר', `${MATERIALS[d.material]}, גוון ${TONES[S.tone].name}`], ['חזית', FINISHES[d.finish]], ['בפנים', `${d.sections.length} תאים, ${d.sections.reduce((n, s) => n + s.shelves, 0)} מדפים, ${d.sections.reduce((n, s) => n + s.drawers, 0)} מגירות`]]; };
const dl = (a) => `<dl>${a.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
const FACE = '<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#e2e1cd"/><circle class="ring" cx="50" cy="50" r="46" fill="none" stroke="#55663a" stroke-width="5"/><clipPath id="fc"><circle cx="50" cy="50" r="46"/></clipPath><g clip-path="url(#fc)"><path d="M14 104c0-22 14-30 36-30s36 8 36 30z" fill="#f4f1e6"/><path d="M30 78l6 26h28l6-26-8-3v10H38V75z" fill="#55663a"/><path d="M42 64h16v12c0 5-16 5-16 0z" fill="#c98f68"/><path d="M31 42c0-17 38-17 38 0 0 18-8 29-19 29S31 60 31 42z" fill="#dba57e"/><path d="M31 48c1 20 9 26 19 26s18-6 19-26c-4 7-8 9-12 9H43c-4 0-8-2-12-9z" fill="#4a3a2a"/><path d="M29 43c-3-24 45-27 42 0-4-9-9-11-21-11s-17 2-21 11z" fill="#4a3a2a"/><path d="M66 38l17-9 2 3-17 10z" fill="#d9a441"/><circle cx="42" cy="46" r="2.6" fill="#23291c"/><circle cx="58" cy="46" r="2.6" fill="#23291c"/><path d="M37 40q5-3 9 0M54 40q4-3 9 0" stroke="#4a3a2a" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse class="mouth" cx="50" cy="62" rx="6" ry="1.7" fill="#f4d9c8"/></g></svg>';

/* ---------- home ---------- */
const STOPS = [[0.1, '<h1>מתכננים ארון, מקבלים מחיר</h1><p>ספרו מה צריך, והארון נבנה מולכם.</p><a class="btn" href="#plan">מתחילים לתכנן</a>'], [0.25, '<h2>דלתות</h2><p>כל דלת ברוחב של עד 60 ס״מ, כדי שתיפתח בנוחות.</p>'], [0.36, '<h2>מגירות</h2><p>על מסילות, עם טריקה שקטה לפי בחירה.</p>'], [0.46, '<h2>מדפים</h2><p>אורך המדף מותאם כדי שלא ישקע.</p>'], [0.54, '<h2>גוף</h2><p>לוחות בעובי 18 מ״מ, נחתכים למידה שלכם.</p>'], [0.62, '<h2>26 חלקים. ארון אחד.</h2>'], [0.92, '<h2>ואז מרכיבים, אצלכם בבית</h2>'], [2, '<h2>עכשיו הארון שלכם</h2><a class="btn" href="#plan">מתחילים לתכנן</a>']];
function home() {
  app.innerHTML = `<section id="hero"><div id="pin"><div class="in"><div id="say">${STOPS.map(([, h]) => `<div>${h}</div>`).join('')}</div><a id="skip" href="#plan">דילוג לתכנון</a></div><div id="prog"><i></i></div></div></section>
<section class="in steps">${[['מתכננים', 'בוחרים מידות, דלתות וחלוקה, או פשוט מספרים לסוכן מה צריך.'], ['רואים טווח מחיר', 'הטווח מתעדכן עם כל שינוי, עוד לפני שמשאירים הזמנה.'], ['הנגר בודק ומאשר', 'מודדים אצלכם בבית, ואז מקבלים מחיר סופי.']].map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</section>
<section class="start"><div class="in"><h2>מתחילים מהקיר שלכם</h2><form id="begin"><label class="f">שם<input id="b-name" autocomplete="name" value="${esc(S.name)}"></label><label class="f">טלפון<input id="b-tel" inputmode="tel" placeholder="050-0000000"></label><button class="go">לתכנון הארון</button><label class="ck"><input type="checkbox" id="b-ok"> קראתי איך שומרים על הפרטים שלי</label></form></div></section>`;
  const hero = $('#hero'), els = [...$('#say').children], bar = $('#prog i');
  const pos = () => Math.min(1, Math.max(0, (44 - hero.getBoundingClientRect().top) / (hero.offsetHeight - innerHeight + 44)));
  mount($('#pin'), { hero: true, scroll: pos }, HERO, 'oak');
  let was = -1; const text = () => { const s = pos(), i = STOPS.findIndex(([t]) => s < t); bar.style.width = s * 100 + '%'; if (i !== was) { was = i; els.forEach((e, j) => e.classList.toggle('on', i === j)); } };
  text(); return { scroll: text };
}

/* ---------- plan ---------- */
const NUMS = { width: 'רוחב', height: 'גובה', depth: 'עומק' };
let error = null, hot = '', hotT, mood = '', busy = false;
const num = (id, label, v, sub = '') => `<div class="num"><label for="${id}">${label}${sub ? `<small>${sub}</small>` : ''}</label><button type="button" data-step="${id}:1" aria-label="${label}, יותר">+</button><input id="${id}" data-num inputmode="decimal" value="${v}"><button type="button" data-step="${id}:-1" aria-label="${label}, פחות">−</button></div>${error?.id === id ? `<p class="note block" role="alert">${esc(error.t)}</p>` : ''}`;
const seg = (k, o) => `<div class="seg" style="margin-bottom:14px">${Object.entries(o).map(([v, t]) => `<button type="button" data-set="${k}:${v}" aria-pressed="${S.design[k] === v}">${t}</button>`).join('')}</div>`;
const notes = (codes) => findIssues(S.design, S.rules).map((x, i) => (codes(x.code) ? `<div class="note ${x.level}"><b>${x.level === 'block' ? 'אי אפשר לבנות כך. ' : 'כדאי לדעת: '}</b>${x.message}<div>${x.fixes.map((f, j) => `<button type="button" data-fix="${i}:${j}">${f.label}</button>`).join('')}</div></div>` : '')).join('');
function act(action, quiet) {
  const r = applyAction(S.design, action); if (!r.ok) return r;
  const k = action.type === 'set' && Object.keys(action.patch).find((x) => NUMS[x]);
  set({ design: r.design, lines: null, status: 'draft', past: quiet ? S.past : [...S.past, S.design].slice(-30), cell: Math.min(S.cell, r.design.sections.length - 1) });
  if (k) { hot = k; clearTimeout(hotT); hotT = setTimeout(() => { hot = ''; view?.update(S.design, S.rules, S.tone, true, say(S.design)); }, 1500); }
  return r;
}
function panel() {
  const d = S.design, focus = document.activeElement?.id, p = $('#panel'), top = p.scrollTop;
  p.innerHTML = `<section><h3>מידות</h3>${Object.entries(NUMS).map(([k, t]) => num(k, t, cm(d[k]), 'ס״מ, משוערת')).join('')}${notes((c) => ['tall', 'hang'].includes(c))}</section>
<section><h3>דלתות</h3>${seg('doors', DOORS)}${notes((c) => c === 'sliding')}</section>
<section><h3>חומר וגוון</h3><div class="tiles">${Object.entries(TONES).map(([k, t]) => `<button type="button" data-tone="${k}" aria-pressed="${S.tone === k}"><i style="background:repeating-linear-gradient(91deg,#0000 0 7px,#00000012 7px 9px,#0000 9px 16px),${t.c}">${S.tone === k ? '✓' : ''}</i>${t.name}</button>`).join('')}</div><b>סוג הלוח</b>${seg('material', MATERIALS)}<b>חזית</b>${seg('finish', FINISHES)}</section>
<section><h3>חלוקה פנימית</h3>${num('count', 'תאים', d.sections.length)}${notes((c) => ['span', 'narrow'].includes(c) || c.startsWith('full'))}
${d.sections.map((s, i) => `<div class="cell${S.cell === i ? ' on' : ''}" id="cell${i}"><b>תא ${i + 1}${i ? '' : ' (מימין)'}</b><label class="chk"><input type="checkbox" id="rod${i}" data-rod="${i}" ${s.rod ? 'checked' : ''}>תלייה</label>${num('shelves' + i, 'מדפים', s.shelves)}${num('drawers' + i, 'מגירות', s.drawers)}</div>`).join('')}</section>
<section><h3>פרזול</h3><label class="chk"><input type="checkbox" id="softClose" data-flag="softClose" ${d.softClose ? 'checked' : ''}>טריקה שקטה לדלתות ולמגירות</label><label class="chk"><input type="checkbox" id="thickShelves" data-flag="thickShelves" ${d.thickShelves ? 'checked' : ''}>מדפים מחוזקים</label></section>
<section style="border:0"><h3>פרטי הזמנה</h3><div style="display:grid;gap:12px"><label class="f">כתובת<input id="address" data-text value="${esc(d.address)}"></label><label class="f">מתי תרצו אותו?<input id="targetDate" data-text value="${esc(d.targetDate)}"></label></div></section>`;
  p.scrollTop = top; if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  $('#pricebar strong').innerHTML = range(); $('#undo').disabled = !S.past.length;
  view?.update(d, S.rules, S.tone, true, say(d));
}
function dims(project) {
  const i = view.info, svg = $('.dims'); if (!svg) return; const { W, H, D } = i, z = D / 2, d = S.design, o = 0.14;
  const lines = [['width', [-W / 2, -H / 2 - o, z], [W / 2, -H / 2 - o, z], cm(d.width)], ['height', [W / 2 + o, -H / 2, z], [W / 2 + o, H / 2, z], cm(d.height)], ['depth', [-W / 2 - o * 0.6, -H / 2 - o * 0.4, z], [-W / 2 - o * 0.6, -H / 2 - o * 0.4, -z], cm(d.depth)]];
  svg.innerHTML = lines.map(([k, a, b, t]) => { const [x1, y1] = project(...a), [x2, y2] = project(...b), x = (x1 + x2) / 2, y = (y1 + y2) / 2, L = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L * 6, ny = (x2 - x1) / L * 6; if (L < 46) return ''; return `<g class="${hot === k ? 'hot' : ''}"><path d="M${x1} ${y1}L${x2} ${y2}M${x1 - nx} ${y1 - ny}l${2 * nx} ${2 * ny}M${x2 - nx} ${y2 - ny}l${2 * nx} ${2 * ny}"/><rect x="${x - 24}" y="${y - 12}" width="48" height="24"/><text x="${x}" y="${y}">${t}</text></g>`; }).join('');
}
const ASKS = [['הרוחב שלושה מטר', () => ({ type: 'set', patch: { width: 3000 } }), 'רשמתי: רוחב 300 ס״מ.'], ['אני רוצה דלתות הזזה', () => ({ type: 'set', patch: { doors: 'sliding' } }), 'החלפתי לדלתות הזזה.'], ['תוסיף מגירה בתא האמצעי', () => { const i = Math.floor(S.design.sections.length / 2), s = S.design.sections[i]; return { type: 'section', index: i, patch: { drawers: s.drawers + 1, shelves: Math.min(s.shelves, 4) } }; }, 'הוספתי מגירה בתא האמצעי.'], ['תחזור ל־240', () => ({ type: 'set', patch: { width: 2400 } }), 'חזרנו לרוחב 240 ס״מ.']];
function chat(partial) {
  const c = $('#chat'); if (!c) return;
  c.innerHTML = `<figure class="${mood}">${FACE}<b>הנגר</b><br>סוכן אוטומטי</figure><div><div id="msgs" aria-live="polite">${S.msgs.slice(partial ? -1 : -2).map((m) => `<div class="${m.who}">${esc(m.t)}</div>`).join('')}${partial ? `<div class="me">${esc(partial)}</div>` : ''}</div><div class="asks"><span class="small muted">הדגמה, בחרו משפט:</span>${ASKS.map(([t], i) => `<button type="button" data-ask="${i}" ${busy ? 'disabled' : ''}>${t}</button>`).join('')}</div></div>`;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function ask(i) {
  if (busy) return; busy = true; const [t, make, ok] = ASKS[i], words = t.split(' ');
  mood = 'listening'; for (let k = 1; k <= words.length; k++) { chat(words.slice(0, k).join(' ')); await wait(170); }
  set({ msgs: [...S.msgs, { who: 'me', t }].slice(-20) }); mood = ''; chat(); await wait(350);
  const before = findIssues(S.design, S.rules).map((x) => x.code), r = act(make());
  const now = r.ok ? findIssues(S.design, S.rules).find((x) => !before.includes(x.code)) : null;
  const fix = now?.fixes.map((f) => f.label).join(', או ');
  set({ msgs: [...S.msgs, { who: 'it', t: !r.ok ? r.error : now ? `${ok} שימו לב: ${now.message}${fix ? ` אפשר ${fix}. מה מתאים לכם?` : ''}` : ok }].slice(-20) });
  mood = 'speaking'; if ($('#panel')) panel(); chat(); await wait(1500); mood = ''; busy = false; chat();
}
function plan() {
  app.innerHTML = `<div class="plan"><div id="panel"></div><div id="right"><div class="stage" id="stage"><svg class="dims" aria-hidden="true"></svg><div class="tools"><button type="button" data-turn="0">מלפנים</button><button type="button" data-turn=".5">בזווית</button><button type="button" id="doors"></button><button type="button" id="undo" class="undo">ביטול פעולה</button></div></div><div id="chat"></div></div><div id="pricebar"><span>טווח מחיר</span><strong></strong><span class="small">כולל מע״מ. סופי אחרי מדידה ואישור הנגר</span><a class="btn" href="#summary">לסיכום</a></div></div>`;
  const doorBtn = () => { $('#doors').textContent = S.doors ? 'הצגת הפנים' : 'עם דלתות'; };
  mount($('#stage'), { doors: S.doors, az: 0.5, zoom: true, after: dims, pick: (i) => { set({ cell: i }); panel(); $('#cell' + i).scrollIntoView({ block: 'center', behavior: 'smooth' }); } });
  doorBtn(); panel(); chat();
  const commit = (id, v) => { // v in the units shown on screen
    const m = /^(shelves|drawers)(\d+)$/.exec(id), r = !Number.isFinite(v) ? { ok: false, error: 'צריך להקליד מספר' } : NUMS[id] ? act({ type: 'set', patch: { [id]: Math.round(v * 10) } }) : id === 'count' ? act({ type: 'sectionCount', count: Math.round(v) }) : act({ type: 'section', index: +m[2], patch: { [m[1]]: Math.round(v) } });
    error = r.ok ? null : { id, t: r.error }; panel(); if (!r.ok && Number.isFinite(v)) document.getElementById(id).value = v; };
  return {
    click(e) {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
      if (D.step) { const [id, s] = D.step.split(':'); commit(id, parseFloat($('#' + id).value) + s * (e.shiftKey && NUMS[id] ? 10 : 1)); }
      else if (D.set) { const [k, v] = D.set.split(':'); act({ type: 'set', patch: { [k]: v } }); if (k !== 'doors' || S.doors) panel(); else { set({ doors: 1 }); view?.doors(1); doorBtn(); panel(); } }
      else if (D.tone) { set({ tone: D.tone, doors: 1 }); view?.doors(1); doorBtn(); panel(); }
      else if (D.fix) { const [i, j] = D.fix.split(':'); act(findIssues(S.design, S.rules)[i].fixes[j].action); panel(); }
      else if (D.turn) view?.turn(+D.turn);
      else if (D.ask) ask(+D.ask);
      else if (b.id === 'doors') { set({ doors: S.doors ? 0 : 1 }); view?.doors(S.doors); doorBtn(); }
      else if (b.id === 'undo') { const { address, targetDate } = S.design; error = null; set({ design: { ...S.past.at(-1), address, targetDate }, past: S.past.slice(0, -1), lines: null }); panel(); }
    },
    change(e) { const t = e.target; if ('num' in t.dataset) commit(t.id, parseFloat(t.value)); else if (t.dataset.rod) { act({ type: 'section', index: +t.dataset.rod, patch: { rod: t.checked } }); panel(); } else if (t.dataset.flag) { act({ type: 'set', patch: { [t.id]: t.checked } }); panel(); } },
    input(e) { if ('text' in e.target.dataset) act({ type: 'set', patch: { [e.target.id]: e.target.value } }, true); } };
}

/* ---------- summary and quote ---------- */
function summary() {
  const block = findIssues(S.design, S.rules).filter((x) => x.level === 'block');
  app.innerHTML = `<div class="split"><div class="side"><h2>הארון מוכן לשליחה</h2>${dl([...facts(), ['כתובת', S.design.address || 'חסרה'], ['מועד רצוי', S.design.targetDate || 'חסר']])}<div><span class="muted">טווח מחיר</span><div class="big" style="font-size:36px">${range()}</div><p class="small muted">כולל מע״מ. המחיר סופי רק אחרי מדידה ואישור הנגר.</p></div><label class="f">מתי נוח שנבוא למדוד?<input id="when" placeholder="למשל: ראשון או שלישי אחרי 17:00"></label>${block.map((x) => `<p class="note block">${x.message}</p>`).join('')}<div class="row"><button class="go" id="send" ${block.length ? 'disabled' : ''}>שליחה לנגרייה</button><a class="btn" href="#plan">חזרה לתכנון</a></div></div><div class="stage"></div></div>`;
  mount($('.stage'), { doors: 1, az: 0.45 });
  return { click(e) { if (e.target.id === 'send') { set({ lines: calcLines(S.design, S.rules, S.prices), margin: S.prices.marginPct ?? 0, status: 'waiting' }); location.hash = 'owner'; toast('נשלח. כך זה נראה אצל בעל הנגרייה.'); } } };
}
function quotePage() {
  const q = quote(), done = S.status === 'approved';
  app.innerHTML = `<div class="split"><div class="side"><h2>${done ? 'תודה, ההזמנה אצל הנגר' : `הארון של ${esc(S.name)}`}</h2><div><div class="big">${money(q.total)}</div><p class="muted">מחיר סופי, כולל מע״מ, הובלה והתקנה</p></div>${done ? '<p>ניצור קשר כדי לתאם מועד התקנה.</p>' : '<div class="row"><button class="go" id="yes" style="font-size:20px;padding:13px 28px">מאשרים ומתחילים</button><a class="btn" href="#plan">אני רוצה לשנות משהו</a></div>'}</div><div class="stage"></div></div>
<section class="in more"><div><h3>מה כלול</h3>${dl(facts())}</div><div><h3>הערת הנגר</h3><p>המידות נבדקו אצלכם בבית. שימו לב להשאיר גישה לשקע שמאחורי הארון.</p></div><div><h3>מה קורה עכשיו</h3><p>מאשרים, מתאמים מועד, והנגר מתחיל לחתוך.</p></div></section>`;
  mount($('.stage'), { doors: 1, az: 0.55 });
  return { click(e) { if (e.target.id === 'yes') { set({ status: 'approved' }); go(); } } };
}

/* ---------- owner ---------- */
const QUEUE = [['משה', 'ארון 180', 'יום', 1], ['רונית', 'ארון 310', 'יום', 1], ['אבי', 'ארון 120', '4 שעות', 0], ['נועה', 'ארון 260', 'שעתיים', 0]];
const STATUS = { draft: 'ממתין לך', waiting: 'ממתין לך', sent: 'נשלח', approved: 'אושר' };
function owner() {
  const q = quote(), d = S.design, gap = sanityGap(d, S.rules, S.prices, q.total);
  const sums = () => { const x = quote(); return `<tr class="sum"><td colspan="3">עלות</td><td>${money(x.cost)}</td></tr><tr class="sum"><td colspan="3">רווח <input id="margin" inputmode="decimal" value="${S.margin}" aria-label="אחוז רווח" style="width:70px"> %</td><td>${money(x.profit)}</td></tr><tr class="sum"><td colspan="3">מע״מ ${S.prices.vatPct}%</td><td>${money(x.vat)}</td></tr><tr class="sum t"><td colspan="3">סה״כ ללקוח</td><td>${money(x.total)}</td></tr>`; };
  const rows = () => quote().lines.map((l, i) => `<tr><td>${esc(l.label)}</td><td><input id="qty${i}" data-line="${i}:qty" inputmode="decimal" value="${l.qty}" aria-label="כמות, ${esc(l.label)}"></td><td><input id="unit${i}" data-line="${i}:unitPrice" inputmode="decimal" value="${l.unitPrice ?? ''}" aria-label="מחיר, ${esc(l.label)}"></td><td>${money(lineTotal(l))}</td></tr>`).join('');
  app.innerHTML = `<div class="own"><aside class="queue"><h3>התור (${QUEUE.length + 1})</h3><ul><li class="on"><b>${esc(S.name)}</b><span class="tag">${STATUS[S.status]}</span><span class="small">ארון ${cm(d.width)}, 5 שעות</span></li>${QUEUE.map(([n, w, t, late]) => `<li><b>${n}</b>${late ? '<span class="tag late">באיחור</span>' : '<span></span>'}<span class="small muted">${w}, ${t}</span></li>`).join('')}</ul><button type="button" id="new" style="margin-top:18px;width:100%">פנייה חדשה</button><p style="margin-top:14px"><a href="#prices">מחירון וכללי נגרות</a></p></aside>
<div class="task"><header><div><h2>${esc(S.name)}, ארון ${cm(d.width)}</h2><p class="muted">${esc(d.address)} · מועד רצוי: ${esc(d.targetDate)} · תקציב: ${d.budget ? money(d.budget) : 'לא ידוע'}</p></div><div class="tot"><span class="small muted">סה״כ ללקוח</span><strong id="total">${money(q.total)}</strong></div><button class="go" id="ok" ${S.status === 'sent' || S.status === 'approved' ? 'disabled' : ''}>${S.status === 'sent' ? 'נשלח ללקוח' : S.status === 'approved' ? 'הלקוח אישר' : 'אישור ושליחה'}</button><button type="button" id="call">התקשרות</button></header>
<div><div class="stage"></div><div style="margin-top:18px">${dl(facts())}</div>${findIssues(d, S.rules).map((x) => `<p class="note ${x.level}">${x.message}</p>`).join('')}${gap !== null && Math.abs(gap) > 25 ? `<p class="note">המחיר ${gap > 0 ? 'גבוה' : 'נמוך'} ב־${Math.abs(gap)}% מהמקובל למ״ר.</p>` : ''}</div>
<div class="scroll"><table><thead><tr><th>סעיף</th><th>כמות</th><th>מחיר</th><th>סה״כ</th></tr></thead><tbody id="lines">${rows()}</tbody><tbody id="sums">${sums()}</tbody></table></div></div></div>`;
  mount($('.stage'), { doors: 0, az: 0.45 });
  return {
    click(e) { const id = e.target.id; if (id === 'ok') { if (quote().missing.length) return toast('חסר מחיר בפירוט.'); set({ lines: quote().lines, status: 'sent' }); go(); toast('ההצעה מוכנה. באתר האמיתי ייפתח כאן וואטסאפ עם קישור ללקוח.'); } if (id === 'call' || id === 'new') toast(id === 'call' ? 'באתר האמיתי תתחיל כאן שיחה ללקוח.' : 'באתר האמיתי: שם, טלפון, ואז קישור בוואטסאפ או קוד QR.'); },
    change(e) { const t = e.target, v = t.value.trim() === '' ? null : Number(t.value); if (v !== null && !(v >= 0)) { toast('צריך מספר חיובי.'); return go(); } if (t.id === 'margin') set({ margin: v ?? 0 }); if (t.dataset.line) { const [i, k] = t.dataset.line.split(':'); set({ lines: quote().lines.map((l, j) => (j === +i ? { ...l, [k]: k === 'qty' ? v ?? 0 : v } : l)) }); } $('#lines').innerHTML = rows(); $('#sums').innerHTML = sums(); $('#total').innerHTML = money(quote().total); document.getElementById(t.id)?.focus(); } };
}
function prices() {
  const tbl = (kind, defs, vals) => `<div><h3>${kind === 'prices' ? 'מחירון, לפני מע״מ' : 'כללי נגרות, במ״מ'}</h3><table>${defs.map((p) => `<tr><td><label for="${kind}-${p.key}">${p.label}</label></td><td class="small muted">${p.unit ?? ''}</td><td><input id="${kind}-${p.key}" data-k="${kind}:${p.key}" inputmode="decimal" value="${vals[p.key] ?? ''}"></td></tr>`).join('')}</table></div>`;
  app.innerHTML = `<div class="in"><div style="padding-top:36px"><h2>מחירון וכללים</h2><p class="note" style="max-width:760px">המחירים והכללים הם הערכה. צריך לעבור עליהם לפני הצעה אמיתית. שינוי כאן מעדכן מיד את טווח המחיר במסך התכנון.</p><button type="button" id="reset" style="margin-top:14px">חזרה לערכי ההתחלה</button></div><div class="two">${tbl('prices', PRICE_DEFS, S.prices)}${tbl('rules', RULE_DEFS, S.rules)}</div></div>`;
  return { click(e) { if (e.target.id === 'reset') { set({ prices: DEFAULT_PRICES, rules: DEFAULT_RULES, margin: DEFAULT_PRICES.marginPct, lines: null }); go(); toast('הערכים חזרו להתחלה.'); } },
    change(e) { const [kind, k] = (e.target.dataset.k ?? '').split(':'); if (!k) return; const raw = e.target.value.trim(), v = raw === '' && kind === 'prices' ? null : Number(raw); if (v !== null && !(v >= (kind === 'rules' ? 1 : 0))) { e.target.value = S[kind][k] ?? ''; return toast('צריך מספר חיובי.'); } set({ [kind]: { ...S[kind], [k]: v }, lines: null, ...(k === 'marginPct' ? { margin: v ?? 0 } : {}) }); toast('נשמר.'); } };
}

/* ---------- routing ---------- */
const ROUTES = { home, plan, summary, quote: quotePage, owner, prices }; let on = {}, here = '';
function go() { const r = ROUTES[location.hash.slice(1)] ? location.hash.slice(1) : 'home'; if (r !== here) scrollTo(0, 0); here = r; error = null; document.querySelectorAll('#tabs a').forEach((a) => { const x = a.hash === '#' + r; a.classList.toggle('on', x); x ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }); on = ROUTES[r]() ?? {}; }
addEventListener('hashchange', go); addEventListener('scroll', () => on.scroll?.(), { passive: true });
for (const t of ['click', 'change', 'input']) app.addEventListener(t, (e) => on[t]?.(e));
app.addEventListener('submit', (e) => { e.preventDefault(); const name = $('#b-name').value.trim(); if (!name || !$('#b-ok').checked) return toast('צריך למלא שם ולאשר את תנאי הפרטיות.'); set({ name }); location.hash = 'plan'; });
const boot = (s) => { if (s?.design) S = { ...S, ...s }; go(); };
window.claude?.hot?.snapshot?.(() => S); window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
