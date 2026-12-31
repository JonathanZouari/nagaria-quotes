import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1024, height: 780 } });
/** Presses the button, and tells what was downloaded and which words were drawn on it. */
async function save(page: Page) {
  await page.evaluate(() => { (window as unknown as { said: string[] }).said = []; });
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  const png = await readFile(await file.path());
  const look = await page.evaluate(async (src) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d')!; x.drawImage(i, 0, 0);
    const at = (u: number, v: number) => [...x.getImageData(u * i.width, v * i.height, 1, 1).data];
    return { width: i.width, height: i.height, corner: at(0.02, 0.4), middle: at(0.5, 0.45) };
  }, png.toString('base64'));
  return { png: png.toString('base64'), name: file.suggestedFilename(), ...look, said: await page.evaluate(() => (window as unknown as { said: string[] }).said) };
}

test('the picture downloads in high quality, with the sizes and the price', async ({ page }) => {
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { (window as unknown as { said?: string[] }).said?.push(t); return draw.call(this, t, ...a); };
  });
  await page.goto('/#start'); await page.fill('#name', 'תמונה ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await expect(page.locator('#width')).toHaveValue('240');
  await expect(page.locator('#save')).toHaveText('שמירת תמונה');
  const size = () => page.locator('canvas.gl').evaluate((c: HTMLCanvasElement) => [c.width, c.height]), before = await size();
  await page.click('[data-step="width:1"]'); // the picture waits for a change that is on its way
  const plan = await save(page), price = (await page.textContent('#pricebar strong'))!;
  expect(plan.name).toBe('ארון-241x240x60.png'); expect([plan.width, plan.height]).toEqual([3200, 2400]);
  expect(plan.said).toEqual(expect.arrayContaining(['241', '240', '60', price]));
  expect(plan.said.join(' ')).toContain('סופי אחרי מדידה');
  expect(plan.corner[3]).toBe(255); expect(plan.middle).not.toEqual(plan.corner); // a full background, and a wardrobe on it
  await expect(page.locator('#live')).toHaveText(/התמונה/);
  await expect.poll(size).toEqual(before); // the screen goes back to its own size

  await page.click('#inside'); await page.waitForTimeout(1500); // whoever stands in front of the wardrobe still gets all of it, from outside
  expect((await save(page)).png === plan.png).toBe(true); await expect(page.locator('#inside')).toHaveText('יציאה מתצוגת פנים');
  await page.click('#next'); await expect(page.locator('#address')).toBeVisible(); await page.fill('#address', 'הרצל 12');
  const summary = await save(page);
  expect([summary.width, summary.height]).toEqual([3200, 2400]); expect(summary.said).toEqual(expect.arrayContaining(['241', price]));
  expect(summary.said.join(' ')).not.toContain('הרצל'); await expect(page.locator('#address')).toHaveValue('הרצל 12');
});
