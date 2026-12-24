import { expect, test, type Page } from '@playwright/test';
import { clothesOf } from '../src/clothes.js';

/* ---------- where everything goes: no browser needed ---------- */
type Cell = { rod?: boolean; shelves?: number[]; drawers?: number };
/** The shape the server sends, for cells of an exact inner width. */
function wardrobe(cells: Cell[], { cell = 763, depth = 600, sliding = 0, inner = 2344, shelfBoard = 18 } = {}) {
  return { width: cells.length * (cell + 18) + 18, height: inner + 36, depth, innerHeight: inner, sectionWidth: cell, board: 18, shelfBoard, drawerSpace: 200, slidingDepth: sliding, doorCount: 2, doorWidth: 400,
    sections: cells.map((c) => ({ rodAt: c.rod ? inner - 60 : null, shelvesAt: c.shelves ?? [], drawersAt: Array.from({ length: c.drawers ?? 0 }, (_, i) => i * 200), fits: true })) };
}
type Item = ReturnType<typeof clothesOf>[number];
const hanging = (l: Item[]) => l.filter((p) => p.k !== 'towel'), towels = (l: Item[]) => l.filter((p) => p.k === 'towel'), mm = (v: number) => Math.round(v * 1000);

test('a wider cell holds more clothes at the same spacing', () => {
  for (const [cell, n] of [[400, 5], [763, 9], [900, 11]]) {
    const l = hanging(clothesOf(wardrobe([{ rod: true }], { cell })));
    expect(l).toHaveLength(n);
    for (let i = 1; i < n; i++) expect(mm(l[i - 1].x - l[i].x)).toBe(55);
    for (const p of l) expect(Math.abs(mm(p.x)) + 20).toBeLessThanOrEqual(cell / 2);
  }
});

test('one coat, and only what has the height for it', () => {
  const kinds = (cells: Cell[]) => hanging(clothesOf(wardrobe(cells))).map((p) => p.k);
  expect(kinds([{ rod: true }, { rod: true }]).filter((k) => k === 'coat')).toHaveLength(1);
  // The rod is at 2284. A shelf under it leaves 919, then 749.
  const low = kinds([{ rod: true, shelves: [2284 - 919 - 18] }, { rod: true }]);
  expect(low.slice(0, 9)).not.toContain('coat'); expect(low.slice(9)).toContain('coat');
  expect(kinds([{ rod: true, shelves: [2284 - 749 - 18] }])).toEqual([]);
  expect(kinds([{ rod: true, shelves: [2284 - 750 - 18] }])).toHaveLength(9);
});

test('clothes stick out of a shallow wardrobe, and never through its back', () => {
  for (const [depth, sliding, out] of [[600, 0, 0], [400, 0, 180], [600, 100, 80], [300, 100, 380]]) {
    const l = clothesOf(wardrobe([{ rod: true, shelves: [300] }], { depth, sliding })), p = hanging(l)[0];
    expect(Math.max(0, mm(p.z) + 275 - (depth / 2 - sliding - 20))).toBe(out);
    expect(mm(p.z) - 275).toBeGreaterThanOrEqual(-depth / 2);
    for (const t of towels(l)) expect(mm(t.z) - 125).toBeGreaterThanOrEqual(-depth / 2);
  }
});

test('towels fit under what is above them, and some shelves stay empty', () => {
  const G = wardrobe([{ rod: true, shelves: [400], drawers: 2 }, { shelves: [390, 780, 1170, 1560, 1950] }, { rod: true, shelves: [1344] }, { shelves: [100, 250, 400] }]);
  const l = clothesOf(G), y0 = G.board - G.height / 2;
  for (const t of towels(l)) {
    const s = G.sections[t.cell], bottom = mm(t.y) - y0, over = s.shelvesAt.filter((y) => y >= bottom);
    expect(bottom + 70).toBeLessThanOrEqual(Math.min(G.innerHeight, ...over));
    const long = Math.max(0, ...hanging(l).filter((p) => p.cell === t.cell).map((p) => (p.k === 'coat' ? 920 : 750)));
    if (long) expect(bottom + 70).toBeLessThanOrEqual(s.rodAt! - long);
  }
  const used = new Set(towels(l).filter((t) => t.cell === 1).map((t) => G.sections[1].shelvesAt.filter((y) => y < mm(t.y) - y0).length));
  expect(used.size).toBe(4); // of six places
});

test('changing the height moves nothing sideways', () => {
  const xs = (inner: number) => clothesOf(wardrobe([{ rod: true }, { shelves: [600, 1200] }], { inner })).map((p) => [p.k, p.cell, p.i, p.x, p.z]);
  expect(xs(2354)).toEqual(xs(2344));
});

/* ---------- the button ---------- */
const button = (page: Page) => page.locator('#clothes'), note = (page: Page) => page.locator('#clothes-note');
const SHOTS = process.env.SHOTS;
async function shot(page: Page, name: string) { if (SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${SHOTS}/clothes-${name}.png` }); } }
/** Readable: on its own background, inside the stage and clear of the buttons. */
async function readable(page: Page) {
  const n = (await note(page).boundingBox())!, t = (await page.locator('.tools').boundingBox())!, s = (await page.locator('.stage').boundingBox())!;
  expect(n.y).toBeGreaterThanOrEqual(t.y + t.height); expect(n.y + n.height).toBeLessThanOrEqual(s.y + s.height); expect(n.x).toBeGreaterThanOrEqual(s.x);
  expect(await note(page).evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
}
async function start(page: Page, name = 'בדיקת בגדים') {
  await page.goto('/#start');
  await page.fill('#name', name); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await expect(page.locator('#width')).toHaveValue('240');
}

test('show and hide while planning', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/'); await expect(page.locator('#say .on h1')).toBeVisible(); await expect(button(page)).toHaveCount(0);
  await start(page);
  const stage = page.locator('canvas.gl'), price = await page.textContent('#pricebar strong');
  await expect(button(page)).toHaveText('הצגת בגדים'); await expect(note(page)).toBeHidden(); await expect(stage).toHaveAttribute('aria-label', /החצים/);
  await page.waitForTimeout(500); const empty = await stage.screenshot();

  const sent: string[] = []; page.on('request', (r) => { if (r.url().includes('/api/')) sent.push(r.url()); });
  await button(page).focus(); await page.keyboard.press('Enter');
  await expect(button(page)).toHaveText('הסתרת בגדים');
  await expect(note(page)).toHaveText('להמחשה: חולצה 75 ס״מ, מגבת מקופלת 33 ס״מ, מעיל ארוך 92 ס״מ');
  await expect(stage).toHaveAttribute('aria-label', /להמחשה.*החצים/); await expect(page.locator('#live')).toContainText('הבגדים מוצגים');
  await page.waitForTimeout(500); expect((await stage.screenshot()).equals(empty)).toBe(false); await shot(page, 'plan');
  await readable(page); expect(sent).toEqual([]); await expect(page.locator('#undo')).toBeDisabled(); expect(await page.textContent('#pricebar strong')).toBe(price);
  const box = (await button(page).boundingBox())!; expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);

  // Closing the doors hides the clothes but keeps the choice; the button opens them again.
  await page.click('#doors'); await expect(button(page)).toHaveText('הצגת בגדים'); await expect(note(page)).toBeHidden();
  await page.click('#doors'); await expect(button(page)).toHaveText('הסתרת בגדים');
  await page.click('[data-tone="walnut"]'); await expect(button(page)).toHaveText('הצגת בגדים');
  await button(page).click(); await expect(button(page)).toHaveText('הסתרת בגדים'); await expect(page.locator('#doors')).toHaveText('עם דלתות');

  await page.reload(); await expect(button(page)).toHaveText('הסתרת בגדים');
  await page.fill('#depth', '40'); await page.press('#depth', 'Enter'); await expect(page.locator('#panel')).toContainText('בגדים על קולב צריכים'); await shot(page, 'shallow');
  for (const id of ['#rod0', '#rod2']) await page.uncheck(id);
  await expect(note(page)).toHaveText('להמחשה: מגבת מקופלת 33 ס״מ');
  await button(page).click(); await expect(button(page)).toHaveText('הצגת בגדים'); await expect(page.locator('#doors')).toHaveText('עם דלתות');
  await page.reload(); await expect(button(page)).toHaveText('הצגת בגדים');
  expect(errors).toEqual([]);
});

test('every other screen with a wardrobe', async ({ page, browser }) => {
  const name = 'בגדים ' + Date.now();
  await start(page, name); const link = page.url();
  await page.click('#next'); await expect(button(page)).toHaveText('הצגת בגדים');
  await button(page).click(); await expect(note(page)).toBeVisible(); await shot(page, 'summary');
  await button(page).click(); await expect(note(page)).toBeHidden(); await shot(page, 'summary-closed');
  await button(page).click();
  await page.fill('#address', 'הרצל 12, רמת גן'); await page.fill('#floor', '2'); await page.fill('#targetDate', 'מרץ');
  await page.click('.go'); await expect(page.locator('h1')).toContainText('קיבלנו');
  await expect(button(page)).toHaveText('הסתרת בגדים'); // the choice came along

  const office = await (await browser.newContext()).newPage();
  await office.goto('/admin'); await office.fill('#password', process.env.OWNER_PASSWORD!); await office.press('#password', 'Enter');
  await office.getByRole('link', { name }).click(); await office.waitForURL(/\/admin\/p\//);
  await expect(office.locator('.task h1')).toContainText(name);
  await expect(button(office)).toHaveText('הצגת בגדים'); await button(office).click(); await expect(note(office)).toBeVisible(); await readable(office); await shot(office, 'owner');
  await office.click('#send'); await expect(office.locator('.task')).toContainText('נשלח'); await expect(button(office)).toHaveText('הסתרת בגדים');

  await page.goto(link); await expect(page.locator('#yes')).toBeVisible(); await expect(note(page)).toBeVisible(); await shot(page, 'quote');
});

test('phone, large text, high contrast and blocked storage', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error('blocked'); }; });
  await start(page); await button(page).click(); await expect(note(page)).toBeVisible();
  await page.click('#next'); await expect(note(page)).toBeVisible(); await page.click('#back');
  await page.evaluate(() => { document.documentElement.dataset.size = '2'; document.documentElement.setAttribute('data-contrast', ''); });
  await shot(page, 'contrast');
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await expect(button(page)).toBeInViewport(); await readable(page); await shot(page, 'phone');
});
