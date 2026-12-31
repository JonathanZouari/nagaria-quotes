/* One WebGL canvas, moved into whichever screen is open. Lengths here are metres. */
import * as T from 'three';
import { clothesGroup } from './clothes.js';
export const TONES = {
  oak: { name: 'אלון', c: '#d9b98a', g: '#8f6330', a: 1 }, walnut: { name: 'אגוז', c: '#7a4a2b', g: '#2f170a', a: 1.1 },
  white: { name: 'לבן', c: '#efece6', g: '#b9b2a4', a: 0.25 }, smoke: { name: 'ירוק עשן', c: '#5f6b66', g: '#3c4642', a: 0.25 } };

/* How much of the daylight is left in each of the three evening rooms. The matching backgrounds are in style.css. */
export const ROOMS = { dusk: { name: 'בין ערביים', left: 0.55 }, evening: { name: 'ערב', left: 0.24 }, night: { name: 'לילה', left: 0.07 } };
const WARM = '#ffb765'; // about 2700K
/* Pointing at a part: a blue frame with a white edge, because blue alone is lost on walnut. */
const BLUE = '#2f8cff', NEAR = 1.25, GHOST = 900, KIND = { rod: 'rod', shelf: 'shelves', drawer: 'drawers' };

const tex = {};
function wood(tone) {
  if (tex[tone]) return tex[tone];
  const { c, g, a } = TONES[tone], cv = document.createElement('canvas'), S = 1024;
  cv.width = cv.height = S; const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, S, S);
  let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const X = rnd() * S, w = rnd() * 16; x.strokeStyle = g; x.globalAlpha = (0.03 + rnd() * 0.13) * a; x.lineWidth = 0.6 + rnd() * rnd() * 9;
    for (const o of [-S, 0, S]) { x.beginPath(); x.moveTo(X + o, 0); x.bezierCurveTo(X + w + o, S * 0.3, X - w + o, S * 0.7, X + o, S); x.stroke(); }
  }
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return (tex[tone] = t);
}
/* Grain runs along `axis` at the same real scale on every board. */
function board(s, axis, seed) {
  const g = new T.BoxGeometry(...s), uv = g.attributes.uv, dims = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
  for (let f = 0; f < 6; f++) for (let i = f * 4; i < f * 4 + 4; i++) {
    const u = uv.getX(i) * s[dims[f][0]], v = uv.getY(i) * s[dims[f][1]], swap = axis === 'x' && f > 1;
    uv.setXY(i, (swap ? v : u) + (seed * 0.37) % 1, (swap ? u : v) * 0.6 + (seed * 0.61) % 1);
  }
  return g;
}

/* kind, size, position, explode vector, grain axis. Group order is the order parts leave in. */
export function partsOf(G) {
  const m = (v) => v / 1000, b = m(G.board), W = m(G.width), H = m(G.height), D = m(G.depth), sw = m(G.sectionWidth);
  const slide = m(G.slidingDepth), y0 = -H / 2 + b, inH = m(G.innerHeight), out = [];
  const add = (k, group, s, p, v, axis = 'y', cell = -1) => out.push({ k, group, s, p, v, axis, cell }), cells = [];
  for (let i = 0; i < G.doorCount; i++) {
    const w = W / G.doorCount, x = W / 2 - w * (i + 0.5);
    add('door', 0, [slide ? w + 0.03 : w - 0.003, H - 0.006, b], [x, 0, D / 2 + 0.011 + (slide && i % 2 ? 0.022 : 0)], [x * 0.1, 0, 1.75]);
  }
  G.sections.forEach((s, i) => {
    const x = W / 2 - b - sw / 2 - i * (sw + b), dir = Math.sign(Math.round(x * 100)), dd = D - 0.03 - slide, z = -slide / 2 - 0.005;
    cells.push({ x, y0, z });
    s.drawersAt.forEach((y, j) => add('drawer', 1, [sw - 0.012, m(G.drawerSpace) - 0.006, dd - 0.02], [x, y0 + m(y) + m(G.drawerSpace) / 2, z], [dir * 0.12, 0, 0.95 + j * 0.18], 'x', i));
    s.shelvesAt.forEach((y) => add('shelf', 2, [sw, m(G.shelfBoard), dd], [x, y0 + m(y) + m(G.shelfBoard) / 2, z], [dir * 0.16, 0, 0.72], 'x', i));
    if (s.rodAt !== null) add('rod', 2, [sw, 0.025, 0.025], [x, y0 + m(s.rodAt), z], [dir * 0.16, 0.1, 0.6], 'y', i);
    if (i) add('divider', 3, [b, inH, D - 0.006], [x + sw / 2 + b / 2, 0, 0], [Math.sign(x + sw / 2) * 0.16, 0, 0]);
  });
  for (const q of [1, -1]) {
    add('side', 3, [b, H, D], [q * (W / 2 - b / 2), 0, 0], [q * 0.5, 0, 0]);
    add('top', 3, [W - 2 * b, b, D], [0, q * (H / 2 - b / 2), 0], [0, q * 0.42, 0], 'x');
  }
  add('back', 4, [W, H, 0.006], [0, 0, -D / 2 - 0.003], [0, 0, -0.95]);
  return { parts: out, W, H, D, sw, b, count: G.sections.length, cells };
}

/* The shelf lighting: every surface a strip shines on, as small grids of points with a brightness at each.
   All of it is added over the wood in one draw, with no real lamps, so it costs almost nothing per frame. */
function glowOf(G, { parts, W, H, D, sw, b }) {
  const m = (v) => v / 1000, y0 = -H / 2 + b, glow = [], strips = [], seams = [];
  const quad = (to, at, u, v, nu, nv, f) => {
    const p = (i, j) => { const a = i / nu, c = (j / nv) ** 1.6; return [at[0] + u[0] * a + v[0] * c, at[1] + u[1] * a + v[1] * c, at[2] + u[2] * a + v[2] * c, f(a, c)]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = p(i, j), B = p(i + 1, j), C = p(i + 1, j + 1), E = p(i, j + 1); to.push(A, B, C, A, C, E); }
  };
  const soft = (e, k) => 1 - Math.exp(-k * e), N = 14, shelf = parts.find((p) => p.k === 'shelf');
  const depth = shelf ? shelf.s[2] : D - 0.03 - m(G.slidingDepth), front = (shelf ? shelf.p[2] : -m(G.slidingDepth) / 2 - 0.005) + depth / 2, back = -D / 2 + 0.003, z = front - 0.03, a = z - back;
  G.sections.forEach((s, i) => {
    const x = W / 2 - b - sw / 2 - i * (sw + b), L = x - sw / 2 + 0.002, board = m(G.shelfBoard);
    const floors = [y0, ...s.shelvesAt.map((y) => y0 + m(y) + board), ...s.drawersAt.map((y) => y0 + m(y + G.drawerSpace))];
    for (const top of [y0 + m(G.innerHeight), ...s.shelvesAt.map((y) => y0 + m(y))]) {
      const low = Math.max(...floors.filter((y) => y < top - 0.001)), gap = top - low;
      if (!(gap > 0.05)) continue; // a shelf that lies on a drawer
      const ends = (u) => 0.72 + 0.28 * Math.sin(Math.PI * u), wide = sw - 0.004;
      quad(glow, [L, top, back], [wide, 0, 0], [0, -gap, 0], 8, N, (u, v) => { const y = v * gap; return ends(u) * soft(a * y / (a * a + y * y + 0.0004) ** 1.5, 0.3); });
      quad(glow, [L, low + 0.002, front], [wide, 0, 0], [0, 0, back - front], 8, N, (u, v) => { const q = front + v * (back - front) - z; return ends(u) * soft(gap * gap / (gap * gap + q * q) ** 1.5, 0.16); });
      for (const X of [L, L + wide]) quad(glow, [X, top, front], [0, 0, back - front], [0, -gap, 0], N, N, (u, v) => { const y = v * gap, q = front + u * (back - front) - z; return soft(y / (y * y + q * q + 0.002), 0.1); });
      quad(strips, [L + 0.015, top - 0.007, z - 0.007], [wide - 0.03, 0, 0], [0, 0, 0.014], 1, 1, () => 1);
      quad(strips, [L + 0.015, top - 0.007, z + 0.007], [wide - 0.03, 0, 0], [0, 0.007, 0], 1, 1, () => 1);
    }
  });
  const face = D / 2 + 0.011 + (G.slidingDepth ? 0.022 : 0) + b / 2 + 0.002;
  for (let i = 1; i < G.doorCount; i++) quad(seams, [W / 2 - W / G.doorCount * i - 0.055, -H / 2 + 0.015, face], [0.11, 0, 0], [0, H - 0.03, 0], 44, 1, (u) => Math.min(1, 0.45 * Math.exp(-(((u - 0.5) * 9) ** 2)) + Math.exp(-(((u - 0.5) * 40) ** 2))));
  return [glow, strips, seams].map((q, i) => {
    const g = new T.BufferGeometry(), at = new Float32Array(q.length * 3), c = new Float32Array(q.length * 3);
    q.forEach((p, k) => { at.set(p.slice(0, 3), k * 3); c.fill(p[3], k * 3, k * 3 + 3); });
    g.setAttribute('position', new T.BufferAttribute(at, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
    const o = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, ...(i === 1 ? {} : { blending: T.AdditiveBlending, transparent: true, depthWrite: false }) }));
    o.renderOrder = i - 1; return o; // the glow before the doors, the light between them after
  });
}

const ease = (x) => x * x * (3 - 2 * x), clamp = (x) => Math.min(1, Math.max(0, x));
const OUT = [[0.1, 0.25], [0.25, 0.36], [0.36, 0.46], [0.46, 0.53], [0.49, 0.54]];
const BACK = [[0.84, 0.92], [0.76, 0.84], [0.68, 0.76], [0.61, 0.68], [0.6, 0.66]];
/* How far part i of n in a group is from home at scroll s. Each starts 15% after the one before. */
export function apart(group, i, n, s) {
  const run = ([a, b], k) => { const len = (b - a) / (1 + 0.15 * (n - 1)); return ease(clamp((s - a - 0.15 * len * k) / len)); };
  return run(OUT[group], i) - run(BACK[group], n - 1 - i);
}

export function createView() {
  let R; try { R = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const el = R.domElement; el.className = 'gl'; el.tabIndex = 0; el.setAttribute('role', 'img');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 0.1, 80);
  const hemi = new T.HemisphereLight('#fffaf0', '#b9b49c', 2.1), sun = new T.DirectionalLight('#fff3df', 2.5), fill = new T.DirectionalLight('#e8f0ff', 0.55);
  sun.position.set(-3.5, 6, 6); fill.position.set(5, 2, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 }); sun.shadow.normalBias = 0.015; sun.shadow.radius = 5;
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(hemi, sun, fill, floor);
  const dark = new T.MeshStandardMaterial({ color: '#2b2a26', roughness: 0.45, metalness: 0.4 });
  let group = null, info = null, key = '', host = null, mode = {}, dirty = true, az = 0.5, azT = 0.5, zoom = 1, zoomT = 1, s = 0, sT = 0, door = 1, doorT = 1, lit = 0, litT = 0, left = 1, leftT = 1, glow = null, clothing = [];
  const warm = new T.Color(WARM), hot = warm.clone().lerp(new T.Color('#fff'), 0.55), off = new T.Color('#6f6d66'), oak = new T.Color(TONES.oak.c), onWood = new T.Color();
  /* What the conversation is about. Doors and clothes in the way have their own clocks: 1 is shut, and fully drawn. */
  let spot = [], topic = '', taken = false, at = { x: 0, y: 0, z: 1 }, legs = [], space = { left: 0, top: 0 }, spaceT = { left: 0, top: 0 }, soon = null, shut = [], veil = [];
  const HOME = { x: 0, y: 0, z: 1 }, marks = new T.Group(), ghosts = new T.Group();
  const flat = (color, opacity = 1) => new T.MeshBasicMaterial({ color, opacity, transparent: true, depthTest: false, depthWrite: false });
  const blue = flat(BLUE), white = flat('#fff'), shade = flat(BLUE, 0.35); marks.renderOrder = ghosts.renderOrder = 5; scene.add(marks, ghosts);
  const calm = () => document.documentElement.hasAttribute('data-still');

  function build(G, tone, clothes) {
    const k = JSON.stringify([G, tone, clothes]);
    if (k === key) return; key = k; dirty = true;
    if (group) { scene.remove(group); group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== dark) o.material.dispose(); }); }
    group = new T.Group(); info = partsOf(G); info.G = G; glow = null; clothing = [];
    const w = new T.Color(TONES[tone].c); for (const c of ['r', 'g', 'b']) onWood[c] = warm[c] * 0.95 * Math.min(1.2, 0.25 + 0.75 * w[c] / oak[c]);
    const mat = new T.MeshStandardMaterial({ map: wood(tone), roughness: 0.62 }), line = new T.LineBasicMaterial({ color: TONES[tone].g, transparent: true, opacity: 0.55 });
    const n = {};
    info.items = info.parts.map((p, i) => {
      let o;
      if (p.k === 'rod') { const g = new T.CylinderGeometry(0.0125, 0.0125, p.s[0], 16); g.rotateZ(Math.PI / 2); o = new T.Mesh(g, dark); }
      else { const g = board(p.s, p.axis, i + 1); o = new T.Mesh(g, p.k === 'door' ? Object.assign(mat.clone(), { transparent: true }) : mat); o.add(new T.LineSegments(new T.EdgesGeometry(g), line)); }
      o.castShadow = o.receiveShadow = true;
      if (p.k === 'door' || p.k === 'drawer') {
        const v = p.k === 'door', idx = n.door ?? 0, bar = new T.Mesh(new T.BoxGeometry(v ? 0.014 : 0.2, v ? 0.34 : 0.014, 0.022), dark);
        bar.position.set(v ? (idx % 2 ? 1 : -1) * (p.s[0] / 2 - 0.045) : 0, 0, p.s[2] / 2 + 0.012); bar.castShadow = true; o.add(bar);
      }
      const at = (n[p.k === 'door' ? 'door' : 'g' + p.group] = (n[p.k === 'door' ? 'door' : 'g' + p.group] ?? -1) + 1);
      group.add(o); return { ...p, o, at };
    });
    info.size = info.items.reduce((a, p) => ({ ...a, [p.group]: (a[p.group] ?? 0) + 1 }), {});
    const worn = clothes ? clothesGroup(G, info.cells) : null;
    if (worn) {
      group.add(worn);
      worn.traverse((o) => { if (o.isMesh && !clothing.includes(o.material)) clothing.push(o.material); });
      for (const m of clothing) if (!m.metalness) { // cloth glows, the hangers do not
        m.emissive.copy(m.color).multiply(warm); m.emissiveIntensity = 0;
      }
    }
    el.dataset.clothes = String(worn ? worn.userData.shirts : 0);
    scene.add(group); floor.position.y = -info.H / 2 - 0.001; aim();
  }
  const empty = (g) => { for (const o of g.children) o.geometry.dispose(); g.clear(); };
  /* The limits of a part, in metres: a kind of part in one cell, or the cell itself. */
  function boxOf({ kind, cell }, I) {
    const mine = I.parts.filter((p) => p.cell === cell && KIND[p.k] === kind), c = I.cells[cell]; if (!c) return null;
    if (!mine.length) return { l: c.x - I.sw / 2, r: c.x + I.sw / 2, b: c.y0, t: -c.y0, z: I.D / 2 };
    const side = (i, q) => Math[q > 0 ? 'max' : 'min'](...mine.map((p) => p.p[i] + q * p.s[i] / 2)), pad = kind === 'rod' ? 0.03 : 0.008;
    return { l: side(0, -1), r: side(0, 1), b: side(1, -1) - pad, t: side(1, 1) + pad, z: side(2, 1) + 0.004 };
  }
  const boxes = () => { const I = soon?.info ?? info; return spot.flatMap((p) => (p.cell === null ? I.cells.map((_, cell) => ({ ...p, cell })).filter((q) => I.parts.some((x) => x.cell === q.cell && KIND[x.k] === q.kind)) : [p])).map((p) => ({ cell: p.cell, box: boxOf(p, I) })).filter((x) => x.box); };
  function frame(to, { l, r, b, t, z }) {
    for (const [m, w] of [[white, 0.034], [blue, 0.02]]) for (const q of [0, 1]) for (const [s, p] of [[[r - l + w, w], [(l + r) / 2, q ? t : b]], [[w, t - b + w], [q ? r : l, (t + b) / 2]]]) {
      const o = new T.Mesh(new T.PlaneGeometry(...s), m); o.position.set(...p, z); o.renderOrder = m === blue ? 7 : 6; to.add(o);
    }
  }
  /** Puts the frames, the doors and the clothes where the current subject needs them, and returns where the camera should be. */
  function aim() {
    dirty = true; empty(marks); if (!info) return HOME;
    const list = mode.hero ? [] : boxes(), cells = new Set(list.map((x) => x.cell)), { W, sw, G } = info, dw = W / G.doorCount;
    for (const { box } of list) frame(marks, box);
    marks.visible = !soon; el.dataset.spot = spot.map((p) => `${p.kind}:${p.cell ?? '*'}`).join(' ');
    shut = Array.from({ length: G.doorCount }, (_, i) => ({ v: shut[i]?.v ?? 1, to: [...cells].some((c) => Math.abs(info.cells[c]?.x - (W / 2 - dw * (i + 0.5))) < (sw + dw) / 2 - 0.02) ? 0 : 1 }));
    veil = info.cells.map((_, i) => ({ v: veil[i]?.v ?? 1, to: cells.has(i) ? 0.22 : 1 }));
    if (!list.length) return HOME;
    const l = Math.min(...list.map((x) => x.box.l)), r = Math.max(...list.map((x) => x.box.r)), b = Math.min(...list.map((x) => x.box.b)), t = Math.max(...list.map((x) => x.box.t));
    return { x: (l + r) / 4, y: (b + t) / 4, z: r - l > sw * 1.5 ? 1.06 : NEAR };
  }
  function travel(stops) { if (calm()) { at = { ...HOME }; legs = []; } else legs = stops.map((to) => ({ to })); dirty = true; }
  /** The customer turned or zoomed: the camera is theirs until the subject changes. */
  function take() { legs = []; taken = true; }
  const doorAt = (i) => Math.min(door, shut[i]?.v ?? 1), widest = () => info.G.doorCount && Math.min(...Array.from({ length: info.G.doorCount }, (_, i) => doorAt(i)));
  const swings = () => !!mode.swing && !info.G.slidingDepth;
  /* Turns a door on its outer front edge, on the side away from the handle, and returns how solid it is drawn.
     Neighbours share a hinge line, so only the two end doors may pass a right angle. A door that would stand
     between the camera and the shelves turns to glass. */
  function open(p) {
    const h = p.at % 2 ? -1 : 1, end = h > 0 ? p.at === 0 : p.at === info.G.doorCount - 1, o = 1 - doorAt(p.at), t = h * o * (end ? 2 : Math.PI / 2);
    const x = -h * p.s[0] / 2, z = -p.s[2] / 2;
    p.o.rotation.y = t; p.o.position.set(p.p[0] - x + x * Math.cos(t) + z * Math.sin(t), p.p[1], p.p[2] - z - x * Math.sin(t) + z * Math.cos(t));
    const over = end ? h * -az - (2 - Math.PI / 2) : Math.abs(az);
    return 1 - 0.85 * clamp((over - 0.08) / 0.25) * clamp(o * 2 - 0.6);
  }
  function shine() {
    hemi.intensity = 2.1 * left; sun.intensity = 2.5 * left * left; fill.intensity = 0.55 * left;
    if (lit && !glow) { glow = glowOf(info.G, info); group.add(...glow); }
    const least = widest(), inside = lit * (1 - least);
    for (const m of clothing) {
      const see = veil[m.userData.cell]?.v ?? 1, glass = see < 1;
      if (m.transparent !== glass) { m.transparent = glass; m.needsUpdate = true; }
      m.opacity = see; m.depthWrite = !glass; if (!m.metalness) m.emissiveIntensity = 0.55 * inside;
    }
    if (!glow) return;
    const [wash, strips, seams] = glow, gap = lit * clamp(1 - (1 - least) * 4);
    wash.visible = inside > 0.004; wash.material.color.copy(onWood).multiplyScalar(inside);
    strips.visible = lit > 0; strips.material.color.copy(off).multiplyScalar(left).lerp(hot, inside);
    seams.visible = gap > 0.004; seams.material.color.copy(warm).multiplyScalar(gap);
  }
  function pose() {
    for (const p of info.items) { const k = mode.hero ? apart(p.group, p.at, info.size[p.group], s) : 0; p.o.position.set(p.p[0] + p.v[0] * k, p.p[1] + p.v[1] * k, p.p[2] + p.v[2] * k);
      if (p.k === 'door') {
        const swing = swings(), closed = doorAt(p.at), see = mode.hero ? 1 : swing ? open(p) : closed;
        if (!swing) p.o.rotation.y = 0;
        p.o.visible = see > 0.02; p.o.material.opacity = see; p.o.material.depthWrite = see > 0.9; p.o.castShadow = mode.hero || closed > 0.9; for (const bar of p.o.children) bar.visible = see > 0.6;
      } }
    shine();
    floor.visible = !mode.hero || s < 0.1 || s > 0.92;
  }
  function render() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    const pr = Math.min(2, devicePixelRatio || 1); if (el.width !== Math.floor(w * pr) || el.height !== Math.floor(h * pr)) { R.setPixelRatio(pr); R.setSize(w, h, false); }
    pose(); cam.aspect = w / h;
    const a = mode.hero ? -(56 - 34 * s) * Math.PI / 180 : -az, tan = Math.tan(cam.fov * Math.PI / 360), side = mode.hero && w > 900 ? 0.19 : 0;
    const out = swings() ? (1 - widest()) * info.W / info.G.doorCount : 0; // open doors need room, to the sides and in front
    const top = space.top / h; // what others need of the stage: a share of its width on the left, and pixels at the top
    const need = Math.max(info.H / 2 / (1 - top), ((info.W + out * 0.8) * Math.cos(a) + info.D * Math.abs(Math.sin(a))) / 2 / (cam.aspect * (1 - side * 1.4) * (1 - space.left)));
    const wide = ease(clamp(1.35 - Math.abs(s - 0.5) / 0.32));
    const dist = (mode.hero ? 1.6 + 0.62 * wide : 1.3) * need / tan / (zoom * at.z) + info.D / 2 + out * 1.2;
    cam.position.set(at.x + Math.sin(a) * dist, at.y + dist * (mode.hero ? 0.3 : 0.13), Math.cos(a) * dist);
    cam.lookAt(at.x, mode.hero ? -0.1 - 0.08 * wide : at.y - 0.06 * info.H, mode.hero ? 0.55 * ease(clamp(1 - Math.abs(s - 0.52) / 0.42)) : 0);
    side ? cam.setViewOffset(w, h, side * w, 0, w, h) : space.left || top ? cam.setViewOffset(w, h, -space.left * w / 2, -space.top / 2, w, h) : cam.clearViewOffset(); cam.updateProjectionMatrix();
    if (top) { // the words above never cover the wardrobe, also when the camera is close
      cam.updateMatrixWorld(); const highest = Math.min(...[1, -1].flatMap((q) => [info.D / 2 + out, -info.D / 2].map((z) => project(q * info.W / 2, info.H / 2, z)[1]))), down = space.top + 4 - highest;
      if (down > 0) { cam.setViewOffset(w, h, -space.left * w / 2, -space.top / 2 - down, w, h); cam.updateProjectionMatrix(); }
    }
    R.render(scene, cam); mode.after?.(project);
  }
  const v3 = new T.Vector3();
  const project = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * host.clientWidth, (1 - v3.y) / 2 * host.clientHeight]; };
  const near = (a, b) => Math.abs(a - b) < 0.0005;
  let last = 0;
  (function loop(now = 0) {
    // Doors and light go by the clock, so a slow computer shows fewer steps and not a slower door.
    const pace = (perSecond) => 1 - Math.exp(-perSecond * Math.min(0.25, (now - last) / 1000)), doorPace = pace(mode.swing ? 5 : 9), lightPace = pace(6), passed = Math.min(0.25, (now - last) / 1000); last = now;
    requestAnimationFrame(loop); if (!host || !host.isConnected || !info) return;
    if (mode.scroll) sT = mode.scroll();
    const still = calm(), step = (v, t, k = 0.14) => (v === t ? t : (dirty = true, still || near(v, t) ? t : v + (t - v) * k));
    az = step(az, azT); zoom = step(zoom, zoomT); door = step(door, doorT, doorPace); lit = step(lit, litT, lightPace); left = step(left, leftT, lightPace); s = step(s, sT);
    space.left = step(space.left, spaceT.left, lightPace); space.top = step(space.top, spaceT.top, lightPace);
    for (const d of shut) d.v = step(d.v, d.to, doorPace);
    for (const c of veil) c.v = step(c.v, c.to, lightPace);
    if (still && (legs.length || at.z !== 1)) travel([HOME]); // also when motion is stopped with the camera already close
    if (legs.length) { // a second for each leg
      const g = legs[0]; g.from ??= { ...at }; g.t = Math.min(1, (g.t ?? 0) + passed); dirty = true;
      for (const k of ['x', 'y', 'z']) at[k] = g.from[k] + (g.to[k] - g.from[k]) * ease(g.t);
      if (g.t === 1) legs.shift();
    }
    if (dirty) { dirty = false; render(); }
  })();
  function settle() { if (soon) clearTimeout(soon.timer); soon = null; empty(ghosts); delete el.dataset.ghost; }
  let drag = null, moved = 0;
  el.addEventListener('pointerdown', (e) => { if (mode.hero) return; drag = e.clientX; moved = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (drag === null) return; const dx = e.clientX - drag; moved += Math.abs(dx); drag = e.clientX; if (moved > 5) take(); azT = Math.max(-1.05, Math.min(1.05, azT + dx * 0.006)); });
  el.addEventListener('pointerup', (e) => {
    drag = null; if (moved > 5 || !mode.pick) return;
    const r = el.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    // Outlines count as hit from a metre away, so only solid parts are asked. Open doors are looked past.
    const partAt = (o) => info.items.find((p) => p.o === o || p.o === o.parent), openDoor = (o) => { const p = partAt(o); return p?.k === 'door' && doorAt(p.at) <= 0.5; };
    const hit = ray.intersectObject(group, true).find((x) => x.object.isMesh && !openDoor(x.object)); if (!hit) return;
    const p = partAt(hit.object), kind = KIND[p?.k] ?? hit.object.userData.on ?? hit.object.parent.userData.on ?? 'cell', cell = p && p.cell >= 0 ? p.cell : Math.max(0, Math.min(info.count - 1, Math.floor((info.W / 2 - hit.point.x) / (info.sw + info.b))));
    mode.pick(cell, info.parts.some((x) => x.cell === cell && KIND[x.k] === kind) ? kind : 'cell');
  });
  el.addEventListener('wheel', (e) => { if (!mode.zoom) return; e.preventDefault(); take(); zoomT = Math.max(0.8, Math.min(2.2, zoomT * (e.deltaY < 0 ? 1.1 : 0.9))); }, { passive: false });
  el.addEventListener('keydown', (e) => { const q = { ArrowLeft: 0.15, ArrowRight: -0.15 }[e.key]; if (q && !mode.hero) { e.preventDefault(); take(); azT = Math.max(-1.05, Math.min(1.05, azT + q)); }
    const z = { '+': 1.1, '=': 1.1, '-': 0.9 }[e.key]; if (z && mode.zoom) { take(); zoomT = Math.max(0.8, Math.min(2.2, zoomT * z)); } });
  const ro = new ResizeObserver(() => { dirty = true; });
  return {
    mount(h, m) { settle(); space = { left: 0, top: 0 }; spaceT = { left: 0, top: 0 }; spot = []; topic = ''; taken = false; legs = []; at = { ...HOME }; shut = []; veil = []; empty(marks); el.dataset.spot = ''; if (host) ro.unobserve(host); host = h; mode = m; h.prepend(el); ro.observe(h); el.style.pointerEvents = m.hero ? 'none' : ''; el.tabIndex = m.hero ? -1 : 0; azT = az = m.az ?? 0.5; zoomT = zoom = 1; doorT = door = m.doors ?? 1; litT = lit = 0; leftT = left = 1; dirty = true; },
    /** With `ghost`, shadows show where new parts will be, and the wardrobe changes a moment later. */
    update(G, tone, clothes, label, ghost = false) {
      el.setAttribute('aria-label', label); dirty = true;
      const k = JSON.stringify([G, tone, clothes]); if (soon?.k === k) return;
      settle();
      if (ghost && group && !calm() && k !== key) {
        const next = partsOf(G), like = (a, b) => a.k === b.k && a.cell === b.cell && [0, 1, 2].every((i) => Math.abs(a.p[i] - b.p[i]) + Math.abs(a.s[i] - b.s[i]) < 0.002);
        const fresh = next.W === info.W && next.H === info.H && next.D === info.D && next.count === info.count ? next.parts.filter((p) => p.cell >= 0 && !info.parts.some((q) => like(p, q))) : [];
        if (fresh.length) {
          for (const p of fresh) { const o = new T.Mesh(new T.BoxGeometry(...p.s), shade); o.position.set(...p.p); o.renderOrder = 5; ghosts.add(o); }
          el.dataset.ghost = String(fresh.length);
          soon = { k, info: next, timer: setTimeout(() => { settle(); build(G, tone, clothes); }, GHOST) }; return;
        }
      }
      build(G, tone, clothes);
    },
    /** Lights the parts and moves the camera to them; an empty list goes back to the whole wardrobe. While `about` stays the same, a customer who took the camera keeps it. */
    focus(parts, about) {
      const same = JSON.stringify(parts) === JSON.stringify(spot), theirs = taken && about === topic; topic = about; dirty = true; if (same && (theirs || !taken)) return;
      const was = spot.length > 0 && !same; spot = parts; const to = aim(); if (theirs) return;
      taken = false; travel(was && parts.length ? [{ ...HOME, z: 1.04 }, to] : [to]);
    },
    /** The middle of the top edge of the first frame, for a label. */
    get spotAt() { const b = info && boxes()[0]?.box; return b ? [(b.l + b.r) / 2, b.t, b.z] : null; },
    /** Where the framed parts are on the stage, in pixels, a little inside their left edge. */
    get framed() { return host && info ? boxes().map(({ box: b }) => project(b.l + (b.r - b.l) * 0.2, (b.b + b.t) / 2, b.z)) : []; },
    /** Leaves space beside and above the wardrobe: a share of the width on the left, and pixels at the top. */
    room(left, top) { spaceT = { left, top }; dirty = true; },
    turn(a) { azT = a; }, doors(v) { doorT = v; },
    /** Shelf lighting in one of ROOMS, or null for daylight. */
    light(room) { litT = room ? 1 : 0; leftT = room ? ROOMS[room].left : 1; }, get info() { return info; }, get scroll() { return s; } };
}
