import { expect, test, type Page } from '@playwright/test';

const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => { if (SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) errors.push(m.text()); });
  return errors;
}

test('from planning to an approved quote', async ({ page, browser }) => {
  const errors = watch(page), name = 'בדיקה ' + Date.now();
  await page.goto('/#start');
  await page.fill('#name', name); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await page.click('#noa-skip');
  await expect(page.locator('#width')).toHaveValue('240');
  const link = page.url(), price = page.locator('#pricebar strong');
  const first = await price.textContent();
  for (let i = 0; i < 4; i++) await page.click('[data-step="width:1"]');
  await expect(page.locator('#width')).toHaveValue('244');
  await page.fill('#width', '9999'); await page.press('#width', 'Enter');
  await expect(page.getByRole('alert')).toContainText('בין 60 ל־600');
  await page.fill('#width', '300'); await page.press('#width', 'Enter');
  await expect(price).not.toHaveText(first!);
  await page.getByRole('button', { name: 'דלתות הזזה' }).click();
  await page.getByRole('button', { name: 'עומק 70 ס״מ' }).click();
  await expect(page.locator('#depth')).toHaveValue('70');
  await page.click('#undo'); await expect(page.locator('#depth')).toHaveValue('60');
  await page.click('[data-tone="walnut"]'); await expect(page.locator('[data-tone="walnut"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#doors'); await shot(page, 'plan');
  await page.reload(); await expect(page.locator('#width')).toHaveValue('300');

  await page.fill('#count', '4'); await page.press('#count', 'Enter'); await expect(page.locator('#shelves3')).toBeVisible();
  await page.evaluate(() => { for (const s of ['count:-1', 'shelves3:1', 'height:-1']) document.querySelector<HTMLElement>(`[data-step="${s}"]`)!.click(); });
  await expect(page.locator('#height')).toHaveValue('239'); await expect(page.locator('#count')).toHaveValue('3');
  await page.fill('#width', '290'); await page.press('#width', 'Tab'); await page.locator('#height').pressSequentially('2', { delay: 20 }); await page.waitForTimeout(700);
  await expect(page.locator('#height')).not.toHaveValue('239'); await page.fill('#height', '240'); await page.press('#height', 'Enter');
  await page.click('#next');
  await page.fill('#address', 'הרצל 12, רמת גן'); await page.fill('#floor', '2'); await page.fill('#targetDate', 'מרץ');
  await page.click('#call'); await expect(page.locator('#call')).toBeDisabled(); await expect(page.locator('#address')).toHaveValue('הרצל 12, רמת גן');
  await shot(page, 'summary');
  await page.click('.go'); await expect(page.locator('h1')).toContainText('קיבלנו');

  const office = await (await browser.newContext()).newPage(), officeErrors = watch(office);
  await office.goto('/admin');
  await office.fill('#password', process.env.OWNER_PASSWORD!); await office.press('#password', 'Enter');
  await office.getByRole('link', { name }).click();
  await office.waitForURL(/\/admin\/p\//); await office.waitForLoadState('networkidle');
  await expect(office.locator('.task h1')).toContainText(name);
  const before = await office.textContent('#total');
  await office.fill('#margin', '50'); await office.press('#margin', 'Tab');
  await expect(office.locator('#total')).not.toHaveText(before!);
  await office.fill('#note', 'נשמח לבנות'); await shot(office, 'owner');
  await office.click('#send'); await expect(office.locator('.task')).toContainText('נשלח');
  const total = await office.textContent('#total');

  await page.goto(link);
  await expect(page.locator('.big')).toHaveText(total!); await expect(page.locator('.more')).toContainText('נשמח לבנות');
  await shot(page, 'quote');
  await page.click('#yes'); await expect(page.locator('h1')).toContainText('תודה');
  await office.goto('/admin/settings'); await expect(office.locator('#prices-rod')).toBeVisible(); await shot(office, 'settings');
  expect([...errors, ...officeErrors]).toEqual([]);
});

test('landing comes apart, and nothing overflows', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/');
  await expect(page.locator('#say .on h1')).toBeVisible();
  await shot(page, 'home');
  await page.evaluate(() => { const h = document.getElementById('hero')!; scrollTo(0, 0.57 * (h.offsetHeight - innerHeight + 64)); });
  await expect(page.locator('#say .on')).toContainText('26 חלקים'); await page.waitForTimeout(1200); await shot(page, 'apart');
  for (const width of [1920, 1024, 360]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.goto('/p/nope'); await expect(page.locator('h1')).toContainText('הקישור לא נמצא');
  expect(errors).toEqual([]);
});
