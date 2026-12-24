/* Form mistakes: a list above the form that links to each field, and the reason beside the field. */
import { esc } from './ui';

type Field = HTMLInputElement | HTMLTextAreaElement;
interface Mistake { field: Field; text: string }
const nameOf = (f: Field) => (f.type === 'checkbox' ? f.labels?.[0]?.textContent : f.labels?.[0]?.firstChild?.textContent)?.trim() ?? '';
function reason(f: Field) {
  const v = f.validity;
  if (v.valueMissing) return f.type === 'checkbox' ? 'צריך לסמן כדי להמשיך' : 'צריך למלא';
  if (v.tooShort) return `לפחות ${f.minLength} תווים`;
  if (f instanceof HTMLInputElement && (v.rangeUnderflow || v.rangeOverflow)) return f.min && f.max ? `צריך מספר בין ${f.min} ל־${f.max}` : `המספר צריך להיות לפחות ${f.min}`;
  return v.badInput ? 'צריך להקליד מספר' : 'הערך לא תקין';
}
function clear(f: Field) { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); document.getElementById(f.id + '-error')?.remove(); }

export function showMistakes(form: HTMLFormElement, mistakes: Mistake[]) {
  form.querySelector('.mistakes')?.remove();
  form.querySelectorAll<Field>('[aria-invalid]').forEach(clear);
  for (const { field, text } of mistakes) {
    const p = Object.assign(document.createElement('span'), { className: 'mistake', id: field.id + '-error', textContent: text });
    const label = field.closest('label');
    if (label?.matches('.f')) label.append(p); else (label ?? field).after(p);
    field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', p.id);
  }
  const box = Object.assign(document.createElement('div'), { className: 'mistakes note block', tabIndex: -1 });
  box.innerHTML = `<b>${mistakes.length === 1 ? 'צריך לתקן פרט אחד:' : `צריך לתקן ${mistakes.length} פרטים:`}</b><ul>${mistakes.map(({ field, text }) => `<li><a href="#${field.id}">${esc(nameOf(field))}: ${esc(text)}</a></li>`).join('')}</ul>`;
  box.addEventListener('click', (e) => { const a = (e.target as HTMLElement).closest('a'); if (a) { e.preventDefault(); document.getElementById(a.hash.slice(1))?.focus(); } });
  form.prepend(box); box.focus();
}

/** Replaces the browser's own bubbles for every form inside `app`. */
export function watchForms(app: HTMLElement) {
  let found: Field[] = [];
  app.addEventListener('invalid', (e) => {
    e.preventDefault();
    if (!found.length) queueMicrotask(() => setTimeout(() => { const list = found; found = []; if (list[0]?.form) showMistakes(list[0].form, list.map((field) => ({ field, text: reason(field) }))); }));
    found = [...found, e.target as Field];
  }, true);
  // The browser counts spaces as an answer; the server does not.
  app.addEventListener('submit', (e) => {
    const form = e.target as HTMLFormElement, blank = [...form.querySelectorAll<Field>('[required]')].filter((f) => !f.value.trim());
    form.querySelector('.mistakes')?.remove();
    if (blank.length) { e.preventDefault(); e.stopPropagation(); showMistakes(form, blank.map((field) => ({ field, text: 'צריך למלא' }))); }
  }, true);
  app.addEventListener('input', (e) => { const f = e.target as Field; if (f.getAttribute('aria-invalid') && document.getElementById(f.id + '-error')) clear(f); });
}
