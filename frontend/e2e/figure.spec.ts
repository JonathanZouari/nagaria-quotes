import { expect, test } from '@playwright/test';

const SHOTS = process.env.SHOTS;

test('the woman shows what is out of reach, raises her hand, and is never sent', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => sent.push(r.url() + (r.postData() ?? '')));
  await page.goto('/#start');
  await page.fill('#name', 'דמות ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await page.click('#noa-skip');
  await expect(page.locator('#width')).toHaveValue('240');
  const gl = page.locator('canvas.gl'), shot = async (name: string) => { if (!SHOTS) return; await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOTS}/figure-${name}.png` }); };

  await expect(gl).toHaveAttribute('data-person', '1.7 down');
  await expect(page.locator('#reach')).toContainText('204');
  await expect(page.locator('.dims .high').first()).toBeVisible();
  await shot('down');

  // The buttons sit beside the picture, so no turn of the wardrobe can put it under them.
  const apart = () => page.evaluate(() => {
    const a = document.querySelector('.tools')!.getBoundingClientRect(), b = document.querySelector('#stage canvas.gl')!.getBoundingClientRect();
    return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
  });
  expect(await apart()).toBe(true);

  await page.click('#hand');
  await expect(gl).toHaveAttribute('data-person', '1.7 up');
  await shot('up');

  // A taller person reaches more, so fewer marks; an impossible height is pulled into range.
  const before = await page.locator('.dims .high').count();
  await page.fill('#tall', '900'); await page.press('#tall', 'Enter');
  await expect(page.locator('#tall')).toHaveValue('210');
  await expect.poll(() => page.locator('.dims .high').count()).toBeLessThan(before);

  // Closed doors hide the marks. Hiding her gives the doors back as they were.
  await page.click('#doors');
  await expect(page.locator('.dims .high')).toHaveCount(0);
  await page.click('#woman');
  await expect(gl).toHaveAttribute('data-person', '');
  await expect(page.locator('#person')).toBeHidden();
  if ((await page.locator('#doors').textContent()) === 'עם דלתות') await page.click('#doors'); // close them while she is away
  await expect(page.locator('#doors')).toHaveText('הצגת הפנים');
  await page.click('#woman');
  await expect(page.locator('#doors')).toHaveText('עם דלתות'); // she is shown with the wardrobe open
  await page.click('#woman');
  await expect(page.locator('#doors')).toHaveText('הצגת הפנים');
  await page.click('#woman');
  await page.setViewportSize({ width: 390, height: 800 });
  await shot('phone');
  expect(await apart()).toBe(true);
  await page.click('#next');
  await expect(page.locator('.split .stage canvas.gl')).not.toHaveAttribute('data-person', /./);
  expect(sent.filter((s) => /"(cm|person|tall)"|[?&](cm|tall)=/.test(s))).toEqual([]);
});
