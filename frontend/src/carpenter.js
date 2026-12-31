/* The carpenter who shows with his hands what is talked about. His mouth moves only when he is the one who speaks. A small figure on a canvas of its own, so his moves never redraw the wardrobe.
   Lengths are metres, x to the viewer's right, his feet at 0. He only shows what happens; nothing here changes a design. */
import * as T from 'three';

const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), UP = V(0, 1, 0);
const TALL = 1.86, SHOULDER = V(0.178, 1.385, 0), UPPER = 0.27, LOWER = 0.25, WAVE = 2.6, SNAP = 0.9;
const calm = () => document.documentElement.hasAttribute('data-still');

function build() {
  const root = new T.Group(), body = new T.Group(), head = new T.Group(); root.add(body, head);
  const mat = (color, roughness = 0.8) => new T.MeshStandardMaterial({ color, roughness });
  const skin = mat('#dba57e', 0.65), hair = mat('#4a2f20'), shirt = mat('#e4dcc9'), apron = mat('#55663a'), dark = mat('#46552f'), trousers = mat('#4b4d4c'), shoe = mat('#3a2a1f'), white = mat('#fbfaf5', 0.4), ink = mat('#2a2420', 0.4), yellow = mat('#e8a020');
  const ball = new T.SphereGeometry(1, 32, 24), pill = (r, l) => new T.CapsuleGeometry(r, l, 8, 20), limb = (a, b, l) => new T.CylinderGeometry(a, b, l, 24);
  const put = (g, m, p = [0, 0, 0], s = [1, 1, 1], to = body) => { const o = new T.Mesh(g, m); o.position.set(...p); o.scale.set(...s); to.add(o); return o; };

  /* body */
  const outline = new T.SplineCurve([[0.142, 0.9], [0.147, 0.98], [0.142, 1.1], [0.157, 1.24], [0.16, 1.33], [0.128, 1.4], [0.078, 1.437], [0.048, 1.46]].map(([r, y]) => new T.Vector2(r, y))).getPoints(40);
  const DEEP = 0.7, radius = (y) => outline.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a)).x;
  put(new T.LatheGeometry(outline, 48), shirt, [0, 0, 0], [1.16, 1, DEEP]);
  for (const q of [1, -1]) {
    put(ball, shirt, [q * 0.15, 1.372, 0], [0.056, 0.05, 0.05]);
    put(limb(0.083, 0.056, 0.8), trousers, [q * 0.084, 0.49, 0]); put(ball, shoe, [q * 0.09, 0.045, 0.045], [0.056, 0.046, 0.125]); put(limb(0.062, 0.064, 0.035), dark, [q * 0.084, 0.1, 0]).material = trousers;
    // the straps lie on the chest and go over the shoulders
    put(new T.TubeGeometry(new T.CatmullRomCurve3([1.27, 1.33, 1.39, 1.43, 1.44].map((y, i) => V(q * (0.07 + i * 0.004), y, [1, 1, 1, 0.8, 0][i] * (Math.sqrt(Math.max(0, radius(y) ** 2 - (0.075 / 1.16) ** 2)) * DEEP + 0.008)))), 24, 0.011, 8), apron);
  }
  put(ball, trousers, [0, 0.9, 0], [0.167, 0.1, 0.11]); put(pill(0.045, 0.07), skin, [0, 1.475, 0]);
  put(new T.TorusGeometry(0.052, 0.014, 10, 28), shirt, [0, 1.449, 0.004], [1, 1, 1]).rotation.x = Math.PI / 2 + 0.15;
  const front = [new T.Vector2(0.158, 0.6), new T.Vector2(0.16, 0.76), new T.Vector2(0.158, 0.9), ...outline.filter((p) => p.y > 0.97 && p.y < 1.285).map((p) => new T.Vector2(p.x + 0.007, p.y))];
  put(new T.LatheGeometry(front, 36, -0.85, 1.7), apron, [0, 0, 0], [1.16, 1, DEEP + 0.05]).material.side = T.DoubleSide;
  put(new T.BoxGeometry(0.15, 0.09, 0.01), dark, [0, 0.95, 0.121]); put(new T.BoxGeometry(0.152, 0.008, 0.012), apron, [0, 0.99, 0.123]);
  const ground = put(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ color: '#23291c', transparent: true, opacity: 0.13, depthWrite: false }), [0, 0.012, -0.2], [0.26, 0.022, 1]); ground.renderOrder = -1;

  /* head: one smooth shape, and every feature sits on its surface */
  head.position.set(0, 1.515, 0.005); head.scale.setScalar(1.1);
  const h = (g, m, p, s) => put(g, m, p, s, head), taper = (y) => (y < 0 ? 1 - 0.26 * y * y : 1), CY = 0.095;
  const skull = new T.SphereGeometry(1, 40, 32), at = skull.attributes.position;
  for (let i = 0; i < at.count; i++) { const k = taper(at.getY(i)); at.setX(i, at.getX(i) * k); at.setZ(i, at.getZ(i) * (0.6 + 0.4 * k)); } skull.computeVertexNormals();
  const face = (x, y) => { const n = (y - CY) / 0.116, k = taper(n); return 0.095 * (0.6 + 0.4 * k) * Math.sqrt(Math.max(0, 1 - n * n - (x / (0.086 * k)) ** 2)); };
  h(skull, skin, [0, CY, 0], [0.086, 0.116, 0.095]);
  h(ball, hair, [0, 0.124, -0.022], [0.091, 0.098, 0.088]);
  h(new T.SphereGeometry(1, 36, 24, 0, Math.PI * 2, 0, 1.36), hair, [0, 0.124, -0.008], [0.094, 0.11, 0.101]).rotation.x = -0.36;
  for (const [x, y, z, r, tilt] of [[-0.036, 0.206, 0.052, 0.04, 0.5], [0.002, 0.217, 0.055, 0.046, 0.15], [0.042, 0.206, 0.048, 0.038, -0.45]]) h(ball, hair, [x, y, z], [r, 0.022, 0.036]).rotation.z = tilt;
  for (const q of [1, -1]) { h(ball, skin, [q * 0.088, 0.097, -0.004], [0.012, 0.024, 0.016]); h(pill(0.009, 0.03), hair, [q * 0.0845, 0.127, 0.016]); }
  const eyes = [1, -1].map((q) => { const g = new T.Group(); g.position.set(q * 0.033, 0.11, face(0.033, 0.11) - 0.004); head.add(g); put(ball, white, [0, 0, 0], [0.0175, 0.0135, 0.01], g); const iris = new T.Group(); g.add(iris); put(ball, mat('#4a3421', 0.3), [0, 0, 0.0085], [0.0092, 0.0102, 0.004], iris); put(ball, white, [0.0025, 0.0035, 0.0122], [0.0024, 0.0024, 0.0012], iris); return { g, iris }; });
  const brows = [1, -1].map((q) => { const o = h(pill(0.0042, 0.026), hair, [q * 0.034, 0.138, face(0.034, 0.138) + 0.001]); o.rotation.z = Math.PI / 2 + q * 0.09; return o; });
  h(ball, skin, [0, 0.081, 0.097], [0.0125, 0.015, 0.014]);
  const MY = 0.041, mouth = h(ball, mat('#5c1f1f'), [0, MY, face(0, MY) + 0.001], [0.02, 0.004, 0.006]);
  const smile = h(new T.TubeGeometry(new T.CatmullRomCurve3([-2, -1, 0, 1, 2].map((n) => { const x = n * 0.0118, y = MY + n * n * 0.0024; return V(x, y, face(x, y) + 0.001); })), 20, 0.0028, 8), mat('#a5614f'));
  const pencil = (to, p) => { const g = new T.Group(); g.position.set(...p); to.add(g); put(limb(0.006, 0.006, 0.12), yellow, [0, 0, 0], [1, 1, 1], g); put(new T.ConeGeometry(0.006, 0.018, 12), ink, [0, 0.069, 0], [1, 1, 1], g); return g; };
  const onEar = pencil(head, [-0.1, 0.13, 0.02]); onEar.rotation.x = Math.PI / 2 - 0.25;

  /* arms: q = 1 is on the viewer's right, the side of the wardrobe */
  const arms = [1, -1].map((q) => {
    const up = put(limb(0.034, 0.0455, UPPER), shirt), top = put(ball, shirt, [0, 0, 0], [0.0465, 0.0465, 0.0465]), joint = put(ball, shirt, [0, 0, 0], [0.0365, 0.0365, 0.0365]), cuff = put(limb(0.038, 0.039, 0.05), shirt), low = put(limb(0.024, 0.033, LOWER), skin), hand = new T.Group(); body.add(hand);
    put(ball, skin, [0, 0, 0], [0.024, 0.026, 0.022], hand); put(ball, skin, [0, 0.038, 0], [0.033, 0.042, 0.019], hand);
    const fingers = [-0.0215, -0.007, 0.0075, 0.021].map((x, i) => { const g = new T.Group(); g.position.set(x * q, 0.067, 0); hand.add(g); put(pill(0.0082, 0.044 - Math.abs(i - 1.3) * 0.006), skin, [0, 0.026, 0], [1, 1, 1], g); return g; });
    const thumb = new T.Group(); thumb.position.set(-q * 0.028, 0.026, 0.004); hand.add(thumb); put(pill(0.0092, 0.032), skin, [0, 0.022, 0], [1, 1, 1], thumb);
    return { q, up, top, joint, cuff, low, hand, fingers, thumb, at: V(q * 0.24, 0.9, 0.05), aim: V(q * 0.06, -1, 0.05), fist: 0.3, index: 0.3 };
  });
  const inHand = pencil(arms[0].hand, [-0.012, 0.075, 0.022]); inHand.rotation.set(0.5, 0, 0.6);
  const pad = new T.Group(); body.add(pad); put(new T.BoxGeometry(0.12, 0.16, 0.01), mat('#8f6330'), [0, 0, 0], [1, 1, 1], pad); put(new T.BoxGeometry(0.104, 0.142, 0.004), white, [0, 0, 0.006], [1, 1, 1], pad);
  return { root, body, head, eyes, brows, mouth, smile, arms, pad, onEar, inHand, look: V(0, 0, 0), tilt: 0, open: 0 };
}

const between = (o, a, b) => { o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); };
/* Two bones of fixed length, with the elbow down and outwards. */
function bend(a) {
  const s = V(a.q * SHOULDER.x, SHOULDER.y, 0), to = a.at.clone().sub(s), d = clamp(to.length(), 0.12, UPPER + LOWER - 0.004), n = to.normalize(), k = (UPPER ** 2 - LOWER ** 2 + d * d) / (2 * d);
  const side = V(a.q * 0.5, -1, -0.3); side.addScaledVector(n, -side.dot(n)).normalize();
  const e = s.clone().addScaledVector(n, k).addScaledVector(side, Math.sqrt(Math.max(0, UPPER ** 2 - k * k))), w = s.clone().addScaledVector(n, d);
  a.top.position.copy(s); between(a.up, e, s); a.joint.position.copy(e); between(a.low, w, e); a.hand.position.copy(w);
  a.low.scale.set(1, 1, 1); a.cuff.position.lerpVectors(e, w, 0.12); a.cuff.quaternion.copy(a.low.quaternion);
  a.hand.quaternion.setFromUnitVectors(UP, a.aim.clone().normalize());
  a.fingers.forEach((f, i) => { const v = i === 0 ? a.index : a.fist; f.rotation.x = v * 2.5; f.scale.y = 1 - 0.35 * v; }); a.thumb.rotation.z = a.q * (0.75 - 0.5 * a.fist);
}

export function createCarpenter() {
  let R; try { R = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  const el = R.domElement; el.className = 'man3d'; el.setAttribute('aria-hidden', 'true');
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20), sun = new T.DirectionalLight('#fff3df', 1.9), fill = new T.DirectionalLight('#e8f0ff', 0.5), p = build();
  sun.position.set(-3, 5, 6); fill.position.set(4, 2, 4); scene.add(new T.HemisphereLight('#fffaf0', '#b9b49c', 1.9), sun, fill, p.root);
  /* `act` is what the conversation is doing. Pointing, a size and a knock are short moves on top of it. */
  let mode = null, act = 'rest', now = 0, last = 0, awake = 0, waveAt = -99, thinkAt = 0, aimAt = -99, targets = null, size = '', sizeAt = -99, snapAt = -99, own = false, level = null, fresh = true, due = 0, tip = null, eyesShut = false;
  const wake = (s = calm() ? 0.1 : 1.4) => { awake = Math.max(awake, now + s); due = 2; }; // two pictures at least, however slow the computer

  /** Pixels of the host for one metre, and where he stands. */
  function place() {
    const w = mode.host.clientWidth, h = mode.host.clientHeight;
    const room = Math.max(120, h - mode.below() - 12), scale = Math.min(room / TALL, w * mode.part / 0.92);
    return { w, h, scale, x: w * mode.part / 2, foot: 12 + scale * TALL };
  }
  function doing() {
    if (now - snapAt < SNAP) return 'snap';
    if (act === 'write') return 'write';
    if (size && now - sizeAt < 2.2) return 'measure';
    if (targets && (act === 'talk' || now - aimAt < 1.8) && targets().length) return 'point';
    if (act === 'rest' && now - waveAt < WAVE && !calm()) return 'wave';
    return act;
  }
  function pose(dt, at) {
    const still = calm(), what = doing(), talks = act === 'talk', w = (f, a, s = 0) => (still ? 0 : Math.sin(now * f + s) * a), f = still || fresh ? 1 : 1 - Math.exp(-(what === 'point' || what === 'snap' ? 9 : 6) * dt); fresh = false;
    const want = [1, -1].map((q) => ({ at: V(q * 0.235, 0.9, 0.05), aim: V(q * 0.05, -1, 0.08), fist: 0.35, index: 0.3 })), [r, l] = want, look = V(0, 0, 0); let tilt = 0, brow = 0, nod = 0;
    const list = targets?.() ?? [], metre = ([x, y]) => V((x - at.x) / at.scale, (at.foot - y) / at.scale, 0), mid = list.length ? list.map(metre).reduce((a, b) => a.add(b)).multiplyScalar(1 / list.length) : V(1.6, 0.95, 0), side = mid.sub(SHOULDER).normalize();
    const reach = () => { r.at.copy(SHOULDER).addScaledVector(V(side.x, side.y, 0.35).normalize(), 0.49); r.aim.set(side.x, side.y, 0.1); r.fist = 0.95; r.index = 0; };
    if (what === 'talk') { r.at.set(0.2 + w(4.1, 0.025), 1.09 + w(5.3, 0.035), 0.2); r.aim.set(0.35, 0.9, 0.5); r.fist = 0.15; r.index = 0.05; }
    if (what === 'wave') { r.at.set(0.33, 1.57, 0.1); r.aim.set(w(11, 0.4), 1, 0.1); r.fist = r.index = 0; }
    if (what === 'write') { l.at.set(-0.06, 1.1, 0.21); l.aim.set(0.5, 0.7, 0.2); l.fist = 0.6; r.at.set(0.075 + w(9, 0.018), 1.14 + w(5, 0.012), 0.26); r.aim.set(-0.6, 0.5, -0.1); r.fist = 0.75; r.index = 0.5; look.set(-0.05, now % 3.4 < 2.3 || still ? -0.5 : 0, 0); }
    if (what === 'think') { r.at.set(0.045, 1.452, 0.14); r.aim.set(-0.35, 0.9, 0.1); r.fist = 0.75; r.index = 0.15; l.at.set(0.05, 1.13, 0.17); l.aim.set(1, 0.1, 0.1); look.set(0.6, 0.02, 0); tilt = -0.07; brow = 0.005; }
    if (what === 'measure') {
      const o = still ? 1 : Math.min(1, (now - sizeAt) * 2.2);
      if (size === 'height') { r.at.set(0.26, 1.2 + 0.5 * o, 0.12); r.aim.set(-1, 0.05, 0.3); l.at.set(-0.24, 1.0 - 0.08 * o, 0.18); l.aim.set(1, 0.05, 0.3); want.forEach((x) => { x.fist = x.index = 0; }); }
      else for (const x of want) { const q = x === r ? 1 : -1, wide = size === 'width' ? 0.12 + 0.26 * o : 0.09 + 0.08 * o; x.at.set(q * wide, 1.2, 0.27); x.aim.set(q * 0.1, 0.9, 0.5); x.fist = x.index = 0; }
    }
    if (what === 'point' || what === 'snap') {
      reach(); if (what === 'snap' && !still) { r.at.addScaledVector(side, -0.1 + 0.1 * Math.abs(Math.sin((now - snapAt) / SNAP * Math.PI * 2))); r.at.y += 0.05; }
      if (!still && (what === 'snap' || now - aimAt < 1.1)) look.set(clamp(side.x, -1, 1) * 0.75, clamp(side.y, -1, 1) * 0.55, 0); // to the part, and then back to the customer
    }
    p.pad.visible = p.inHand.visible = what === 'write'; p.onEar.visible = !p.pad.visible;
    p.arms.forEach((a, i) => { a.at.lerp(want[i].at, f); a.aim.lerp(want[i].aim, f); if (a.aim.lengthSq() < 0.01) a.aim.set(0, 0.2, 0.3); a.fist += (want[i].fist - a.fist) * f; a.index += (want[i].index - a.index) * f; bend(a); });
    if (p.pad.visible) { p.pad.position.copy(p.arms[1].hand.position).add(V(0.055, 0.05, 0.02)); p.pad.rotation.set(-0.7, 0, -0.1); }
    p.look.lerp(look, f); p.tilt += (tilt - p.tilt) * f; if (what === 'listen') nod = Math.max(0, w(1.7, 0.05));
    const moves = act !== 'rest';
    p.head.rotation.set(-p.look.y * 0.55 + nod + (talks ? w(4.6, 0.025) : 0), p.look.x * 0.75 + (moves ? w(0.7, 0.03) : 0), p.tilt + (moves ? w(0.9, 0.015) : 0));
    for (const e of p.eyes) { e.g.scale.y = eyesShut ? 0.1 : 1; e.iris.position.x = p.look.x * 0.007; e.iris.position.y = p.look.y * 0.005; }
    for (const b of p.brows) b.position.y = 0.138 + brow + (talks ? w(2.3, 0.002) : 0);
    // The mouth follows the real sound; without it, a made-up rhythm.
    const loud = !talks || !own || still ? 0 : level?.() ?? 0.25 + 0.75 * Math.abs(Math.sin(now * 10.5) * Math.sin(now * 6.1 + 1));
    p.open += (loud - p.open) * (still ? 1 : 0.5); p.mouth.visible = p.open > 0.07; p.smile.visible = !p.mouth.visible; p.mouth.scale.set(0.021 - 0.005 * p.open, 0.002 + 0.0135 * p.open, 0.006);
    const pointing = what === 'point'; el.dataset.act = what; tip = null;
    if (pointing && now - aimAt > (still ? 0 : 0.3)) { const t = V(0, 0.13, 0).applyQuaternion(p.arms[0].hand.quaternion).add(p.arms[0].hand.position); tip = [at.x + t.x * at.scale, at.foot - t.y * at.scale]; }
    mode.beam?.(tip, list);
  }
  function draw(t) {
    requestAnimationFrame(draw); if (!mode || !el.isConnected) return;
    const dt = Math.min(0.5, (t - last) / 1000); if (dt < 0.024) return; last = t; now += dt; // about 30 pictures a second is enough for him
    const shut = !calm() && (now * 0.29) % 1 < 0.036, blinks = shut !== eyesShut; eyesShut = shut;
    // Standing still costs nothing: he is drawn again only when something moves.
    if (!blinks && due <= 0 && now > awake && (act === 'rest' || calm()) && !(targets && el.dataset.act === 'point')) return;
    const at = place(); if (!at.w || !at.h) return; due--;
    const w = el.clientWidth, h = el.clientHeight, pr = Math.min(2, devicePixelRatio || 1); if (el.width !== Math.floor(w * pr) || el.height !== Math.floor(h * pr)) { R.setPixelRatio(pr); R.setSize(w, h, false); }
    p.body.visible = true; pose(dt, at);
    Object.assign(cam, { left: -at.x / at.scale, right: (w - at.x) / at.scale, top: at.foot / at.scale, bottom: (at.foot - h) / at.scale }); cam.position.set(0, 0, 5); cam.updateProjectionMatrix(); R.render(scene, cam);
  }
  requestAnimationFrame(draw);
  const ro = new ResizeObserver(() => wake()); addEventListener('access', () => wake());
  return {
    el,
    /** Puts him on a stage, where he takes `part` of the width. */
    mount(m) { if (mode) ro.unobserve(mode.host); mode = m; m.host.prepend(el); ro.observe(m.host); fresh = true; wake(); },
    /** rest, listen, write (the customer is speaking), think or talk (the agent is speaking; `himself` when that is he). */
    act(next, himself = false) { if (next === act && himself === own) return; act = next; own = himself; wake(); },
    wave() { if (calm()) return; waveAt = now; wake(WAVE + 1); },
    /** Points at places on the stage, given in pixels, until told otherwise. */
    point(where) { targets = where; size = ''; aimAt = now; wake(2.6); },
    /** Shows with his hands which size is meant. */
    measure(which) { targets = null; size = which; sizeAt = now; wake(3); },
    /** How loud he is now, from 0 to 1. The function answers null when that is not known. */
    level(f) { level = f; },
    /** Knocks twice in the air: something in the wardrobe is about to change. */
    snap() { snapAt = now; aimAt = Math.max(aimAt, now + SNAP); wake(SNAP + 2.4); },
  };
}
