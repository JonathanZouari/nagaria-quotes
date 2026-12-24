import './style.css';
import { ApiError } from './api';
import { customer } from './customer';
import { home } from './home';
import { login, owner, settings } from './owner';
import { $, esc, go, nav, newPage, samePage, type Handlers } from './ui';

let on: Handlers = {};
async function route() {
  newPage();
  const current = samePage(), [area = '', a = '', b = ''] = location.pathname.split('/').filter(Boolean);
  on = {}; scrollTo(0, 0);
  try {
    const next = area === '' ? home() : area === 'p' && a ? await customer(a) : area === 'admin' ? await (a === 'settings' ? settings() : owner(a === 'p' && b ? b : undefined)) : null;
    if (!current()) return;
    if (next) on = next; else lost('הדף לא נמצא.');
  } catch (e) {
    if (!current()) return;
    if (e instanceof ApiError && e.status === 401) on = login(); else lost((e as Error).message);
  }
}
function lost(message: string) { nav(''); $('#app').innerHTML = `<div class="narrow"><h2>${esc(message)}</h2><a class="btn" href="/">לדף הפתיחה</a></div>`; }

addEventListener('popstate', () => { if (location.pathname !== here || !location.hash) { here = location.pathname; void route(); } });
let here = location.pathname;
addEventListener('scroll', (e) => on.scroll?.(e), { passive: true });
const app = $('#app');
app.addEventListener('change', (e) => on.change?.(e));
app.addEventListener('submit', (e) => { e.preventDefault(); on.submit?.(e); });
app.addEventListener('click', (e) => on.click?.(e));
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest('a');
  if (!a || a.target || e.ctrlKey || e.metaKey || e.shiftKey || a.origin !== location.origin || a.hash) return;
  e.preventDefault(); go(a.pathname);
});
void route();
