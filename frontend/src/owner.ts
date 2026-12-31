import QRCode from 'qrcode';
import { api, type OwnerProject, type QueueRow, type Setting } from './api';
import { $, cm, dl, esc, facts, go, issueNotes, money, mount, nav, samePage, STATUS, toast, val, waLink, type Handlers } from './ui';

const linkOf = (p: OwnerProject) => `${location.origin}/p/${p.token}`;
const waits = (r: QueueRow) => (r.waiting_since ? Date.now() - Date.parse(r.waiting_since) : -1);
export function ago(iso: string) {
  const h = Math.floor((Date.now() - Date.parse(iso)) / 36e5);
  return h < 1 ? 'עכשיו' : h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : h < 24 ? `${h} שעות` : h < 48 ? 'יום' : `${Math.floor(h / 24)} ימים`;
}
export function ownerNav(here: string) {
  nav(`<a href="/admin" ${here === 'queue' ? 'aria-current="page"' : ''}>פניות</a><a href="/admin/board" ${here === 'board' ? 'aria-current="page"' : ''}>לוח</a><a href="/admin/settings" ${here === 'settings' ? 'aria-current="page"' : ''}>מחירון וכללי נגרות</a><button type="button" class="end" id="out">יציאה</button>`);
  $('#out').onclick = async () => { await api('POST', '/logout').catch(() => null); go('/'); };
}

export function login(): Handlers {
  nav('');
  $('#app').innerHTML = '<form class="narrow"><h1>כניסה לנגרייה</h1><input hidden autocomplete="username" value="owner"><label class="f">סיסמה<input id="password" type="password" autocomplete="current-password" required></label><button class="go">כניסה</button></form>';
  $('#password').focus();
  return { async submit() { try { await api('POST', '/login', { password: val('#password') }); dispatchEvent(new Event('popstate')); } catch (e) { toast((e as Error).message); } } };
}

export async function owner(id?: string): Promise<Handlers> {
  const current = samePage();
  const rows = (await api<QueueRow[]>('GET', '/admin/projects')).sort((a, b) => waits(b) - waits(a));
  const next = id ?? rows.find((r) => r.waiting_since)?.id;
  let p = next ? await api<OwnerProject>('GET', '/admin/projects/' + next) : null;
  if (!current()) return {};
  ownerNav('queue');
  $('#app').innerHTML = `<div class="own"><aside class="queue" aria-label="רשימת הפניות"><h2 class="h3">פניות (${rows.length})</h2><ul>${rows.map((r) => `<li class="${r.id === next ? 'on' : ''}"><a href="/admin/p/${r.id}" ${r.id === next ? 'aria-current="true"' : ''}><b>${esc(r.name)}</b>${waits(r) > 864e5 ? '<span class="tag late">באיחור</span>' : `<span class="tag">${r.call_reason ? 'לחזור בטלפון' : STATUS[r.status]}</span>`}<span class="small muted">ארון ${cm(r.width)}, ${ago(r.waiting_since ?? r.created_at)}</span></a></li>`).join('')}</ul>
<form id="new" style="display:grid;gap:10px;margin-top:22px"><h2 class="h3">פנייה חדשה</h2><label class="f">שם<input id="n-name" required minlength="2" maxlength="80"></label><label class="f">טלפון<input id="n-phone" type="tel" required maxlength="40"></label><button>פתיחה וקבלת קישור</button></form></aside><div id="task"></div></div>`;
  const editable = () => p !== null && p.lines !== null && (p.status === 'waiting' || p.status === 'changes');

  async function render() {
    const box = $('#task');
    if (!p) { box.className = 'side'; box.innerHTML = '<h1>אין פניות שמחכות לך</h1><p class="muted">פניות חדשות מהאתר יופיעו כאן. אפשר גם לפתוח פנייה ללקוח שהתקשר.</p>'; return; }
    const d = p.design, ro = editable() ? '' : 'disabled';
    const says = [['הלקוח ביקש לשנות', p.customer_note], ['מתי נוח למדוד', p.measure_request], ['הערות', d.notes], ['לחזור בטלפון', p.call_reason]].filter(([, t]) => t);
    box.className = 'task';
    box.innerHTML = `<header><div><h1>${esc(p.name)}, ארון ${cm(d.width)}</h1><p class="muted">${STATUS[p.status]}${d.address ? ` · ${esc(d.address)}, קומה ${d.floor}` : ''}${d.targetDate ? ` · מועד רצוי: ${esc(d.targetDate)}` : ''}${d.budget ? ` · תקציב: ${money(d.budget)}` : ''}</p></div>
${p.sums ? `<div class="tot"><span class="small muted">סה״כ ללקוח</span><strong id="total"></strong></div>` : '<span class="tot"></span>'}
${editable() ? '<button class="go" id="send">אישור ושליחה</button>' : ''}<a class="btn" href="tel:${p.phone}">התקשרות</a></header>
<div><div class="stage"></div>${p.hasPhoto ? `<img class="wall" src="/api/admin/projects/${p.id}/photo" alt="תמונת הקיר שהלקוח שלח">` : ''}<div style="margin-top:18px">${dl(facts(p))}</div>${says.map(([k, t]) => `<p style="margin-top:12px"><b>${k}:</b> ${esc(t)}</p>`).join('')}${issueNotes(p.issues)}${p.gap !== null && Math.abs(p.gap) > 25 ? `<p class="note">המחיר ${p.gap > 0 ? 'גבוה' : 'נמוך'} ב־${Math.abs(p.gap)}% מהמקובל למ״ר.</p>` : ''}
${p.talks.map((t) => `<details><summary>שיחה עם הסוכנת, ${new Date(t.started_at).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}</summary><p class="small muted">התמלול אוטומטי ומגיע מהדפדפן של הלקוח. ייתכנו טעויות, והוא לא התחייבות.</p>${t.transcript.map((s) => `<p><b>${s.who === 'me' ? 'לקוח' : 'סוכנת'}:</b> ${esc(s.text)}</p>`).join('')}</details>`).join('')}
<h2 class="h3" style="margin-top:22px">הקישור של הלקוח</h2><p class="link">${linkOf(p)}</p><div class="row" style="margin-top:10px"><a class="btn" target="_blank" rel="noopener" href="${esc(waLink(p.phone, p.status === 'sent' ? `שלום ${p.name}, הצעת המחיר לארון מוכנה: ${linkOf(p)}` : `שלום ${p.name}, כאן אפשר לתכנן את הארון ולראות אותו: ${linkOf(p)}`))}">שליחה בוואטסאפ</a><canvas id="qr" role="img" aria-label="קוד לסריקה שפותח את הקישור"></canvas></div>
<div class="row" style="margin-top:16px">${p.call_reason ? '<button type="button" data-do="call-done">דיברנו, סיימתי</button>' : ''}${p.lines && ['sent', 'rejected'].includes(p.status) ? '<button type="button" data-do="reopen">פתיחה לעריכה</button>' : ''}${!['approved', 'rejected'].includes(p.status) ? '<button type="button" data-do="reject">דחיית הפנייה</button>' : ''}</div></div>
${p.lines ? `<div class="scroll"><table><thead><tr><th>סעיף</th><th>כמות</th><th>מחיר</th><th>סה״כ</th></tr></thead><tbody>${p.lines.map((l, i) => `<tr><td>${esc(l.label)}</td><td><input id="qty${i}" type="number" step="any" min="0" value="${l.qty}" ${ro} aria-label="כמות, ${esc(l.label)}"></td><td><input id="unit${i}" type="number" step="any" value="${l.unitPrice ?? ''}" ${ro} aria-label="מחיר, ${esc(l.label)}"></td><td id="line${i}"></td></tr>`).join('')}</tbody>
<tbody><tr class="sum"><td colspan="3">עלות</td><td id="cost"></td></tr><tr class="sum"><td colspan="3">רווח <input id="margin" type="number" step="any" min="0" max="500" value="${p.margin_pct}" ${ro} aria-label="אחוז רווח" style="width:5rem"> %</td><td id="profit"></td></tr><tr class="sum"><td colspan="3">מע״מ ${p.vat_pct}%</td><td id="vat"></td></tr></tbody></table><label class="f" style="margin-top:16px">הערה ללקוח<textarea id="note" maxlength="1000" ${ro}>${esc(p.owner_note)}</textarea></label></div>` : '<p class="muted">הלקוח עוד מתכנן. הפירוט יופיע כאן אחרי שישלח.</p>'}`;
    mount($('#task .stage'), { doors: 0, az: 0.45 }, p); sums();
    await QRCode.toCanvas($<HTMLCanvasElement>('#qr'), linkOf(p), { width: 120, margin: 1 });
  }
  function sums() {
    if (!p?.sums || !p.lines) return;
    p.lines.forEach((l, i) => { $('#line' + i).innerHTML = l.unitPrice === null ? 'חסר מחיר' : money(l.total); });
    for (const k of ['cost', 'profit', 'vat', 'total'] as const) $('#' + k).innerHTML = money(p.sums[k]);
  }
  const numberOf = (q: string) => (val(q).trim() === '' ? null : Number(val(q)));
  const body = () => ({ lines: p!.lines!.map((l, i) => ({ label: l.label, qty: numberOf('#qty' + i) ?? 0, unitPrice: numberOf('#unit' + i) })), marginPct: numberOf('#margin') ?? 0, note: val('#note') });
  /* Saves and sends share one line, so a quote is never sent before its last edit is in. */
  let line: Promise<unknown> = Promise.resolve();
  const run = (work: () => Promise<void>) => { line = line.then(work).catch((e: Error) => toast(e.message)); };
  await render();
  return {
    click(e) {
      const b = (e.target as HTMLElement).closest('button'); if (!b || !p) return;
      const path = '/admin/projects/' + p.id;
      if (b.id === 'send') { const sent = body(); run(async () => { p = await api('POST', path + '/send', { ...sent, version: p!.updated_at }); if (!current()) return; await render(); const h = $('#task h1'); h.tabIndex = -1; h.focus(); toast('ההצעה אושרה. עכשיו שולחים ללקוח את הקישור בוואטסאפ.'); }); }
      if (b.dataset.do) run(async () => { await api('POST', `${path}/${b.dataset.do}`); if (current()) go('/admin/p/' + p!.id); });
    },
    change(e) { if (!(e.target as HTMLElement).closest('#task') || !editable()) return; const edit = body(); run(async () => { p = await api('PUT', `/admin/projects/${p!.id}/quote`, { ...edit, version: p!.updated_at }); if (current()) sums(); }); },
    submit() { run(async () => { const made = await api<OwnerProject>('POST', '/admin/projects', { name: val('#n-name'), phone: val('#n-phone') }); go('/admin/p/' + made.id); toast('הפנייה נפתחה. אפשר לשלוח ללקוח את הקישור.'); }); },
  };
}

export async function settings(): Promise<Handlers> {
  const current = samePage();
  type All = { prices: Setting[]; rules: Setting[] };
  const all = await api<All>('GET', '/admin/settings');
  if (!current()) return {};
  ownerNav('settings');
  const table = (kind: keyof All, title: string) => `<div><h2 class="h3">${title}</h2><table>${all[kind].map((s) => `<tr><td><label for="${kind}-${s.key}">${s.label}</label></td><td class="small muted">${s.unit}</td><td><input id="${kind}-${s.key}" type="number" step="any" min="0" value="${s.value ?? ''}" ${kind === 'rules' ? 'required' : ''}></td></tr>`).join('')}</table></div>`;
  $('#app').innerHTML = `<form class="in"><div style="padding-top:36px"><h1>מחירון וכללים</h1><p class="note" style="max-width:760px">מחירי ההתחלה הם הערכה בלבד. צריך לעבור עליהם לפני הצעה אמיתית. שדה מחיר ריק מסתיר מהלקוח את הטווח.</p></div><div class="two">${table('prices', 'מחירון, לפני מע״מ')}${table('rules', 'כללי נגרות, במ״מ')}</div><button class="go" style="position:sticky;bottom:20px;margin-bottom:40px">שמירה</button></form>`;
  const read = (kind: keyof All) => Object.fromEntries(all[kind].map(({ key }) => { const v = val(`#${kind}-${key}`); return [key, v === '' ? null : Number(v)]; }));
  return { async submit() { try { await api('PUT', '/admin/settings', { prices: read('prices'), rules: read('rules') }); toast('נשמר.'); } catch (e) { toast((e as Error).message); } } };
}
