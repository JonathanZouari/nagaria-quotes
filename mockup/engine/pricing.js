import { FINISHES, MATERIALS, geometry } from './design.js';
/**
 * Starting prices in ILS before VAT. They are an invented estimate, not market data:
 * the carpenter must replace them in /admin/settings before a real quote goes out.
 */
export const PRICE_DEFS = [
    { key: 'board_melamine', label: 'לוח מלמין', unit: 'למ״ר', value: 110 },
    { key: 'board_mdf', label: 'לוח MDF', unit: 'למ״ר', value: 130 },
    { key: 'board_plywood', label: 'לוח סנדוויץ׳', unit: 'למ״ר', value: 210 },
    { key: 'processing', label: 'חיתוך וקנטים', unit: 'למ״ר לוח', value: 35 },
    { key: 'back', label: 'גב הארון', unit: 'למ״ר', value: 45 },
    { key: 'finish_formica', label: 'חזית פורמייקה', unit: 'למ״ר חזית', value: 120 },
    { key: 'finish_lacquer', label: 'חזית צבע בתנור', unit: 'למ״ר חזית', value: 380 },
    { key: 'door_hinged', label: 'צירים וידית לדלת פתיחה', unit: 'לדלת', value: 70 },
    { key: 'door_sliding', label: 'מנגנון דלת הזזה', unit: 'לדלת', value: 380 },
    { key: 'drawer', label: 'מגירה עם מסילות', unit: 'למגירה', value: 220 },
    { key: 'rod', label: 'מוט תלייה', unit: 'ליחידה', value: 60 },
    { key: 'soft', label: 'טריקה שקטה', unit: 'לדלת או מגירה', value: 55 },
    { key: 'labor', label: 'שעת עבודה', unit: 'לשעה', value: 180 },
    { key: 'delivery', label: 'הובלה', unit: 'להזמנה', value: 450 },
    { key: 'floor', label: 'סבלות בלי מעלית', unit: 'לקומה', value: 60 },
    { key: 'install', label: 'התקנה', unit: 'למטר רוחב', value: 350 },
    { key: 'wastePct', label: 'פחת לוחות', unit: '%', value: 15 },
    { key: 'marginPct', label: 'רווח', unit: '%', value: 30 },
    { key: 'vatPct', label: 'מע״מ', unit: '%', value: 18 },
    { key: 'rangePct', label: 'טווח ללקוח לכל צד', unit: '%', value: 15 },
    { key: 'perM2', label: 'בדיקת סבירות: מחיר מקובל כולל מע״מ', unit: 'למ״ר חזית', value: 2300 },
    { key: 'bigTotal', label: 'סכום שממנו זה פרויקט גדול', unit: '₪ כולל מע״מ', value: 40000 },
];
export const DEFAULT_PRICES = Object.fromEntries(PRICE_DEFS.map((p) => [p.key, p.value]));
const round2 = (n) => Math.round(n * 100) / 100;
export const lineTotal = (l) => Math.round(l.qty * (l.unitPrice ?? 0));
export function calcLines(d, r, p) {
    const g = geometry(d, r);
    const m2 = (a, b) => (a * b) / 1e6;
    const sum = (f) => d.sections.reduce((t, s) => t + f(s), 0);
    const drawers = sum((s) => s.drawers);
    const shelves = sum((s) => s.shelves);
    const rods = sum((s) => (s.rod ? 1 : 0));
    const front = m2(g.width, g.height);
    const boards = (d.sections.length + 1) * m2(g.height, d.depth) +
        (d.height > r.tall ? 4 : 2) * m2(g.width, d.depth) +
        shelves * m2(g.sectionWidth, g.innerDepth) * (d.thickShelves ? 2 : 1) +
        front;
    const boardArea = p.wastePct === null ? 0 : boards * (1 + p.wastePct / 100);
    // shortcut: hours are fixed estimates in code; move them to the price list once the carpenter measures real jobs.
    const hours = 6 + 2 * d.sections.length + 0.75 * (g.doorCount + drawers) + 0.25 * shelves;
    const lines = [
        { label: `לוחות ${MATERIALS[d.material]}, כולל פחת`, qty: boardArea, unitPrice: p.wastePct === null ? null : p[`board_${d.material}`] },
        { label: 'חיתוך וקנטים', qty: boardArea, unitPrice: p.processing },
        { label: 'גב הארון', qty: front, unitPrice: p.back },
        d.finish !== 'plain' && { label: `חזיתות ${FINISHES[d.finish]}`, qty: front, unitPrice: p[`finish_${d.finish}`] },
        { label: d.doors === 'hinged' ? 'צירים וידיות' : 'מנגנוני הזזה', qty: g.doorCount, unitPrice: p[`door_${d.doors}`] },
        drawers > 0 && { label: 'מגירות', qty: drawers, unitPrice: p.drawer },
        rods > 0 && { label: 'מוטות תלייה', qty: rods, unitPrice: p.rod },
        d.softClose && { label: 'טריקה שקטה', qty: g.doorCount + drawers, unitPrice: p.soft },
        { label: 'עבודה בנגרייה (שעות)', qty: hours, unitPrice: p.labor },
        { label: 'הובלה', qty: 1, unitPrice: p.delivery },
        !d.elevator && (d.floor ?? 0) > 0 && { label: 'סבלות לקומה', qty: d.floor ?? 0, unitPrice: p.floor },
        { label: 'התקנה (מטר)', qty: d.width / 1000, unitPrice: p.install },
    ];
    return lines.filter((l) => l !== false).map((l) => ({ ...l, qty: round2(l.qty) }));
}
export const missingPrices = (lines) => lines.filter((l) => l.unitPrice === null).map((l) => l.label);
export function totals(lines, marginPct, vatPct) {
    const cost = lines.reduce((t, l) => t + lineTotal(l), 0);
    const profit = Math.round((cost * marginPct) / 100);
    const vat = Math.round(((cost + profit) * vatPct) / 100);
    return { cost, profit, vat, total: cost + profit + vat };
}
/** What the customer may see before approval, or null when any price is missing. */
export function priceRange(d, r, p) {
    const lines = calcLines(d, r, p);
    if (missingPrices(lines).length || p.marginPct === null || p.vatPct === null || p.rangePct === null)
        return null;
    const { total } = totals(lines, p.marginPct, p.vatPct);
    const to50 = (n) => Math.round(n / 50) * 50;
    return { low: to50(total * (1 - p.rangePct / 100)), high: to50(total * (1 + p.rangePct / 100)) };
}
/** Percent gap from the usual price per square metre, or null when there is nothing to compare with. */
export function sanityGap(d, r, p, total) {
    if (!p.perM2)
        return null;
    const g = geometry(d, r);
    return Math.round((total / ((g.width * g.height) / 1e6) / p.perM2 - 1) * 100);
}
