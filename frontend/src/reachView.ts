import type { Drawing } from './api';
import { $, announce, esc, view } from './ui';
import { REACH, reachCheck, reachWords } from './reach.js';

type Project = (x: number, y: number, z: number) => [number, number];
type Side = 0 | 1;
const FIRST = 0.65, NEXT = 0.62; // metres from the wardrobe's side, past an open end door and the height line, and between two people

export const reachButton = '<button type="button" id="reach" aria-pressed="false">הישג יד</button>';
const field = (i: Side, label: string) => `<div class="tall" id="person${i}"><label for="tall${i}">${label} <small>ס״מ</small></label><button type="button" data-tall="${i}:1" aria-label="${label}, יותר">+</button><input id="tall${i}" inputmode="decimal" autocomplete="off" aria-describedby="tall${i}-wrong"><button type="button" data-tall="${i}:-1" aria-label="${label}, פחות">−</button>`;
const error = (i: Side) => `<small class="wrong" id="tall${i}-wrong" role="alert" hidden></small></div>`;
export const reachFields = `<div id="people" hidden>${field(0, 'הגובה שלך')}<button type="button" id="more" hidden>הוספת אדם</button>${error(0)}${field(1, 'אדם נוסף')}<button type="button" id="less">הסרה</button>${error(1)}</div>`;
export const reachNote = '<p id="reachnote" hidden></p>';

/** The heights live only in this closure: never sent, never stored, and gone with the screen. */
export function mountReach(now: () => Pick<Drawing, 'geometry'>, doorsShown: () => boolean, hideDoors: () => void) {
  let on = false, second = false;
  const tall: (number | null)[] = [null, null];
  const input = (i: Side) => $<HTMLInputElement>('#tall' + i);
  const people = () => (on ? tall.slice(0, second ? 2 : 1).filter((v) => v !== null) : []).map((v) => v * 10);
  const said = () => { const p = people(); return p.length ? reachWords(now().geometry, p).said : ''; };

  function refresh() {
    const p = people(), note = $('#reachnote');
    $('#reach').setAttribute('aria-pressed', String(on)); $('#people').hidden = !on;
    $('#person1').hidden = !second; $('#more').hidden = second || tall[0] === null;
    note.hidden = !p.length; note.textContent = p.length ? reachWords(now().geometry, p).seen : '';
    view?.aside(p.length ? { right: FIRST + NEXT * (p.length - 1) + 0.35, top: Math.max(...p) * REACH.ratio / 1000, inset: () => $('.tools').offsetHeight + 24 } : null);
  }
  function set(i: Side, v: number | null, wrong = '') {
    tall[i] = v; const box = $(`#tall${i}-wrong`);
    box.hidden = !wrong; box.textContent = wrong;
    if (wrong) input(i).setAttribute('aria-invalid', 'true'); else input(i).removeAttribute('aria-invalid');
    refresh(); if (!wrong) announce(said());
  }

  return {
    said, refresh,
    click(b: HTMLButtonElement, big: boolean): boolean {
      if (b.dataset.tall) {
        const [i, by] = b.dataset.tall.split(':').map(Number) as [Side, number], was = parseFloat(input(i).value);
        const v = Number.isFinite(was) ? Math.max(REACH.min, Math.min(REACH.max, Math.round(was) + by * (big ? 10 : 1))) : REACH.start;
        input(i).value = String(v); set(i, v);
      } else if (b.id === 'reach') {
        on = !on; if (on) hideDoors();
        refresh(); if (on) { input(0).focus(); announce(said()); }
      } else if (b.id === 'more') { second = true; refresh(); input(1).focus(); }
      else if (b.id === 'less') { second = false; input(1).value = ''; set(1, null); (tall[0] === null ? input(0) : $('#more')).focus(); }
      else return false;
      return true;
    },
    /** True when the field is a height. It must not go on to the planner, which sends what it does not know to the server. */
    change(t: HTMLInputElement): boolean {
      if (t.id !== 'tall0' && t.id !== 'tall1') return false;
      const i = Number(t.id.slice(4)) as Side, text = t.value.trim(), v = Math.round(parseFloat(text.replace(',', '.')));
      if (!text) set(i, null);
      else if (!Number.isFinite(v)) set(i, null, 'צריך להקליד מספר');
      else if (v < REACH.min || v > REACH.max) set(i, null, `אפשר להזין גובה בין ${REACH.min} ל־${REACH.max} ס״מ`);
      else { t.value = String(v); set(i, v); }
      return true;
    },
    /** Over the 3D picture, like the size lines, so clothes and darkness never hide a mark. */
    draw(project: Project) {
      const svg = document.querySelector('.reach'), info = view?.info, p = people(); if (!svg) return;
      if (!info || !p.length) { svg.innerHTML = ''; return; }
      const { W, H, D, sw, cells } = info, floor = -H / 2, G = now().geometry, { hands, shelves, rods } = reachCheck(G, p), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const board = info.parts.find((x: { k: string }) => x.k === 'shelf'), front = board ? board.p[2] + board.s[2] / 2 : D / 2, tags: { x: number; y: number }[] = [], wide = rem * 4.9, high = rem * 1.5;
      const mark = (cell: number, y: number, z: number, side: 1 | -1) => {
        const [x1, y1] = project(cells[cell].x - sw / 2, floor + y / 1000, z), [x2, y2] = project(cells[cell].x + sw / 2, floor + y / 1000, z), t = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 + side * (7 + high / 2) };
        if (tags.every((o) => Math.abs(o.x - t.x) >= wide || Math.abs(o.y - t.y) >= high)) tags.push(t); // narrow cells side by side share one label
        const strip = `M${x1} ${y1 - 5}L${x2} ${y2 - 5}V${y2 + 5}L${x1} ${y1 + 5}Z`;
        return `<g class="mark"><path class="bad" d="${strip}"/><path fill="url(#hatch)" d="${strip}"/></g>`;
      };
      const marks = doorsShown() ? '' : shelves.map((s) => mark(s.cell, s.y - G.shelfBoard / 2, front, -1)).join('') + rods.map((r) => mark(r.cell, r.y, cells[r.cell].z, 1)).join('');
      const labels = tags.map((t) => `<g class="tag"><rect x="${t.x - wide / 2}" y="${t.y - high / 2}" width="${wide}" height="${high}" rx="3"/><text x="${t.x}" y="${t.y}">גבוה מדי</text></g>`).join(''); // after every strip, so none covers the words
      const y = floor + Math.min(...hands) / 1000, spot = (i: number) => W / 2 + FIRST + NEXT * i, [ax, ay] = project(-W / 2, y, D / 2), [bx, by] = project(spot(hands.indexOf(Math.min(...hands))), y, D / 2);
      const figures = p.map((h, i) => {
        const [x, foot] = project(spot(i), floor, D / 2), top = project(spot(i), floor + hands[i] / 1000, D / 2)[1];
        return `<g class="figure n${i}"><path transform="translate(${x} ${foot}) scale(${(foot - top) / REACH.ratio})" d="${BODY}"/><text x="${x}" y="${foot + rem * 0.8}">${esc(h / 10)}</text></g>`;
      }).join('');
      svg.innerHTML = `<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.5" height="8"/></pattern></defs><path class="line" d="M${ax} ${ay}L${bx} ${by}"/>${figures}${marks}${labels}`;
    },
  };
}
export type Reach = ReturnType<typeof mountReach>;

/* One person of height 1, feet at 0, the raised hand at REACH.ratio. */
const BODY = 'M.067-.925a.067.067 0 1 1-.134 0a.067.067 0 1 1 .134 0ZM-.152-1.18q.022-.04 .044 0L-.085-.845H.085Q.12-.84 .128-.8L.165-.49q-.002.03-.024.03t-.026-.02L.085-.68V-.47L.09-.03Q.09 0 .055 0T.02-.03L0-.44L-.02-.03Q-.02 0-.055 0T-.09-.03L-.085-.47V-.7L-.12-.79Q-.13-.81-.132-.84Z';
