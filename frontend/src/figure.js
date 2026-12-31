/* The woman beside the wardrobe: how high she reaches, and her silhouette. Lengths are metres. Only a picture: nothing here is saved or priced. */
import * as T from 'three';

export const HEIGHT = { start: 170, min: 140, max: 210 }; // centimetres
export const clampHeight = (cm) => (Number.isFinite(cm) ? Math.min(HEIGHT.max, Math.max(HEIGHT.min, Math.round(cm))) : HEIGHT.start);
/* Standing reach, flat feet, is about 1.2 times the body height. */
export const reach = (h) => h * 1.2;
/* The hand has to pass a shelf or a rod by 5 cm to use it. `H` is the wardrobe's height; parts are placed around its middle. */
export const tooHigh = (parts, H, h) => parts.filter((p) => (p.k === 'shelf' || p.k === 'rod') && p.p[1] + (p.k === 'shelf' ? p.s[1] / 2 : 0) + H / 2 + 0.05 > reach(h) + 1e-9);

/* Everything below is drawn for a body of height 1, feet at 0, and then scaled. */
const SHOULDER = 0.80, ARM = 0.41, UP = Math.PI - 0.21; // fully raised, the finger tips reach 1.2
const shape = (points) => new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
const mirrored = (right) => shape([...right, ...right.slice().reverse().map(([x, y]) => [-x, y])]);

export function figure() {
  const mat = new T.MeshBasicMaterial({ color: '#9a5b45', side: T.DoubleSide });
  const mesh = (s) => new T.Mesh(new T.ShapeGeometry(s, 24), mat);
  const body = new T.Group();
  const head = new T.Shape(); head.absellipse(0, 0.928, 0.052, 0.07, 0, Math.PI * 2);
  const hair = mirrored([[0, 1], [0.05, 0.985], [0.07, 0.94], [0.068, 0.87], [0.08, 0.835], [0.02, 0.845]]);
  const torso = mirrored([[0.022, 0.87], [0.022, 0.835], [0.105, 0.815], [0.095, 0.73], [0.062, 0.625], [0.095, 0.54], [0.15, 0.3], [0.05, 0.3]]);
  body.add(mesh(head), mesh(hair), mesh(torso));
  for (const q of [1, -1]) body.add(mesh(shape([[q * 0.075, 0.31], [q * 0.018, 0.31], [q * 0.028, 0], [q * 0.075, 0], [q * 0.072, 0.015], [q * 0.048, 0.03]])));
  const arm = () => mesh(shape([[-0.022, 0.012], [0.022, 0.012], [0.014, -ARM + 0.06], [0.018, -ARM + 0.03], [0, -ARM], [-0.014, -ARM + 0.04]]));
  const still = arm(), raised = arm();
  still.position.set(0.095, SHOULDER, 0); still.rotation.z = 0.08;
  raised.position.set(-0.095, SHOULDER, 0.001);
  body.add(still, raised);
  /** `up` runs from 0, arm down, to 1, hand as high as it goes. */
  body.userData.pose = (up) => { raised.rotation.z = -0.08 - up * (UP - 0.08); };
  body.userData.pose(0);
  return body;
}
