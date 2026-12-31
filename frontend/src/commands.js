/* Voice commands by fixed phrasings, no language model. The browser turns speech into text (in Chrome: on Google's servers).
   The order of COMMANDS is the order of BUTTONS below. */
export const COMMANDS = [
  ['פתיחת דלתות', ['פתח דלתות', 'תפתח דלתות', 'פתחי דלתות', 'תפתחי דלתות', 'לפתוח דלתות', 'פתיחת דלתות', 'פתח ארון', 'תפתח ארון', 'להציג את הפנים', 'תראה מה יש בפנים']],
  ['סגירת דלתות', ['סגור דלתות', 'תסגור דלתות', 'סגרי דלתות', 'תסגרי דלתות', 'לסגור דלתות', 'סגירת דלתות', 'סגור ארון', 'תסגור ארון', 'עם דלתות', 'תחזיר דלתות']],
  ['הסתרת בגדים', ['הסתר בגדים', 'תסתיר בגדים', 'להסתיר בגדים', 'הסתרת בגדים', 'הורד בגדים', 'תוריד בגדים', 'להוריד בגדים', 'תעלים בגדים', 'בלי בגדים', 'ארון ריק']],
  ['הצגת בגדים', ['הצג בגדים', 'תציג בגדים', 'להציג בגדים', 'הצגת בגדים', 'תראה בגדים', 'להראות בגדים', 'תחזיר בגדים', 'להחזיר בגדים', 'עם בגדים', 'שים בגדים']],
  ['הדלקת תאורה', ['הדלק אור', 'תדליק אור', 'להדליק אור', 'הדלק תאורה', 'תדליק תאורה', 'הדלקת תאורה', 'תפעיל תאורה', 'שים אור', 'תאורה בבקשה', 'אור בארון']],
  ['ביטול פעולה', ['בטל פעולה', 'תבטל פעולה', 'לבטל פעולה', 'ביטול פעולה', 'ביטול אחרון', 'תחזור אחורה', 'חזור אחורה', 'צעד אחורה', 'תחזיר כמו שהיה', 'בטל שינוי']],
  ['ליטוף החתול', ['לטף חתול', 'תלטף חתול', 'ללטף חתול', 'ליטוף חתול', 'ליטוף לחתול', 'תעיר חתול', 'להעיר חתול', 'תן ליטוף', 'איפה החתול', 'תעשה נעים לחתול']],
  ['מעבר לסיכום', ['לסיכום', 'עבור לסיכום', 'תעבור לסיכום', 'מעבר לסיכום', 'הצג סיכום', 'תראה סיכום', 'סכם הזמנה', 'סיימתי לתכנן', 'סיימתי לעצב', 'סיים תכנון']],
];
const clean = (s) => ' ' + s.replace(/[\u0591-\u05c7]/g, '').replace(/[^\u05d0-\u05eaa-z0-9]+/gi, ' ').trim().split(' ').filter((w) => !['את', 'לי'].includes(w)).join(' ').replace(/(^| )ה(?=(דלתות|בגדים|אור|תאורה|ארון|חתול|פעולה|סיכום)( |$))/g, '$1') + ' ';
/* Whole words only; the longest phrase wins; a negated sentence is no command. Returns the command's index or -1. */
export function match(said) {
  const t = clean(said);
  if (/ (אל|לא) /.test(t)) return -1;
  let best = -1, size = 0;
  COMMANDS.forEach(([, phrases], i) => { for (const p of phrases) if (p.length > size && t.includes(clean(p))) { best = i; size = p.length; } });
  return best;
}

/* Each command presses the planner's own button, so voice and touch cannot drift apart. null: nothing to press. */
/** @type {[string, (s: any) => boolean][]} */
const BUTTONS = [
  ['#doors', (d) => d.doorsShut], ['#doors', (d) => !d.doorsShut], ['#clothes', (d) => d.clothes], ['#clothes', (d) => !d.clothes],
  ['#light', (d) => !d.light], ['#undo', () => true], ['#pet', () => true], ['#next', () => true],
];
/** The button of command i, and whether it needs pressing: asking for what already is changes nothing. */
export const plannerAction = (i, state) => ({ button: BUTTONS[i][0], press: BUTTONS[i][1](state) });

let rec = null;
export const speechAvailable = () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
export function stopListening() { const r = rec; rec = null; r?.stop(); }
/** Listens until stopListening(); Chrome ends after a silence, so it starts again. heard(text) gets each finished
    sentence; ended(why) once, with the browser's error code, or '' for an ordinary stop. */
export function listen(heard, ended) {
  const r = new (window.SpeechRecognition || window.webkitSpeechRecognition)(); let why = '';
  r.lang = 'he-IL'; r.continuous = true;
  r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (rec === r && e.results[i].isFinal) heard(e.results[i][0].transcript); };
  r.onerror = (e) => { if (e.error !== 'no-speech') why = e.error; };
  r.onend = () => { if (rec === r && !why) return r.start(); if (rec === r) rec = null; ended(why); };
  stopListening(); rec = r; r.start();
}
