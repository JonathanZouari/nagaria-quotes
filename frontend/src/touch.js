/* Which doors and drawers are open. Doors are d0, d1... from the right; drawer j of cell i, from the bottom, is wi-j.
   Only a way to look at the wardrobe: nothing here is saved, and no size is decided here. */

/** Where door k covers when it stands in place `at`, and where cell i is. From the right edge, in mm. */
const place = (G, at) => [at * G.width / G.doorCount, (at + 1) * G.width / G.doorCount];
const cell = (G, i) => { const from = G.board + i * (G.sectionWidth + G.board); return [from, from + G.sectionWidth]; };
const overlap = ([a, b], [c, d]) => Math.max(0, Math.min(b, d) - Math.max(a, c));
const over = (G, at, i) => overlap(place(G, at), cell(G, i));

/** The place a sliding door moves to: over its neighbour, which runs on the other rail. */
export const target = (k, n) => (k % 2 || k === n - 1 ? Math.max(0, k - 1) : k + 1);
/** The doors that stand in front of cell i when closed. */
export const doorsOf = (G, i) => Array.from({ length: G.doorCount }, (_, k) => k).filter((k) => over(G, k, i) > 1);
export const cellOf = (G, k) => Math.max(0, G.sections.findIndex((_, i) => over(G, k, i) > 1));

/** How much of cell i is uncovered, 0 to 1. `at(k)` says how far door k is open; `away` how far hidden sliding doors are. */
export function bare(G, i, at, away = 0) {
  let covered = 0;
  for (let k = 0; k < G.doorCount; k++) covered += G.slidingDepth ? over(G, k + (target(k, G.doorCount) - k) * at(k), i) * (1 - away) : over(G, k, i) * (1 - at(k));
  return Math.min(1, Math.max(0, 1 - covered / G.sectionWidth));
}
const blocked = (G, T, i) => !T.away && T.doors.some((open, k) => (G.slidingDepth ? over(G, open ? target(k, G.doorCount) : k, i) > 1 : !open && over(G, k, i) > 1));

const drawers = (G) => G.sections.map((s) => s.drawersAt.map(() => false));
const doors = (G, open) => Array.from({ length: G.doorCount }, () => open);
export const closed = (G) => ({ doors: doors(G, false), drawers: drawers(G), away: false });
/** Every door open. Sliding doors always cover something, so they are hidden instead. */
export const openAll = (G) => ({ doors: doors(G, !G.slidingDepth), drawers: drawers(G), away: !!G.slidingDepth });
export const openParts = (T) => [...T.doors.flatMap((o, k) => (o ? ['d' + k] : [])), ...T.drawers.flatMap((c, i) => c.flatMap((o, j) => (o ? [`w${i}-${j}`] : [])))];
export const isOpen = (T, part) => openParts(T).includes(part);
export const anyOpen = (T) => T.away || openParts(T).length > 0;

const free = (G, T) => ({ ...T, drawers: T.drawers.map((c, i) => (blocked(G, T, i) ? c.map(() => false) : c)) });
function slide(G, T, k) {
  const n = G.doorCount, to = target(k, n);
  return { ...T, away: false, doors: T.doors.map((o, j) => j === k || (o && j !== to && target(j, n) !== k && target(j, n) !== to)) };
}
function uncover(G, T, i) {
  if (!blocked(G, T, i)) return T;
  if (!G.slidingDepth) { const mine = doorsOf(G, i); return { ...T, doors: T.doors.map((o, k) => o || mine.includes(k)) }; }
  return doorsOf(G, i).map((k) => slide(G, T, k)).find((next) => !blocked(G, next, i)) ?? { ...openAll(G), drawers: T.drawers };
}
/** Opens or closes one part. `first` tells what had to move before it: the doors before a drawer, or drawers before a door. */
export function toggle(T, part, G) {
  const opened = !isOpen(T, part);
  if (part[0] === 'd') {
    const k = +part.slice(1), base = opened && G.slidingDepth ? slide(G, T, k) : { ...T, doors: T.doors.map((o, j) => (j === k ? opened : o)) }, state = free(G, base);
    return { state, opened, first: openParts(state).filter((p) => p[0] === 'w').length < openParts(T).filter((p) => p[0] === 'w').length ? 'drawers' : '' };
  }
  const [i, j] = part.slice(1).split('-').map(Number), base = opened ? uncover(G, T, i) : T;
  return { state: free(G, { ...base, drawers: base.drawers.map((c, x) => (x === i ? c.map((o, y) => (y === j ? opened : o)) : c)) }), opened, first: base === T ? '' : 'doors' };
}
/** The same things open after the wardrobe changed from G to N. */
export function fit(T, G, N) {
  const all = T.away || T.doors.every(Boolean);
  if (!G.slidingDepth !== !N.slidingDepth) return all ? openAll(N) : closed(N);
  const kept = { ...closed(N), away: T.away, drawers: N.sections.map((s, i) => s.drawersAt.map((_, j) => T.drawers[i]?.[j] ?? false)) };
  if (G.slidingDepth) kept.doors = G.doorCount === N.doorCount ? T.doors : kept.doors;
  else kept.doors = kept.doors.map((_, k) => {
    const i = cellOf(N, k), was = i < G.sections.length ? doorsOf(G, i) : [], now = doorsOf(N, i);
    return all || (was.length === now.length ? T.doors[was[now.indexOf(k)]] : was.some((d) => T.doors[d]));
  });
  return free(N, kept);
}
