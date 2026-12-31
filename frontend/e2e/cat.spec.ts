import { expect, test } from '@playwright/test';

test('the cat wakes on a click and by keyboard, and hides with the clothes', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#start');
  await page.fill('#name', 'חתול ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await page.click('#noa-skip');
  await expect(page.locator('#width')).toHaveValue('240', { timeout: 20_000 }); // the first 3D drawing is slow in software
  const gl = page.locator('canvas.gl'), price = page.locator('#pricebar strong');
  await expect(gl).toHaveAttribute('data-cat', /shelf|roof/);
  const before = await price.textContent(), width = await page.locator('#width').inputValue();

  // Shut doors open for the cat on a shelf, or it would stretch unseen.
  await page.click('#doors');
  await page.locator('#pet').focus(); await page.keyboard.press('Enter');
  await expect(gl).toHaveAttribute('data-cat-state', 'awake');
  if (await gl.getAttribute('data-cat') === 'shelf') await expect(page.locator('#doors')).toHaveText('עם דלתות');
  await expect(gl).toHaveAttribute('data-cat-state', 'asleep');

  await page.waitForTimeout(1500); // the doors finish opening
  const [x, y] = (await gl.getAttribute('data-cat-at'))!.split(',').map(Number);
  await gl.click({ position: { x, y } });
  await expect(gl).toHaveAttribute('data-cat-state', 'awake');
  if (process.env.SHOTS) { await page.waitForTimeout(800); await page.screenshot({ path: `${process.env.SHOTS}/cat.png` }); }

  await page.click('#clothes');
  await expect(gl).toHaveAttribute('data-cat', '');
  await expect(page.locator('#pet')).toBeHidden();
  expect(await price.textContent()).toBe(before);
  expect(await page.locator('#width').inputValue()).toBe(width);
  await page.click('#clothes');
  await page.click('#next');
  await expect(page.locator('.split .stage canvas.gl')).toHaveAttribute('data-cat', '');
  expect(errors).toEqual([]);
});
