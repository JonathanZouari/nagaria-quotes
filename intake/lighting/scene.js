/* The site's own wardrobe (frontend/src/view3d.js: sizes, wood, lights), with doors that swing and shelf lighting. Metres. */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js';
const W = 2.36, H = 2.38, D = 0.6, B = 0.018, SW = 2.288 / 3, N = 6, DW = W / N, Y0 = -H / 2 + B, IN = 2.344;
const side = { rod: 2.284, shelves: [0.4], drawers: [0, 0.2] }, CELLS = [side, { shelves: [1, 2, 3, 4, 5].map((i) => IN / 6 * i), drawers: [] }, { rod: 2.284, shelves: [1.344], drawers: [] }];
const cx = (i) => W / 2 - B - SW / 2 - i * (SW + B);
export const WARM = { w22: '#ff9a3c', w27: '#ffb765', w30: '#ffd3a0' };
export const ROOM = { day: ['#e2e1cd', 1], dusk: ['#a5a48d', 0.55], evening: ['#4b5042', 0.24], night: ['#1b1f17', 0.07] };
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

function wood() {
  const cv = document.createElement('canvas'), S = 1024; cv.width = cv.height = S;
  const x = cv.getContext('2d'); x.fillStyle = '#d9b98a'; x.fillRect(0, 0, S, S); x.strokeStyle = '#8f6330';
  let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const X = rnd() * S, w = rnd() * 16; x.globalAlpha = 0.03 + rnd() * 0.13; x.lineWidth = 0.6 + rnd() * rnd() * 9;
    for (const o of [-S, 0, S]) { x.beginPath(); x.moveTo(X + o, 0); x.bezierCurveTo(X + w + o, S * 0.3, X - w + o, S * 0.7, X + o, S); x.stroke(); }
  }
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function board(s, axis, seed) {
  const g = new T.BoxGeometry(...s), uv = g.attributes.uv, dims = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
  for (let f = 0; f < 6; f++) for (let i = f * 4; i < f * 4 + 4; i++) {
    const u = uv.getX(i) * s[dims[f][0]], v = uv.getY(i) * s[dims[f][1]], swap = axis === 'x' && f > 1;
    uv.setXY(i, (swap ? v : u) + (seed * 0.37) % 1, (swap ? u : v) * 0.6 + (seed * 0.61) % 1);
  }
  return g;
}

export function createScene(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true });
  R.shadowMap.enabled = true;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 0.1, 80);
  const hemi = new T.HemisphereLight('#fffaf0', '#b9b49c', 2.1), sun = new T.DirectionalLight('#fff3df', 2.5), fill = new T.DirectionalLight('#e8f0ff', 0.55);
  sun.position.set(-3.5, 6, 6); fill.position.set(5, 2, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 }); sun.shadow.normalBias = 0.015;
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -H / 2 - 0.001; floor.receiveShadow = true;
  scene.add(hemi, sun, fill, floor);

  const mat = new T.MeshStandardMaterial({ map: wood(), roughness: 0.62 }), dark = new T.MeshStandardMaterial({ color: '#2b2a26', roughness: 0.45, metalness: 0.4 });
  const line = new T.LineBasicMaterial({ color: '#8f6330', transparent: true, opacity: 0.5 });
  let seed = 0;
  const put = (s, p, axis = 'y', m = mat, to = scene) => {
    const g = board(s, axis, ++seed), o = new T.Mesh(g, m); o.position.set(...p); o.castShadow = o.receiveShadow = true;
    if (m !== dark) o.add(new T.LineSegments(new T.EdgesGeometry(g), line)); to.add(o); return o;
  };
  const cloth = (s, p, c) => { const o = new T.Mesh(new T.BoxGeometry(...s), new T.MeshStandardMaterial({ color: c, roughness: 0.95 })); o.position.set(...p); o.castShadow = o.receiveShadow = true; scene.add(o); };
  for (const q of [1, -1]) { put([B, H, D], [q * (W / 2 - B / 2), 0, 0]); put([W - 2 * B, B, D], [0, q * (H / 2 - B / 2), 0], 'x'); }
  put([W, H, 0.006], [0, 0, -D / 2 - 0.003]);
  const rods = [], dd = D - 0.03, z0 = -0.005, C = ['#e9e4d6', '#55663a', '#8a9a86', '#b0683f', '#38424a', '#cdbf9f'];
  CELLS.forEach((s, i) => {
    const x = cx(i);
    if (i) put([B, IN, D - 0.006], [x + SW / 2 + B / 2, 0, 0]);
    s.drawers.forEach((y) => { const o = put([SW - 0.012, 0.194, dd - 0.02], [x, Y0 + y + 0.1, z0], 'x'); put([0.2, 0.014, 0.022], [0, 0, (dd - 0.02) / 2 + 0.012], 'x', dark, o); });
    s.shelves.forEach((y, j) => {
      put([SW, B, dd], [x, Y0 + y + B / 2, z0], 'x');
      if (i === 1) for (let a = 0; a < 3; a++) if ((a + j) % 4 !== 3) for (let b = 0; b < 2 + ((a + j) % 3); b++) cloth([0.19, 0.036, 0.3], [x - 0.24 + a * 0.24, Y0 + y + B + 0.02 + b * 0.04, 0.02], C[(a * 2 + b + j) % 6]);
    });
    if (s.rod) {
      const g = new T.CylinderGeometry(0.0125, 0.0125, SW, 16); g.rotateZ(Math.PI / 2);
      const o = new T.Mesh(g, dark.clone()); o.position.set(x, Y0 + s.rod, z0); scene.add(o); rods.push({ o, cell: i });
      for (let k = 0; k < 6; k++) { const h = 0.62 + ((k * 7) % 5) * 0.05; cloth([0.035, h, 0.4], [x - SW * 0.38 + k * SW * 0.105, Y0 + s.rod - h / 2 - 0.05, z0], C[k]); }
    }
  });
  const doors = Array.from({ length: N }, (_, i) => {
    const m = mat.clone(); m.transparent = true;
    const hinge = i % 2 ? -1 : 1, x = W / 2 - DW * (i + 0.5), pivot = new T.Group(); pivot.position.set(x + hinge * DW / 2, 0, D / 2 + 0.011); scene.add(pivot);
    const o = put([DW - 0.003, H - 0.006, B], [-hinge * DW / 2, 0, 0], 'y', m, pivot), bar = put([0.014, 0.34, 0.022], [-hinge * (DW / 2 - 0.045), 0, B / 2 + 0.012], 'y', dark, o);
    o.userData.door = i; bar.userData.door = i; return { pivot, o, bar, m, hinge };
  });

  /* Lighting. Each strip paints its own glow on the back, the sides and the board below: small gradient pictures, worked out once,
     added on top of the wood. One shadowless lamp per cell lights the clothes. This is the cheap method meant for the site too. */
  const lamps = CELLS.map((_, i) => { const l = new T.PointLight('#fff', 0, 2.2, 2); l.position.set(cx(i), 0.35, 0.1); scene.add(l); return l; });
  const seams = Array.from({ length: N + 1 }, (_, i) => {
    const tx = grid(32, 1, (u) => Math.exp(-(((u - 0.5) * 9) ** 2)) * 0.45 + Math.exp(-(((u - 0.5) * 40) ** 2)));
    const o = new T.Mesh(new T.PlaneGeometry(0.11, H - 0.03), glow(tx)); o.position.set(W / 2 - DW * i, 0, D / 2 + 0.024); scene.add(o); return o;
  });
  function grid(w, h, f) {
    const d = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 255 * clamp(f((x + 0.5) / w, (y + 0.5) / h)), i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    const t = new T.DataTexture(d, w, h); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
  }
  function glow(map) { return new T.MeshBasicMaterial({ map, color: 0, blending: T.AdditiveBlending, transparent: true, depthWrite: false }); }
  let strips = [], group = null, built = '';
  function light(pos, hang) {
    const key = pos + hang; if (key === built) return; built = key;
    if (group) { scene.remove(group); group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
    group = new T.Group(); scene.add(group); strips = [];
    CELLS.forEach((s, i) => {
      const x = cx(i), tops = s.shelves.map((y) => Y0 + y), solid = [Y0, ...s.shelves.map((y) => Y0 + y + B), ...s.drawers.map((y) => Y0 + y + 0.197)];
      const from = tops.map((y) => [y, 0]);
      if (!s.rod || hang === 'top') from.push([Y0 + IN, 0]);
      if (s.rod && hang === 'rod') from.push([Y0 + s.rod - 0.014, 1]);
      from.sort((a, b) => b[0] - a[0]).forEach(([top, rod]) => {
        const low = Math.max(...solid.filter((y) => y < top - 0.001)), gap = top - low; if (gap < 0.05) return;
        const z = rod ? z0 : { front: D / 2 - 0.05, mid: 0, back: -D / 2 + 0.035 }[pos], a = z + D / 2, soft = (e, k) => 1 - Math.exp(-k * e), parts = [];
        const plane = (w, h, p, rot, f) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), glow(grid(48, 48, f))); o.position.set(...p); o.rotation.set(...rot); group.add(o); parts.push(o); };
        const ends = (u) => 0.72 + 0.28 * Math.sin(Math.PI * u);
        plane(SW, gap, [x, low + gap / 2, -D / 2 + 0.003], [0, 0, 0], (u, v) => { const y = (1 - v) * gap; return ends(u) * soft(a * y / Math.pow(a * a + y * y + 0.0004, 1.5), 0.3); });
        plane(SW, D - 0.02, [x, low + 0.002, 0], [-Math.PI / 2, 0, 0], (u, v) => { const q = (0.5 - v) * D - z; return ends(u) * soft(gap * gap / Math.pow(gap * gap + q * q, 1.5), 0.16); });
        for (const q of [1, -1]) plane(D - 0.02, gap, [x + q * (SW / 2 - 0.002), low + gap / 2, 0], [0, -q * Math.PI / 2, 0], (u, v) => { const y = (1 - v) * gap, t = (u - 0.5) * D * q - z; return soft(y / (y * y + t * t + 0.002), 0.1); });
        let bar = null;
        if (!rod) { bar = new T.Mesh(new T.BoxGeometry(SW - 0.03, 0.007, 0.014), new T.MeshBasicMaterial({ color: 0 })); bar.position.set(x, top - 0.004, z); group.add(bar); }
        strips.push({ cell: i, parts, bar, rod });
      });
    });
    CELLS.forEach((_, i) => { const mine = strips.filter((s) => s.cell === i); mine.forEach((s, k) => { s.k = k; s.n = mine.length; }); });
  }

  /* st: the answers, on 0..1, u: one clock per door, 0 closed, 1 open, 2 light settled; view: az, zoom, look-at x and y, eye height */
  const tint = new T.Color(), bg = new T.Color(), v3 = new T.Vector3(), day = new T.Color(ROOM.day[0]);
  function render(st, w, h, pr = 1) {
    if (!w || !h) return;
    light(st.pos, st.hang); tint.set(WARM[st.warm]);
    const [c, f] = ROOM[st.room], dim = 1 + (f - 1) * st.on; bg.set(c); scene.background = day.clone().lerp(bg, st.on);
    hemi.intensity = 2.1 * dim; sun.intensity = 2.5 * dim * dim; fill.intensity = 0.55 * dim;
    const fading = st.door === 'fade';
    doors.forEach((d, i) => {
      const o = ease(st.u[i]); d.pivot.rotation.y = fading ? 0 : d.hinge * o * 1.85; d.m.opacity = fading ? 1 - o : 1;
      d.pivot.visible = !st.bare && !(fading && o > 0.98); d.o.castShadow = !fading || o < 0.5; d.bar.visible = !fading || o < 0.4;
    });
    const open = (i) => (st.bare ? 2 : Math.max(st.u[i * 2], st.u[i * 2 + 1])), sum = [0, 0, 0], cnt = [0, 0, 0];
    for (const s of strips) {
      const u = open(s.cell), l = st.on * (st.fade === 'after' ? ease(u - 1) : st.fade === 'cascade' ? ease((u - 0.5 - 1.1 * s.k / s.n) * 3) : ease(u));
      sum[s.cell] += l; cnt[s.cell]++;
      for (const p of s.parts) p.material.color.copy(tint).multiplyScalar(l * 0.6);
      s.bar?.material.color.set('#c9c5b8').multiplyScalar(0.6).lerp(tint.clone().lerp(new T.Color('#fff'), 0.55), l);
    }
    lamps.forEach((l, i) => { l.color.copy(tint); l.intensity = cnt[i] ? 0.2 * sum[i] / cnt[i] : 0; l.position.y = st.hang === 'none' && i === 2 ? -0.25 : 0.35; l.position.z = { front: 0.24, mid: 0.08, back: -0.22 }[st.pos]; });
    rods.forEach(({ o, cell }) => { o.material.emissive.copy(tint); o.material.emissiveIntensity = st.hang === 'rod' && cnt[cell] ? 1.6 * sum[cell] / cnt[cell] : 0; });
    seams.forEach((o, i) => {
      const a = i < N ? st.u[i] : 0, b = i ? st.u[i - 1] : 0, l = st.closed === 'seam' && !st.bare && i && i < N ? st.on * (1 - clamp(Math.max(a, b) * 4)) : 0;
      o.visible = l > 0.01; o.material.color.copy(tint).multiplyScalar(l);
    });
    R.setPixelRatio(pr); R.setSize(w, h, false); cam.aspect = w / h;
    const { az = 0.35, zoom = 1, x = 0, y = 0, up = 0.13 } = st.view, need = Math.max(H / 2 + 0.12, (W * Math.cos(az) + D * Math.abs(Math.sin(az))) / 2 / cam.aspect + 0.1);
    const dist = 1.12 * need / Math.tan(cam.fov * Math.PI / 360) / zoom + D / 2;
    cam.position.set(x - Math.sin(az) * dist, y + dist * up, Math.cos(az) * dist); cam.lookAt(x, y, 0); cam.updateProjectionMatrix();
    R.render(scene, cam);
  }
  return {
    render,
    /* Draws one state small, and copies it into an ordinary canvas. */
    thumb(st, to) { render(st, to.width, to.height); to.getContext('2d').drawImage(canvas, 0, 0, to.width, to.height); },
    doorAt(px, py) { const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(px * 2 - 1, 1 - py * 2), cam); const hit = ray.intersectObjects(doors.filter((d) => d.pivot.visible).map((d) => d.o), true)[0]; let o = hit?.object; while (o && o.userData.door === undefined) o = o.parent; return o?.userData.door ?? -1; },
  };
}
