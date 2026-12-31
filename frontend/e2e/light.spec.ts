import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1024, height: 780 } }); // small, because these tests draw in software; tall enough for the voice panel under the wardrobe
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
/* Counts the moments in which the wardrobe was really drawn, and apart from it the carpenter, who has a canvas of his own. */
const count = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { drawn: number; man: number }, draw = WebGL2RenderingContext.prototype.drawElements; let at = -1, his = -1; w.drawn = w.man = 0;
  WebGL2RenderingContext.prototype.drawElements = function (...a) { const now = document.timeline.currentTime as number; if ((this.canvas as HTMLElement).className === 'man3d') { if (now !== his) { his = now; w.man++; } } else if (now !== at) { at = now; w.drawn++; } return draw.apply(this, a); };
});
const drawn = (page: Page) => page.evaluate(() => (window as unknown as { drawn: number }).drawn);
/** Waits until nothing moves, and tells how many times the picture was drawn on the way. */
async function settle(page: Page, act: () => Promise<unknown> = async () => {}) {
  const from = await drawn(page); await act();
  for (let last = -1, now = await drawn(page); last !== now;) { last = now; await page.waitForTimeout(400); now = await drawn(page); }
  return await drawn(page) - from;
}
/** The line under the wardrobe: its middle on the screen, and its length. The wardrobe stands above it, beside the carpenter. */
const front = (page: Page) => page.evaluate(() => { const s = document.getElementById('stage')!.getBoundingClientRect(), [x1, y1, x2, y2] = document.querySelector('.dims path')!.getAttribute('d')!.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number); return { x: s.x + (x1 + x2) / 2, y: s.y + (y1 + y2) / 2, size: Math.hypot(x2 - x1, y2 - y1) }; });
/** Average colour of the middle of the wardrobe, 0 to 255 each. */
async function look(page: Page) {
  const { x, y, size } = await front(page);
  const png = await page.screenshot({ clip: { x: x - size * 0.3, y: y - size * 0.8, width: size * 0.6, height: size * 0.55 } });
  return page.evaluate(async (src) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d')!; x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data, sum = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) for (let j = 0; j < 3; j++) sum[j] += d[k + j];
    const [r, g, b] = sum.map((v) => v / (d.length / 4)); return { light: (r + g + b) / 3, warmth: (r - b) / (r + g + b) };
  }, png.toString('base64'));
}
async function plan(page: Page) {
  await count(page); await page.goto('/#start'); await page.fill('#name', 'תאורה ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await expect(page.locator('#width')).toHaveValue('240'); await settle(page);
}

test('the light switch and the room slider', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await plan(page);
  const price = await page.textContent('#pricebar strong'), sent: string[] = [], light = page.locator('#light'), stage = page.locator('#stage'), dark = page.locator('#dark');
  page.on('request', (r) => { if (r.url().includes('/api/')) sent.push(r.url()); });
  await expect(light).toHaveAttribute('aria-pressed', 'false'); await expect(page.locator('#room')).toBeHidden();
  const day = await look(page);
  await light.focus(); await page.keyboard.press('Enter');
  await expect(light).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#lightnote')).toHaveText('להמחשה, לא כלול במחיר'); await expect(page.locator('#live')).toHaveText('להמחשה, לא כלול במחיר');
  await expect(stage).toHaveAttribute('data-room', 'evening'); await expect(dark).toHaveAttribute('aria-valuetext', 'ערב');
  await settle(page); expect((await look(page)).warmth).toBeGreaterThan(day.warmth * 1.15);
  await dark.focus(); await page.keyboard.press('ArrowUp'); await expect(stage).toHaveAttribute('data-room', 'night'); await expect(page.locator('#roomname')).toHaveText('לילה'); await expect(dark).toBeFocused();
  await page.keyboard.press('Home'); await expect(stage).toHaveAttribute('data-room', 'dusk'); await page.keyboard.press('Tab');
  expect(sent).toEqual([]); await expect(page.locator('#pricebar strong')).toHaveText(price!); await expect(page.locator('#undo')).toBeDisabled();
  for (const width of [1920, 1024, 360]) { await page.setViewportSize({ width, height: 800 }); expect(await overflow(page), `at ${width}`).toBeLessThanOrEqual(0); }
  await page.setViewportSize({ width: 1024, height: 780 });
  await light.click(); await expect(stage).not.toHaveAttribute('data-room', /./); await settle(page);
  expect(Math.abs((await look(page)).light - day.light)).toBeLessThan(2);
  await light.click(); await page.reload(); await expect(light).toHaveAttribute('aria-pressed', 'false');
});

test('the light follows the doors and every change', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nagaria-clothes', '0')); // the wood is measured, and clothes would hide it
  await plan(page); await page.click('#light'); await page.focus('#dark'); await page.keyboard.press('End'); await settle(page);
  const open = await look(page);
  expect(await settle(page, () => page.click('#doors'))).toBeGreaterThan(5);
  const shut = await look(page); expect(open.light).toBeGreaterThan(shut.light * 1.8);
  await page.click('#light'); await settle(page); await page.click('#light'); await settle(page);
  expect((await look(page)).light).toBeCloseTo(shut.light, 0);
  expect(await settle(page, () => page.click('#doors'))).toBeGreaterThan(5); // in steps, not at once
  expect((await look(page)).light).toBeCloseTo(open.light, 0);
  const at = await front(page); // a click still picks a cell, past the open doors
  await page.mouse.click(at.x, at.y - at.size / 2); await expect(page.locator('#cell1')).toHaveClass(/on/);
  await settle(page); // the click itself redraws once
  const before = await drawn(page); await page.waitForTimeout(1000); expect(await drawn(page), 'drawn while nothing moves').toBe(before);
  await page.click('[data-step="shelves1:1"]'); await expect(page.locator('#shelves1')).toHaveValue('6'); await settle(page);
  const more = await look(page); expect(more.light).not.toBe(open.light); expect(more.light).toBeGreaterThan(shut.light * 1.8); await expect(page.locator('#light')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-set="doors:sliding"]'); await expect(page.locator('#doors')).toHaveText('הצגת הפנים'); await settle(page);
  const slid = await look(page); await page.click('#doors'); await settle(page);
  expect((await look(page)).light).toBeGreaterThan(slid.light * 1.8);
});

for (const how of ['the computer', 'the menu']) test(`without motion, set in ${how}, everything changes at once`, async ({ page }) => {
  if (how === 'the computer') await page.emulateMedia({ reducedMotion: 'reduce' });
  await plan(page); if (how === 'the computer') { await page.waitForTimeout(800); expect(await page.evaluate(() => (window as unknown as { man: number }).man), 'the carpenter, who only stands').toBeLessThan(12); }
  if (how === 'the menu') { await page.click('#access-open'); await page.click('#access-still'); await page.keyboard.press('Escape'); await settle(page); } // stopping the motion draws once itself
  for (const id of ['#light', '#doors', '#doors', '#light']) expect(await settle(page, () => page.click(id)), id).toBeLessThanOrEqual(2);
});
