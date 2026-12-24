import { api } from './api';
import { $, esc, go, mount, nav, toast, val, type Handlers } from './ui';

/* The wardrobe that comes apart: 240 × 240 × 60, 26 parts. */
const side = { rodAt: 2284, shelvesAt: [400], drawersAt: [0, 200], fits: true };
const HERO = { design: { tone: 'oak' }, geometry: {
  width: 2360, height: 2380, depth: 600, innerHeight: 2344, innerDepth: 600, sectionWidth: 2288 / 3, doorCount: 6, doorWidth: 2360 / 6,
  board: 18, shelfBoard: 18, drawerSpace: 200, slidingDepth: 0,
  sections: [side, { rodAt: null, shelvesAt: [1, 2, 3, 4, 5].map((i) => (2344 / 6) * i), drawersAt: [], fits: true }, side] } };
const CTA = '<a class="btn" href="#start">מתחילים לתכנן</a>';
const STOPS: [number, string][] = [
  [0.1, `<h1>מתכננים ארון, מקבלים מחיר</h1><p>בוחרים מה צריך, והארון נבנה מולכם.</p>${CTA}`],
  [0.25, '<h2>דלתות</h2><p>כל דלת ברוחב של עד 60 ס״מ, כדי שתיפתח בנוחות.</p>'],
  [0.36, '<h2>מגירות</h2><p>על מסילות, עם טריקה שקטה לפי בחירה.</p>'],
  [0.46, '<h2>מדפים</h2><p>אורך המדף מותאם כדי שלא ישקע.</p>'],
  [0.54, '<h2>גוף</h2><p>לוחות בעובי 18 מ״מ, נחתכים למידה שלכם.</p>'],
  [0.62, '<h2>26 חלקים. ארון אחד.</h2>'],
  [0.92, '<h2>ואז מרכיבים, אצלכם בבית</h2>'],
  [2, `<h2>עכשיו הארון שלכם</h2>${CTA}`]];
const STEPS = [['מתכננים', 'בוחרים מידות, דלתות, גוון וחלוקה, ורואים את הארון בתלת־ממד.'], ['רואים טווח מחיר', 'הטווח מתעדכן עם כל שינוי.'], ['הנגר בודק ומאשר', 'מודדים אצלכם בבית, ואז מקבלים מחיר סופי.']];
export const PRIVACY = 'השם, הטלפון, הכתובת ופרטי הארון נשמרים אצל הנגרייה כדי להכין הצעת מחיר וליצור קשר. כל מי שיש לו את הקישור האישי שלכם יכול לראות את התכנון. אפשר לבקש מהנגרייה למחוק את הפרטים.';

export function home(): Handlers {
  nav('<a class="end" href="#start">מתחילים לתכנן</a>');
  $('#app').innerHTML = `<section id="hero"><div id="pin"><div class="in"><div id="say">${STOPS.map(([, h]) => `<div>${h}</div>`).join('')}</div><a id="skip" href="#start">דילוג לתכנון</a></div><div id="prog"><i></i></div></div></section>
<section class="in steps">${STEPS.map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</section>
<section class="start" id="start"><div class="in"><h2>מתחילים מהקיר שלכם</h2><form id="begin">
<label class="f">שם<input id="name" autocomplete="name" required minlength="2" maxlength="80"></label>
<label class="f">טלפון<input id="phone" type="tel" autocomplete="tel" required maxlength="40" dir="ltr" style="text-align:right"></label>
<button class="go">לתכנון הארון</button>
<label class="ck"><input type="checkbox" id="ok" required> קראתי איך שומרים על הפרטים שלי</label><p class="small muted ck" style="display:block">${esc(PRIVACY)}</p></form></div></section>`;
  const hero = $('#hero'), texts = [...$('#say').children], bar = $('#prog i');
  const pos = () => Math.min(1, Math.max(0, (64 - hero.getBoundingClientRect().top) / (hero.offsetHeight - innerHeight + 64)));
  mount($('#pin'), { hero: true, scroll: pos }, HERO, false);
  let shown = -1;
  const text = () => {
    const s = pos(), i = STOPS.findIndex(([t]) => s < t);
    bar.style.width = `${s * 100}%`;
    if (i !== shown) { shown = i; texts.forEach((e, j) => e.classList.toggle('on', i === j)); }
  };
  text();
  return {
    scroll: text,
    async submit() {
      const button = $<HTMLButtonElement>('#begin button'); button.disabled = true;
      try { go('/p/' + (await api<{ token: string }>('POST', '/projects', { name: val('#name'), phone: val('#phone'), consent: true })).token); }
      catch (e) { toast((e as Error).message); button.disabled = false; }
    },
  };
}
