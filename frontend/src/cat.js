import * as T from 'three';
import { clothesLayout, floorsOf, SHIRT } from './clothes.js';

/* The cat that sleeps on a free shelf. Only a picture: nothing here touches the design or the price.
   The room it needs in mm, stretched too, and how many seconds it stays awake. */
export const CAT = { width: 500, depth: 340, room: 280, awake: 5 };

/* Shelves with room for the cat, as cell:shelf. The clothes, when shown, take theirs. */
export function catSpots(G, clothes) {
  if (G.sectionWidth < CAT.width || G.innerDepth - 30 < CAT.depth) return [];
  const worn = clothes ? clothesLayout(G) : null;
  return G.sections.flatMap((s, cell) => floorsOf(G, s).flatMap(({ y, ceiling }, i) => {
    if (worn?.[cell].stacks.some((q) => q.y === y)) return [];
    const under = s.rodAt !== null && s.rodAt > y && s.rodAt <= ceiling, top = !under ? ceiling : clothes ? s.rodAt - SHIRT.drop - SHIRT.length : s.rodAt;
    return top - y >= CAT.room ? [{ id: `${cell}:${i}`, cell, y }] : [];
  }));
}
export function pickSpot(spots, last, random = Math.random) {
  const others = spots.filter((s) => s.id !== last), from = others.length ? others : spots;
  return from[Math.floor(random() * from.length)] ?? null;
}

const FUR = '#e2873a', STRIPE = '#a9551c', CREAM = '#fbe9cf', DARK = '#3b2415';
const smooth = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
/* Rises from a to b, stays, and falls from c to d. */
const bump = (t, a, b, c, d) => smooth((t - a) / (b - a)) - smooth((t - c) / (d - c));

/* The tail's path when curled up, standing and stretching. */
const TAIL = [
  [[0.185, 0.03, -0.02], [0.2, 0.026, 0.07], [0.14, 0.024, 0.135], [0.05, 0.024, 0.142], [-0.02, 0.026, 0.138]],
  [[0.14, 0.16, -0.02], [0.195, 0.155, -0.025], [0.218, 0.185, -0.04], [0.21, 0.225, -0.07], [0.18, 0.245, -0.11]],
  [[0.14, 0.19, -0.02], [0.19, 0.2, -0.03], [0.215, 0.218, -0.06], [0.215, 0.235, -0.095], [0.195, 0.245, -0.135]],
].map((path) => path.map((p) => new T.Vector3(...p)));

/* Round shapes in metres, standing on y = 0 and facing +z. pose(t) shows it t seconds after it was woken, and tells whether it is awake. */
export function catGroup() {
  const group = new T.Group(), body = new T.Group(), head = new T.Group(); group.add(body, head);
  const mat = (o) => new T.MeshStandardMaterial({ roughness: 0.9, ...o }), plain = (c) => mat({ color: c });
  const fur = mat({ vertexColors: true }), cream = plain(CREAM), dark = plain(DARK), pink = plain('#d9705f'), green = plain('#bcd35f');
  const put = (to, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const ball = (rx, ry, rz) => new T.SphereGeometry(1, 14, 10).scale(rx, ry, rz);
  const striped = (rx, ry, rz, rings, turn) => new T.SphereGeometry(1, 28, rings).rotateZ(turn).scale(rx, ry, rz); // its rings lie along the stripes, so few triangles draw them sharply
  const [ginger, stripe, light] = [FUR, STRIPE, CREAM].map((c) => new T.Color(c)), mix = new T.Color();
  /* Paints every point of a shape: how much stripe and how much cream there is at x, y, z. */
  const paint = (g, how) => {
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const [s, w] = how(p.getX(i), p.getY(i), p.getZ(i)); mix.copy(ginger).lerp(stripe, smooth(s)).lerp(light, smooth(w)).toArray(c, i * 3); }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
  };
  const sit = (g, y) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-y, p.getY(i))); g.computeVertexNormals(); return g; }; // flat where it lies on the shelf

  put(body, paint(sit(striped(0.17, 0.112, 0.125, 48, Math.PI / 2), 0.085), (x, y, z) => [(Math.sin(x * 95 + 1.2) - 0.35) * 2.2 * smooth((y + 0.01) * 25), (z - 0.07) * 20 - (y + 0.02) * 40]), fur, 0.035, 0.085, -0.025);
  put(body, paint(sit(striped(0.082, 0.082, 0.085, 32, -0.3), 0.068), (x, y) => [(Math.sin(y * 130 + x * 40) - 0.45) * 2.4 * smooth(y * 40 + 0.5), 0]), fur, 0.122, 0.068, 0.035);
  const tube = (path) => new T.TubeGeometry(new T.CatmullRomCurve3(path), 48, 0.022, 10);
  const tail = put(group, paint(tube(TAIL[0]), (x, _y, z) => [z > 0.1 ? (Math.sin(x * 130) - 0.3) * 3 : 0, (0.012 - x) * 90]), fur), tip = put(group, ball(0.022, 0.022, 0.022), cream);

  put(head, paint(striped(0.08, 0.069, 0.066, 48, Math.PI / 2), (x, y) => [(Math.cos(x * 210) - 0.25) * 3 * smooth((y - 0.026) * 90) * (Math.abs(x) < 0.04 ? 1 : 0), 0]), fur);
  for (const q of [1, -1]) {
    const ear = put(head, new T.ConeGeometry(0.027, 0.05, 14).scale(1, 1, 0.55), mat({ color: FUR }), q * 0.049, 0.066, -0.004); ear.rotation.z = -q * 0.38;
    const inner = put(ear, new T.ConeGeometry(0.016, 0.032, 14).scale(1, 1, 0.4), plain('#f3b3a0'), 0, -0.005, 0.01); inner.castShadow = false;
    put(head, ball(0.024, 0.019, 0.018), cream, q * 0.016, -0.022, 0.056);
    put(head, new T.TorusGeometry(0.009, 0.0016, 4, 8, Math.PI).rotateZ(Math.PI), dark, q * 0.009, -0.021, 0.0735);
  }
  put(head, ball(0.007, 0.005, 0.005), pink, 0, -0.01, 0.072);
  /* Four legs. Each goes from its foot to a joint inside the body, so it follows whatever the body does. Curled up, only the front feet show. */
  const legs = [], feet = [[-1, 1], [-1, -1], [1, 1], [1, -1]].map(([end, q]) => {
    const front = end < 0, z = -0.018 + q * 0.043, leg = put(group, new T.CylinderGeometry(0.027, 0.02, 1, 12), mat({ color: FUR })); legs.push(leg);
    return { leg, foot: put(group, sit(ball(0.03, 0.022, front ? 0.034 : 0.03), 0.018), cream), front, joint: new T.Vector3(front ? -0.07 : 0.125, 0.085, -0.025 + q * 0.05),
      at: [front ? [-0.125 + q * 0.04, 0.018, 0.13] : [0.1, 0.018, -0.02], [front ? -0.07 : 0.125, 0.018, z], [front ? -0.205 : 0.135, 0.018, z]].map((p) => new T.Vector3(...p)) };
  });
  const lid = () => new T.TorusGeometry(0.0135, 0.0023, 4, 10, Math.PI * 0.86).rotateZ(Math.PI * 1.07);
  const eyes = [1, -1].map((q) => { // the first opens on waking, the other on standing up
    const shut = put(head, lid(), dark, q * 0.034, 0.012, 0.0605), eye = new T.Group(); eye.position.set(q * 0.034, 0.009, 0.056); head.add(eye);
    put(eye, ball(0.0155, 0.0165, 0.007), green); put(eye, ball(0.0055, 0.0125, 0.003), dark, 0, 0, 0.006); put(eye, ball(0.0028, 0.0028, 0.002), plain('#ffffff'), 0.004, 0.006, 0.0085);
    return (open) => { eye.visible = open > 0.05; eye.scale.y = Math.max(0.05, open); shut.visible = !eye.visible; };
  });

  const mats = []; group.traverse((o) => { if (o.isMesh && !mats.includes(o.material)) mats.push(o.material); });
  const HEAD = [[-0.125, 0.1, 0.062], [-0.14, 0.18, 0.035], [-0.15, 0.135, 0.045]].map((p) => new T.Vector3(...p)), UP = new T.Vector3(0, 1, 0), joint = new T.Vector3(), ankle = new T.Vector3(), along = new T.Vector3();
  let bent = -1;
  function pose(t, still) {
    const awake = t > 0 && t < CAT.awake, moves = awake && !still;
    const up = moves ? bump(t, 0.45, 1.25, 3.7, 4.5) : 0, reach = moves ? bump(t, 1.6, 2.3, 2.9, 3.5) : 0;
    const blend = (to, [curled, standing, long]) => to.copy(curled).lerp(standing, up).lerp(long, reach);
    eyes[0](!awake ? 0 : still ? 1 : bump(t, 0.05, 0.35, 4.55, 4.85)); eyes[1](moves ? bump(t, 0.5, 0.8, 4.1, 4.4) : 0);
    blend(head.position, HEAD); head.rotation.z = 0.12 * reach;
    body.scale.set(1 - 0.12 * up + 0.06 * reach, 1 - 0.32 * up - 0.06 * reach, 1 - 0.3 * up); body.position.y = 0.085 * up - 0.012 * reach; body.rotation.z = 0.27 * reach; // front low, back high
    body.updateMatrix();
    for (const { leg, foot, front, joint: j, at } of feet) {
      blend(foot.position, at); foot.visible = front || up > 0.02; leg.visible = up > 0.02;
      joint.copy(j).applyMatrix4(body.matrix); ankle.copy(foot.position).setY(0.03); along.subVectors(joint, ankle); leg.scale.y = along.length();
      leg.position.addVectors(ankle, joint).multiplyScalar(0.5); leg.quaternion.setFromUnitVectors(UP, along.normalize());
    }
    if (bent !== up + reach) { // the tail is bent again only while it moves
      bent = up + reach; const path = TAIL[0].map((p, i) => blend(p.clone(), TAIL.map((q) => q[i]))), g = tube(path);
      for (const k of ['position', 'normal']) tail.geometry.attributes[k].copy(g.attributes[k]).needsUpdate = true;
      tail.geometry.computeBoundingSphere(); tail.geometry.computeBoundingBox(); tip.position.copy(path.at(-1));
    }
    return awake;
  }
  pose(0, true);
  return { group, mats, legs, pose };
}
