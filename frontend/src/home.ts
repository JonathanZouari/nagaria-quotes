import { isStill, setAccess } from './access';
import { api, ApiError } from './api';
import { showMistakes } from './errors';
import { img, pictureOf, type Look } from './pictures';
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
const IDEAS: [string, Look, string, string][] = [
  ['classic', 'open', 'תלייה, מדפים ומגירות', 'ארון אלון פתוח: חולצות תלויות משני הצדדים, מדפים עם בגדים מקופלים באמצע ושתי מגירות'],
  ['lacquer', 'closed', 'חזית חלקה, צבועה בתנור', 'ארון רחב וסגור בגוון ירוק עשן, עם שמונה דלתות וידיות כהות'],
  ['kids', 'open', 'ארון לחדר ילדים', 'ארון לבן פתוח: תלייה בצד אחד, ומדפים ושתי מגירות נמוכות בצד השני'],
  ['sliding', 'closed', 'דלתות הזזה, לקיר ארוך', 'ארון רחב בגוון אגוז עם שלוש דלתות הזזה סגורות']];
export const PRIVACY = 'השם, הטלפון, הכתובת ופרטי הארון נשמרים אצל הנגרייה כדי להכין הצעת מחיר וליצור קשר. כל מי שיש לו את הקישור האישי שלכם יכול לראות את התכנון. אפשר לבקש מהנגרייה למחוק את הפרטים.';

export function home(): Handlers {
  nav('<a href="/catalog">קטלוג דגמים</a><a class="end" href="#start">מתחילים לתכנן</a>');
  $('#app').innerHTML = `<section id="hero"><div id="pin"><div class="in"><div id="say">${STOPS.map(([, h]) => `<div>${h}</div>`).join('')}</div><a id="skip" href="#start">דילוג לתכנון</a><button type="button" id="still"></button></div><div id="prog"><i></i></div></div></section>
<section class="in parts"><h2>ממה בנוי הארון</h2><ul>${STOPS.slice(1, 5).map(([, h]) => `<li>${h.replace(/h2>/g, 'h3>')}</li>`).join('')}</ul></section>
<section class="in steps">${STEPS.map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</section>
<section class="in ideas"><h2>רעיונות לארון שלכם</h2><ul>${IDEAS.map(([id, look, title, alt]) => [pictureOf(id, look), title, alt]).filter(([src]) => src).map(([src, title, alt]) => `<li><figure>${img(src!, alt!)}<figcaption>${title}</figcaption></figure></li>`).join('')}</ul><p class="small muted">הדמיות ממוחשבות של דגמים מהקטלוג, לא צילומים. הבגדים להמחשה בלבד.</p><a class="btn" href="/catalog">לכל הדגמים והמחירים</a></section>
<section class="start" id="start"><div class="in"><h2>מתחילים מהקיר שלכם</h2><form id="begin">
<label class="f">שם<input id="name" autocomplete="name" required minlength="2" maxlength="80"></label>
<label class="f">טלפון<input id="phone" type="tel" autocomplete="tel" required maxlength="40" dir="ltr" style="text-align:right"></label>
<button class="go">לתכנון הארון</button><div class="ck" id="help"><span>קשה לתכנן כאן?</span><button id="callme">תתקשרו אליי ונתכנן יחד</button></div>
<label class="ck"><input type="checkbox" id="ok" required> קראתי איך שומרים על הפרטים שלי</label><p class="small muted ck" style="display:block">${esc(PRIVACY)}</p></form></div></section>`;
  const hero = $('#hero'), texts = [...$('#say').children], bar = $('#prog i');
  const pos = () => (isStill() ? 0 : Math.min(1, Math.max(0, (64 - hero.getBoundingClientRect().top) / (hero.offsetHeight - innerHeight + 64))));
  mount($('#pin'), { hero: true, scroll: pos }, HERO, false);
  let shown = -1, made = { who: '', token: '' }; // a failed call request is tried again on the same project
  const text = () => {
    const s = pos(), i = STOPS.findIndex(([t]) => s < t);
    bar.style.width = `${s * 100}%`; $('#still').textContent = isStill() ? 'הפעלת תנועה' : 'עצירת תנועה';
    if (i !== shown) { shown = i; texts.forEach((e, j) => e.classList.toggle('on', i === j)); }
  };
  text();
  return {
    scroll: text, access: text,
    click(e) { if ((e.target as HTMLElement).id === 'still') { scrollTo(0, 0); setAccess({ still: !isStill() }); } },
    async submit(e) {
      const form = $<HTMLFormElement>('#begin'), call = (e as SubmitEvent).submitter?.id === 'callme', pressed = (e as SubmitEvent).submitter, who = val('#name') + '|' + val('#phone'), buttons = form.querySelectorAll('button');
      buttons.forEach((b) => { b.disabled = true; });
      try {
        if (made.who !== who) made = { who, token: (await api<{ token: string }>('POST', '/projects', { name: val('#name'), phone: val('#phone'), consent: true })).token };
        const { token } = made;
        if (!call) { go('/p/' + token); return; }
        await api('POST', `/p/${token}/call`, { text: 'ביקשו לתכנן יחד בטלפון' });
        form.innerHTML = '<p class="ck" id="thanks" tabindex="-1">קיבלנו. הנגר יחזור אליכם ותתכננו יחד.</p>'; $('#thanks').focus();
      } catch (x) {
        buttons.forEach((b) => { b.disabled = false; });
        const { message, status } = x as ApiError;
        // 409 is the server refusing the name or the phone; its words say which.
        if (status === 409) showMistakes(form, [{ field: $<HTMLInputElement>(message.includes('טלפון') ? '#phone' : '#name'), text: message }]); else { (pressed as HTMLElement | null)?.focus(); toast(message); }
      }
    },
  };
}
