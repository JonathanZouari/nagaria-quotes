const $ = (i) => document.getElementById(i), esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KEY = 'nagaria-focus-v1', still = matchMedia('(prefers-reduced-motion:reduce)');
let ans = {}, step = 0, S = null, run = 0;
const picked = (q) => q.o.find((o) => o[0] === ans[q.k]?.choice);
/* An open question shows its recommended option. */
const chosen = () => Object.fromEntries(QS.map((q) => [q.k, picked(q)?.[0] ?? q.rec]));

/* ---------- the demonstration ---------- */
const TALK = { // [word|part] marks the word that lights a part
  one: 'ב[מגירות|drawers] שבתא הימני יש מקום ללבנים', rod: 'ועל ה[מוט|rod] בצד השני תולים מעילים', shelf: 'את ה[מדפים|shelves] באמצע אפשר לקרב' };
const SCRIPT = {
  size: () => [['noa', 'רשמתי [רוחב|width] 240 סנטימטר']],
  multi: () => [['noa', 'נשים [מגירות|drawers] למטה, ו[מוט|rod] תלייה בצד השני']],
  general: () => [['noa', TALK.one], ['noa', 'ובאיזה [גוון|whole] תרצו את הארון?']],
  between: () => [['noa', TALK.one], ['noa', TALK.rod]],
  back: () => [['noa', 'כמה [מגירות|drawers] תרצו בתא הימני?']],
  hand: () => [['noa', TALK.one], ['hand'], ['noa', TALK.rod]],
  clothes: () => [['noa', TALK.rod]],
  sync: () => [['noa', 'בתא הימני, ממש למטה, שמתי לכם שתי [מגירות|drawers] רחבות']],
  who: (c) => c.who === 'noa' ? [['noa', TALK.shelf]] : c.who === 'said' ? [['me', 'ומה עם ה[מדפים|shelves]?'], ['noa', 'אפשר להוסיף עוד אחד']] : [['tap', 'shelves'], ['me', 'תוסיפי פה עוד אחד'], ['noa', 'בשמחה, עוד מדף באמצע']],
  change: () => [['noa', 'הוספתי עוד [מגירה|fresh] בתא הימני']] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function play() {
  if (!S) return;
  const me = ++run, on = () => me === run, q = QS[step], c = chosen(), calm = q?.k === 'calm' || still.matches;
  $('back').hidden = $('hand').hidden = true; $('cap').textContent = '';
  S.reset(c, { closed: q?.k === 'doors', calm: calm ? c.calm : '', fresh: q?.k === 'change' && c.change === 'now' });
  await wait(500);
  const lines = (SCRIPT[q?.k] ?? (() => [['noa', TALK.one]]))(c);
  let led = true;
  for (const [who, words] of lines) {
    if (!on()) return;
    if (who === 'hand') {
      $('hand').hidden = false; S.nudge(); await wait(1300); if (!on()) return; $('hand').hidden = true;
      if (c.hand === 'button') { led = false; $('back').textContent = 'נועה מובילה'; $('back').hidden = false; }
      if (c.hand === 'rest') { $('cap').textContent = '(5 שניות בלי מגע)'; await wait(1600); }
      continue;
    }
    if (who === 'tap') { $('hand').hidden = false; await wait(700); if (!on()) return; S.focus(words); await wait(900); if (!on()) return; $('hand').hidden = true; continue; }
    await speak(who, words, c, on, led);
    await wait(900);
  }
  if (!on()) return;
  if (c.back === 'after') { await wait(1500); if (on()) S.focus(null); }
  if (c.back === 'button' && $('back').hidden) { $('back').textContent = 'לארון השלם'; $('back').hidden = false; }
}
async function speak(who, line, c, on, led) {
  const parts = []; // [text, part or '']
  line.split(/(\[[^\]]+\])/).filter(Boolean).forEach((x) => { if (x[0] === '[') parts.push(x.slice(1, -1).split('|')); else for (const w of x.split(/(?<= )/)) parts.push([w, '']); });
  $('who').textContent = who === 'me' ? 'אתם' : 'נועה'; $('who').className = who;
  const marks = parts.map((p, i) => [i, p[1]]).filter((m) => m[1]);
  const lead = who === 'me' ? -1 : { before: 2, word: 0, start: 99 }[c.sync];
  const cues = marks.map(([i, part], n) => [Math.max(n ? marks[n - 1][0] + 1 : 0, Math.min(parts.length - 1, i - lead)), part]);
  if (c.multi !== 'turn' && cues.length > 1) { if (c.multi === 'all') cues[0][1] = 'pair'; cues.length = 1; }
  for (let i = 0; i < parts.length; i++) {
    if (!on()) return;
    for (const [at, part] of cues) if (at === i) S.focus(part, led);
    $('cap').innerHTML = parts.map(([t, p], j) => { const h = p && c.words !== 'plain' ? (c.words === 'link' ? `<button type="button" class="k" data-part="${p}">${t}</button>` : `<span class="k">${t}</span>`) : t; return j <= i ? h : `<i>${t}</i>`; }).join('');
    await wait(290);
  }
}

window.startScene = (T) => {
  const W = 2.4, H = 2.4, D = 0.6, B = 0.018, SW = (W - 4 * B) / 3, Y0 = -H / 2 + B, IN = H - 2 * B, X = [0, 1, 2].map((i) => W / 2 - B - SW / 2 - i * (SW + B));
  const R = new T.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true }); R.shadowMap.enabled = true;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 0.1, 60), sun = new T.DirectionalLight('#fff3df', 2.5), fill = new T.DirectionalLight('#e8f0ff', 0.55);
  sun.position.set(-3.5, 6, 6); fill.position.set(5, 2, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.015;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 20 });
  const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -H / 2 - 0.001; floor.receiveShadow = true;
  scene.add(new T.HemisphereLight('#fffaf0', '#b9b49c', 2.1), sun, fill, floor);
  const items = [];
  const add = (kind, cell, s, p, color = '#d9b98a', to = scene) => {
    const m = new T.MeshStandardMaterial({ color, roughness: 0.65, transparent: ['door', 'cloth'].includes(kind) }), g = new T.BoxGeometry(...s), o = new T.Mesh(g, m);
    o.position.set(...p); o.castShadow = o.receiveShadow = true;
    if (kind !== 'cloth') o.add(new T.LineSegments(new T.EdgesGeometry(g), new T.LineBasicMaterial({ color: '#8f6330', transparent: true, opacity: 0.55 })));
    to.add(o); const it = { kind, cell, o, m, s, p, base: new T.Color(color), lit: 0, dim: 0, see: 1 }; items.push(it); return it;
  };
  const knob = (o, s, p) => { const k = new T.Mesh(new T.BoxGeometry(...s), new T.MeshStandardMaterial({ color: '#2b2a26' })); k.position.set(...p); o.add(k); return k; };
  for (const q of [1, -1]) { add('body', -1, [B, H, D], [q * (W / 2 - B / 2), 0, 0]); add('body', -1, [W - 2 * B, B, D], [0, q * (H / 2 - B / 2), 0]); }
  add('body', -1, [W, H, 0.006], [0, 0, -D / 2]);
  for (const i of [1, 2]) add('body', -1, [B, IN, D - 0.01], [X[i] + SW / 2 + B / 2, 0, 0]);
  const drawer = (j, kind) => { const it = add(kind, 0, [SW - 0.012, 0.21, D - 0.05], [X[0], Y0 + 0.11 + j * 0.22, 0]); knob(it.o, [0.2, 0.014, 0.022], [0, 0, D / 2 - 0.013]); return it; };
  drawer(0, 'drawer'); drawer(1, 'drawer'); const fresh = drawer(2, 'fresh');
  const TINT = ['#e9e4d6', '#55663a', '#8a9a86', '#b0683f', '#38424a', '#cdbf9f'];
  for (const i of [0, 2]) {
    add('rod', i, [SW, 0.026, 0.026], [X[i], Y0 + 2.24, 0], '#55524a');
    for (let k = 0; k < 6; k++) add('cloth', i, [0.04, 0.72 + (k * 7 % 5) * 0.05, 0.42], [X[i] - SW * 0.38 + k * SW * 0.15, Y0 + 1.82, 0], TINT[k]);
  }
  for (let j = 1; j < 6; j++) { add('shelf', 1, [SW, B, D - 0.03], [X[1], Y0 + IN / 6 * j, 0]); for (let a = 0; a < 2; a++) add('cloth', 1, [0.24, 0.1 + 0.04 * ((a + j) % 3), 0.3], [X[1] - 0.17 + a * 0.33, Y0 + IN / 6 * j + 0.08, 0.02], TINT[(a * 2 + j) % 6]); }
  const DW = W / 6, doors = Array.from({ length: 6 }, (_, i) => {
    const h = i % 2 ? -1 : 1, x = W / 2 - DW * (i + 0.5), hinge = new T.Group(); hinge.position.set(x + h * DW / 2, 0, D / 2 + 0.012); scene.add(hinge);
    const it = add('door', i >> 1, [DW - 0.003, H - 0.006, B], [-h * DW / 2, 0, 0], '#d9b98a', hinge); knob(it.o, [0.014, 0.34, 0.022], [-h * (DW / 2 - 0.045), 0, 0.02]);
    return { it, hinge, h, open: 0, to: 0 };
  });
  /* A thick line around a box, and the size line above the wardrobe. */
  const inkMat = new T.MeshBasicMaterial({ color: '#fff' }), frame = new T.Group(); scene.add(frame);
  const bar = (s, p) => { const o = new T.Mesh(new T.BoxGeometry(...s), inkMat); o.position.set(...p); frame.add(o); };
  function outline([x, y, w, h]) { const t = 0.022, z = D / 2 + 0.01; for (const q of [1, -1]) { bar([w + t, t, t], [x, y + q * h / 2, z]); bar([t, h + t, t], [x + q * w / 2, y, z]); } }
  const ruler = () => { bar([W, 0.026, 0.026], [0, H / 2 + 0.1, D / 2]); for (const q of [1, -1]) bar([0.026, 0.14, 0.026], [q * W / 2, H / 2 + 0.1, D / 2]); };

  /* box: centre x, y, width, height of what the camera has to show. */
  const PART = {
    drawers: { cell: 0, kinds: ['drawer', 'fresh'], box: [X[0], Y0 + 0.22, SW, 0.44], name: 'מגירות', size: '2 מגירות, רוחב 78 ס״מ', one: { box: [X[0], Y0 + 0.33, SW, 0.21], name: 'המגירה העליונה', size: 'מגירה עליונה, רוחב 78 ס״מ', only: 1 } },
    rod: { cell: 2, kinds: ['rod'], box: [X[2], Y0 + 2.24, SW, 0.12], name: 'מוט תלייה', size: 'מוט תלייה, 78 ס״מ' },
    shelves: { cell: 1, kinds: ['shelf'], box: [X[1], 0, SW, IN], name: 'מדפים', size: '5 מדפים, רוחב 78 ס״מ', one: { box: [X[1], Y0 + IN / 2, SW, 0.1], name: 'המדף השלישי', size: 'מדף שלישי, 78 ס״מ', only: 2 } },
    fresh: { cell: 0, kinds: ['fresh'], box: [X[0], Y0 + 0.55, SW, 0.21], name: 'מגירה חדשה', size: 'מגירה שלישית, רוחב 78 ס״מ' } };
  const COLOR = { warm: '#ffa62b', green: '#7fa32f', blue: '#2f8cff' }, NEAR = { soft: 1.25, mid: 1.8, close: 2.9 }, PACE = { fast: 0.5, mid: 1, slow: 2 }, HOME = { az: 0.42, x: 0, y: 0.02, zoom: 1 };
  let c = chosen(), opt = {}, view = { ...HOME }, legs = [], leg = null, lit = new Set(), tag = null, busy = false, first = true, dims = 0, pulse = 0, freshAt = 0, ghost = false, now = 0;
  const ease = (x) => x * x * (3 - 2 * x);
  function go(...stops) { if (opt.calm === 'light' || opt.calm === 'label') return; if (opt.calm === 'jump') { view = { ...stops.at(-1) }; legs = []; leg = null; return; } legs = stops.map((to) => ({ to, time: PACE[c.pace] })); leg = null; }
  function shot(box) {
    const k = NEAR[c.near] * (box[3] > 1.5 ? 0.75 : 1), az = c.path === 'front' ? 0 : c.path === 'straight' ? HOME.az : box[0] > 0.3 ? 0.62 : box[0] < -0.3 ? -0.3 : 0.2;
    const pull = c.near === 'close' ? 1 : c.near === 'mid' ? 0.85 : 0.5; return { az, x: box[0] * pull, y: box[1] * pull, zoom: k };
  }
  const list = (p) => items.filter((i) => p.kinds.includes(i.kind) && i.cell === p.cell);
  function focus(name, lead = true) {
    frame.clear(); lit = new Set(); tag = null; busy = false; pulse = 0;
    for (const d of doors) { d.to = opt.closed ? 0 : 1; d.glass = false; }
    const quiet = opt.calm === 'label', move = (...v) => { if (lead) go(...v); };
    if (!name) return move(HOME);
    if (name === 'whole') { if (c.general === 'none') return; if (c.general === 'pulse') pulse = 1.2; return move(HOME); }
    if (name === 'width') {
      if (c.size !== 'whole') ruler(); if (c.size !== 'line') for (const i of items) if (i.kind !== 'cloth') lit.add(i);
      if (c.size !== 'line' && c.how === 'frame') outline([0, 0, W, H]);
      tag = { text: 'רוחב 240 ס״מ', at: [0, H / 2 + 0.2] }; return move({ ...HOME, zoom: 0.92, y: 0.08 });
    }
    const cellOf = (p) => ({ ...p, box: [X[p.cell], 0, SW, IN], kinds: ['drawer', 'fresh', 'shelf', 'rod'], name: ['התא הימני', 'התא האמצעי', 'התא השמאלי'][p.cell], size: ['תא ימני', 'תא אמצעי', 'תא שמאלי'][p.cell] + ', רוחב 78 ס״מ', only: undefined });
    const names = name === 'pair' ? ['drawers', 'rod'] : [name];
    const all = names.map((n) => { const p = PART[n]; return name === 'fresh' ? p : c.parts === 'cell' ? cellOf(p) : c.parts === 'each' && p.one ? { ...p, ...p.one } : p; });
    busy = !quiet; const p = all[0];
    if (!quiet) for (const a of all) { list(a).forEach((i, n) => { if (a.only === undefined || a.only === n) lit.add(i); }); if (c.how === 'frame') outline(a.box); }
    if (c.tag !== 'none' && names.length === 1) tag = { text: c.tag === 'name' ? p.name : p.size, at: [p.box[0], p.box[1] + Math.min(p.box[3] / 2, 0.5) + 0.07] };
    if (name === 'fresh' && c.change !== 'now') { ghost = c.change === 'ghost'; if (ghost) outline(p.box); freshAt = now + (ghost ? 1.7 : 0.9); }
    if (opt.closed) for (const d of doors) { const mine = all.some((a) => a.cell === d.it.cell); if (c.doors === 'glass') d.glass = mine; else if (c.doors === 'all' || mine) d.to = 1; }
    const wide = { ...HOME, zoom: 1.05 };
    if (names.length > 1) return move(wide);
    if (c.between === 'light' && !first) return move(wide);
    const to = shot(p.box); if (c.between === 'through' && !first) move({ ...HOME, zoom: 1.1 }, to); else move(to);
    first = false;
  }
  function reset(answers, o) { c = answers; opt = o; view = { ...HOME }; legs = []; leg = null; first = true; ghost = false; freshAt = o.fresh ? -1 : Infinity; fresh.o.scale.setScalar(0.001); for (const d of doors) d.open = o.closed ? 0 : 1; focus(null); legs = []; leg = null; }
  let last = 0; const v3 = new T.Vector3(), glowC = new T.Color(), old = {};
  function draw(t) {
    requestAnimationFrame(draw); const dt = Math.min(0.05, (t - last) / 1000); last = t; now += dt; if (document.hidden) return;
    const w = $('gl').clientWidth, h = $('gl').clientHeight; if (!w || !h) return;
    if (!leg && legs.length) { leg = legs.shift(); leg.from = { ...view }; leg.t = 0; }
    if (leg) { leg.t = Math.min(1, leg.t + dt / leg.time); for (const k in HOME) view[k] = leg.from[k] + (leg.to[k] - leg.from[k]) * ease(leg.t); if (leg.t === 1) leg = null; }
    const f = still.matches ? 1 : 1 - Math.exp(-7 * dt); pulse = Math.max(0, pulse - dt); glowC.set(COLOR[c.color]); inkMat.color.copy(glowC);
    const born = now >= freshAt; fresh.o.visible = born; if (born) { fresh.o.scale.setScalar(Math.max(0.001, fresh.o.scale.x + (1 - fresh.o.scale.x) * f)); if (ghost) { ghost = false; if (c.how !== 'frame') frame.clear(); } }
    for (const i of items) {
      const mine = lit.has(i), shine = c.how !== 'frame' && mine ? 1 : pulse && i.kind !== 'cloth' ? 0.6 : 0, shade = busy && c.how === 'both' && !mine ? 1 : 0;
      i.lit += (shine - i.lit) * f; i.dim += (shade - i.dim) * f;
      let see = 1; if (i.kind === 'cloth' && busy && [...lit].some((l) => l.cell === i.cell)) see = { stay: 1, fade: 0.22, hide: 0 }[c.clothes];
      if (i.kind === 'door') { const d = doors.find((x) => x.it === i); see = d.glass ? 0.12 : opt.closed ? 1 : 0; }
      i.see += (see - i.see) * f; if (i.m.transparent) { i.m.opacity = i.see; i.m.depthWrite = i.see > 0.9; i.o.visible = i.see > 0.02; i.o.castShadow = i.see > 0.6; }
      i.m.color.copy(i.base).multiplyScalar(1 - 0.55 * i.dim); i.m.emissive.copy(glowC); i.m.emissiveIntensity = 0.62 * i.lit;
    }
    for (const d of doors) { d.open += (d.to - d.open) * f; d.hinge.rotation.y = opt.closed ? d.h * d.open * 1.75 : 0; }
    const pr = Math.min(2, devicePixelRatio || 1); if (old.w !== w || old.h !== h) { old.w = w; old.h = h; R.setPixelRatio(pr); R.setSize(w, h, false); }
    cam.aspect = w / h; const need = Math.max(H / 2 + 0.2, (W * Math.cos(view.az) + D) / 2 / cam.aspect + 0.12), dist = 1.12 * need / Math.tan(cam.fov * Math.PI / 360) / view.zoom + D / 2;
    cam.position.set(view.x - Math.sin(view.az) * dist, view.y + dist * 0.12, Math.cos(view.az) * dist); cam.lookAt(view.x, view.y, 0); cam.updateProjectionMatrix(); R.render(scene, cam);
    const el = $('tag'); el.hidden = !tag;
    if (tag) { if (el.textContent !== tag.text) el.textContent = tag.text; v3.set(tag.at[0], tag.at[1], D / 2).project(cam); const x = (v3.x + 1) / 2 * w - el.offsetWidth / 2, y = (1 - v3.y) / 2 * h - el.offsetHeight; el.style.transform = `translate(${Math.max(8, Math.min(w - el.offsetWidth - 8, x))}px,${Math.max(66, Math.min(h - 44, y))}px)`; }
  }
  let drag = null; const gl = $('gl');
  gl.addEventListener('pointerdown', (e) => { drag = e.clientX; gl.setPointerCapture(e.pointerId); legs = []; leg = null; });
  gl.addEventListener('pointermove', (e) => { if (drag === null) return; view.az = Math.max(-1, Math.min(1, view.az + (e.clientX - drag) * 0.006)); drag = e.clientX; });
  for (const n of ['pointerup', 'pointercancel']) gl.addEventListener(n, () => { drag = null; });
  S = { reset, focus, nudge() { legs = [{ to: { ...view, az: view.az - 0.75, zoom: Math.min(view.zoom, 1.3) }, time: 1 }]; leg = null; } };
  $('wait').remove(); requestAnimationFrame(draw); play();
};
setTimeout(() => { if (!S && $('wait')) $('wait').textContent = 'הארון לא נטען. בדקו את החיבור לאינטרנט, או ענו לפי התיאורים.'; }, 12000);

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
const summary = () => 'נועה והארון, הבחירות שלנו\n\n' + QS.map((q, i) => `${i + 1}. ${q.q}\n${picked(q)?.[1] ?? 'לא נבחר, לפי ההמלצה: ' + q.o.find((o) => o[0] === q.rec)[1]}${ans[q.k]?.text ? '\nהערה: ' + ans[q.k].text : ''}`).join('\n\n');
function keep() { try { localStorage.setItem(KEY, JSON.stringify({ ans, step })); $('status').textContent = 'נשמר בדפדפן הזה'; } catch { $('status').textContent = 'לא נשמר. העתיקו את הסיכום בסוף'; } }
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go !== undefined) { step = Math.max(0, Math.min(QS.length, +b.dataset.go)); keep(); draw(true); }
  if (b.dataset.part) S.focus(b.dataset.part);
  if (b.id === 'replay') void play();
  if (b.id === 'back') { run++; b.hidden = true; S.focus(b.textContent === 'נועה מובילה' ? 'rod' : null); }
  if (b.id === 'copy') { try { await navigator.clipboard.writeText(summary()); b.textContent = 'הועתק'; } catch { $('out').hidden = false; $('out').value = summary(); $('out').select(); } }
});
$('q').addEventListener('change', (e) => { if (e.target.name === 'o') { ans[QS[step].k] = { ...ans[QS[step].k], choice: e.target.value }; keep(); steps(); void play(); } });
$('q').addEventListener('input', (e) => { if (e.target.id === 'text') { ans[QS[step].k] = { ...ans[QS[step].k], text: e.target.value }; keep(); steps(); } });
try { const s = JSON.parse(localStorage.getItem(KEY)); for (const q of QS) { const a = s?.ans?.[q.k]; if (a) ans[q.k] = { choice: String(a.choice ?? ''), text: String(a.text ?? '') }; } step = Math.max(0, Math.min(QS.length, s?.step | 0)); } catch { /* first visit, or storage is blocked */ }
draw();
