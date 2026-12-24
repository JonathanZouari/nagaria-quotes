/* One WebGL canvas, moved into whichever screen is open. Lengths here are metres. */
import { geometry } from './engine/design.js';
const T = window.THREE;
export const TONES = {
  oak: { name: 'אלון', c: '#d9b98a', g: '#8f6330', a: 1 }, walnut: { name: 'אגוז', c: '#7a4a2b', g: '#2f170a', a: 1.1 },
  white: { name: 'לבן', c: '#efece6', g: '#b9b2a4', a: 0.25 }, smoke: { name: 'ירוק עשן', c: '#5f6b66', g: '#3c4642', a: 0.25 } };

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
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 8;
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
export function partsOf(d, rules) {
  const G = geometry(d, rules), m = (v) => v / 1000, b = m(rules.board), W = m(G.width), H = m(G.height), D = m(d.depth), sw = m(G.sectionWidth);
  const slide = d.doors === 'sliding' ? m(rules.slidingDepth) : 0, y0 = -H / 2 + b, inH = m(G.innerHeight), out = [];
  const add = (k, group, s, p, v, axis = 'y') => out.push({ k, group, s, p, v, axis });
  for (let i = 0; i < G.doorCount; i++) {
    const w = W / G.doorCount, x = W / 2 - w * (i + 0.5);
    add('door', 0, [slide ? w + 0.03 : w - 0.003, H - 0.006, b], [x, 0, D / 2 + 0.011 + (slide && i % 2 ? 0.022 : 0)], [x * 0.1, 0, 1.75]);
  }
  G.sections.forEach((s, i) => {
    const x = W / 2 - b - sw / 2 - i * (sw + b), dir = Math.sign(Math.round(x * 100)), dd = D - 0.03 - slide, z = -slide / 2 - 0.005;
    s.drawersAt.forEach((y, j) => add('drawer', 1, [sw - 0.012, m(rules.drawerSpace) - 0.006, dd - 0.02], [x, y0 + m(y) + m(rules.drawerSpace) / 2, z], [dir * 0.12, 0, 0.95 + j * 0.18], 'x'));
    s.shelvesAt.forEach((y) => add('shelf', 2, [sw, m(G.shelfBoard), dd], [x, y0 + m(y) + m(G.shelfBoard) / 2, z], [dir * 0.16, 0, 0.72], 'x'));
    if (s.rodAt !== null) add('rod', 2, [sw, 0.025, 0.025], [x, y0 + m(s.rodAt), z], [dir * 0.16, 0.1, 0.6]);
    if (i) add('divider', 3, [b, inH, D - 0.006], [x + sw / 2 + b / 2, 0, 0], [Math.sign(x + sw / 2) * 0.16, 0, 0]);
  });
  for (const q of [1, -1]) {
    add('side', 3, [b, H, D], [q * (W / 2 - b / 2), 0, 0], [q * 0.5, 0, 0]);
    add('top', 3, [W - 2 * b, b, D], [0, q * (H / 2 - b / 2), 0], [0, q * 0.42, 0], 'x');
  }
  add('back', 4, [W, H, 0.006], [0, 0, -D / 2 - 0.003], [0, 0, -0.95]);
  return { parts: out, W, H, D, sw, b, count: d.sections.length };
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
  if (!T) return null;
  let R; try { R = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  R.outputEncoding = T.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const el = R.domElement; el.className = 'gl'; el.tabIndex = 0; el.setAttribute('role', 'img');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 0.1, 80);
  const hemi = new T.HemisphereLight('#fffaf0', '#8a8468', 0.72), sun = new T.DirectionalLight('#fff3df', 0.82), fill = new T.DirectionalLight('#e8f0ff', 0.18);
  sun.position.set(-3.5, 6, 6); fill.position.set(5, 2, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 }); sun.shadow.normalBias = 0.015; sun.shadow.radius = 5;
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(hemi, sun, fill, floor);
  const dark = new T.MeshStandardMaterial({ color: '#2b2a26', roughness: 0.45, metalness: 0.4 });
  let group = null, info = null, key = '', host = null, mode = {}, dirty = true, az = 0.5, azT = 0.5, zoom = 1, zoomT = 1, s = 0, sT = 0, door = 1, doorT = 1;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  function build(d, rules, tone, clothes) {
    const k = JSON.stringify([d.width, d.height, d.depth, d.doors, d.thickShelves, d.sections, rules, tone, clothes]);
    if (k === key) return; key = k; dirty = true;
    if (group) { scene.remove(group); group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== dark) o.material.dispose(); }); }
    group = new T.Group(); info = partsOf(d, rules);
    const mat = new T.MeshStandardMaterial({ map: wood(tone), roughness: 0.62 }), doorMat = mat.clone(), line = new T.LineBasicMaterial({ color: TONES[tone].g, transparent: true, opacity: 0.55 });
    doorMat.transparent = true; const n = {};
    info.items = info.parts.map((p, i) => {
      let o;
      if (p.k === 'rod') { const g = new T.CylinderGeometry(0.0125, 0.0125, p.s[0], 16); g.rotateZ(Math.PI / 2); o = new T.Mesh(g, dark); }
      else { const g = board(p.s, p.axis, i + 1); o = new T.Mesh(g, p.k === 'door' ? doorMat : mat); o.add(new T.LineSegments(new T.EdgesGeometry(g), line)); }
      o.castShadow = o.receiveShadow = true;
      if (p.k === 'door' || p.k === 'drawer') {
        const v = p.k === 'door', idx = n.door ?? 0, bar = new T.Mesh(new T.BoxGeometry(v ? 0.014 : 0.2, v ? 0.34 : 0.014, 0.022), dark);
        bar.position.set(v ? (idx % 2 ? 1 : -1) * (p.s[0] / 2 - 0.045) : 0, 0, p.s[2] / 2 + 0.012); bar.castShadow = true; o.add(bar);
      }
      const at = (n[p.k === 'door' ? 'door' : 'g' + p.group] = (n[p.k === 'door' ? 'door' : 'g' + p.group] ?? -1) + 1);
      group.add(o); return { ...p, o, at };
    });
    info.size = info.items.reduce((a, p) => ({ ...a, [p.group]: (a[p.group] ?? 0) + 1 }), {});
    if (clothes) for (const p of info.items) if (p.k === 'rod') for (let i = 0; i < 6; i++) {
      const h = 0.62 + ((i * 7) % 5) * 0.05, c = ['#e9e4d6', '#55663a', '#8a9a86', '#b0683f', '#38424a', '#cdbf9f'][i];
      const g = new T.Mesh(new T.BoxGeometry(0.035, h, 0.4), new T.MeshStandardMaterial({ color: c, roughness: 0.95 }));
      g.position.set(p.p[0] - p.s[0] * 0.38 + i * p.s[0] * 0.105, p.p[1] - h / 2 - 0.05, p.p[2]); g.castShadow = true; group.add(g);
    }
    scene.add(group); floor.position.y = -info.H / 2 - 0.001;
  }
  function pose() {
    for (const p of info.items) { const k = mode.hero ? apart(p.group, p.at, info.size[p.group], s) : 0; p.o.position.set(p.p[0] + p.v[0] * k, p.p[1] + p.v[1] * k, p.p[2] + p.v[2] * k);
      if (p.k === 'door') { p.o.visible = mode.hero || door > 0.02; p.o.material.opacity = mode.hero ? 1 : door; p.o.castShadow = mode.hero || door > 0.9; } }
    floor.visible = !mode.hero || s < 0.1 || s > 0.92;
  }
  function render() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    const pr = Math.min(2, devicePixelRatio || 1); if (el.width !== Math.floor(w * pr) || el.height !== Math.floor(h * pr)) { R.setPixelRatio(pr); R.setSize(w, h, false); }
    pose(); cam.aspect = w / h;
    const a = mode.hero ? -(56 - 34 * s) * Math.PI / 180 : -az, tan = Math.tan(cam.fov * Math.PI / 360), side = mode.hero && w > 900 ? 0.19 : 0;
    const need = Math.max(info.H / 2, (info.W * Math.cos(a) + info.D * Math.abs(Math.sin(a))) / 2 / (cam.aspect * (1 - side * 1.4)));
    const wide = ease(clamp(1.35 - Math.abs(s - 0.5) / 0.32));
    const dist = (mode.hero ? 1.6 + 0.62 * wide : 1.3) * need / tan / zoom + info.D / 2;
    cam.position.set(Math.sin(a) * dist, dist * (mode.hero ? 0.3 : 0.13), Math.cos(a) * dist);
    cam.lookAt(0, mode.hero ? -0.1 - 0.08 * wide : -0.06 * info.H, mode.hero ? 0.55 * ease(clamp(1 - Math.abs(s - 0.52) / 0.42)) : 0);
    side ? cam.setViewOffset(w, h, side * w, 0, w, h) : cam.clearViewOffset(); cam.updateProjectionMatrix();
    R.render(scene, cam); mode.after?.(project);
  }
  const v3 = T ? new T.Vector3() : null;
  const project = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * host.clientWidth, (1 - v3.y) / 2 * host.clientHeight]; };
  const near = (a, b) => Math.abs(a - b) < 0.0005;
  (function loop() {
    requestAnimationFrame(loop); if (!host || !host.isConnected || !info) return;
    if (mode.scroll) sT = mode.scroll();
    const k = calm ? 1 : 0.14, step = (v, t) => (near(v, t) ? t : (dirty = true, v + (t - v) * k));
    az = step(az, azT); zoom = step(zoom, zoomT); door = step(door, doorT); s = step(s, sT);
    if (dirty) { dirty = false; render(); }
  })();
  let drag = null, moved = 0;
  el.addEventListener('pointerdown', (e) => { if (mode.hero) return; drag = e.clientX; moved = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (drag === null) return; const dx = e.clientX - drag; moved += Math.abs(dx); drag = e.clientX; azT = Math.max(-1.05, Math.min(1.05, azT + dx * 0.006)); });
  el.addEventListener('pointerup', (e) => {
    drag = null; if (moved > 5 || !mode.pick) return;
    const r = el.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, cam);
    const hit = ray.intersectObject(group, true)[0]; if (hit) mode.pick(Math.max(0, Math.min(info.count - 1, Math.floor((info.W / 2 - hit.point.x) / (info.sw + info.b)))));
  });
  el.addEventListener('wheel', (e) => { if (!mode.zoom) return; e.preventDefault(); zoomT = Math.max(0.8, Math.min(2.2, zoomT * (e.deltaY < 0 ? 1.1 : 0.9))); }, { passive: false });
  el.addEventListener('keydown', (e) => { const q = { ArrowLeft: 0.15, ArrowRight: -0.15 }[e.key]; if (q && !mode.hero) { e.preventDefault(); azT = Math.max(-1.05, Math.min(1.05, azT + q)); } });
  const ro = new ResizeObserver(() => { dirty = true; });
  return {
    mount(h, m) { if (host) ro.unobserve(host); host = h; mode = m; h.prepend(el); ro.observe(h); el.style.pointerEvents = m.hero ? 'none' : ''; el.tabIndex = m.hero ? -1 : 0; azT = az = m.az ?? 0.5; zoomT = zoom = 1; doorT = door = m.doors ?? 1; dirty = true; },
    update(d, rules, tone, clothes, label) { build(d, rules, tone, clothes); el.setAttribute('aria-label', label); dirty = true; },
    turn(a) { azT = a; }, doors(v) { doorT = v; }, get info() { return info; }, get scroll() { return s; } };
}
