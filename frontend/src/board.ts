/* The owner's board: one column per status, to see what is stuck. */
import { api, type QueueRow, type Status } from './api';
import { ago, ownerNav } from './owner';
import { $, esc, go, samePage, STATUS, toast, type Handlers } from './ui';

const DAY = 864e5;
const COLUMNS: Status[] = ['draft', 'waiting', 'sent', 'changes', 'approved', 'rejected'];
/** Days in one status before a request counts as stuck. Approved and rejected are finished. */
const STUCK: Partial<Record<Status, number>> = { draft: 7, waiting: 1, sent: 3, changes: 1 };
const PERIODS = { today: 'היום', week: '7 ימים', month: '30 ימים', all: 'הכול' };
type Period = keyof typeof PERIODS;
const opensAfter = (p: Period) => (p === 'all' ? 0 : p === 'today' ? new Date().setHours(0, 0, 0, 0) : Date.now() - (p === 'week' ? 7 : 30) * DAY);

export async function board(): Promise<Handlers> {
  const current = samePage();
  const load = () => api<QueueRow[]>('GET', '/admin/projects');
  let rows = await load(), period: Period = 'all', dragged: QueueRow | undefined;
  if (!current()) return {};
  ownerNav('board');
  $('#app').innerHTML = `<div class="kanban"><h1>לוח</h1><div class="seg" role="group" aria-label="לפי תאריך פתיחת הפנייה">${Object.entries(PERIODS).map(([k, label]) => `<button type="button" data-period="${k}">${label}</button>`).join('')}</div>${rows.length === 500 ? '<p class="note">מוצגות 500 הפניות החדשות ביותר.</p>' : ''}<div id="cols"></div></div>`;

  const card = (r: QueueRow) => {
    const stuck = Date.now() - Date.parse(r.status_since) > (STUCK[r.status] ?? Infinity) * DAY;
    return `<li><a class="card${stuck ? ' stuck' : ''}" href="/admin/p/${r.id}" data-id="${r.id}" draggable="true"><b>${esc(r.name)}</b><span class="small muted">${r.status_since_estimated ? 'בערך ' : ''}${ago(r.status_since)}</span>${stuck ? '<span class="tag late">תקוע</span>' : ''}</a></li>`;
  };
  function render() {
    const after = opensAfter(period);
    const shown = rows.filter((r) => Date.parse(r.created_at) >= after).sort((a, b) => Date.parse(a.status_since) - Date.parse(b.status_since));
    for (const b of document.querySelectorAll<HTMLElement>('[data-period]')) b.setAttribute('aria-pressed', String(b.dataset.period === period));
    $('#cols').innerHTML = COLUMNS.map((s) => {
      const mine = shown.filter((r) => r.status === s);
      return `<section class="col" data-status="${s}"><h2 class="h3">${STATUS[s]} (${mine.length})</h2><ul>${mine.map(card).join('')}</ul></section>`;
    }).join('');
  }

  async function act(r: QueueRow, action: 'reopen' | 'reject', question: string) {
    if (!confirm(question)) return;
    try { await api('POST', `/admin/projects/${r.id}/${action}`); }
    catch (e) { toast(action === 'reopen' && r.status === 'rejected' ? 'אי אפשר לפתוח מחדש: לפנייה הזו אין עדיין פירוט מחיר.' : (e as Error).message); }
    rows = await load();
    if (current()) render();
  }
  /** Only the moves the request screen itself allows. Sending is never done from here. */
  function move(r: QueueRow, to: Status) {
    const from = r.status;
    if (from === to) return;
    if (to === 'sent' && (from === 'waiting' || from === 'changes')) { go('/admin/p/' + r.id); toast('בודקים את המחיר ולוחצים "אישור ושליחה".'); }
    else if (to === 'waiting' && (from === 'sent' || from === 'rejected')) void act(r, 'reopen', `לפתוח מחדש לעריכה את הפנייה של ${r.name}?`);
    else if (to === 'rejected' && from !== 'approved') void act(r, 'reject', `לדחות את הפנייה של ${r.name}?`);
    else if (to === 'approved' || to === 'changes') toast(`פנייה עוברת ל"${STATUS[to]}" רק כשהלקוח לוחץ על כך בעצמו.`);
    else toast(`אי אפשר להעביר מ"${STATUS[from]}" ל"${STATUS[to]}".`);
  }

  const cols = $('#cols');
  const column = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('.col');
  cols.addEventListener('dragstart', (e) => { const id = (e.target as HTMLElement).dataset?.id; dragged = rows.find((r) => r.id === id); });
  cols.addEventListener('dragend', () => { dragged = undefined; });
  cols.addEventListener('dragover', (e) => { if (dragged && column(e)) e.preventDefault(); });
  cols.addEventListener('drop', (e) => {
    const to = column(e)?.dataset.status as Status | undefined, r = dragged;
    e.preventDefault(); dragged = undefined;
    if (r && to) move(r, to);
  });
  render();
  return {
    click(e) {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-period]');
      if (b) { period = b.dataset.period as Period; render(); }
    },
  };
}
