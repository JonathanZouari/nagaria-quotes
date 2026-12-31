import { createCarpenter } from './carpenter.js';
import { $, view } from './ui';

/* Beside the wardrobe on the planner stands Noam, the carpenter: he shows with his hands what is talked about. The customer talks with Noa, and then he is silent, or with him.
   The words go above the wardrobe, so the wardrobe is given the space that is left. Narrow screens and the summary have neither. */
const HIDDEN = 'nagaria-figure', PART = 0.33, WORDS = 104; // his share of the stage's width; the height kept for the words
export const man = view && createCarpenter();
export const box = Object.assign(document.createElement('div'), { id: 'man' });
box.innerHTML = '<svg id="beam" aria-hidden="true"><path/><path/></svg><div id="man-say" hidden></div><div id="man-foot"><span id="man-name"><b>נועם</b>, נגר ממוחשב</span><button type="button" id="man-hide"></button></div>';
export const words = box.querySelector<HTMLElement>('#man-say')!;
const foot = box.querySelector<HTMLElement>('#man-foot')!, button = box.querySelector<HTMLElement>('#man-hide')!;

const wide = matchMedia('(min-width:901px)');
let stage: HTMLElement | null = null, saying = false, waved = false, gone = false, changed = () => {};
const hidden = () => { try { return localStorage.getItem(HIDDEN) === '1'; } catch { return gone; } };
/** Whether the words have a place above the wardrobe. */
export const onStage = () => man !== null && stage?.isConnected === true && wide.matches;

/** Keeps the wardrobe clear of him and of the words. */
function room() {
  if (!stage?.isConnected) return;
  const tools = stage.querySelector<HTMLElement>('.tools'), under = tools ? tools.offsetTop + tools.offsetHeight + 10 : 16, on = onStage();
  stage.style.setProperty('--under', `${under}px`);
  view?.room(on && !hidden() ? PART : 0, on ? under + (saying ? WORDS : 0) : 0);
}
const watch = new ResizeObserver(room);
/** Draws the light from his finger to what he points at. */
function beam(from: [number, number] | null, to: [number, number][]) {
  const d = from ? to.map(([x, y]) => `M${from[0].toFixed(1)} ${from[1].toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`).join('') : '';
  for (const p of box.querySelectorAll('#beam path')) if (p.getAttribute('d') !== d) p.setAttribute('d', d);
}
function place() {
  const on = onStage(), here = on && !hidden();
  stage?.classList.toggle('staged', here); box.querySelector<HTMLElement>('#man-name')!.hidden = !here; button.textContent = here ? 'הסתרת הדמות' : 'הצגת נועם';
  if (on) stage!.append(box); else box.remove();
  if (here) { man!.mount({ host: box, part: PART, below: () => foot.offsetHeight + 12, beam }); if (!waved) { waved = true; man!.wave(); } } else { man?.el.remove(); beam(null, []); }
  room();
}
/** Puts him on the current screen, if it has a stage. */
export function seat(on: HTMLElement | null, redraw: () => void) {
  watch.disconnect(); stage = on; changed = redraw; place();
  const tools = on?.querySelector('.tools'); if (on && tools) { watch.observe(on); watch.observe(tools); }
}
wide.addEventListener('change', () => { if (stage?.isConnected) { place(); changed(); } });
button.addEventListener('click', () => {
  gone = !hidden(); try { localStorage.setItem(HIDDEN, gone ? '1' : '0'); } catch { /* storage blocked: the choice lasts this visit */ }
  place(); $('#man-hide').focus();
});

/** What the conversation is doing: `write` while the customer speaks, `talk` while the agent does. */
export type Doing = 'rest' | 'listen' | 'write' | 'think' | 'talk';
/** `says`: the agent's words are shown above the wardrobe, so height is kept for them. `himself`: the agent is Noam. */
export function acts(what: Doing, says: boolean, himself: boolean) { man?.act(what, himself); if (says !== saying) { saying = says; room(); } }

/* ---------- his voice, for the mouth ---------- */
let ear: AudioContext | null = null;
export function listenTo(stream: MediaStream) {
  deaf();
  try {
    const mine = ear = new AudioContext(), meter = mine.createAnalyser(), wave = new Uint8Array(512); meter.fftSize = 512;
    mine.createMediaStreamSource(stream).connect(meter); void mine.resume().catch(() => null);
    man?.level(() => {
      if (mine.state !== 'running') return null;
      meter.getByteTimeDomainData(wave);
      return Math.min(1, Math.sqrt(wave.reduce((n, v) => n + ((v - 128) / 128) ** 2, 0) / wave.length) * 6);
    });
  } catch { /* the mouth moves by itself */ }
}
export function deaf() { man?.level(null); void ear?.close().catch(() => null); ear = null; }
