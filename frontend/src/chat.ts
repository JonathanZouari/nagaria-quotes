/* Noa: a photo of the wall, three suggestions, and changes in writing. Nothing changes until the customer says so. */
import { api, type CustomerProject, type Design, type Proposal } from './api';
import { $, announce, arrive, cm, draw, esc, inside, mount, range, samePage, val, type Handlers } from './ui';
import { TONES } from './view3d.js';

const ESTIMATE = 'המידות הן הערכה מהתמונה. יש למדוד לפני ייצור.';
interface Context { project: CustomerProject; url: string; apply(patch: Partial<Design>): Promise<boolean>; done(): void }

/** Redrawn through a canvas: at most 1600 pixels, and the camera's location data is left behind. */
async function shrink(file: File): Promise<string> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function noa({ project, url, apply, done }: Context): Handlers {
  let found: Proposal[] = [], chosen: Proposal | null = null, changed: Proposal | null = null, busy = false;
  const page = samePage();
  $('#app').innerHTML = `<div class="split"><div class="side" id="noa"><h1>צלמו לנו את הקיר</h1>
<p>אני נועה, סוכנת אוטומטית של הנגרייה. העלו תמונה של הגומחה, ואציע ארון.</p>
<label class="f">תמונה של הקיר<input type="file" id="noa-photo" accept="image/*"></label>
<p class="small muted">התמונה נשמרת אצל הנגרייה, ונשלחת לשירות בינה מלאכותית (OpenAI) כדי להכין את ההצעה.</p>
<img id="noa-wall" alt="תמונת הקיר שלכם" ${project.hasPhoto ? `src="/api${url}/photo"` : 'hidden'}>
<form id="noa-ask" ${project.hasPhoto ? '' : 'hidden'}><label class="f">מה תרצו לאחסן?<input id="noa-storage" maxlength="1000" placeholder="למשל: תלייה, מדפים ומגירות"></label><button class="go" id="noa-send">להציע לי ארון</button></form>
<div id="noa-found"></div><div id="noa-log" role="log" aria-label="השיחה עם נועה"></div><div id="noa-confirm"></div>
<form id="noa-chat"><label class="f">לבקש שינוי<input id="noa-text" maxlength="1000" placeholder="למשל: יותר מגירות"></label><button>שליחה</button></form>
<button type="button" id="noa-skip">דילוג לתכנון</button></div><div class="stage"></div></div>`;
  mount($('.stage'), { doors: 0, az: 0.45 }, project);
  // "Skip" and "talk to Noa" redraw without changing the address, so an answer can arrive for a screen that is gone.
  const root = $('#noa'), current = () => page() && root.isConnected;

  const say = (text: string, who = 'נועה') => {
    $('#noa-log').insertAdjacentHTML('beforeend', `<p><b>${who}:</b> ${esc(text)}</p>`);
    if (who === 'נועה') announce(text);
  };
  const card = (p: Proposal, i: number) => `<button type="button" class="proposal" data-pick="${i}" aria-pressed="${p === chosen}"><b>${TONES[p.design.tone as keyof typeof TONES].name}</b>
<span>רוחב ${cm(p.design.width)}, גובה ${cm(p.design.height)}, עומק ${cm(p.design.depth)} ס״מ</span><span>${range(p)}</span>
<span class="small">${p.design.sections.map((s, n) => `תא ${n + 1}: ${inside(s)}`).join(' · ')}</span><span class="small">${esc(p.reason)}</span></button>`;
  function show() {
    const focused = (document.activeElement as HTMLElement | null)?.dataset.pick;
    $('#noa-found').innerHTML = found.length ? `${found.map(card).join('')}<p class="note warn">${ESTIMATE}</p>` : '';
    const offer = changed ?? chosen;
    $('#noa-confirm').innerHTML = !offer ? '' : changed
      ? `<p class="note warn">${range(changed)}. ${ESTIMATE} להחיל את השינוי?</p><button type="button" class="go" id="noa-apply">להחיל</button>`
      : '<button type="button" class="go" id="noa-use">להשתמש בהצעה הזאת</button>';
    draw(offer ?? project);
    if (focused) document.querySelector<HTMLElement>(`[data-pick="${focused}"]`)?.focus({ preventScroll: true });
  }
  /** One request at a time: every one of them costs money. */
  async function work(run: () => Promise<void>) {
    if (busy) return;
    busy = true;
    const held = document.activeElement as HTMLElement | null;
    const controls = () => root.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button:not(#noa-skip), #noa-photo');
    controls().forEach((b) => { b.disabled = true; });
    try { await run(); } catch (e) { if (current()) say((e as Error).message); }
    busy = false;
    if (!current()) return;
    controls().forEach((b) => { b.disabled = false; });
    if (document.activeElement === document.body) held?.focus({ preventScroll: true });
  }
  async function upload(file: File) {
    let data: string;
    try { data = await shrink(file); } catch { if (current()) say('לא הצלחנו לקרוא את התמונה. נסו תמונת JPEG או PNG.'); return; }
    await api('POST', url + '/photo', { data: data.slice(data.indexOf(',') + 1) });
    if (!current()) return;
    project.hasPhoto = true;
    found = []; chosen = changed = null; show(); // suggestions made from the previous photo
    const wall = $<HTMLImageElement>('#noa-wall'); wall.src = data; wall.hidden = false;
    $('#noa-ask').hidden = false;
    say('קיבלתי את התמונה. מה תרצו לאחסן?');
  }
  async function propose() {
    say('מסתכלת על הקיר. זה יכול לקחת כמה דקות.');
    const answer = await api<{ message: string; proposals: Proposal[] }>('POST', url + '/noa/propose', { storage: val('#noa-storage') });
    if (!current()) return;
    found = answer.proposals; chosen = found[0] ?? null; changed = null;
    say(found.length ? `${answer.message} ${ESTIMATE}` : answer.message);
    show();
  }
  async function chat(text: string) {
    say(text, 'אתם');
    const answer = await api<{ reply: string; proposal: Proposal | null }>('POST', url + '/noa/chat', { text, patch: (changed ?? chosen)?.patch ?? null });
    if (!current()) return;
    $<HTMLInputElement>('#noa-text').value = '';
    changed = answer.proposal ?? changed;
    say(answer.reply);
    show();
  }
  arrive(false);

  return {
    change(e) {
      const t = e.target as HTMLInputElement, file = t.id === 'noa-photo' ? t.files?.[0] : undefined;
      if (file) void work(() => upload(file)).then(() => { t.value = ''; });
    },
    submit(e) {
      if ((e.target as HTMLElement).id === 'noa-ask') { void work(propose); return; }
      const text = val('#noa-text').trim();
      if (text) void work(() => chat(text));
    },
    click(e) {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      if (b.id === 'noa-skip') done();
      else if (b.dataset.pick) { chosen = found[+b.dataset.pick]; changed = null; show(); }
      else if (b.id === 'noa-use' || b.id === 'noa-apply') {
        const offer = changed ?? chosen;
        if (offer) void work(async () => { if (await apply(offer.patch) && current()) done(); });
      }
    },
  };
}
