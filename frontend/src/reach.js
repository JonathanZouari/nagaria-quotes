/* Can this person reach the shelves and rods? An estimate for the picture only: the backend sets every height, and nothing here goes back into the design.
   Sizes in mm. Standing grip reach is 1.19 to 1.25 of a person's height (NC State Ergonomics Center tables, from the 2012 US Army survey). */
export const REACH = { ratio: 1.2, grab: 50, min: 140, max: 210, start: 165 };

/** Heights are measured from the floor. The shorter of two people decides. */
export function reachCheck(G, people) {
  const hands = people.map((p) => p * REACH.ratio), hand = Math.min(...hands), shelves = [], rods = [];
  G.sections.forEach((s, cell) => {
    s.shelvesAt.forEach((at, i) => { const y = G.board + at + G.shelfBoard; if (hand < y + REACH.grab) shelves.push({ cell, n: i + 1, y }); });
    if (s.rodAt !== null && hand < G.board + s.rodAt) rods.push({ cell, y: G.board + s.rodAt });
  });
  return { hands, shelves, rods };
}

const many = (n, one, two, all) => (n === 1 ? one : n === 2 ? two : `${n} ${all}`);
/** `seen` is written under the wardrobe. `said` is for screen readers, and names each place that is marked in the picture. */
export function reachWords(G, people) {
  const { shelves, rods } = reachCheck(G, people), all = [...new Set(people)], cm = (p) => Math.round(p * REACH.ratio / 10);
  const hand = `הערכה: היד מגיעה ${all.map((p) => `עד כ־${cm(p)} ס״מ${all.length > 1 ? ` (${p / 10})` : ''}`).join(' ו')}.`;
  if (!G.sections.some((s) => s.shelvesAt.length || s.rodAt !== null)) return both(`${hand} אין בארון מדפים או מוטות לבדיקה.`);
  if (!shelves.length && !rods.length) return both(`${hand} כל המדפים והמוטות בהישג יד, לפי ההערכה.`);
  const tips = [shelves.length && (shelves.length === 1 ? 'המדף העליון מתאים' : 'המדפים המסומנים מתאימים') + ' לדברים שמשתמשים בהם לעיתים רחוקות.', rods.length && 'בארון נמוך יותר גם המוט יורד.'].filter(Boolean).join(' ');
  const counts = [shelves.length && many(shelves.length, 'מדף אחד', 'שני מדפים', 'מדפים'), rods.length && many(rods.length, 'מוט אחד', 'שני מוטות', 'מוטות')].filter(Boolean);
  const places = G.sections.flatMap((_, c) => {
    const here = [...shelves.filter((s) => s.cell === c).map((s) => `מדף ${s.n} מלמטה`), ...rods.filter((r) => r.cell === c).map(() => 'המוט')];
    return here.length ? [`תא ${c + 1}: ${here.join(' ו')}`] : [];
  });
  return { seen: `${hand} ${shelves.length + rods.length === 1 ? 'גבוה' : 'גבוהים'} מדי: ${counts.join(' ו')}. ${tips}`, said: `${hand} גבוה מדי: ${places.join(', ')}. ${tips}` };
}
const both = (text) => ({ seen: text, said: text });
