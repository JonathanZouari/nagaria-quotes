/* Sample clothes, only to show scale. Their sizes are fixed: a small wardrobe holds fewer, never smaller ones. */
import * as T from 'three';

/* Millimetres. A shirt or a coat is `wide` along the depth of the wardrobe. */
export const SIZES = { shirt: { long: 750, wide: 550 }, coat: { long: 920, wide: 550 }, towel: { wide: 330, deep: 250, high: 70 }, pitch: 55, full: 0.7 };

/* Where every item goes, in metres, on the same axes as partsOf. y is the rod for hanging items and the underside for towels. */
export function clothesOf(G) {
  const { shirt, coat, towel, pitch, full } = SIZES, out = [], sw = G.sectionWidth, y0 = G.board - G.height / 2;
  const back = 10 - G.depth / 2, front = G.depth / 2 - G.slidingDepth - 20, rod = -G.slidingDepth / 2 - 5;
  const add = (k, cell, i, x, y, z) => out.push({ k, cell, i, x: x / 1000, y: (y0 + y) / 1000, z: z / 1000, rod: rod / 1000 });
  let coats = 0;
  G.sections.forEach((s, c) => {
    const right = G.width / 2 - G.board - c * (sw + G.board), drawers = s.drawersAt.length * G.drawerSpace;
    let lowest = s.rodAt ?? G.innerHeight;
    if (s.rodAt !== null) {
      const room = s.rodAt - Math.max(drawers, ...s.shelvesAt.filter((y) => y < s.rodAt).map((y) => y + G.shelfBoard));
      const n = room < shirt.long ? 0 : Math.floor((full * sw) / pitch), long = room >= coat.long && !coats && n > 0;
      for (let i = 0; i < n; i++) add(long && i === n - 1 ? 'coat' : 'shirt', c, i, right - 40 - i * pitch, s.rodAt, Math.max(rod, back + shirt.wide / 2));
      if (long) coats++;
      if (n) lowest -= (long ? coat : shirt).long;
    }
    const surfaces = [...(drawers ? [] : [0]), ...s.shelvesAt.map((y) => y + G.shelfBoard)].sort((a, b) => a - b);
    surfaces.forEach((y, j) => {
      if ((2 * c + j) % 3 === 2) return; // a third stays empty, by place and not by chance, so nothing jumps
      const free = Math.min(lowest, ...s.shelvesAt.filter((v) => v >= y)) - y - 20;
      for (let col = 0; col < Math.floor((sw - 10) / (towel.wide + 30)); col++) {
        const n = Math.min(2 + ((c + j + col) % 3), Math.floor(free / towel.high));
        if (n >= 2) for (let i = 0; i < n; i++) add('towel', c, i + col, right - 20 - towel.wide / 2 - col * (towel.wide + 30), y + i * towel.high, Math.max(front - 20 - towel.deep / 2, back + towel.deep / 2));
      }
    });
  });
  return out;
}

/* A garment seen flat, hanging from (0, 0): neck, sleeves, hem. Turned to face along the rod. */
function garment(long, cuff, hem) {
  const half = [[0.05, -0.095], [0.2, -0.14], [0.269, -cuff], [0.205, -cuff - 0.012], [0.172, -0.29], [hem, 0.006 - long]];
  const s = new T.Shape([...half, ...half.map(([x, y]) => [-x, y]).reverse()].map(([x, y]) => new T.Vector2(x, y)));
  return new T.ExtrudeGeometry(s, { depth: 0.026, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }).translate(0, 0, -0.013).rotateY(Math.PI / 2);
}
/* Half of a folded towel: two of them make one towel, and the line between them is the fold. */
function fold() {
  const w = SIZES.towel.wide / 2000, h = SIZES.towel.high / 2000 - 0.001, r = h / 2, s = new T.Shape();
  s.moveTo(r - w, 0).lineTo(w - r, 0).absarc(w - r, r, r, -Math.PI / 2, Math.PI / 2).lineTo(r - w, h).absarc(r - w, r, r, Math.PI / 2, Math.PI * 1.5);
  return new T.ExtrudeGeometry(s, { depth: SIZES.towel.deep / 1000, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -SIZES.towel.deep / 2000);
}
const hook = () => new T.TubeGeometry(new T.CatmullRomCurve3([[-0.018, -0.004], [-0.012, 0.013], [0.004, 0.018], [0.018, 0.004], [0.012, -0.014], [0, -0.03], [0, -0.13]].map(([z, y]) => new T.Vector3(0, y, z))), 20, 0.002, 6);

const CLOTH = ['#8a9a86', '#e9e4d6', '#55663a', '#b0683f', '#cdbf9f'], TOWEL = ['#f7f5ee', '#cdbf9f', '#8a9a86'];
let shared = null;
/* The shapes are made once and stay; only the instanced meshes are thrown away with each wardrobe. */
export function clothesMesh(items) {
  shared ??= { shirt: garment(0.75, 0.5, 0.18), coat: garment(0.92, 0.62, 0.21), fold: fold(), hook: hook(), cloth: new T.MeshStandardMaterial({ roughness: 0.95 }), metal: new T.MeshStandardMaterial({ color: '#2b2a26', roughness: 0.45, metalness: 0.4 }) };
  const group = new T.Group(), at = new T.Matrix4(), color = new T.Color();
  const mesh = (shape, material, places) => {
    if (!places.length) return;
    const m = new T.InstancedMesh(shape, material, places.length);
    places.forEach(([x, y, z, c], i) => { m.setMatrixAt(i, at.makeTranslation(x, y, z)); if (c) m.setColorAt(i, color.set(c)); });
    m.castShadow = m.receiveShadow = true; group.add(m);
  };
  const of = (k) => items.filter((p) => p.k === k);
  mesh(shared.shirt, shared.cloth, of('shirt').map((p) => [p.x, p.y, p.z, CLOTH[(p.i + p.cell) % CLOTH.length]]));
  mesh(shared.coat, shared.cloth, of('coat').map((p) => [p.x, p.y, p.z, '#38424a']));
  mesh(shared.hook, shared.metal, [...of('shirt'), ...of('coat')].map((p) => [p.x, p.y, p.rod]));
  mesh(shared.fold, shared.cloth, of('towel').flatMap((p) => [0, 1].map((h) => [p.x, p.y + h * SIZES.towel.high / 2000, p.z, TOWEL[(p.i + p.cell) % TOWEL.length]])));
  return group;
}
