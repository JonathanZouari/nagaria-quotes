import type { Drawing, Issue, Status } from './api';
import { createView, TONES } from './view3d.js';

export type Handlers = Partial<Record<'click' | 'change' | 'submit' | 'scroll', (e: Event) => void>>;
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
  const e = Object.assign(document.createElement('div'), { id: 'toast', role: 'status', textContent: text });
  document.body.append(e); clearTimeout(timer); timer = window.setTimeout(() => e.remove(), 5000);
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
export function draw(d: Pick<Drawing, 'geometry'> & { design: { tone: string } }, clothes = true) {
  const g = d.geometry;
  view?.update(g, d.design.tone, clothes, `ארון ${cm(g.width)} על ${cm(g.height)} על ${cm(g.depth)} ס״מ, ${g.sections.length} תאים, ${g.doorCount} דלתות`);
}
export function mount(host: HTMLElement, mode: object, d: Parameters<typeof draw>[0], clothes = true) {
  if (!view) { host.insertAdjacentHTML('beforeend', '<p style="padding:40px">הדפדפן הזה לא מציג תלת־ממד.</p>'); return; }
  view.mount(host, mode); draw(d, clothes);
}
export function nav(html: string) { $('#nav').innerHTML = `<a class="logo" href="/">הנגרייה</a>${html}`; }
export function go(path: string) { history.pushState(null, '', path); dispatchEvent(new Event('popstate')); }
