import { z } from 'https://cdn.jsdelivr.net/npm/zod@4.6.7/+esm';
/** All lengths are integer millimetres. */
export const MATERIALS = { melamine: 'מלמין', mdf: 'MDF', plywood: 'סנדוויץ׳' };
export const FINISHES = { plain: 'כמו גוף הארון', formica: 'פורמייקה', lacquer: 'צבע בתנור' };
export const DOORS = { hinged: 'דלתות פתיחה', sliding: 'דלתות הזזה' };
const keys = (o) => Object.keys(o);
const SectionSchema = z.object({
    rod: z.boolean(),
    shelves: z.number().int().min(0).max(8),
    drawers: z.number().int().min(0).max(5),
});
export const DesignSchema = z.object({
    width: z.number().int().min(600).max(6000),
    height: z.number().int().min(600).max(3000),
    depth: z.number().int().min(300).max(900),
    doors: z.enum(keys(DOORS)),
    material: z.enum(keys(MATERIALS)),
    finish: z.enum(keys(FINISHES)),
    thickShelves: z.boolean(),
    softClose: z.boolean(),
    sections: z.array(SectionSchema).min(1).max(10),
    address: z.string().max(200),
    floor: z.number().int().min(-2).max(60).nullable(),
    elevator: z.boolean(),
    targetDate: z.string().max(80),
    budget: z.number().int().min(0).max(1_000_000).nullable(),
    budgetUnknown: z.boolean(),
    notes: z.string().max(1000),
});
/** Fields that describe the order, not the wardrobe. Undo leaves them alone. */
export const DETAIL_KEYS = ['address', 'floor', 'elevator', 'targetDate', 'budget', 'budgetUnknown', 'notes'];
export const LIMITS = { width: [600, 6000], height: [600, 3000], depth: [300, 900] };
export const DEFAULT_DESIGN = {
    width: 2400, height: 2400, depth: 600,
    doors: 'hinged', material: 'melamine', finish: 'plain', thickShelves: false, softClose: true,
    sections: [
        { rod: true, shelves: 1, drawers: 2 },
        { rod: false, shelves: 5, drawers: 0 },
        { rod: true, shelves: 1, drawers: 0 },
    ],
    address: '', floor: null, elevator: false, targetDate: '', budget: null, budgetUnknown: false, notes: '',
};
export const RULE_DEFS = [
    { key: 'board', label: 'עובי לוח', value: 18 },
    { key: 'thickBoard', label: 'עובי מדף מחוזק', value: 36 },
    { key: 'maxSpan', label: 'אורך מדף רגיל בלי תמיכה', value: 900 },
    { key: 'maxThickSpan', label: 'אורך מדף מחוזק בלי תמיכה', value: 1200 },
    { key: 'minSection', label: 'רוחב תא מינימלי', value: 250 },
    { key: 'hangDepth', label: 'עומק פנימי לתליית בגדים', value: 600 },
    { key: 'slidingDepth', label: 'עומק שדלתות הזזה תופסות', value: 100 },
    { key: 'maxHinged', label: 'רוחב מרבי לדלת פתיחה', value: 600 },
    { key: 'maxSliding', label: 'רוחב מרבי לדלת הזזה', value: 1200 },
    { key: 'minSlidingWidth', label: 'רוחב ארון מינימלי לדלתות הזזה', value: 1200 },
    { key: 'gap', label: 'רווח התקנה מכל קיר ומהתקרה', value: 20 },
    { key: 'tall', label: 'גובה שמעליו מחלקים לארון עליון', value: 2400 },
    { key: 'rodSpace', label: 'גובה שתלייה תופסת', value: 1000 },
    { key: 'drawerSpace', label: 'גובה מגירה', value: 200 },
    { key: 'minShelfGap', label: 'מרווח מינימלי בין מדפים', value: 180 },
    { key: 'bigWidth', label: 'רוחב שממנו זה פרויקט גדול', value: 5000 },
];
export const DEFAULT_RULES = Object.fromEntries(RULE_DEFS.map((r) => [r.key, r.value]));
const FIELD_ERRORS = {
    width: 'רוחב הארון צריך להיות בין 60 ל־600 ס״מ',
    height: 'גובה הארון צריך להיות בין 60 ל־300 ס״מ',
    depth: 'עומק הארון צריך להיות בין 30 ל־90 ס״מ',
    sections: 'אפשר 1 עד 10 תאים, עד 8 מדפים ועד 5 מגירות בכל תא',
};
export function applyAction(design, action) {
    const next = (() => {
        switch (action.type) {
            case 'set':
                return { ...design, ...action.patch };
            case 'sectionCount': {
                const extra = Math.min(Math.max(action.count - design.sections.length, 0), 10);
                const added = Array.from({ length: extra }, () => ({ rod: false, shelves: 4, drawers: 0 }));
                return { ...design, sections: [...design.sections.slice(0, Math.max(action.count, 0)), ...added] };
            }
            case 'section':
                return { ...design, sections: design.sections.map((s, i) => (i === action.index ? { ...s, ...action.patch } : s)) };
        }
    })();
    const parsed = DesignSchema.safeParse(next);
    if (parsed.success)
        return { ok: true, design: parsed.data };
    return { ok: false, error: FIELD_ERRORS[String(parsed.error.issues[0]?.path[0])] ?? 'הערך לא תקין' };
}
/** Heights inside a section are measured from its inner floor. */
export function geometry(d, r) {
    const width = d.width - 2 * r.gap;
    const height = d.height - r.gap;
    const innerHeight = height - 2 * r.board;
    const n = d.sections.length;
    const sectionWidth = (width - r.board * (n + 1)) / n;
    const doorCount = d.doors === 'hinged'
        ? n * Math.max(1, Math.ceil(sectionWidth / r.maxHinged))
        : Math.max(2, Math.ceil(width / r.maxSliding));
    const sections = d.sections.map((s) => {
        const bottom = s.drawers * r.drawerSpace;
        const top = innerHeight - (s.rod ? r.rodSpace : 0);
        // A shelf closes the drawer block and the hanging space, so shelves split what is left between them.
        const capped = (s.drawers > 0 ? 1 : 0) + (s.rod ? 1 : 0);
        const gaps = Math.max(1, s.shelves + 1 - capped);
        const step = (top - bottom) / gaps;
        const first = s.drawers > 0 ? 0 : 1;
        return {
            width: sectionWidth,
            rodAt: s.rod ? innerHeight - 60 : null,
            shelvesAt: Array.from({ length: s.shelves }, (_, i) => bottom + step * (i + first)),
            drawersAt: Array.from({ length: s.drawers }, (_, i) => i * r.drawerSpace),
            fits: s.shelves > 0 ? step >= r.minShelfGap || (top >= bottom && s.shelves <= 1) : top >= bottom,
        };
    });
    return {
        width, height, innerHeight, sectionWidth, doorCount, sections,
        innerDepth: d.depth - (d.doors === 'sliding' ? r.slidingDepth : 0),
        doorWidth: width / doorCount,
        shelfBoard: d.thickShelves ? r.thickBoard : r.board,
    };
}
export const cm = (mm) => String(Math.round(mm) / 10);
export function findIssues(d, r) {
    const g = geometry(d, r);
    const n = d.sections.length;
    const issues = [];
    const span = d.thickShelves ? r.maxThickSpan : r.maxSpan;
    if (g.sectionWidth < r.minSection) {
        const count = Math.max(1, Math.floor((g.width - r.board) / (r.minSection + r.board)));
        issues.push({
            code: 'narrow', level: 'block', message: `כל תא יוצא ברוחב ${cm(g.sectionWidth)} ס״מ, צר מדי לשימוש.`,
            fixes: [{ label: `חלוקה ל־${count} תאים`, action: { type: 'sectionCount', count } }],
        });
    }
    g.sections.forEach((s, i) => {
        if (!s.fits)
            issues.push({ code: `full-${i}`, level: 'block', message: `התכולה של תא ${i + 1} לא נכנסת לגובה הארון. צריך להוריד מדף, מגירה או תלייה.`, fixes: [] });
    });
    if (g.sectionWidth > span && d.sections.some((s) => s.shelves > 0)) {
        const count = Math.ceil((g.width - r.board) / (span + r.board));
        const width = (g.width - r.board * (count + 1)) / count;
        issues.push({
            code: 'span', level: 'warn', message: `מדף באורך ${cm(g.sectionWidth)} ס״מ עלול לשקוע עם הזמן.`,
            fixes: [
                ...(count <= 10 ? [{ label: `${count} תאים של ${cm(width)} ס״מ`, action: { type: 'sectionCount', count } }] : []),
                ...(!d.thickShelves && g.sectionWidth <= r.maxThickSpan
                    ? [{ label: 'מדפים מחוזקים', action: { type: 'set', patch: { thickShelves: true } } }] : []),
            ],
        });
    }
    if (d.sections.some((s) => s.rod) && g.innerDepth < r.hangDepth) {
        const depth = r.hangDepth + (d.depth - g.innerDepth);
        issues.push({
            code: 'hang', level: 'warn',
            message: `העומק הפנימי הוא ${cm(g.innerDepth)} ס״מ, ובגדים על קולב צריכים ${cm(r.hangDepth)}.`,
            fixes: depth <= LIMITS.depth[1] ? [{ label: `עומק ${cm(depth)} ס״מ`, action: { type: 'set', patch: { depth } } }] : [],
        });
    }
    if (d.doors === 'sliding' && d.width < r.minSlidingWidth) {
        issues.push({
            code: 'sliding', level: 'warn', message: `בארון צר מ־${cm(r.minSlidingWidth)} ס״מ, דלתות הזזה משאירות פתח קטן.`,
            fixes: [{ label: 'דלתות פתיחה', action: { type: 'set', patch: { doors: 'hinged' } } }],
        });
    }
    if (d.height > r.tall) {
        issues.push({ code: 'tall', level: 'warn', message: `מעל ${cm(r.tall)} ס״מ הארון נבנה בשני חלקים, עם ארון עליון.`, fixes: [] });
    }
    return issues;
}
export function missingFields(d) {
    return [
        !d.address.trim() && 'כתובת',
        d.floor === null && 'קומה',
        !d.targetDate.trim() && 'מועד רצוי',
        d.budget === null && !d.budgetUnknown && 'תקציב',
    ].filter((x) => Boolean(x));
}
