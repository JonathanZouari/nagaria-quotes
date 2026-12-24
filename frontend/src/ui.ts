import { accessButton } from './access';
import type { Design, Drawing, Issue, Status } from './api';
import { SIZES } from './clothes.js';
import { createView, TONES } from './view3d.js';

export type Handlers = Partial<Record<'click' | 'change' | 'submit' | 'scroll' | 'access', (e: Event) => void>>;
export const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!;
export const val = (q: string) => $<HTMLInputElement>(q).value;
export const esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const cm = (mm: number) => String(Math.round(mm) / 10);
export const money = (n: number) => `<span class="nb">${n.toLocaleString('he-IL')} ₪</span>`;
export const MATERIALS = { melamine: 'מלמין', mdf: 'MDF', plywood: 'סנדוויץ׳' };
export const FINISHES = { plain: 'כמו גוף הארון', formica: 'פורמייקה', lacquer: 'צבע בתנור' };
export const DOORS = { hinged: 'דלתות פתיחה', sliding: 'דלתות הזזה' };
export const STATUS: Record<Status, string> = { draft: 'בתכנון', waiting: 'ממתין לך', sent: 'נשלח', changes: 'התבקש שינוי', approved: 'אושר', rejected: 'נדחה' };
export const waLink = (phone: string, text: string) => `https://wa.me/972${phone.slice(1)}?text=${encodeURIComponent(text)}`;

/* Every page change takes a new number. Work that started on an older page must not draw over the new one. */
let page = 0;
export const newPage = () => ++page;
export const samePage = () => { const mine = page; return () => mine === page; };

let timer = 0;
export function toast(text: string) {
  document.getElementById('toast')?.remove();
  const e = Object.assign(document.createElement('div'), { id: 'toast', textContent: text });
  document.body.append(e); clearTimeout(timer); timer = window.setTimeout(() => e.remove(), 8000);
  announce(text);
}
/** Read out by screen readers. Emptied first, so the same words twice are still read twice. */
export function announce(text: string) { const e = $('#live'); e.textContent = ''; setTimeout(() => { e.textContent = text; }, 100); }
/** A new screen: its heading names the tab, and focus moves there so the keyboard does not start from nowhere. */
export function arrive(focus = true) {
  const h = $('#app h1'); document.title = `${h.textContent} | הנגרייה`;
  if (focus && !$('#app').contains(document.activeElement)) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
const pick = (o: Record<string, string>, k: string) => o[k] ?? k;
export const facts = ({ design: d, geometry: g }: Drawing): [string, string][] => [
  ['מידות', `רוחב ${cm(d.width)}, גובה ${cm(d.height)}, עומק ${cm(d.depth)} ס״מ`],
  ['דלתות', `${g.doorCount} ${pick(DOORS, d.doors)}`],
  ['חומר', `${pick(MATERIALS, d.material)}, גוון ${TONES[d.tone as keyof typeof TONES].name}`],
  ['חזית', pick(FINISHES, d.finish)],
  ['בפנים', `${d.sections.length} תאים, ${d.sections.reduce((n, s) => n + s.shelves, 0)} מדפים, ${d.sections.reduce((n, s) => n + s.drawers, 0)} מגירות`],
];
export const dl = (rows: [string, string][]) => `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
export const range = (d: Drawing) => (d.range ? `<span class="nb">${d.range.low.toLocaleString('he-IL')} עד ${d.range.high.toLocaleString('he-IL')} ₪</span>` : 'הנגר ייתן מחיר לארון הזה');
export const issueNotes = (issues: Issue[]) => issues.map((x) => `<p class="note ${x.level}">${esc(x.message)}</p>`).join('');

export const view = createView();
type Drawn = Pick<Drawing, 'geometry'> & { design: Pick<Design, 'tone'> & Partial<Design> };
const many = (n: number, one: string, all: string) => (n === 1 ? one : `${n} ${all}`);
export const inside = (s: { rod: boolean; shelves: number; drawers: number }) =>
  [s.rod && 'תלייה', s.shelves && many(s.shelves, 'מדף אחד', 'מדפים'), s.drawers && many(s.drawers, 'מגירה אחת', 'מגירות')].filter(Boolean).join(', ') || 'ריק';
/** The wardrobe in words, for whoever cannot see it. */
export const describe = ({ design: d, geometry: g }: Drawn) =>
  `ארון ברוחב ${cm(d.width ?? g.width)}, גובה ${cm(d.height ?? g.height)} ועומק ${cm(d.depth ?? g.depth)} ס״מ, בגוון ${TONES[d.tone as keyof typeof TONES].name}. ${many(g.doorCount, 'דלת אחת', 'דלתות')}, ${many(g.sections.length, 'תא אחד', 'תאים')}. `
  + g.sections.map((s, i) => `תא ${i + 1}${i ? '' : ', מימין'}: ${inside({ rod: s.rodAt !== null, shelves: s.shelvesAt.length, drawers: s.drawersAt.length })}.`).join(' ');

/* Sample clothes. The choice belongs to the browser, not to the design: it is never sent and never priced. */
const WEAR = 'nagaria-clothes';
let wear = false; try { wear = localStorage.getItem(WEAR) === '1'; } catch { /* private window: it still applies until the page closes */ }
/** `doors`: 1 closed, 0 open. `follow`: the screen has no door button, so the clothes button moves the doors both ways. */
export interface Mode { doors?: number; follow?: boolean; onDoors?: (v: number) => void; hero?: boolean; az?: number; zoom?: boolean; after?: unknown; pick?: (i: number) => void; scroll?: () => number }
let mode: Mode = {}, shut = false, drawn: Drawn | null = null;
const wornNow = () => wear && !shut && !mode.hero;
function clothesNote() {
  const has = (k: string) => view?.info?.clothes.some((p: { k: string }) => p.k === k);
  const items = [has('shirt') && `חולצה ${cm(SIZES.shirt.long)} ס״מ`, has('towel') && `מגבת מקופלת ${cm(SIZES.towel.wide)} ס״מ`, has('coat') && `מעיל ארוך ${cm(SIZES.coat.long)} ס״מ`].filter(Boolean);
  return items.length ? `להמחשה: ${items.join(', ')}` : 'אין בארון הזה מקום לבגדים לדוגמה';
}
function paintClothes() {
  if (!view || !drawn) return;
  const on = wornNow(), note = clothesNote();
  view.clothes(wear);
  view.label(describe(drawn) + (on ? ` ${note}.` : '') + (mode.hero ? '' : ' החצים במקלדת מסובבים את הארון.'));
  const button = document.getElementById('clothes'), line = document.getElementById('clothes-note');
  if (button) button.textContent = on ? 'הסתרת בגדים' : 'הצגת בגדים';
  if (line) { line.hidden = !on; line.textContent = note; }
}
export function setDoors(v: number) { shut = v > 0; view?.doors(v); paintClothes(); }
function toggleClothes() {
  wear = !wornNow();
  try { localStorage.setItem(WEAR, wear ? '1' : '0'); } catch { /* as above */ }
  if (wear && shut) (mode.onDoors ?? setDoors)(0); else if (!wear && mode.follow) setDoors(1);
  paintClothes(); announce(wear ? `הבגדים מוצגים. ${clothesNote()}` : 'הבגדים הוסתרו');
}
function clothesButton(host: HTMLElement) {
  let tools = host.querySelector('.tools');
  if (!tools) { tools = Object.assign(document.createElement('div'), { className: 'tools' }); host.append(tools); }
  const button = Object.assign(document.createElement('button'), { type: 'button', id: 'clothes', onclick: toggleClothes });
  const doors = tools.querySelector('#doors'); if (doors) doors.after(button); else tools.append(button);
  host.append(Object.assign(document.createElement('p'), { id: 'clothes-note', hidden: true }));
}

export function draw(d: Drawn) {
  if (!view) { const p = document.getElementById('no3d'); if (p) p.textContent = `הדפדפן הזה לא מציג תלת־ממד. ${describe(d)}`; return; }
  drawn = d; view.update(d.geometry, d.design.tone); paintClothes();
}
export function mount(host: HTMLElement, m: Mode, d: Drawn) {
  if (!view) { host.insertAdjacentHTML('beforeend', '<p id="no3d" style="padding:40px"></p>'); draw(d); return; }
  const doors = m.follow && wear ? 0 : m.doors ?? 1;
  mode = m; shut = doors > 0; view.mount(host, { ...m, doors });
  if (!m.hero) clothesButton(host);
  draw(d);
}
export function nav(html: string) { $('#nav').innerHTML = `<a class="logo" href="/">הנגרייה</a>${html}${accessButton()}`; }
export function go(path: string) { history.pushState(null, '', path); dispatchEvent(new Event('popstate')); }
