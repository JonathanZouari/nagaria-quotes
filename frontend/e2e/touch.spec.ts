import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 860 } });
const gl = (page: Page) => page.locator('canvas.gl');
const opened = (page: Page, parts: string) => expect(gl(page)).toHaveAttribute('data-open', parts);
const ALL = 'd0 d1 d2 d3 d4 d5';
/** Every sound the page really starts. */
const sounds = (page: Page) => page.evaluate(() => (window as unknown as { heard: number }).heard);
async function plan(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { heard: number }; w.heard = 0;
    for (const node of [OscillatorNode, AudioBufferSourceNode]) { const start = node.prototype.start; node.prototype.start = function (this: AudioScheduledSourceNode, ...a: number[]) { w.heard++; return start.apply(this, a as [number]); }; }
  });
  await page.emulateMedia({ reducedMotion: 'reduce' }); // parts are in place at once, so a click never meets a moving door
  await page.goto('/#start'); await page.fill('#name', 'מגע ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await expect(page.locator('#width')).toHaveValue('240'); await opened(page, ALL);
}
/** Moves the mouse over the wardrobe until the wanted part lights up, as a person would, and clicks it. */
async function press(page: Page, part: string) {
  const box = (await gl(page).boundingBox())!;
  for (let y = 0.88; y > 0.2; y -= 0.04) for (let x = 0.2; x < 0.8; x += 0.025) {
    const at = [box.x + box.width * x, box.y + box.height * y] as const;
    await page.mouse.move(...at);
    if (await gl(page).getAttribute('data-hot') === part) { await page.mouse.click(...at); return; }
  }
  throw new Error(`${part} was not found on the wardrobe`);
}

test('a click opens only that part and picks its cell; the wardrobe still turns and saves nothing', async ({ page }) => {
  await plan(page); const price = await page.textContent('#pricebar strong'), sent: string[] = [], errors: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/api/')) sent.push(r.url()); }); page.on('pageerror', (e) => errors.push(e.message));
  await expect(page.locator('#touch')).toBeVisible();
  await press(page, 'w0-0'); await opened(page, `${ALL} w0-0`); await expect(page.locator('#cell0')).toHaveClass(/on/); await expect(page.locator('#touch')).toBeHidden();
  await expect(page.locator('#live')).toHaveText('תא 1, מגירה 1 (התחתונה): נפתחה.');
  await press(page, 'w0-0'); await opened(page, ALL);
  await page.click('#doors'); await opened(page, ''); await expect(page.locator('#doors')).toHaveText('הצגת הפנים');
  await press(page, 'd3'); await opened(page, 'd3'); await expect(page.locator('#cell1')).toHaveClass(/on/); await expect(page.locator('#doors')).toHaveText('עם דלתות');
  const box = (await gl(page).boundingBox())!; // a drag turns the wardrobe and opens nothing
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 4 }); await page.mouse.up(); await opened(page, 'd3');
  expect(sent).toEqual([]); expect(errors).toEqual([]); await expect(page.locator('#pricebar strong')).toHaveText(price!); await expect(page.locator('#undo')).toBeDisabled();
  await page.reload(); await opened(page, ALL); await expect(page.locator('#touch')).toBeHidden(); // explained once
});

test('everything opens and closes from the keyboard, and stays as it was after a change', async ({ page }) => {
  await plan(page); await page.click('#doors'); await opened(page, '');
  const drawer = page.locator('[data-open="w0-1"]'); await expect(drawer).toHaveText('פתיחת מגירה 2');
  await drawer.focus(); await page.keyboard.press('Enter'); await opened(page, 'd0 d1 w0-1'); await expect(drawer).toBeFocused(); await expect(drawer).toHaveText('סגירת מגירה 2');
  await expect(page.locator('#live')).toHaveText('תא 1, מגירה 2: נפתחה. הדלתות שלפניה נפתחו קודם.'); await expect(page.locator('#cell0')).toHaveClass(/on/);
  await page.click('[data-step="shelves1:1"]'); await expect(page.locator('#shelves1')).toHaveValue('6'); await opened(page, 'd0 d1 w0-1');
  await page.locator('[data-open="d0"]').focus(); await page.keyboard.press('Space'); await opened(page, 'd1'); await expect(page.locator('#live')).toHaveText('תא 1, דלת ימנית: נסגרה. המגירות שמאחוריה נסגרו קודם.');
  await page.click('#doors'); await opened(page, '');
});

test('sliding doors slide one at a time', async ({ page }) => {
  await plan(page); await page.click('[data-set="doors:sliding"]'); await opened(page, ''); await expect(page.locator('#panel section').nth(1).locator('[data-open]')).toHaveCount(2);
  await press(page, 'd0'); await opened(page, 'd0'); await page.click('[data-open="d1"]'); await opened(page, 'd1');
  await page.click('#doors'); await opened(page, ''); await page.click('#doors'); await expect(page.locator('#doors')).toHaveText('עם דלתות'); await expect(page.locator('[data-open="d1"]')).toHaveText(/^פתיחת/);
  await page.click('[data-open="d1"]'); await opened(page, 'd1');
});

test('the sound is off until it is turned on, and then remembered', async ({ page }) => {
  await plan(page); const sound = page.locator('#sound'); await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.click('[data-open="d0"]'); await page.click('#doors'); expect(await sounds(page)).toBe(0);
  await sound.click(); await expect(sound).toHaveAttribute('aria-pressed', 'true'); const sample = await sounds(page); expect(sample).toBeGreaterThan(0);
  await page.click('[data-open="d0"]'); const once = await sounds(page); expect(once).toBeGreaterThan(sample);
  await page.click('#doors'); expect(await sounds(page) - once, 'one sound for the whole wardrobe').toBeLessThanOrEqual(once - sample);
  await page.reload(); await expect(sound).toHaveAttribute('aria-pressed', 'true'); await page.click('[data-open="d0"]'); expect(await sounds(page)).toBeGreaterThan(0);
  await sound.click(); const off = await sounds(page); await page.click('[data-open="d0"]'); expect(await sounds(page)).toBe(off);
});

test('only the planner can be opened', async ({ page }) => {
  await plan(page); await page.click('#next'); await expect(page.locator('.split .stage canvas.gl')).toHaveAttribute('data-open', ''); await expect(page.locator('[data-open]:not(canvas)')).toHaveCount(0);
  const box = (await gl(page).boundingBox())!; await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await opened(page, '');
});
