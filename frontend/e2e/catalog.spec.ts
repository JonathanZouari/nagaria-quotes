import { expect, test } from '@playwright/test';

test('the customer picks 2 or 3 models and sees what differs', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('link', { name: 'קטלוג דגמים' }).click();
  await expect(page.locator('#app h1')).toHaveText('קטלוג דגמים');
  await expect(page.locator('.model')).toHaveCount(5);

  await page.check('[data-pick="classic"]');
  await expect(page.locator('#compare')).toBeDisabled(); // one model is not a comparison
  await expect(page.getByRole('checkbox', { name: /להשוואה.*דלתות הזזה רחב/ })).toBeVisible();
  await page.check('[data-pick="sliding"]');
  await expect(page.locator('#picked')).toHaveText('נבחרו 2 מתוך 3');
  await page.click('#compare');
  await expect(page.locator('#cmp h2')).toBeFocused();
  const table = page.locator('table.compare');
  await expect(table.locator('thead th')).toHaveCount(2);
  expect(await page.locator('#cmp .scroll').evaluate((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).join(''))).toBe(''); // nothing stray beside the table
  const rowOf = (label: string) => table.locator('tbody tr').filter({ has: page.locator('th[scope=row]', { hasText: new RegExp(`^${label}( שונה)?$`) }) });
  await expect(rowOf('רוחב')).toHaveClass(/diff/); await expect(rowOf('רוחב')).toContainText('240 ס״מ'); await expect(rowOf('רוחב')).toContainText('300 ס״מ');
  await expect(rowOf('גובה')).toHaveClass(/same/);
  await expect(rowOf('סוג')).toContainText('דלתות הזזה');
  await expect(rowOf('סוג הלוח')).toHaveClass(/diff/);
  await page.check('[data-pick="kids"]'); await expect(rowOf('סוג').locator('td.odd')).toHaveText('דלתות הזזה'); // the two with hinged doors are not marked
  await page.uncheck('[data-pick="kids"]');
  await expect(table.locator('.tag.cheap')).toHaveCount(1);
  await expect(rowOf('טווח מחיר')).toContainText('₪');

  await page.check('#only');
  await expect(table.locator('tr.same')).toHaveCount(0);
  await page.check('[data-pick="kids"]');
  await expect(table.locator('thead th')).toHaveCount(3);
  await page.click('[data-pick="hall"]'); // a fourth is refused
  await expect(page.locator('[data-pick="hall"]')).not.toBeChecked(); await expect(page.locator('#toast')).toContainText('עד 3');

  await page.getByRole('button', { name: 'הסרת חדר ילדים מההשוואה' }).click();
  await expect(table.locator('thead th')).toHaveCount(2); await expect(page.locator('[data-pick="kids"]')).not.toBeChecked();
  for (const width of [1920, 1024, 360]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `catalog at ${width}`).toBeLessThanOrEqual(0);
    expect(await page.locator('#cmp .scroll').evaluate((e) => e.scrollWidth - e.clientWidth), `comparison at ${width}`).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});
