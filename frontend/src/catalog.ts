import { api, type CatalogModel, type Geometry } from './api';
import { img, LOOKS, pictureOf, type Look } from './pictures';
import { $, announce, cm, DOORS, esc, FINISHES, MATERIALS, nav, range, samePage, toast, type Handlers } from './ui';
import { TONES } from './view3d.js';

const MAX = 3;
let models: CatalogModel[] = [], picked: string[] = [], onlyDiff = false;

/** A flat front view. Drawn to a shared scale, so a wider wardrobe looks wider. */
function front(g: Geometry, tone: string, box = { w: g.width, h: g.height }) {
  const pad = 40, W = box.w + 2 * pad, H = box.h + 2 * pad, x0 = pad + (box.w - g.width) / 2, y0 = pad + box.h - g.height;
  const sliding = g.slidingDepth > 0;
  const doors = Array.from({ length: g.doorCount }, (_, i) => {
    const x = x0 + i * g.doorWidth, inset = sliding && i % 2 ? 14 : 0;
    const handle = sliding ? '' : `<path d="M${x + (i % 2 ? 50 : g.doorWidth - 50)} ${y0 + g.height * 0.45}v${g.height * 0.1}" stroke-width="16"/>`;
    return `<rect x="${x + inset}" y="${y0 + inset}" width="${g.doorWidth - 2 * inset}" height="${g.height - 2 * inset}"/>${handle}`;
  }).join('');
  return `<svg class="front" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><g fill="${TONES[tone as keyof typeof TONES].c}" stroke="currentColor" stroke-width="8">${doors}</g></svg>`;
}

const altOf = (m: CatalogModel, look: Look) => `הדמיה של ${m.name}: ${LOOKS[look][1]}`;
/** The model's pictures with a button for each, or the flat drawing when it has none. */
function pictures(m: CatalogModel) {
  const src = pictureOf(m.id, 'open'); if (!src) return front(m.geometry, m.design.tone);
  return `${img(src, esc(altOf(m, 'open')))}<div class="seg looks" role="group" aria-label="${esc(`תמונות של ${m.name}`)}">${(Object.keys(LOOKS) as Look[]).filter((k) => pictureOf(m.id, k)).map((k) => `<button type="button" data-look="${k}" aria-pressed="${k === 'open'}">${LOOKS[k][0]}</button>`).join('')}</div>`;
}

const yes = (b: boolean) => (b ? 'כן' : 'לא');
const sum = (m: CatalogModel, k: 'shelves' | 'drawers') => m.design.sections.reduce((n, s) => n + s[k], 0);
/* Every row is [label, text for each model]. Only words the server's numbers already give: nothing is calculated here. */
const GROUPS: [string, [string, (m: CatalogModel) => string][]][] = [
  ['מידות', [
    ['רוחב', (m) => `${cm(m.design.width)} ס״מ`],
    ['גובה', (m) => `${cm(m.design.height)} ס״מ`],
    ['עומק', (m) => `${cm(m.design.depth)} ס״מ`],
    ['עומק פנימי', (m) => `${cm(m.geometry.innerDepth)} ס״מ`]]],
  ['חומר', [
    ['סוג הלוח', (m) => MATERIALS[m.design.material as keyof typeof MATERIALS]],
    ['גוון', (m) => TONES[m.design.tone as keyof typeof TONES].name],
    ['חזית', (m) => FINISHES[m.design.finish as keyof typeof FINISHES]]]],
  ['דלתות', [
    ['סוג', (m) => DOORS[m.design.doors as keyof typeof DOORS]],
    ['מספר דלתות', (m) => String(m.geometry.doorCount)],
    ['רוחב דלת', (m) => `${cm(m.geometry.doorWidth)} ס״מ`],
    ['טריקה שקטה', (m) => yes(m.design.softClose)]]],
  ['בפנים', [
    ['תאים', (m) => String(m.design.sections.length)],
    ['מדפים', (m) => String(sum(m, 'shelves'))],
    ['מגירות', (m) => String(sum(m, 'drawers'))],
    ['מוטות תלייה', (m) => String(m.design.sections.filter((s) => s.rod).length)],
    ['מדפים מחוזקים', (m) => yes(m.design.thickShelves)]]],
];
const priceText = (m: CatalogModel) => Object.assign(document.createElement('span'), { innerHTML: range(m) }).textContent ?? '';

export async function catalog(): Promise<Handlers> {
  const current = samePage(), loaded = await api<CatalogModel[]>('GET', '/catalog');
  if (!current()) return {};
  models = loaded; picked = []; onlyDiff = false;
  nav('<a href="/catalog" aria-current="page">קטלוג דגמים</a><a class="end" href="/#start">מתחילים לתכנן</a>');
  $('#app').innerHTML = `<div class="in cat"><h1>קטלוג דגמים</h1><p class="muted">בוחרים 2 או 3 דגמים ומשווים ביניהם: מידות, חומר, דלתות ומחיר. השורות שבהן הדגמים שונים מודגשות.</p>
<ul class="models">${models.map((m) => `<li class="model" id="model-${esc(m.id)}">${pictures(m)}<h2 class="h3">${esc(m.name)}</h2><p>${esc(m.blurb)}</p>
<p class="small muted">רוחב ${cm(m.design.width)}, גובה ${cm(m.design.height)}, עומק ${cm(m.design.depth)} ס״מ</p><p><b>${range(m)}</b></p>
<label class="chk"><input type="checkbox" data-pick="${esc(m.id)}">להשוואה<span class="sr">: ${esc(m.name)}</span></label></li>`).join('')}</ul>
<div class="cmpbar" role="region" aria-label="השוואה"><span id="picked"></span><button type="button" class="go" id="compare">השוואה</button></div>
<section id="cmp" hidden></section>
<p class="small muted">המחירים הם טווח כולל מע״מ, הובלה והתקנה. המחיר הסופי נקבע אחרי מדידה ואישור הנגר.</p><p class="small muted">התמונות הן הדמיות ממוחשבות ולא צילומים. הבגדים והתאורה להמחשה בלבד, ואינם כלולים במחיר.</p></div>`;
  bar();
  return {
    change(e) {
      const t = e.target as HTMLInputElement;
      if (t.id === 'only') { onlyDiff = t.checked; table(false); return; }
      const id = t.dataset.pick; if (!id) return;
      if (t.checked && picked.length >= MAX) { t.checked = false; toast(`אפשר להשוות עד ${MAX} דגמים. הסירו אחד כדי לבחור אחר.`); return; }
      picked = t.checked ? [...picked, id] : picked.filter((x) => x !== id);
      bar();
      if (!$('#cmp').hidden) { if (picked.length >= 2) table(false); else { $('#cmp').hidden = true; announce('צריך לפחות 2 דגמים להשוואה.'); } }
    },
    click(e) {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      if (b.dataset.look) {
        const look = b.dataset.look as Look, li = b.closest<HTMLElement>('.model')!, m = models.find((x) => `model-${x.id}` === li.id)!, pic = li.querySelector('img')!;
        pic.src = pictureOf(m.id, look)!; pic.alt = altOf(m, look);
        li.querySelectorAll('[data-look]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      } else if (b.id === 'compare') { if (picked.length < 2) { toast('בחרו לפחות 2 דגמים להשוואה.'); return; } table(true); }
      else if (b.dataset.remove) { const box = $<HTMLInputElement>(`[data-pick="${b.dataset.remove}"]`); box.checked = false; box.dispatchEvent(new Event('change', { bubbles: true })); ($('#cmp').hidden ? $('#compare') : $('#cmp h2')).focus(); }
    },
  };
}

function bar() {
  const n = picked.length;
  $('#picked').textContent = n ? `נבחרו ${n} מתוך ${MAX}${n < 2 ? '. בחרו עוד אחד.' : ''}` : 'סמנו 2 או 3 דגמים כדי להשוות.';
  $<HTMLButtonElement>('#compare').setAttribute('aria-disabled', String(n < 2));
  document.querySelectorAll<HTMLElement>('.model').forEach((li) => li.classList.toggle('on', picked.includes(li.id.slice(6))));
}

function table(focus: boolean) {
  const chosen = picked.map((id) => models.find((m) => m.id === id)!), box = { w: Math.max(...chosen.map((m) => m.geometry.width)), h: Math.max(...chosen.map((m) => m.geometry.height)) };
  let differences = 0;
  const row = (label: string, texts: string[], extra: string[] = []) => {
    const diff = new Set(texts).size > 1; if (diff) differences++;
    if (onlyDiff && !diff) return '';
    // In a row that differs, a value no other model shares is the one to notice.
    const odd = (t: string) => diff && texts.filter((x) => x === t).length === 1;
    return `<tr class="${diff ? 'diff' : 'same'}"><th scope="row">${label}${diff ? ' <span class="tag diff">שונה</span>' : ''}</th>${texts.map((t, i) => `<td${odd(t) ? ' class="odd"' : ''}>${esc(t)}${extra[i] ?? ''}</td>`).join('')}</tr>`;
  };
  const priced = chosen.filter((m) => m.range), low = priced.length > 1 ? Math.min(...priced.map((m) => m.range!.low)) : null;
  const group = (name: string, rows: string) => (rows ? `<tbody><tr class="group"><th scope="rowgroup" colspan="${chosen.length + 1}">${name}</th></tr>${rows}</tbody>` : '');
  const body = GROUPS.map(([name, rows]) => group(name, rows.map(([label, f]) => row(label, chosen.map(f))).join(''))).join('')
    + group('מחיר', row('טווח מחיר', chosen.map(priceText), chosen.map((m) => (low !== null && m.range?.low === low ? ' <span class="tag cheap">הזול ביותר</span>' : ''))));
  const cmp = $('#cmp');
  cmp.hidden = false;
  cmp.innerHTML = `<div class="row"><h2 tabindex="-1" id="cmptitle">השוואה בין ${chosen.length} דגמים</h2><label class="chk end"><input type="checkbox" id="only" ${onlyDiff ? 'checked' : ''}>רק מה ששונה</label></div>
<p class="muted" id="cmpsum"></p><div class="scroll"><table class="compare" aria-labelledby="cmptitle" aria-describedby="cmpsum">
<colgroup><col class="k">${chosen.map(() => '<col>').join('')}</colgroup><thead><tr><td></td>${chosen.map((m) => `<th scope="col">${front(m.geometry, m.design.tone, box)}<span>${esc(m.name)}</span><button type="button" class="small" data-remove="${esc(m.id)}" aria-label="הסרת ${esc(m.name)} מההשוואה">הסרה</button></th>`).join('')}</tr></thead>${body}</table></div>`;
  const said = differences ? `${differences} הבדלים בין הדגמים. השורות השונות מסומנות במילה שונה, והערך שרק לדגם אחד מודגש.` : 'הדגמים זהים בכל מה שמופיע בטבלה.';
  $('#cmpsum').textContent = said;
  if (focus) { $('#cmp h2').focus(); cmp.scrollIntoView({ block: 'start' }); }
  announce(said);
}
