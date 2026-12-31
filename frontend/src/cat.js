import * as T from 'three';
import { SHIRT, TOWEL } from './clothes.js';

/* A sleeping cat on one of the shelves. A picture only, like the sample clothes. Sizes in mm. */
export const CAT = { w: 320, h: 200, d: 240 };

/* Every place it fits: the towel slots of every shelf with room above it, and under the shirts. */
export function catSpots(G) {
  const W = G.sectionWidth, spots = [];
  if (W <= CAT.w || G.innerDepth <= CAT.d) return spots;
  const slots = Math.max(1, Math.floor((W - 40) / TOWEL.every));
  G.sections.forEach((s, sec) => {
    const tops = [...(s.drawersAt.length ? [] : [0]), ...s.shelvesAt.map((y) => y + G.shelfBoard)].sort((a, b) => a - b);
    tops.forEach((y, shelf) => {
      const shirts = s.rodAt !== null && y < s.rodAt ? s.rodAt - SHIRT.drop - SHIRT.length : Infinity;
      if (Math.min(G.innerHeight, shirts, ...s.shelvesAt.filter((b) => b > y)) - y < CAT.h) return;
      for (let slot = 0; slot < slots; slot++) spots.push({ sec, shelf, slot, y, x: -W / 2 + (slot + 0.5) * W / slots });
    });
  });
  return spots;
}

/* The same shelf as before while it still fits, otherwise any other. null: it goes on the roof. */
export const pickSpot = (spots, prev, rand = Math.random) =>
  spots.find((p) => prev && p.sec === prev.sec && p.shelf === prev.shelf && p.slot === prev.slot) ?? spots[Math.floor(rand() * spots.length)] ?? null;

/* Low-poly, in metres, sitting on y = 0 and facing +z. pose(k, eye): k from 0 (curled) to 1 (stretched). */
export function catModel() {
  const group = new T.Group(), fur = new T.MeshStandardMaterial({ color: '#d9822b', roughness: 0.95, flatShading: true });
  const dark = new T.MeshStandardMaterial({ color: '#2b2a26', roughness: 0.45, metalness: 0.4 });
  const ball = new T.IcosahedronGeometry(1, 0), ear = new T.ConeGeometry(0.022, 0.04, 4);
  const add = (parent, geometry, material, [x, y, z], scale) => {
    const o = new T.Mesh(geometry, material); o.position.set(x, y, z); if (scale) o.scale.set(...scale); o.castShadow = true; parent.add(o); return o;
  };
  const body = add(group, ball, fur, [-0.02, 0.062, 0], [0.11, 0.072, 0.085]);
  const head = new T.Group(); group.add(head);
  add(head, ball, fur, [0, 0, 0], [0.06, 0.052, 0.052]);
  for (const q of [-1, 1]) add(head, ear, fur, [q * 0.032, 0.052, 0]);
  const lid = [-1, 1].map((q) => add(head, new T.BoxGeometry(0.02, 0.004, 0.004), dark, [q * 0.022, 0.006, 0.05]));
  const eye = add(head, ball, dark, [0.022, 0.008, 0.049], [0.009, 0.009, 0.005]);
  const paws = [-1, 1].map((q) => add(group, ball, fur, [0.07, 0.016, q * 0.038], [0.035, 0.016, 0.022]));
  const tail = add(group, new T.TorusGeometry(0.092, 0.017, 4, 8, Math.PI * 0.9), fur, [-0.025, 0.018, 0.012]);
  tail.rotation.set(Math.PI / 2, 0, Math.PI * 0.45);
  const pose = (k, open) => {
    body.scale.set(0.11 + 0.025 * k, 0.072 - 0.012 * k, 0.085); body.position.y = 0.062 + 0.02 * k;
    head.position.set(0.075 + 0.035 * k, 0.062 + 0.055 * k, 0.045);
    for (const p of paws) p.position.x = 0.07 + 0.065 * k;
    tail.position.y = 0.018 + 0.05 * k;
    eye.visible = open; lid[1].visible = !open;
  };
  pose(0, false);
  group.userData = { cat: true, pose, fur };
  return group;
}
