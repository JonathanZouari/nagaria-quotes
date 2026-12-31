import { expect, test, type Page } from '@playwright/test';

const column = (page: Page, status: string) => page.locator(`.col[data-status="${status}"]`);
const card = (page: Page, name: string) => page.locator('.card', { hasText: name });

async function login(page: Page) {
  expect((await page.request.post('/api/login', { data: { password: process.env.OWNER_PASSWORD } })).ok()).toBeTruthy();
}

test('the board counts by status, filters by date and marks what is stuck', async ({ page }) => {
  const name = 'לוח ' + Date.now();
  await login(page);
  await page.request.post('/api/admin/projects', { data: { name, phone: '050-1234567' } });
  await page.goto('/admin');
  await page.getByRole('link', { name: 'לוח', exact: true }).click();
  await expect(page.locator('.col')).toHaveCount(6);
  await expect(column(page, 'draft').locator('.card', { hasText: name })).toBeVisible();
  for (const status of ['draft', 'waiting', 'sent', 'changes', 'approved', 'rejected'])
    await expect(column(page, status).locator('h2')).toContainText(`(${await column(page, status).locator('.card').count()})`);
  await expect(card(page, name)).not.toContainText('תקוע');

  await page.clock.setFixedTime(Date.now() + 10 * 864e5);
  await page.reload();
  await expect(card(page, name)).toContainText('10 ימים');
  await expect(card(page, name)).toContainText('תקוע');
  await page.getByRole('button', { name: '7 ימים' }).click();
  await expect(card(page, name)).toHaveCount(0);
  await expect(column(page, 'draft').locator('h2')).toContainText(`(${await column(page, 'draft').locator('.card').count()})`);
  await page.getByRole('button', { name: 'הכול' }).click();
  await expect(card(page, name)).toBeVisible();

  for (const width of [1920, 1024, 360]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `board at ${width}`).toBeLessThanOrEqual(0);
  }
});

test('dragging follows the rules', async ({ page }) => {
  const name = 'גרירה ' + Date.now();
  await login(page);
  const { token } = await (await page.request.post('/api/projects', { data: { name, phone: '050-1234567', consent: true } })).json();
  await page.request.post(`/api/p/${token}/action`, { data: { type: 'set', patch: { address: 'הרצל 1', floor: 2, targetDate: 'מרץ', budgetUnknown: true } } });
  expect((await page.request.post(`/api/p/${token}/submit`, { data: { text: '' } })).ok()).toBeTruthy();
  // Only this request: requests left by earlier runs make the columns taller than the screen, and the drop misses.
  await page.route('**/api/admin/projects', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, json: (await r.json()).filter((p: { name: string }) => p.name === name) }); });
  await page.goto('/admin/board');
  const drag = (to: string) => card(page, name).dragTo(column(page, to));

  await drag('approved');
  await expect(page.locator('#toast')).toContainText('רק כשהלקוח');
  await expect(column(page, 'waiting').locator('.card', { hasText: name })).toBeVisible();

  page.once('dialog', (d) => d.dismiss());
  await drag('rejected');
  await expect(column(page, 'waiting').locator('.card', { hasText: name })).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await drag('rejected');
  await expect(column(page, 'rejected').locator('.card', { hasText: name })).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await drag('waiting');
  await expect(column(page, 'waiting').locator('.card', { hasText: name })).toBeVisible();

  await drag('sent'); // never sends by itself
  await expect(page).toHaveURL(/\/admin\/p\//);
  await expect(page.locator('#send')).toBeVisible();
});
