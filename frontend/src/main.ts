import './style.css';
import { openAccess } from './access';
import { ApiError } from './api';
import { board } from './board';
import { catalog } from './catalog';
import { customer } from './customer';
import { watchForms } from './errors';
import { home } from './home';
import { login, owner, settings } from './owner';
import { statement } from './statement';
import { stopVoice } from './voice';
import { $, arrive, esc, go, nav, newPage, samePage, type Handlers } from './ui';

let on: Handlers = {}, first = true;
async function route() {
  newPage(); stopVoice();
  const current = samePage(), [area = '', a = '', b = ''] = location.pathname.split('/').filter(Boolean);
  on = {}; scrollTo(0, 0); openAccess(false);
  try {
    const next = area === '' ? home() : area === 'accessibility' ? statement() : area === 'catalog' && !a ? await catalog() : area === 'p' && a ? await customer(a) : area === 'admin' ? await (a === 'settings' ? settings() : a === 'board' ? board() : owner(a === 'p' && b ? b : undefined)) : null;
    if (!current()) return;
    if (next) on = next; else lost('הדף לא נמצא.');
  } catch (e) {
    if (!current()) return;
    if (e instanceof ApiError && e.status === 401) on = login(); else lost((e as Error).message);
  }
  if (location.hash === '#start') document.getElementById('start')?.scrollIntoView();
  arrive(!first); first = false;
}
function lost(message: string) { nav(''); $('#app').innerHTML = `<div class="narrow"><h1>${esc(message)}</h1><a class="btn" href="/">לדף הפתיחה</a></div>`; }

addEventListener('popstate', () => { if (location.pathname !== here || !location.hash) { here = location.pathname; void route(); } });
let here = location.pathname;
addEventListener('scroll', (e) => on.scroll?.(e), { passive: true });
addEventListener('access', (e) => on.access?.(e));
const app = $('#app');
watchForms(app);
app.addEventListener('change', (e) => on.change?.(e));
app.addEventListener('submit', (e) => { e.preventDefault(); on.submit?.(e); });
app.addEventListener('click', (e) => on.click?.(e));
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest('a');
  if (a?.matches('.skip')) { e.preventDefault(); app.focus(); return; } // kept out of the address, which decides what is shown
  if (!a || a.target || a.download || e.ctrlKey || e.metaKey || e.shiftKey || a.origin !== location.origin || a.hash) return;
  e.preventDefault(); go(a.pathname);
});
void route();
