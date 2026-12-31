const $ = (i) => document.getElementById(i), esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KEY = 'nagaria-avatar-v1', still = matchMedia('(prefers-reduced-motion:reduce)');
let ans = {}, step = 0, S = null, run = 0;
const picked = (q) => q.o.find((o) => o[0] === ans[q.k]?.choice);
/* An open question shows its recommended option. */
const chosen = () => Object.fromEntries(QS.map((q) => [q.k, picked(q)?.[0] ?? q.rec]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- the demonstration ---------- */
const DRAWERS = ['say', 'ב[מגירות|drawers] שבתא הימני יש מקום ללבנים'], ROD = ['say', 'ועל ה[מוט|rod] בצד השני תולים מעילים'];
const SCRIPT = { // [word|part] marks the word that points
  before: [['before'], DRAWERS], measure: [['say', 'רשמתי [רוחב|width] 240 סנטימטר']], change: [['say', 'הוספתי עוד [מגירה|fresh] בתא הימני']],
  listen: [['hear', 'אני צריך מקום לסדינים, ועוד מקום למעילים ארוכים'], DRAWERS], think: [['hear', 'יש מקום לעוד מגירה?'], ['think'], DRAWERS],
  moves: [['say', 'ארון טוב מתחיל בשאלה פשוטה: מה אתם רוצים לשים בו, ומה חשוב שיהיה קרוב ליד?'], DRAWERS] };
async function play() {
  if (!S) return;
  const me = ++run, on = () => me === run, q = QS[step], c = chosen();
  S.reset(c, q?.k === 'calm' || still.matches ? c.calm : ''); caption('', '', c);
  $('stage').classList.toggle('phone', q?.k === 'small'); $('video').hidden = c.style !== 'video';
  if (q?.k !== 'before') await wait(700);
  for (const [what, words] of SCRIPT[q?.k] ?? [DRAWERS, ROD]) {
    if (!on()) return;
    if (what === 'before') { S.act('before'); await wait(3200); if (on()) S.act('rest'); }
    else if (what === 'think') { S.act('think'); caption('', '…', c); await wait(2000); }
    else await speak(what, words, c, on);
    await wait(900);
  }
  if (on()) S.act('rest');
}
function caption(who, html, c) {
  const bubble = c.text === 'bubble' && who === 'noa'; $('stage').dataset.text = c.text;
  $('bubble').hidden = !bubble; $('bubble').innerHTML = bubble ? html : ''; $('cap').innerHTML = bubble ? '' : html;
  $('who').textContent = who === 'me' ? 'אתם' : c.who === 'man' ? 'הנגר' : 'נועה'; $('who').className = who;
}
async function speak(what, line, c, on) {
  const parts = []; line.split(/(\[[^\]]+\])/).filter(Boolean).forEach((x) => { if (x[0] === '[') parts.push(x.slice(1, -1).split('|')); else for (const w of x.split(/(?<= )/)) parts.push([w, '']); });
  S.act(what === 'hear' ? 'listen' : 'talk');
  for (let i = 0; i < parts.length; i++) {
    if (!on()) return;
    if (parts[i][1]) S.point(parts[i][1]);
    caption(what === 'hear' ? 'me' : 'noa', parts.map(([t, p], j) => (j > i ? `<i>${t}</i>` : p ? `<span class="k">${t}</span>` : t)).join(''), c); await wait(330);
  }
  if (on()) S.act('quiet');
}

window.startScene = (T) => {
  const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  /* ----- the wardrobe, as on the site: a blue frame and a gentle camera ----- */
  const W = 2.4, H = 2.4, D = 0.6, B = 0.018, SW = (W - 4 * B) / 3, Y0 = -H / 2 + B, IN = H - 2 * B, X = [0, 1, 2].map((i) => W / 2 - B - SW / 2 - i * (SW + B));
  const lights = (scene) => { const sun = new T.DirectionalLight('#fff3df', 2.5), fill = new T.DirectionalLight('#e8f0ff', 0.6); sun.position.set(-3, 5, 6); fill.position.set(4, 2, 4); scene.add(new T.HemisphereLight('#fffaf0', '#b9b49c', 2.1), sun, fill); };
  const R = new T.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true }), room = new T.Scene(), eye = new T.PerspectiveCamera(28, 1, 0.1, 60); lights(room);
  const wood = new T.MeshStandardMaterial({ color: '#d9b98a', roughness: 0.65 }), edge = new T.LineBasicMaterial({ color: '#8f6330', transparent: true, opacity: 0.6 }), metal = new T.MeshStandardMaterial({ color: '#3a382f' });
  const box = (s, p, m = wood) => { const g = new T.BoxGeometry(...s), o = new T.Mesh(g, m); o.position.set(...p); if (m === wood) o.add(new T.LineSegments(new T.EdgesGeometry(g), edge)); room.add(o); return o; };
  for (const q of [1, -1]) { box([B, H, D], [q * (W / 2 - B / 2), 0, 0]); box([W - 2 * B, B, D], [0, q * (H / 2 - B / 2), 0]); }
  box([W, H, 0.006], [0, 0, -D / 2]); for (const i of [1, 2]) box([B, IN, D - 0.01], [X[i] + SW / 2 + B / 2, 0, 0]);
  const drawer = (j) => { const o = box([SW - 0.012, 0.21, D - 0.05], [X[0], Y0 + 0.11 + j * 0.22, 0]), k = new T.Mesh(new T.BoxGeometry(0.2, 0.014, 0.022), metal); k.position.z = D / 2 - 0.013; o.add(k); return o; };
  drawer(0); drawer(1); const fresh = drawer(2);
  for (let j = 1; j < 6; j++) box([SW, B, D - 0.03], [X[1], Y0 + IN / 6 * j, 0]); for (const i of [0, 2]) box([SW, 0.026, 0.026], [X[i], Y0 + 2.2, 0], metal);
  const blue = new T.MeshBasicMaterial({ color: '#2f8cff', depthTest: false, transparent: true }), marks = new T.Group(); room.add(marks);
  const PART = { drawers: [X[0], Y0 + 0.22, SW, 0.44], rod: [X[2], Y0 + 2.2, SW, 0.1], fresh: [X[0], Y0 + 0.55, SW, 0.21], width: [0, H / 2 + 0.1, W, 0] };
  function mark(name) {
    marks.clear(); if (!name) return; const [x, y, w, h] = PART[name], t = 0.024, bar = (s, p) => { const o = new T.Mesh(new T.PlaneGeometry(...s), blue); o.position.set(...p, D / 2 + 0.01); o.renderOrder = 5; marks.add(o); };
    if (name === 'width') { bar([w, t], [x, y]); for (const q of [1, -1]) bar([t, 0.13], [q * w / 2, y]); return; }
    for (const q of [1, -1]) { bar([w + t, t], [x, y + q * h / 2]); bar([t, h + t], [x + q * w / 2, y]); }
  }

  /* ----- the person: simple rounded shapes, arms bent by where the hand has to be. Metres, facing the viewer. ----- */
  const P = new T.WebGLRenderer({ canvas: $('person'), antialias: true, alpha: true }), hall = new T.Scene(), cam = new T.PerspectiveCamera(24, 0.8, 0.1, 20); lights(hall);
  let c = chosen(), calm = '', people = [];
  function person(sex, x, active) {
    const root = new T.Group(); root.position.x = x; hall.add(root);
    const mat = (color, rough = 0.75) => (c.style === 'flat' ? new T.MeshBasicMaterial({ color }) : new T.MeshStandardMaterial({ color, roughness: rough }));
    const man = sex === 'man', skin = mat('#d9a27e'), dark = mat('#a96f50'), hair = mat({ young: '#4a2f20', mid: '#5d4a3d', old: '#d8d4cc' }[c.age]), grey = mat('#a9a199'), white = mat('#fbfaf5'), ink = mat('#2a2420'), lip = mat(man ? '#a5614f' : '#b04a48'), deep = mat('#5c1f1f');
    const cloth = mat({ apron: '#d3cbb8', shirt: '#55663a', overall: '#d8c7a6' }[c.wear]), over = mat({ apron: '#55663a', shirt: '#55663a', overall: '#3f5876' }[c.wear]), trousers = c.wear === 'overall' ? over : mat('#4a4a44');
    const put = (g, m, p = [0, 0, 0], s = [1, 1, 1], to = root) => { const o = new T.Mesh(g, m); o.position.set(...p); o.scale.set(...s); to.add(o); return o; }, ball = new T.SphereGeometry(1, 32, 24), pill = (r, l) => new T.CapsuleGeometry(r, l, 8, 20);
    const wide = man ? 0.19 : 0.16;
    const chest = new T.Group(); root.add(chest);
    const shape = [[0.135, 0.92], [man ? 0.15 : 0.155, 0.98], [man ? 0.148 : 0.125, 1.12], [man ? 0.17 : 0.148, 1.27], [man ? 0.165 : 0.142, 1.36], [0.1, 1.425], [0.05, 1.455]].map(([r, y]) => new T.Vector2(r, y)), curve = new T.SplineCurve(shape).getPoints(28);
    put(new T.LatheGeometry(curve, 40), cloth, [0, 0, 0], [1.18, 1, 0.72], chest);
    for (const q of [1, -1]) put(ball, cloth, [q * (wide - 0.012), 1.368, 0], [0.056, 0.056, 0.052], chest);
    if (c.wear !== 'shirt') { // the front of an apron or overalls, a little outside the body
      put(new T.LatheGeometry(curve.filter((p) => p.y < 1.3).map((p) => new T.Vector2(p.x + 0.006, p.y)), 30, -0.8, 1.6), over, [0, 0, 0], [1.18, 1, 0.76], chest);
      for (const q of [1, -1]) { const s = put(pill(0.011, 0.17), over, [q * 0.075, 1.365, man ? 0.106 : 0.088], [1, 1, 0.5], chest); s.rotation.set(-0.5, 0, q * 0.12); }
      put(new T.BoxGeometry(0.1, 0.07, 0.012), c.wear === 'apron' ? mat('#46552f') : mat('#334a65'), [0, 1.1, man ? 0.12 : 0.108], [1, 1, 1], chest);
    } else for (const y of [1.36, 1.3, 1.24]) put(ball, white, [0, y, 0.112], [0.007, 0.007, 0.004], chest);
    put(pill(0.043, 0.08), skin, [0, 1.47, 0], [1, 1, 1], chest);
    for (const q of [1, -1]) { put(pill(0.072, 0.7), trousers, [q * 0.082, 0.5, 0]); put(ball, ink, [q * 0.085, 0.045, 0.045], [0.055, 0.045, 0.12]); } put(ball, trousers, [0, 0.92, 0], [0.165, 0.1, 0.115]);
    /* head */
    const head = new T.Group(); head.position.set(0, 1.51, 0.005); root.add(head); const h = (g, m, p, s) => put(g, m, p, s, head);
    const taper = (y) => (y < 0 ? 1 - 0.3 * y * y : 1), face = (from, to) => { const g = new T.SphereGeometry(1, 40, 32, 0, Math.PI * 2, from, to), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = taper(a.getY(i)); a.setX(i, a.getX(i) * k); a.setZ(i, a.getZ(i) * (0.6 + 0.4 * k)); } g.computeVertexNormals(); return g; };
    const front = (x, y) => { const n = (y - 0.095) / 0.118, k = taper(n); return 0.095 * (0.6 + 0.4 * k) * Math.sqrt(Math.max(0, 1 - n * n - (x / (0.085 * k)) ** 2)); };
    h(face(0, Math.PI), skin, [0, 0.095, 0], [0.085, 0.118, 0.095]);
    for (const q of [1, -1]) h(ball, skin, [q * 0.087, 0.098, 0], [0.012, 0.024, 0.016]);
    h(new T.SphereGeometry(1, 32, 24, 0, Math.PI * 2, 0, 1.45), hair, [0, 0.122, -0.012], [0.097, 0.112, 0.103]).rotation.x = -0.32;
    h(ball, hair, [0, man ? 0.118 : 0.1, -0.024], man ? [0.088, 0.1, 0.084] : [0.094, 0.115, 0.082]);
    if (man) { if (c.age !== 'young') h(face(1.95, Math.PI - 1.95), c.age === 'old' ? hair : grey, [0, 0.092, 0.001], [0.089, 0.121, 0.099]); }
    else { h(ball, hair, [0, 0.07, -0.05], [0.098, 0.135, 0.06]); for (const q of [1, -1]) { h(pill(0.02, 0.12), hair, [q * 0.088, 0.055, -0.018]).rotation.z = q * 0.05; if (c.item !== 'cap') h(ball, hair, [q * 0.04, 0.185, 0.058], [0.052, 0.024, 0.034]).rotation.z = -q * 0.5; } if (c.age === 'mid') h(pill(0.005, 0.11), grey, [0.1, 0.06, 0.002]); }
    const eyes = [1, -1].map((q) => { const g = new T.Group(); g.position.set(q * 0.034, 0.112, front(0.034, 0.112) - 0.004); head.add(g); put(ball, white, [0, 0, 0], [0.0175, 0.0135, 0.01], g); const iris = put(ball, mat('#4a3421'), [0, 0, 0.0085], [0.009, 0.01, 0.004], g); put(ball, white, [0.002, 0.003, 0.0125], [0.0018, 0.0018, 0.001], iris.parent); return { g, iris }; });
    const brows = [1, -1].map((q) => { const o = h(pill(0.0035, 0.026), c.age === 'old' ? grey : hair, [q * 0.034, 0.138, front(0.034, 0.138) + 0.001]); o.rotation.z = Math.PI / 2 + q * 0.1; return o; });
    h(ball, skin, [0, 0.082, 0.096], [0.011, 0.014, 0.013]);
    const MY = 0.042, mouth = h(ball, deep, [0, MY, front(0, MY) + 0.002], [0.02, 0.004, 0.006]), smile = h(new T.TubeGeometry(new T.CatmullRomCurve3([-2, -1, 0, 1, 2].map((n) => { const x = n * 0.0115, y = MY + n * n * 0.0022; return V(x, y, front(x, y) + (man && c.age !== 'young' ? 0.005 : 0.001)); })), 20, 0.0026, 8), lip); if (man && c.age !== 'young') mouth.position.z += 0.004;
    if (c.item === 'pencil') { const o = h(pill(0.007, 0.15), mat('#e8a020'), [-0.104, 0.13, 0.025]); o.rotation.x = Math.PI / 2 - 0.25; }
    if (c.item === 'glasses') { for (const q of [1, -1]) h(new T.TorusGeometry(0.0235, 0.0028, 8, 28), ink, [q * 0.034, 0.11, 0.098]); h(pill(0.0025, 0.014), ink, [0, 0.114, 0.1]).rotation.z = Math.PI / 2; }
    if (c.item === 'cap') { const g = mat('#46552f'); h(new T.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, 1.5), g, [0, 0.145, -0.008], [0.103, 0.094, 0.108]); h(ball, g, [0, 0.152, 0.1], [0.075, 0.008, 0.06]); }
    /* arms: q = 1 is on the viewer's right, the side of the wardrobe */
    const arms = [1, -1].map((q) => {
      const up = put(pill(0.039, 0.2), cloth), low = put(pill(0.034, 0.19), c.wear === 'shirt' ? skin : cloth), joint = put(ball, cloth, [0, 0, 0], [0.038, 0.038, 0.038]), hand = new T.Group(); root.add(hand);
      put(ball, skin, [0, 0.035, 0], [0.032, 0.042, 0.018], hand);
      const fingers = [-0.021, -0.007, 0.007, 0.021].map((x, i) => { const g = new T.Group(); g.position.set(x * q, 0.066, 0); hand.add(g); put(pill(0.0078, 0.042 - Math.abs(i - 1.4) * 0.006), skin, [0, 0.026, 0], [1, 1, 1], g); return g; });
      const thumb = new T.Group(); thumb.position.set(-q * 0.028, 0.025, 0.004); hand.add(thumb); put(pill(0.0088, 0.032), skin, [0, 0.022, 0], [1, 1, 1], thumb);
      const stick = put(new T.BoxGeometry(0.018, 0.42, 0.006), mat('#c9964f'), [0, 0.25, 0.012], [1, 1, 1], hand); stick.visible = false;
      return { q, up, low, joint, hand, fingers, thumb, stick, at: V(q * 0.16, 1.0, 0.16), aim: V(0, 1, 0), fist: 0.3, index: 0.3 };
    });
    const tape = put(new T.BoxGeometry(1, 0.022, 0.004), mat('#f2c230')); tape.visible = false; const pad = new T.Group(); root.add(pad); put(new T.BoxGeometry(0.11, 0.15, 0.01), mat('#8f6330'), [0, 0, 0], [1, 1, 1], pad); put(new T.BoxGeometry(0.096, 0.134, 0.004), white, [0, 0, 0.006], [1, 1, 1], pad); pad.visible = false;
    return { root, chest, head, eyes, brows, mouth, smile, arms, tape, pad, wide, active, look: V(0, 0, 0), open: 0, seed: x * 7 };
  }
  const up3 = V(0, 1, 0), between = (o, a, b) => { o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(up3, b.clone().sub(a).normalize()); };
  /* Two bones of fixed length, the elbow down and outwards. */
  function bend(p, a) {
    const s = V(a.q * p.wide, 1.375, 0), L1 = 0.27, L2 = 0.255, to = a.at.clone().sub(s), d = clamp(to.length(), 0.12, L1 + L2 - 0.004), n = to.normalize(), k = (L1 * L1 - L2 * L2 + d * d) / (2 * d), side = V(a.q * 0.55, -1, -0.25); side.addScaledVector(n, -side.dot(n)).normalize();
    const e = s.clone().addScaledVector(n, k).addScaledVector(side, Math.sqrt(Math.max(0, L1 * L1 - k * k))), w = s.clone().addScaledVector(n, d);
    between(a.up, s, e); between(a.low, e, w); a.joint.position.copy(e); a.hand.position.copy(w); a.hand.quaternion.setFromUnitVectors(up3, a.aim.clone().normalize());
    a.fingers.forEach((f, i) => { const v = (a.q > 0 ? i === 0 : i === 0) ? a.index : a.fist; f.rotation.x = v * 2.5; f.scale.y = 1 - 0.35 * v; }); a.thumb.rotation.z = a.q * (0.75 - 0.5 * a.fist);
  }

  let act = 'rest', part = '', since = 0, now = 0, born = Infinity, view = { x: 0, y: 0, z: 1 }, goal = { ...view }, last = 0;
  const v3 = V(0, 0, 0), rel = (el) => { const a = el.getBoundingClientRect(), b = $('stage').getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
  const onStage = (p, camera, el) => { v3.copy(p).project(camera); const r = rel(el); return [r.x + (v3.x + 1) / 2 * r.w, r.y + (1 - v3.y) / 2 * r.h]; };
  const target = () => { const [x, y, w] = PART[part], [px, py] = onStage(V(part === 'width' ? x - w * 0.3 : x - w * 0.35, y, D / 2), eye, $('gl')); return [px, py]; };
  /** Where a point of the stage is, on a plane in front of the person. */
  function reach([px, py], z = 0.25) { const r = rel($('person')); v3.set((px - r.x) / r.w * 2 - 1, 1 - (py - r.y) / r.h * 2, 0.5).unproject(cam); const d = v3.sub(cam.position); return cam.position.clone().addScaledVector(d, (z - cam.position.z) / d.z); }
  function pose(p, dt) {
    const t = now - since, still0 = calm !== '', w = (f, a = 1, s = 0) => (still0 ? 0 : Math.sin(now * f + s + p.seed) * a), f = calm ? 1 : 1 - Math.exp(-(act === 'point' ? 9 : 6) * dt);
    const want = [1, -1].map((q) => ({ at: V(q * 0.105, 1.02, 0.17), aim: V(-q * 0.75, 0.25, 0.3), fist: 0.35, index: 0.35 })), [R1, L1] = want; let look = V(0, 0, 0), tilt = 0, nod = 0, brow = 0;
    if (c.body === 'full' && ['rest', 'before', 'listen'].includes(act)) want.forEach((x, i) => { const q = i ? -1 : 1; x.at.set(q * (p.wide + 0.055), 0.88, 0.05); x.aim.set(q * 0.06, -1, 0.05); });
    const main = p.active, speaking = !calm && ['talk', 'point'].includes(act), big = { calm: 1, lively: 2.3, least: 0 }[c.moves];
    if (speaking && main && big) { R1.at.add(V(0.06 * big * 0.7 + w(4.1, 0.025 * big), 0.07 * big + w(5.3, 0.035 * big), 0.05)); R1.aim.set(0.35, 0.9, 0.5); R1.fist = 0.15; R1.index = 0.05; if (big > 1) { L1.at.add(V(-0.1 + w(3.7, 0.04), 0.13 + w(4.9, 0.06, 2), 0.05)); L1.aim.set(-0.35, 0.9, 0.5); L1.fist = 0.1; L1.index = 0.05; } }
    if (act === 'before' && c.before === 'wave' && t < 2.4 && main) { R1.at.set(p.wide + 0.13, 1.56, 0.1); R1.aim.set(w(11, 0.4), 1, 0.1); R1.fist = 0; R1.index = 0; }
    if (act === 'listen' && main) { if (c.listen === 'nod') nod = Math.max(0, w(3.4, 0.12)); if (c.listen === 'nod') tilt = 0.09; if (c.listen === 'note') { p.pad.visible = true; L1.at.set(-0.06, 1.1, 0.2); L1.aim.set(0.5, 0.7, 0.2); L1.fist = 0.6; R1.at.set(0.07 + w(9, 0.018), 1.14 + w(5, 0.012), 0.25); R1.aim.set(-0.6, 0.5, -0.1); R1.fist = 0.75; R1.index = 0.5; look.set(-0.05, -0.55, 0); } }
    p.pad.visible = act === 'listen' && c.listen === 'note' && main;
    if (act === 'think' && c.think === 'chin' && main) { R1.at.set(0.045, 1.455, 0.13); R1.aim.set(-0.35, 0.9, 0.1); R1.fist = 0.75; R1.index = 0.15; L1.at.set(0.05, 1.13, 0.17); L1.aim.set(1, 0.1, 0.1); look.set(0.6, 0.05, 0); tilt = -0.07; brow = 0.006; }
    p.tape.visible = false; for (const a of p.arms) a.stick.visible = false;
    const points = part && calm !== 'image' && (act === 'point' || act === 'quiet');
    const pointer = c.who === 'both' ? !main : main;
    if (points) {
      const spot = reach(target()), dir = spot.clone().sub(V(p.root.position.x + p.wide, 1.375, 0)), side = dir.clone().normalize(), fixed = part === 'width' && c.measure !== 'point';
      if (pointer && !(fixed && t > 1.9)) {
        if (fixed) { const o = Math.min(1, t * 2.2); for (const [i, q] of [[0, 1], [1, -1]]) { want[i].at.set(q * (0.1 + 0.24 * o), 1.2, 0.27); want[i].aim.set(q * 0.12, 0.9, 0.5); want[i].fist = c.measure === 'tape' ? 0.8 : 0.05; want[i].index = c.measure === 'tape' ? 0.6 : 0; } p.tape.visible = c.measure === 'tape'; }
        else {
          const s = V(p.wide, 1.375, 0); R1.at.copy(s).addScaledVector(V(side.x, side.y, 0.42).normalize(), 0.5); R1.aim.set(side.x, side.y, 0.12); R1.fist = 0.95; R1.index = 0;
          if (part === 'fresh' && !calm) { if (c.change === 'place') { const o = clamp(t / 0.8); R1.at.lerpVectors(V(-0.06, 1.12, 0.25), R1.at.clone(), o * o * (3 - 2 * o)); R1.fist = R1.index = o < 0.9 ? 0.05 : 0; R1.aim.set(side.x, side.y + 0.3 * (1 - o), 0.4); } if (c.change === 'snap' && t < 1.1) R1.at.add(V(0, Math.abs(Math.sin(t * 8.5)) * 0.07, 0)); if (c.change === 'thumb' && t > 1.3) { R1.at.set(0.2, 1.27, 0.28); R1.aim.set(-0.95, 0.12, 0.2); R1.fist = R1.index = 1; } }
          p.arms[0].stick.visible = c.point === 'stick' && !(part === 'fresh' && c.change !== 'place');
        }
      }
      const away = { both: t < 1.1, you: false, part: act === 'point' || t < 1.5 }[c.gaze]; if (away) look.set(clamp(side.x, -1, 1) * 0.75, clamp(side.y, -1, 1) * 0.55, 0);
    }
    p.arms.forEach((a, i) => { a.at.lerp(want[i].at, f); a.aim.lerp(want[i].aim, f); a.fist += (want[i].fist - a.fist) * f; a.index += (want[i].index - a.index) * f; bend(p, a); });
    if (p.tape.visible) { const [a, b] = p.arms.map((x) => x.hand.position.clone().add(V(0, 0.04, 0.03))); p.tape.position.copy(a).add(b).multiplyScalar(0.5); p.tape.scale.x = a.distanceTo(b); }
    if (p.pad.visible) { p.pad.position.copy(p.arms[1].hand.position).add(V(0.05, 0.05, 0.02)); p.pad.rotation.set(-0.7, 0, -0.1); }
    p.look.lerp(look, f); p.head.rotation.set(-p.look.y * 0.55 + nod + (speaking && main ? w(4.6, 0.025) : 0), p.look.x * 0.75 + w(0.7, 0.03), tilt + w(0.9, 0.015)); p.chest.scale.y = 1 + w(1.6, 0.003);
    const blink = !still0 && (now * 0.31 + p.seed) % 1 < 0.035 ? 0.1 : 1; for (const e of p.eyes) { e.g.scale.y = blink; e.iris.position.x = p.look.x * 0.007; e.iris.position.y = p.look.y * 0.005; } for (const b of p.brows) b.position.y = 0.138 + brow + (speaking && main ? w(2.3, 0.002) : 0);
    const loud = speaking && main && !calm ? 0.25 + 0.75 * Math.abs(Math.sin(now * 10.5) * Math.sin(now * 6.1 + 1)) : 0; p.open += (loud - p.open) * (calm ? 1 : 0.45); p.mouth.visible = p.open > 0.08; p.mouth.scale.set(0.021 - 0.005 * p.open, 0.002 + 0.0125 * p.open, 0.006); p.mouth.position.y = 0.042 - 0.003 * p.open; p.smile.visible = !p.mouth.visible;
  }
  const FRAME = { waist: [1.31, 0.94], full: [0.86, 1.86], bust: [1.5, 0.52] }; // middle and height of what is seen
  function draw(t) {
    requestAnimationFrame(draw); const dt = Math.min(0.05, (t - last) / 1000); last = t; now += dt; if (document.hidden) return;
    const el = $('gl'), w = el.clientWidth, h = el.clientHeight, pr = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
    if (el.width !== Math.floor(w * pr) || el.height !== Math.floor(h * pr)) { R.setPixelRatio(pr); R.setSize(w, h, false); }
    const f = calm ? 1 : 1 - Math.exp(-3.2 * dt); for (const k in view) view[k] += ((calm ? { x: 0, y: 0, z: 1 } : goal)[k] - view[k]) * f;
    const shown = getComputedStyle($('person')).visibility !== 'hidden', phone = $('stage').classList.contains('phone'), aside = !shown || phone ? 0 : { small: 0.09, mid: 0.15, large: 0.2 }[c.size];
    fresh.visible = now >= born; eye.aspect = w / h; const az = 0.36, need = Math.max(H / 2 + 0.28, (W * Math.cos(az) + D) / 2 / eye.aspect / (1 - aside * 1.5) + 0.12), dist = 1.1 * need / Math.tan(eye.fov * Math.PI / 360) / view.z + D / 2;
    eye.position.set(view.x - Math.sin(az) * dist, view.y + dist * 0.1, Math.cos(az) * dist); eye.lookAt(view.x, view.y, 0); eye.setViewOffset(w, h, -aside * w, phone && c.small === 'above' ? -0.13 * h : 0, w, h); eye.updateProjectionMatrix(); R.render(room, eye);
    const me = $('person'), pw = me.clientWidth, ph = me.clientHeight; const line = $('beam'); line.setAttribute('opacity', '0');
    if (pw && ph && shown) {
      if (me.width !== Math.floor(pw * pr) || me.height !== Math.floor(ph * pr)) { P.setPixelRatio(pr); P.setSize(pw, ph, false); }
      const icon = me.classList.contains('icon'), [mid, tall] = icon ? [1.61, 0.36] : FRAME[c.body]; cam.aspect = pw / ph; if (icon) cam.clearViewOffset(); else cam.setViewOffset(pw, ph, pw * 0.261, 0, pw, ph); cam.position.set(0, mid + 0.02, tall / 2 / Math.tan(cam.fov * Math.PI / 360)); cam.lookAt(cam.position.x, mid, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      for (const p of people) pose(p, dt); P.render(hall, cam);
      if (c.point === 'beam' && part && ['point', 'quiet'].includes(act) && calm !== 'image' && !(part === 'width' && c.measure !== 'point')) { const a = people.at(-1).arms[0], tip = V(0, 0.12, 0).applyQuaternion(a.hand.quaternion).add(a.hand.position).add(people.at(-1).root.position), [x1, y1] = onStage(tip, cam, me), [x2, y2] = target(); if (now - since > 0.35) { line.setAttribute('d', `M${x1} ${y1}L${x2} ${y2}`); line.setAttribute('opacity', '1'); } }
    }
  }
  function dress() { // what the page itself shows of the person
    const el = $('person'), box = $('spot'), q = QS[step]?.k, before = act === 'before', phone = q === 'small';
    const icon = (before && c.before === 'icon') || (phone && c.small === 'head'); el.className = icon ? 'icon' : ''; box.className = `${c.size} ${c.frame} ${icon ? 'icon' : ''} ${phone && c.small === 'above' ? 'above' : ''}`;
    box.style.visibility = (before && c.before === 'hidden') || (phone && c.small === 'none') || calm === 'off' ? 'hidden' : 'visible'; $('ask').hidden = !before || c.before === 'hidden'; $('dots').hidden = !(act === 'think' && c.think === 'dots');
  }
  S = {
    reset(answers, how) {
      c = answers; calm = how; for (const p of people) { hall.remove(p.root); p.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
      people = c.who === 'both' ? [person('noa', -0.02, true), person('man', 0.4, false)] : [person(c.who, 0, true)]; part = ''; born = Infinity; mark(''); goal = { x: 0, y: 0, z: 1 }; view = { ...goal }; this.act('rest');
    },
    act(x) { if (x === 'talk' || x === 'listen' || x === 'rest') part = ''; act = x; if (x !== 'quiet') since = now; dress(); },
    point(name) { part = name; act = 'point'; since = now; mark(name); if (name === 'fresh') born = now + (calm ? 0 : { place: 0.8, snap: 0.9, thumb: 0.5 }[c.change]); const [x, y] = PART[name]; goal = name === 'width' ? { x: 0, y: 0.05, z: 0.95 } : $('stage').classList.contains('phone') ? { x: x / 8, y: y / 6, z: 1.04 } : { x: x / 2, y: y / 2, z: 1.12 }; dress(); } };
  $('wait').remove(); requestAnimationFrame(draw); play();
};
setTimeout(() => { if (!S && $('wait')) $('wait').textContent = 'הדמות לא נטענה. בדקו את החיבור לאינטרנט, או ענו לפי התיאורים.'; }, 12000);

/* ---------- questions ---------- */
function steps() {
  $('steps').innerHTML = QS.map((x, i) => `<button type="button" data-go="${i}" class="${ans[x.k]?.choice || ans[x.k]?.text ? 'on' : ''}" ${i === step ? 'aria-current="step"' : ''} aria-label="שאלה ${i + 1}: ${esc(x.q)}${picked(x) ? ', נענתה' : ''}">${i + 1}</button>`).join('') + `<button type="button" data-go="${QS.length}" class="end" ${step === QS.length ? 'aria-current="step"' : ''}>סיכום</button>`;
}
function draw(focus) {
  const q = QS[step]; steps();
  if (q) {
    $('q').innerHTML = `<p class="part">${q.part}, שאלה ${step + 1} מתוך ${QS.length}</p><h2 id="title" tabindex="-1">${q.q}</h2><p>${q.w}</p>
<div class="cards" role="radiogroup" aria-labelledby="title">${q.o.map(([v, name, what, pro, con]) => `<label class="card"><span class="name"><input type="radio" name="o" value="${v}" ${ans[q.k]?.choice === v ? 'checked' : ''}><b>${name}</b>${v === q.rec ? '<small>ההמלצה שלי</small>' : ''}</span><span>${what}</span><span class="pro">${pro}</span><span class="con">${con}</span></label>`).join('')}</div>
<label class="free" for="text">משהו להוסיף? שילוב, רעיון אחר או פרטים<textarea id="text" rows="2" maxlength="2000"></textarea></label>
<div class="nav"><button type="button" data-go="${step - 1}" ${step ? '' : 'disabled'}>הקודמת</button><button type="button" class="go" data-go="${step + 1}">${step < QS.length - 1 ? 'לשאלה הבאה' : 'לסיכום'}</button></div>`;
    $('text').value = ans[q.k]?.text ?? '';
  } else {
    const n = QS.filter(picked).length;
    $('q').innerHTML = `<p class="part">סיכום</p><h2 id="title" tabindex="-1">${n === QS.length ? 'הכול נבחר' : `נבחרו ${n} מתוך ${QS.length}`}</h2><p>${n === QS.length ? '' : 'במה שלא נבחר תיכנס ההמלצה שלי. '}לחצו על "העתקת הסיכום" והדביקו אותו בשיחה עם Claude.</p>
<div class="nav"><button type="button" class="go" id="copy">העתקת הסיכום</button><button type="button" data-go="${QS.length - 1}">חזרה לשאלות</button></div><textarea id="out" readonly hidden rows="8" aria-label="הסיכום כטקסט"></textarea>
<ul class="sum">${QS.map((x, i) => { const p = picked(x), t = ans[x.k]?.text; return `<li><button type="button" data-go="${i}"><span>${i + 1}. ${x.q}</span><b class="${p ? '' : 'no'}">${p ? p[1] : 'ההמלצה: ' + x.o.find((o) => o[0] === x.rec)[1]}</b>${t ? `<em>${esc(t)}</em>` : ''}</button></li>`; }).join('')}</ul>`;
  }
  void play(); if (focus) { $('title').focus({ preventScroll: true }); if ($('q').getBoundingClientRect().top < 0) $('q').scrollIntoView(); }
}
const summary = () => 'הדמות של הנגרייה, הבחירות שלנו\n\n' + QS.map((q, i) => `${i + 1}. ${q.q}\n${picked(q)?.[1] ?? 'לא נבחר, לפי ההמלצה: ' + q.o.find((o) => o[0] === q.rec)[1]}${ans[q.k]?.text ? '\nהערה: ' + ans[q.k].text : ''}`).join('\n\n');
function keep() { try { localStorage.setItem(KEY, JSON.stringify({ ans, step })); $('status').textContent = 'נשמר בדפדפן הזה'; } catch { $('status').textContent = 'לא נשמר. העתיקו את הסיכום בסוף'; } }
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go !== undefined) { step = Math.max(0, Math.min(QS.length, +b.dataset.go)); keep(); draw(true); }
  if (b.id === 'replay') void play();
  if (b.id === 'copy') { try { await navigator.clipboard.writeText(summary()); b.textContent = 'הועתק'; } catch { $('out').hidden = false; $('out').value = summary(); $('out').select(); } }
});
$('q').addEventListener('change', (e) => { if (e.target.name === 'o') { ans[QS[step].k] = { ...ans[QS[step].k], choice: e.target.value }; keep(); steps(); void play(); } });
$('q').addEventListener('input', (e) => { if (e.target.id === 'text') { ans[QS[step].k] = { ...ans[QS[step].k], text: e.target.value }; keep(); steps(); } });
try { const s = JSON.parse(localStorage.getItem(KEY)); for (const q of QS) { const a = s?.ans?.[q.k]; if (a) ans[q.k] = { choice: String(a.choice ?? ''), text: String(a.text ?? '') }; } step = Math.max(0, Math.min(QS.length, s?.step | 0)); } catch { /* first visit, or storage is blocked */ }
draw();
