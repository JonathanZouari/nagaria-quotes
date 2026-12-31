import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1024, height: 780 } });
const gl = (page: Page) => page.locator('canvas.gl');
async function plan(page: Page) {
  await page.addInitScript(() => { if (localStorage.getItem('nagaria-clothes') === null) localStorage.setItem('nagaria-clothes', '0'); });
  await page.goto('/#start'); await page.fill('#name', 'חתול ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await expect(page.locator('#width')).toHaveValue('240'); await page.waitForTimeout(1500);
}
/** The middle of the ginger pixels on the screen: what a customer would click. */
async function find(page: Page) {
  const box = (await gl(page).boundingBox())!, png = await page.screenshot({ clip: box });
  const at = await page.evaluate(async (src) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d')!; x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0, X = 0, Y = 0;
    for (let k = 0; k < d.length; k += 4) if (d[k] > 150 && d[k] - d[k + 2] > 110) { n++; X += (k / 4) % c.width; Y += Math.floor(k / 4 / c.width); }
    return { n, x: X / n / c.width, y: Y / n / c.height };
  }, png.toString('base64'));
  return { n: at.n, x: box.x + at.x * box.width, y: box.y + at.y * box.height };
}

test('a cat sleeps on a free shelf and wakes on a click', async ({ page }) => {
  await plan(page);
  const price = await page.textContent('#pricebar strong'), sent: string[] = [], on = await page.locator('.cell.on').getAttribute('id');
  page.on('request', (r) => { if (r.url().includes('/api/')) sent.push(r.url()); });
  await expect(gl(page)).toHaveAttribute('data-cat', /^\d:\d$/); await expect(gl(page)).toHaveAttribute('aria-label', /ישן חתול/);
  const cat = await find(page); expect(cat.n).toBeGreaterThan(100);
  await page.mouse.click(cat.x, cat.y);
  await expect(gl(page)).toHaveAttribute('data-awake', '1'); await expect(page.locator('#live')).toHaveText(/החתול/);
  await expect(gl(page)).toHaveAttribute('data-awake', '0', { timeout: 15_000 });
  await expect(page.locator('.cell.on')).toHaveAttribute('id', on!); // the click was for the cat, not for the cell
  await gl(page).focus(); await page.keyboard.press('Enter'); await expect(gl(page)).toHaveAttribute('data-awake', '1'); await expect(gl(page)).toHaveAttribute('data-awake', '0', { timeout: 15_000 });
  expect(sent).toEqual([]); await expect(page.locator('#pricebar strong')).toHaveText(price!);
  await page.click('#doors'); await page.waitForTimeout(1500);
  await gl(page).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300); await expect(gl(page)).toHaveAttribute('data-awake', '0'); // behind closed doors
});

test('the cat changes shelves, makes way for clothes and stays in the planner', async ({ page }) => {
  await plan(page);
  const spot = () => gl(page).getAttribute('data-cat'), clothes = page.locator('#clothes');
  for (let i = 0; i < 4; i++) {
    const before = await spot(); await page.reload(); await expect(gl(page)).toHaveAttribute('data-cat', /^\d:\d$/);
    expect(await spot()).not.toBe(before);
  }
  const home = await spot(); await page.click('[data-step="width:1"]'); await expect(gl(page)).toHaveAttribute('aria-label', /ברוחב 241/);
  expect(await spot()).toBe(home); // it still fits, so it does not move
  await clothes.click(); await expect(gl(page)).toHaveAttribute('data-cat', '0:0'); // the only shelf the clothes leave empty
  await clothes.click(); await expect(gl(page)).not.toHaveAttribute('data-cat', '0:0');
  await page.click('#next'); await expect(page.locator('.split .stage canvas.gl')).toHaveAttribute('data-cat', '');
  await expect(gl(page)).not.toHaveAttribute('aria-label', /חתול/);
});
