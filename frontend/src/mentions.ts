/* Finds the parts of the wardrobe in what the voice agent says, so the picture can follow her words. Nothing here changes a design. */
export type Kind = 'rod' | 'shelves' | 'drawers' | 'cell';
export type Size = 'width' | 'height' | 'depth';
/** `cell` counts from the right, from 0. null: every cell that has this part. */
export interface Part { kind: Kind; cell: number | null }
export interface Wardrobe { sections: { rod: boolean; shelves: number; drawers: number }[]; width: number; height: number; depth: number }
export interface Word { from: number; to: number; part: Part }
/** One sentence about something in the picture. `at` is the place of its first such word. No parts and no sizes: the whole wardrobe. */
export interface Cue { at: number; parts: Part[]; sizes: Size[]; words: Word[] }

const word = (core: string) => new RegExp(`(?<![א-ת])[ובהלמשכ]{0,3}(?:${core})(?![א-ת])`, 'g');
const KINDS: [Exclude<Kind, 'cell'>, RegExp][] = [['drawers', word('מגירה|מגירות')], ['shelves', word('מדף|מדפים')], ['rod', word('מוט תלייה|מוט|מוטות|תלייה|תליה')]];
const SIZES: [Size, RegExp][] = [['width', word('רוחב')], ['height', word('גובה')], ['depth', word('עומק')]];
const GENERAL = word('גוון|חומר|חזית|מחיר|טווח|תקציב|כתובת|קומה|מעלית|מועד|דלת|דלתות|תאים');
const ORDER = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני', 'תשיעי', 'עשירי'];
const CELL = new RegExp(`(?<![א-ת])(ו?)[בהלמשכ]{0,2}(?:תא(?: מספר)? (?:(\\d+)|ה?(${ORDER.join('|')}|אמצעי))(?: (מימין|משמאל|מצד ימין|מצד שמאל))?|(?:תא |צד )?ה?(ימני|ימין|שמאלי|שמאל))(?![א-ת\\d])`, 'g');

interface Place { from: number; to: number; cell: number; and: boolean }
function places(text: string, count: number): Place[] {
  return [...text.matchAll(CELL)].flatMap((m) => {
    const [all, and, digits, order, side, edge] = m;
    let cell = edge ? (edge.startsWith('ימ') ? 0 : count - 1) : order === 'אמצעי' ? (count - 1) / 2 : digits ? +digits - 1 : ORDER.indexOf(order);
    if (side?.endsWith('שמאל')) cell = count - 1 - cell;
    return Number.isInteger(cell) && cell >= 0 && cell < count ? [{ from: m.index, to: m.index + all.length, cell, and: and !== '' }] : [];
  });
}
const has = (w: Wardrobe, kind: Kind, cell: number) => kind === 'cell' || Boolean(w.sections[cell]?.[kind]);

/** What each sentence is about. `near` is the cell the conversation was about before this text. */
export function cues(text: string, w: Wardrobe, near: number | null = null): Cue[] {
  const out: Cue[] = [];
  for (const { 0: line, index: start } of text.matchAll(/(?:[^.!?\n]|\.(?=\d))+/g)) {
    const where = places(line, w.sections.length), found = KINDS.flatMap(([kind, re]) => [...line.matchAll(re)].map((m) => ({ kind, from: m.index, to: m.index + m[0].length }))).sort((a, b) => a.from - b.from);
    const words: Word[] = [];
    found.forEach((f, i) => {
      // "drawers in the right cell", then "in the right cell, drawers", then anywhere in the sentence, then the cell talked about before.
      const stop = Math.min(found[i + 1]?.from ?? line.length, ...[line.slice(f.to).search(/[,;:]/)].filter((x) => x >= 0).map((x) => x + f.to));
      const said = where.find((p) => p.from >= f.to && p.from < stop && !p.and) ?? where.findLast((p) => p.to <= f.from) ?? where[0];
      const holders = w.sections.flatMap((_, c) => (has(w, f.kind, c) ? [c] : []));
      const cell = said ? said.cell : near !== null && holders.includes(near) ? near : holders.length === 1 ? holders[0] : null;
      if (cell === null && !holders.length) return; // she offers something the wardrobe does not have yet
      words.push({ from: start + f.from, to: start + f.to, part: cell !== null && !has(w, f.kind, cell) ? { kind: 'cell', cell } : { kind: f.kind, cell } });
      if (said) near = said.cell;
    });
    if (!found.length) for (const p of where) { words.push({ from: start + p.from, to: start + p.to, part: { kind: 'cell', cell: p.cell } }); near = p.cell; }
    // "width 240" is the wardrobe's; "shelves 78 wide" is not.
    const sizes = SIZES.flatMap(([size, re]) => [...line.matchAll(re)].flatMap((m) => {
      const n = /^[^,;:\d]*(\d+(?:\.\d+)?)/.exec(line.slice(m.index + m[0].length));
      return n ? (+n[1] === Math.round(w[size]) / 10 ? [{ size, from: m.index }] : []) : found.length || where.length ? [] : [{ size, from: m.index }];
    }));
    const general = [...line.matchAll(GENERAL)][0];
    if (words.length || sizes.length) {
      const parts = words.map((x) => x.part).filter((p, i, all) => all.findIndex((q) => q.kind === p.kind && q.cell === p.cell) === i);
      out.push({ at: Math.min(...words.map((x) => x.from), ...sizes.map((s) => start + s.from)), parts, sizes: [...new Set(sizes.map((s) => s.size))], words });
    } else if (general) out.push({ at: start + general.index, parts: [], sizes: [], words: [] });
  }
  return out;
}

/** The text arrives in pieces, and "the shelves" can still become "the shelves in cell 2". A cue counts once its sentence has ended or gone on for a while. */
export const settled = (text: string, cue: Cue) => text.length - cue.at >= 24 || /[.!?\n]/.test(text.slice(cue.at));

const NAMES: Record<Kind, string> = { rod: 'מוט התלייה', shelves: 'המדפים', drawers: 'המגירות', cell: '' };
export const partName = ({ kind, cell }: Part) => (kind === 'cell' ? `תא ${cell! + 1}` : NAMES[kind] + (cell === null ? '' : `, תא ${cell + 1}`));

/** How fast she speaks, in letters a second. OpenAI sends no time for each word, so it is learnt from every sentence that was heard to its end. */
export function pace() {
  let rate = 12; // measured in a real call: 10 to 13
  return {
    letters: (ms: number) => ms / 1000 * rate,
    learn(letters: number, ms: number) { if (letters >= 20 && ms > 800) rate += (Math.min(22, Math.max(7, letters / (ms / 1000))) - rate) * 0.5; } };
}
