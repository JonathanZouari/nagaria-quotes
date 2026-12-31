import { createCarpenter } from './carpenter.js';
import { $, view } from './ui';

/* Where the carpenter is: beside the wardrobe on the planner, or only his face, in the conversation, on a narrow screen and on the summary.
   His words go above the wardrobe, so the wardrobe is given the space that is left. */
export const NAME = 'נועם', ROLE = 'סוכן אוטומטי';
const HIDDEN = 'nagaria-figure', PART = 0.33, WORDS = 104; // his share of the stage's width; the height kept for his words
/** For a browser without 3D. */
const FACE = '<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><clipPath id="fc"><circle cx="50" cy="50" r="50"/></clipPath><g clip-path="url(#fc)"><path d="M14 104c0-22 14-28 36-28s36 6 36 28z" fill="#e4dcc9"/><path d="M31 79l5 25h28l5-25-8-3v10H39V76z" fill="#55663a"/><path d="M43 64h14v12c0 5-14 5-14 0z" fill="#c98f68"/><path d="M33 44c0-20 34-20 34 0 0 17-7 27-17 27S33 61 33 44z" fill="#dba57e"/><path d="M32 45c-2-21 8-26 19-24 11-2 18 7 17 24-2-7-5-11-9-12-8 2-17 1-21-1-3 2-5 7-6 13z" fill="#4a2f20"/><path d="M64 39l18-10 2 3-18 11z" fill="#e8a020"/><circle cx="43" cy="49" r="2.4" fill="#23291c"/><circle cx="57" cy="49" r="2.4" fill="#23291c"/><ellipse class="mouth" cx="50" cy="61" rx="5.500" ry="1.800" fill="#7d3a30"/></g></svg>';

export const man = view && createCarpenter();
/** The part of the stage that is his: the words above the wardrobe, and what stands under his feet. */
export const box = Object.assign(document.createElement('div'), { id: 'man' });
box.innerHTML = `<svg id="beam" aria-hidden="true"><path/><path/></svg><div id="man-say" hidden></div><div id="man-foot"><span><b>${NAME}</b>, ${ROLE}</span><button type="button" id="man-hide">הסתרת הדמות</button></div>`;
/** The same, inside the conversation. */
export const small = document.createElement('figure');
small.innerHTML = `<span class="ring">${man ? '' : FACE}</span><figcaption><b>${NAME}</b><br>${ROLE}</figcaption><button type="button" id="man-show">הצגת הדמות</button>`;
export const words = box.querySelector<HTMLElement>('#man-say')!, foot = box.querySelector<HTMLElement>('#man-foot')!;

const wide = matchMedia('(min-width:901px)');
let stage: HTMLElement | null = null, saying = false, waved = false, changed = () => {};
const hidden = () => { try { return localStorage.getItem(HIDDEN) === '1'; } catch { return gone; } };
let gone = false;
export const onStage = () => man !== null && stage?.isConnected === true && wide.matches && !hidden();

/** Keeps the wardrobe clear of him and of his words. */
function room() {
  if (!stage?.isConnected) return;
  const tools = stage.querySelector<HTMLElement>('.tools'), under = tools ? tools.offsetTop + tools.offsetHeight + 10 : 16, on = onStage();
  stage.style.setProperty('--under', `${under}px`);
  view?.room(on ? PART : 0, on && saying ? under + WORDS : 0);
}
const watch = new ResizeObserver(room);
/** Draws the light from his finger to what he points at. */
function beam(from: [number, number] | null, to: [number, number][]) {
  const d = from ? to.map(([x, y]) => `M${from[0].toFixed(1)} ${from[1].toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`).join('') : '';
  for (const p of box.querySelectorAll('#beam path')) if (p.getAttribute('d') !== d) p.setAttribute('d', d);
}
function place() {
  const on = onStage(), off = hidden();
  small.hidden = on; small.classList.toggle('off', off);
  small.querySelector<HTMLElement>('#man-show')!.hidden = !(off && man && stage && wide.matches);
  stage?.classList.toggle('staged', on);
  if (on) { stage!.append(box); man!.mount({ host: box, part: PART, below: () => foot.offsetHeight + 12, beam }); if (!waved) { waved = true; man!.wave(); } }
  else { box.remove(); if (man && !off) man.mount({ host: small.querySelector('.ring')!, icon: true }); }
  room();
}
/** Puts him on the current screen; without a stage, only his face is shown. */
export function seat(on: HTMLElement | null, redraw: () => void) {
  watch.disconnect(); stage = on; changed = redraw; place();
  const tools = on?.querySelector('.tools'); if (on && tools) { watch.observe(on); watch.observe(tools); }
}
wide.addEventListener('change', () => { if (small.isConnected || box.isConnected) { place(); changed(); } });
function hide(yes: boolean) {
  gone = yes; try { localStorage.setItem(HIDDEN, yes ? '1' : '0'); } catch { /* storage blocked: the choice lasts this visit */ }
  place(); changed(); $(yes ? '#man-show' : '#man-hide').focus();
}
box.querySelector('#man-hide')!.addEventListener('click', () => hide(true));
small.querySelector('#man-show')!.addEventListener('click', () => hide(false));

export type Doing = 'rest' | 'listen' | 'write' | 'think' | 'talk';
/** `says`: his words are shown above the wardrobe, so height is kept for them. */
export function acts(what: Doing, says: boolean) { man?.act(what); if (says !== saying) { saying = says; room(); } }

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
