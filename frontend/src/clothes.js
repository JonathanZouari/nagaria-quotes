import * as T from 'three';

/* Sample clothes, only to show scale. Real sizes in mm, never scaled to fit; nothing here touches the design or the price. */
export const PALETTE = ['#e9e4d6', '#55663a', '#8a9a86', '#b0683f', '#38424a', '#cdbf9f'];
export const SHIRT = { length: 750, width: 450, thick: 35, drop: 30, every: 80 };
export const TOWEL = { w: 320, narrowW: 220, d: 300, h: 50, max: 4, every: 360 };

/* Per section: shirts along the rod and towel stacks on the shelves. x from the cell's centre, heights from its inner floor. */
export function clothesLayout(G) {
  const W = G.sectionWidth, tw = W < TOWEL.every ? TOWEL.narrowW : TOWEL.w, td = Math.min(TOWEL.d, G.innerDepth - 40);
  const nShirts = Math.floor((W - SHIRT.every) / SHIRT.every) + 1, nStacks = Math.max(1, Math.floor((W - 40) / TOWEL.every));
  return G.sections.map((s) => {
    const shirts = s.rodAt === null ? [] : Array.from({ length: nShirts }, (_, i) =>
      ({ x: (i - (nShirts - 1) / 2) * SHIRT.every, top: s.rodAt - SHIRT.drop, color: PALETTE[i % PALETTE.length] }));
    const tops = [...(s.drawersAt.length ? [] : [0]), ...s.shelvesAt.map((y) => y + G.shelfBoard)].sort((a, b) => a - b);
    const hidden = s.rodAt === null ? null : Math.max(...tops.filter((y) => y < s.rodAt)); // the shelf the clothes hang over stays empty
    const stacks = [];
    tops.forEach((y, si) => {
      if (y === hidden) return;
      const ceiling = Math.min(G.innerHeight, ...s.shelvesAt.filter((b) => b > y));
      const count = Math.min(TOWEL.max, Math.floor((ceiling - y - 60) / TOWEL.h));
      if (count < 1) return;
      for (let j = 0; j < nStacks; j++) stacks.push({ x: -W / 2 + (j + 0.5) * W / nStacks, y, w: tw, d: td, count,
        colors: Array.from({ length: count }, (_, k) => PALETTE[(j * 2 + k + si * 3) % PALETTE.length]) });
    });
    return { shirts, stacks };
  });
}

const m = (v) => v / 1000;
const OUTLINE = [[-60, 0], [-190, -30], [-225, -220], [-170, -250], [-170, -750], [170, -750], [170, -250], [225, -220], [190, -30], [60, 0], [0, -40]];
const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

/* Low-poly meshes in metres, placed in each cell of partsOf(G).cells. Geometry and materials are shared by every copy. */
export function clothesGroup(G, cells) {
  const group = new T.Group(), mats = {};
  /* One of each per cell, so the clothes of a single cell can be faded. */
  const mat = (c, cell) => (mats[c + cell] ??= Object.assign(new T.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true }), { userData: { cell } }));
  const metal = (cell) => (mats['metal' + cell] ??= Object.assign(new T.MeshStandardMaterial({ color: '#2b2a26', roughness: 0.45, metalness: 0.4 }), { userData: { cell } }));
  /* Side outline extruded to the shirt's thickness, turned so the thickness runs along the rod. */
  const shirt = new T.ExtrudeGeometry(new T.Shape(OUTLINE.map(([u, v]) => new T.Vector2(m(u), m(v)))), { depth: m(SHIRT.thick), steps: 1, curveSegments: 1, bevelEnabled: false })
    .translate(0, 0, -m(SHIRT.thick) / 2).rotateY(Math.PI / 2);
  const hook = new T.TorusGeometry(0.015, 0.0025, 3, 6, Math.PI * 1.4).rotateY(Math.PI / 2).translate(0, m(SHIRT.drop), 0);
  const half = m(SHIRT.width) * 0.42, bar = new T.BoxGeometry(0.006, 0.006, half);
  const towels = {}, towel = (w, d) => (towels[w + ':' + d] ??= (() => {
    const r = m(TOWEL.h) / 2, D = m(d), sh = new T.Shape(); // flat on top and underneath, rounded at the front fold
    sh.moveTo(-D / 2, -r); sh.lineTo(D / 2 - r, -r); sh.absarc(D / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false); sh.lineTo(-D / 2, r); sh.lineTo(-D / 2, -r);
    return new T.ExtrudeGeometry(sh, { depth: m(w), steps: 1, curveSegments: 3, bevelEnabled: false }).translate(0, 0, -m(w) / 2).rotateY(-Math.PI / 2);
  })());
  let shirts = 0, folded = 0, tris = 0;
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.traverse((q) => { if (q.isMesh) { q.castShadow = true; tris += triangles(q.geometry); } }); group.add(o); };
  clothesLayout(G).forEach((c, i) => {
    const { x, y0, z } = cells[i], dark = metal(i);
    for (const s of c.shirts) {
      const o = new T.Group(); o.add(new T.Mesh(shirt, mat(s.color, i)), new T.Mesh(hook, dark));
      for (const q of [1, -1]) { const b = new T.Mesh(bar, dark); b.position.set(0, -0.006, q * half / 2); b.rotation.x = q * 0.14; o.add(b); }
      o.userData.on = 'rod'; put(o, x + m(s.x), y0 + m(s.top), z); shirts++;
    }
    for (const s of c.stacks) s.colors.forEach((col, k) => { put(Object.assign(new T.Mesh(towel(s.w, s.d), mat(col, i)), { userData: { on: 'shelves' } }), x + m(s.x), y0 + m(s.y) + m(TOWEL.h) * (k + 0.5), z); folded++; });
  });
  group.userData = { shirts, towels: folded, triangles: tris };
  return group;
}
