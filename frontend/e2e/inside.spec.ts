import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1024, height: 780 } });
const picture = async (page: Page) => { await page.waitForTimeout(700); return (await page.locator('canvas.gl').screenshot()).toString('base64'); };
/** How far apart two pictures are, 0 to 255 on average. Turning there and back may leave a rounding error at an edge. */
const apart = (page: Page, a: string, b: string) => page.evaluate(async (both) => {
  const [p, q] = await Promise.all(both.map(async (src) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d')!; x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data;
  }));
  let sum = 0; for (let k = 0; k < p.length; k++) sum += Math.abs(p[k] - q[k]); return sum / p.length;
}, [a, b]);
const SAME = 0.1, MOVED = 3;

test('standing in front of the wardrobe and looking around', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#start'); await page.fill('#name', 'פנים ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await expect(page.locator('#width')).toHaveValue('240');
  const button = page.locator('#inside'), gl = page.locator('canvas.gl'), lines = page.locator('.dims g'), sent: string[] = [];
  await expect(button).toHaveText('תצוגת פנים'); await expect(lines.first()).toBeAttached(); await page.click('#doors');
  await expect(page.locator('#doors')).toHaveText('הצגת הפנים'); const outside = await picture(page);
  page.on('request', (r) => { if (r.url().includes('/api/')) sent.push(r.url()); });

  await button.focus(); await page.keyboard.press('Enter'); await expect(button).toHaveText('יציאה מתצוגת פנים'); await expect(page.locator('#live')).toContainText('מטר מהארון');
  await page.evaluate(() => document.getElementById('toast')!.remove()); // it lies over the picture and leaves by itself after a while
  await expect(page.locator('#doors')).toHaveText('עם דלתות'); // the doors open, or there is nothing to see
  await expect(lines).toHaveCount(0); await expect(page.locator('[data-turn]').first()).toBeHidden(); await expect(gl).toBeFocused(); await expect(gl).toHaveAttribute('aria-label', /מזיזים את המבט/);
  const seen = [outside, await picture(page)];
  for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) { for (let i = 0; i < 3; i++) await page.keyboard.press(key); seen.push(await picture(page)); }
  for (const back of [3, 5]) expect(await apart(page, seen[back], seen[1])).toBeLessThan(SAME); // up and back down, left and back right
  for (const [a, b] of [[0, 1], [1, 2], [1, 4], [2, 4]]) expect(await apart(page, seen[a], seen[b])).toBeGreaterThan(MOVED);
  const pad = page.locator('#look button'); await expect(pad).toHaveCount(4); // the same four ways, with the arrows on the screen
  await pad.first().focus(); const still = await picture(page);
  for (const [there, back] of [['למעלה', 'למטה'], ['ימינה', 'שמאלה']]) {
    await page.getByRole('button', { name: `להסתכל ${there}` }).click(); const moved = await picture(page); expect(await apart(page, moved, still)).toBeGreaterThan(MOVED);
    await page.getByRole('button', { name: `להסתכל ${back}` }).click(); expect(await apart(page, await picture(page), still)).toBeLessThan(1); // only the frame around the pressed button differs
  }
  const box = (await gl.boundingBox())!, x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 120, { steps: 4 }); await page.mouse.up(); // dragging the wardrobe down looks up
  expect(await apart(page, await picture(page), still)).toBeGreaterThan(MOVED); expect(sent).toEqual([]);

  await page.click('[data-step="shelves1:1"]'); await expect(page.locator('#shelves1')).toHaveValue('6'); await expect(button).toHaveText('יציאה מתצוגת פנים'); // planning goes on from here
  await gl.focus(); await page.keyboard.press('Escape'); await expect(button).toHaveText('תצוגת פנים'); await expect(button).toBeFocused(); await expect(page.locator('#look')).toBeHidden(); await expect(lines.first()).toBeAttached();
  for (const width of [1920, 1024, 360]) { await page.setViewportSize({ width, height: 800 }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `at ${width}`).toBeLessThanOrEqual(0); }
  expect(errors).toEqual([]);
});
