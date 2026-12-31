import { expect, test, type Page } from '@playwright/test';

const SHOTS = process.env.SHOTS;
async function plan(page: Page) {
  await page.goto('/#start');
  await page.fill('#name', 'בגדים ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await page.click('#noa-skip');
  await expect(page.locator('#width')).toHaveValue('240');
}

test('sample clothes hide, show and are remembered', async ({ page }) => {
  await plan(page);
  const button = page.locator('#clothes'), gl = page.locator('canvas.gl');
  await expect(button).toHaveText('הסתרת בגדים');
  await expect(gl).not.toHaveAttribute('data-clothes', '0');
  await expect(gl).toHaveAttribute('aria-label', /בגדים לדוגמה/);

  await button.click();
  await expect(button).toHaveText('הצגת בגדים');
  await expect(gl).toHaveAttribute('data-clothes', '0');
  await expect(gl).not.toHaveAttribute('aria-label', /בגדים לדוגמה/);

  // A design change redraws the wardrobe: hidden stays hidden.
  await page.click('[data-step="width:1"]');
  await expect(gl).toHaveAttribute('aria-label', /ברוחב 241/);
  await expect(gl).toHaveAttribute('data-clothes', '0');

  await page.reload();
  await expect(button).toHaveText('הצגת בגדים');
  await expect(gl).toHaveAttribute('data-clothes', '0');

  await button.click();
  await expect(gl).not.toHaveAttribute('data-clothes', '0');
  await page.click('#next');
  await expect(page.locator('.split .stage canvas.gl')).toHaveAttribute('data-clothes', '0');
  await expect(page.locator('#clothes')).toHaveCount(0);
});

test('sample clothes follow the cell width', async ({ page }) => {
  test.skip(!SHOTS, 'set SHOTS to a folder to save the pictures');
  await plan(page);
  for (const width of [150, 240, 400]) {
    await page.fill('#width', String(width)); await page.press('#width', 'Enter');
    await expect(page.locator('canvas.gl')).toHaveAttribute('aria-label', new RegExp(`ברוחב ${width}`));
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${SHOTS}/clothes-${width}.png` });
  }
});
