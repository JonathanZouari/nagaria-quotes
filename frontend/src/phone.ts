import { isStill } from './access';
import { $, announce, esc } from './ui';
import { FACE, NOA_NAME } from './voice';

/* The planner on a phone: the wardrobe above, the options in a sheet that is dragged to three heights, and the voice agent behind a round button.
   Wider screens never see any of it: the sheet's wrapper has no box there, and every part below is hidden by the stylesheet. */
const NARROW = matchMedia('(max-width:760px)');
export const TABS = ['מידות', 'דלתות', 'חומר', 'פנים', 'פרזול'], INSIDE = 3;
const HEIGHTS = ['peek', 'half', 'full'] as const, SAID = { peek: 'סגור', half: 'חצי מסך', full: 'כמעט מסך מלא' };
type Height = (typeof HEIGHTS)[number];

let tab = 0, height: Height = 'half', quick = -1;
const root = () => document.querySelector<HTMLElement>('.plan');
export const onPhone = () => NARROW.matches && root() !== null;

export const SHEET_TOP = `<div id="grip"><button type="button" id="handle"><i></i></button><div id="tabs" role="group" aria-label="חלקי הארון">${TABS.map((t, i) => `<button type="button" data-tab="${i}">${t}</button>`).join('')}</div></div>`;
export const EXTRAS = `<button type="button" id="more" class="phone" aria-expanded="false">עוד</button>`;
export const NOA = `<button type="button" id="noa" class="phone" aria-label="${NOA_NAME}" aria-controls="talk" hidden>${FACE.replaceAll('"fc"', '"fc-noa"').replaceAll('#fc)', '#fc-noa)')}<span id="noa-live" aria-hidden="true">בשיחה</span></button><div id="quick" class="phone" role="group" aria-labelledby="quick-name" tabindex="-1" hidden></div>`;

function setHeight(to: Height) { height = to; paint(); }
function setTab(to: number, say = false) {
  tab = to; if (height === 'peek') height = 'half';
  paint(); $('#panel').scrollTop = 0;
  if (say) announce(TABS[tab]);
}
/** Next and previous walk through the tabs. False when there is no tab left, and the page moves on by itself. */
export function walk(by: number): boolean {
  if (!onPhone() || !TABS[tab + by]) return false;
  setTab(tab + by, true); return true;
}
/** A touched cell opens for editing. */
export function openCell() { if (!onPhone()) return; talk(false); setTab(INSIDE); }

/** Draws what follows from the state. Runs after every change of the wardrobe too, because the panel is rebuilt then. */
export function paint() {
  const plan = root(); if (!plan) return;
  const narrow = NARROW.matches, talking = plan.classList.contains('talking');
  plan.dataset.height = height; $('#panel').dataset.tab = String(tab);
  $('#handle').setAttribute('aria-label', `גובה לוח האפשרויות: ${SAID[height]}`);
  const canvas = document.querySelector<HTMLElement>('canvas.gl'); if (canvas) canvas.inert = narrow && height === 'full' && !talking; // covered by the sheet
  for (const b of plan.querySelectorAll<HTMLElement>('[data-tab]:not(#panel)')) {
    const i = Number(b.dataset.tab), warned = document.querySelector(`#panel section:nth-of-type(${i + 1}) .note`) !== null;
    if (i === tab) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    b.innerHTML = TABS[i] + (warned ? '<b class="alert" aria-hidden="true">!</b><span class="sr">, יש הערה</span>' : '');
  }
  $('#next').textContent = narrow && tab < TABS.length - 1 ? 'הבא' : 'לסיכום';
  $<HTMLButtonElement>('#prev').disabled = tab === 0;
  const noa = $('#noa'); noa.hidden = document.getElementById('talk') === null; noa.setAttribute('aria-expanded', String(talking));
  fillQuick();
}

/* ---------- the voice agent ---------- */
function talk(open: boolean, focus = false) {
  const plan = root(); if (!plan || plan.classList.contains('talking') === open) return;
  plan.classList.toggle('talking', open); closeQuick(); paint(); document.getElementById('sun')?.remove();
  if (open) { if (focus) $('#talk-fold').focus({ preventScroll: true }); shine(); } else if (focus) $('#noa').focus();
  if (!open && live()) announce('השיחה נמשכת והמיקרופון פועל');
}
const live = () => document.querySelector('#talk:not(.idle)') !== null;
/** A conversation in progress stays in sight when the planner is drawn again, or a window becomes narrow. */
export function keepTalking() { if (onPhone() && live()) talk(true); }
const SHONE = 'nagaria-sun';
/** A small sun around the talk button, once in a visit: rays light up one by one, shrink to dots, go round and scatter. Nothing of it stays. */
function shine() {
  const button = document.getElementById('talk-go'), dock = document.getElementById('talk');
  if (!button || !dock || button.hidden || isStill()) return;
  try { if (sessionStorage.getItem(SHONE)) return; sessionStorage.setItem(SHONE, '1'); } catch { /* storage blocked: it shines every time */ }
  const b = button.getBoundingClientRect(), d = dock.getBoundingClientRect(), RAYS = 16, ALL = 3000, R = 52;
  const sun = Object.assign(document.createElement('div'), { id: 'sun' });
  sun.setAttribute('aria-hidden', 'true');
  sun.style.left = `${b.left - d.left + b.width / 2}px`; sun.style.top = `${b.top - d.top + dock.scrollTop + 38}px`; // the circle is 76 high, at the top of the button
  dock.append(sun);
  for (let i = 0; i < RAYS; i++) {
    const ray = document.createElement('i'), turn = (i * 360) / RAYS, at = (r: number, more = 0) => `rotate(${turn + more}deg) translateY(${-r}px)`, born = 0.02 + (i / RAYS) * 0.24;
    sun.append(ray);
    ray.animate([
      { offset: 0, opacity: 0, height: '0px', transform: at(R - 6) },
      { offset: born, opacity: 0, height: '0px', transform: at(R - 6) },
      { offset: born + 0.03, opacity: 1, height: '15px', transform: at(R) },
      { offset: 0.34, opacity: 1, height: '15px', transform: at(R), easing: 'ease-in-out' },
      { offset: 0.43, opacity: 1, height: '5px', transform: at(R), easing: 'ease-in-out' },
      { offset: 0.8, opacity: 1, height: '5px', transform: at(R, 200), easing: 'ease-out' },
      { offset: 1, opacity: 0, height: '5px', transform: at(R + 26 + (i % 3) * 12, 226 + (i % 2) * 14) },
    ], { duration: ALL, fill: 'both' });
  }
  setTimeout(() => sun.remove(), ALL);
}

/* ---------- a long press on a cell ---------- */
let lifted = false; // the finger that opened the box has to leave the glass first, or it would press the button that appeared under it
let cellAt: (i: number) => { rod: boolean; shelves: number; drawers: number } | undefined = () => undefined;
const row = (what: string, name: string) => `<div class="num"><span>${name}</span><button type="button" data-step="${what}${quick}:1" aria-label="${name}, יותר">+</button><output></output><button type="button" data-step="${what}${quick}:-1" aria-label="${name}, פחות">−</button></div>`;
export function openQuick(i: number, x: number, y: number) {
  if (!onPhone()) return;
  quick = i; lifted = false;
  const box = $('#quick'), plan = root()!.getBoundingClientRect();
  box.innerHTML = `<b id="quick-name">${esc(`תא ${i + 1}`)}</b><button type="button" data-rod="${i}">תלייה</button>${row('shelves', 'מדפים')}${row('drawers', 'מגירות')}`;
  box.hidden = false; fillQuick();
  box.style.left = `${Math.max(8, Math.min(plan.width - box.offsetWidth - 8, x - plan.left - box.offsetWidth / 2))}px`;
  box.style.top = `${Math.max(8, Math.min(plan.height - box.offsetHeight - 84, y - plan.top - box.offsetHeight / 2))}px`;
  box.focus({ preventScroll: true });
}
function fillQuick() {
  const box = document.getElementById('quick'), cell = cellAt(quick); if (!box || box.hidden) return;
  if (!cell) return closeQuick();
  const [shelves, drawers] = box.querySelectorAll('output');
  shelves.textContent = String(cell.shelves); drawers.textContent = String(cell.drawers);
  box.querySelector('[data-rod]')!.setAttribute('aria-pressed', String(cell.rod));
}
function closeQuick(focus = false) {
  const box = document.getElementById('quick'); if (!box || box.hidden) return;
  box.hidden = true; quick = -1; if (focus) document.querySelector<HTMLElement>('canvas.gl')?.focus();
}

/** Connects a freshly drawn planner. */
export function mountPhone(cells: typeof cellAt) {
  cellAt = cells; tab = 0; height = 'half'; quick = -1;
  const plan = root()!, sheet = $('#sheet'), handle = $('#handle'), body = $('#panel'), more = $('#more');
  paint();

  // The handle: dragged, clicked, or moved with the arrows.
  let from: { y: number; h: number } | null = null, dragged = false;
  handle.addEventListener('pointerdown', (e) => { from = { y: e.clientY, h: sheet.offsetHeight }; dragged = false; handle.setPointerCapture(e.pointerId); });
  handle.addEventListener('pointermove', (e) => {
    if (!from) return;
    const by = from.y - e.clientY; dragged ||= Math.abs(by) > 6;
    if (dragged) { sheet.style.transition = 'none'; sheet.style.height = `${from.h + by}px`; }
  });
  const drop = () => {
    if (!from) return;
    from = null; const now = sheet.offsetHeight; sheet.style.height = '';
    if (dragged) {
      // Each height is measured where the stylesheet puts it, so the two never disagree.
      const far = (h: Height) => { plan.dataset.height = h; return Math.abs(sheet.offsetHeight - now); };
      setHeight([...HEIGHTS].sort((a, b) => far(a) - far(b))[0]);
    }
    sheet.style.transition = '';
  };
  handle.addEventListener('pointerup', drop); handle.addEventListener('pointercancel', drop);
  handle.addEventListener('click', () => { if (dragged) { dragged = false; return; } setHeight(HEIGHTS[(HEIGHTS.indexOf(height) + 1) % 3]); });
  handle.addEventListener('keydown', (e) => {
    const by = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!by) return;
    e.preventDefault(); setHeight(HEIGHTS[Math.max(0, Math.min(2, HEIGHTS.indexOf(height) + by))]);
  });

  // A sideways swipe over the options goes to the next tab. The page reads from right to left, so the next one comes from the left.
  let start: Touch | null = null;
  body.addEventListener('touchstart', (e) => { start = e.touches.length === 1 && !(e.target as HTMLElement).closest('input') ? e.touches[0] : null; }, { passive: true });
  body.addEventListener('touchend', (e) => {
    if (!start || !onPhone()) return;
    const x = e.changedTouches[0].clientX - start.clientX, y = e.changedTouches[0].clientY - start.clientY; start = null;
    if (Math.abs(x) > 60 && Math.abs(y) < Math.abs(x) / 2) walk(x > 0 ? 1 : -1);
  }, { passive: true });

  more.addEventListener('click', () => {
    const open = plan.classList.toggle('all-tools');
    more.textContent = open ? 'פחות' : 'עוד'; more.setAttribute('aria-expanded', String(open)); $('.tools').scrollLeft = 0;
  });
  $('#noa').addEventListener('click', () => talk(true, true));
  plan.addEventListener('click', (e) => {
    const t = e.target as HTMLElement, b = t.closest<HTMLElement>('[data-tab]:not(#panel)');
    if (b) setTab(Number(b.dataset.tab));
    else if (t.closest('#talk-fold')) talk(false, true);
    if (t.closest('#talk button')) document.getElementById('sun')?.remove();
  });
  // A size the agent said leads to its field, which may be in another tab. Heard first, so the field is there to be focused.
  plan.addEventListener('click', (e) => { if (onPhone() && (e.target as HTMLElement).closest('[data-size-of]')) { talk(false); setTab(0); } }, true);
  $('#quick').addEventListener('click', (e) => { if (!lifted && e.detail) e.stopPropagation(); }, true);
  plan.addEventListener('pointerdown', (e) => { lifted = true; if (!(e.target as HTMLElement).closest('#quick')) closeQuick(); });
  plan.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !onPhone()) return;
    if (quick >= 0) closeQuick(true); else talk(false, true);
  });
}
NARROW.addEventListener('change', () => { closeQuick(); keepTalking(); paint(); });
