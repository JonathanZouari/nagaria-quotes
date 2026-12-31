/* The wardrobe's sounds are made here, with no audio file: wood sliding, then a soft knock. The browser allows sound only after a click. */
const PREF = 'nagaria-sound';
let on = false, ctx = null;
try { on = localStorage.getItem(PREF) === '1'; } catch { /* storage blocked: off, as for a first visit */ }
export const soundOn = () => on;
export function setSound(next) { on = next; try { localStorage.setItem(PREF, on ? '1' : '0'); } catch { /* the choice lasts this visit */ } }

function envelope(at, peak, up, down) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + up); g.gain.exponentialRampToValueAtTime(0.0001, at + up + down); return g;
}
function rustle(at, len, freq, q, peak, out) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  s.connect(f).connect(envelope(at, peak, len * 0.35, len * 0.6)).connect(out); s.start(at);
}
function tone(at, from, to, len, peak, out) {
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len);
  o.connect(envelope(at, peak, 0.004, len)).connect(out); o.start(at); o.stop(at + len + 0.05);
}
/** One door or drawer, or the whole wardrobe as one door. Closing is deeper than opening, and with soft closing it is slow and quiet. */
export function play(what, opened, softClose) {
  if (!on) return;
  try {
    ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume();
    const out = ctx.createGain(), t = ctx.currentTime + 0.03, door = what === 'door', soft = !opened && softClose, slam = !opened && !softClose, len = soft ? 0.5 : slam ? 0.2 : 0.34;
    out.gain.value = 0.3; out.connect(ctx.destination);
    rustle(t, len, door ? 420 : 950, door ? 0.8 : 1.1, door ? 0.22 : 0.34, out);
    const hit = t + len * 0.85, k = (opened ? 0.45 : 1) * (soft ? 0.4 : slam ? 1.5 : 1), low = door ? 105 : 165;
    tone(hit, low * 1.6, low, soft ? 0.16 : 0.12, 0.6 * k, out); tone(hit, low * 4.1, low * 3.6, 0.05, 0.16 * k, out); rustle(hit, 0.05, slam ? 1900 : 900, 0.7, 0.4 * k, out);
  } catch { /* a browser without sound still opens the door */ }
}
