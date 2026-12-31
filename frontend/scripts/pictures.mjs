/* Draws the catalog's pictures with the site's own 3D wardrobe, into src/pictures.
   Run it again after a catalog model or the look of the wardrobe changes. Needs the app running with `npm run dev`:
   BASE_URL=http://localhost:5180 npm run pictures            Chrome elsewhere: CHROME=/path/to/chrome */
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const URL_ = process.env.BASE_URL ?? 'http://localhost:5180', W = 960, H = 720;
const only = process.argv[2]; // one model, while trying things out
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
await page.goto(URL_ + '/accessibility');
const models = await (await page.request.get(URL_ + '/api/catalog')).json();

await page.evaluate(async ({ W, H }) => {
  const { createView } = await import('/src/view3d.js');
  document.documentElement.toggleAttribute('data-still', true); // no easing: every picture is of the final state
  document.body.innerHTML = `<div id="shot" style="position:fixed;inset:0;width:${W}px;height:${H}px"></div>`;
  const host = document.getElementById('shot'), view = createView();
  const DAY = { wall: '#e9e5d6', skirt: '#f7f4ea', floor: '#c9b797' }, NIGHT = { wall: '#23271e', skirt: '#2d3227', floor: '#1b1915' };
  const canvas = (w, h) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d', { willReadFrequently: true })]; };
  window.shoot = async (m, { open, night, az }) => {
    const c = night ? NIGHT : DAY;
    let out;
    /* Called right after the wardrobe is drawn: puts it on a wall and a floor, in the camera's own perspective. */
    const after = (project) => {
      const gl = host.querySelector('canvas'), w = gl.width, h = gl.height, k = w / W, low = m.geometry.height / 2000, z = -m.geometry.depth / 2000 - 0.02;
      const line = (y) => { const [x1, y1] = project(-1, y, z), [x2, y2] = project(1, y, z), g = (y2 - y1) / (x2 - x1); return (x) => y1 * k + g * (x - x1 * k); };
      const foot = line(-low), skirt = line(-low + 0.08);
      const [front, f] = canvas(w, h); f.drawImage(gl, 0, 0);
      const px = f.getImageData(0, 0, w, h); // the floor's shadow goes on behind the wall: take it off there
      for (let x = 0; x < w; x++) for (let y = 0, end = foot(x); y < end && y < h; y++) { const i = (y * w + x) * 4; if (px.data[i + 3] < 56 && px.data[i] + px.data[i + 1] + px.data[i + 2] < 12) px.data[i + 3] = 0; }
      f.putImageData(px, 0, 0);
      const [room, r] = canvas(w, h), band = (color, top) => { r.fillStyle = color; r.beginPath(); r.moveTo(0, top(0)); r.lineTo(w, top(w)); r.lineTo(w, h); r.lineTo(0, h); r.fill(); };
      r.fillStyle = c.wall; r.fillRect(0, 0, w, h); band(c.skirt, skirt); band(c.floor, foot); r.drawImage(front, 0, 0);
      const [small, s] = canvas(W, H); s.imageSmoothingQuality = 'high'; s.drawImage(room, 0, 0, W, H);
      out = small.toDataURL('image/webp', 0.86).split(',')[1];
    };
    view.mount(host, { swing: true, doors: open ? 0 : 1, az, after });
    view.update(m.geometry, m.design.tone, open, '');
    view.light(night ? 'night' : null);
    for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
    return out;
  };
}, { W, H });

const SHOTS = { closed: { open: false, night: false, az: 0.5 }, open: { open: true, night: false, az: 0.12 }, night: { open: true, night: true, az: 0.12 } };
for (const m of models) for (const [name, shot] of Object.entries(SHOTS)) {
  if (only && only !== m.id) continue;
  const data = Buffer.from(await page.evaluate(([m, s]) => window.shoot(m, s), [m, shot]), 'base64');
  await writeFile(new URL(`../src/pictures/${m.id}-${name}.webp`, import.meta.url), data);
  console.log(m.id, name, Math.round(data.length / 1024) + ' KB');
}
await browser.close();
