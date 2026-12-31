import { expect, test, type Page } from '@playwright/test';

const loaded = (page: Page, q: string) => expect.poll(() => page.locator(q).evaluateAll((all) => all.filter((i) => !((i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth === 960)).length)).toBe(0);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('the home page shows pictures that lead to the catalog', async ({ page }) => {
  await page.goto('/');
  const pics = page.locator('.ideas img');
  await expect(pics).toHaveCount(4);
  for (const pic of await pics.all()) { await pic.scrollIntoViewIfNeeded(); await expect(pic).toHaveAttribute('alt', /ארון/); }
  await loaded(page, '.ideas img');
  await expect(page.locator('.ideas')).toContainText('הדמיות ממוחשבות'); // never passed off as photographs of finished work
  for (const width of [1920, 1024, 360]) { await page.setViewportSize({ width, height: 800 }); expect(await overflow(page), `home at ${width}`).toBeLessThanOrEqual(0); }
  await page.locator('.ideas .btn').click(); await expect(page.locator('#app h1')).toHaveText('קטלוג דגמים');
});

test('every catalog model has pictures: open, closed and at night', async ({ page }) => {
  await page.goto('/catalog');
  const cards = page.locator('.model'); await expect(cards).toHaveCount(5);
  await expect(page.locator('.model img')).toHaveCount(5); // a model without pictures falls back to a drawing: run `npm run pictures`
  for (const look of ['סגור', 'בלילה', 'פתוח']) {
    for (const card of await cards.all()) {
      const pic = card.locator('img'), before = await pic.getAttribute('src');
      await card.getByRole('button', { name: look }).click();
      await expect(card.getByRole('button', { name: look })).toHaveAttribute('aria-pressed', 'true'); await expect(card.locator('[aria-pressed=true]')).toHaveCount(1);
      expect(await pic.getAttribute('src')).not.toBe(before);
    }
    await loaded(page, '.model img');
  }
  await expect(page.locator('.cat')).toContainText('אינם כלולים במחיר');
  await page.click('#access-open'); await page.click('[data-size="2"]'); await page.keyboard.press('Escape');
  for (const width of [1920, 1024, 360]) { await page.setViewportSize({ width, height: 800 }); expect(await overflow(page), `catalog at ${width}`).toBeLessThanOrEqual(0); }
});
