/* The visitor's three adjustments. They live on <html>, so every screen follows them. */
const KEY = 'nagaria-access', root = document.documentElement;
export interface Prefs { size: 0 | 1 | 2; contrast: boolean; still: boolean }
const read = (): Partial<Prefs> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; } };
/* Until the visitor decides, motion follows the computer's own setting. */
let prefs: Prefs = { size: 0, contrast: false, still: matchMedia('(prefers-reduced-motion:reduce)').matches, ...read() };
export const isStill = () => prefs.still;

const SIZES = ['רגיל', 'גדול', 'גדול מאוד'];
const panel = document.getElementById('access')!;
const toggle = () => document.getElementById('access-open');

function paint() {
  root.dataset.size = String(prefs.size); root.toggleAttribute('data-contrast', prefs.contrast); root.toggleAttribute('data-still', prefs.still);
  for (const b of panel.querySelectorAll<HTMLElement>('[data-size]')) b.setAttribute('aria-pressed', String(b.dataset.size === String(prefs.size)));
  for (const k of ['contrast', 'still'] as const) document.getElementById('access-' + k)!.setAttribute('aria-pressed', String(prefs[k]));
}
export function setAccess(change: Partial<Prefs>) {
  prefs = { ...prefs, ...change };
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...change })); } catch { /* private window: it still applies until the page closes */ }
  paint(); dispatchEvent(new Event('access'));
}
export const accessButton = () => `<button type="button" id="access-open" aria-expanded="${!panel.hidden}" aria-controls="access"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2.4"/><path d="M4 8.5l8 1.6 8-1.6M12 10v5M12 15l-3.6 6.5M12 15l3.6 6.5"/></svg><span>נגישות</span></button>`;
export function openAccess(open: boolean) { panel.hidden = !open; toggle()?.setAttribute('aria-expanded', String(open)); }

panel.innerHTML = `<h2>התאמות נגישות</h2><div role="group" aria-label="גודל טקסט" class="seg">${SIZES.map((t, i) => `<button type="button" data-size="${i}">${t}</button>`).join('')}</div>
<button type="button" id="access-contrast">ניגודיות גבוהה</button><button type="button" id="access-still">עצירת תנועה</button><a href="/accessibility">הצהרת נגישות</a>`;
panel.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (b?.dataset.size) setAccess({ size: Number(b.dataset.size) as Prefs['size'] });
  else if (b?.id === 'access-contrast') setAccess({ contrast: !prefs.contrast });
  else if (b?.id === 'access-still') setAccess({ still: !prefs.still });
});
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('#access-open')) openAccess(panel.hidden); else if (!t.closest('#access')) openAccess(false);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { openAccess(false); toggle()?.focus(); } });
paint();
