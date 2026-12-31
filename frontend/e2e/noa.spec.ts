import { expect, test } from '@playwright/test';

/* Needs the backend with NOA_FAKE=1 (canned answers), or a real key. */
test('a photo, three suggestions, a change in the chat, and only then the wardrobe changes', async ({ page, browser }) => {
  const errors: string[] = [], name = 'נועה ' + Date.now();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#start');
  await page.fill('#name', name); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go');
  await expect(page.locator('#noa')).toContainText('סוכנת אוטומטית');
  const token = page.url().split('/p/')[1].split(/[?#]/)[0];
  const saved = async () => (await (await page.request.get(`/api/p/${token}`)).json()).design.sections[0].drawers as number;
  const before = await saved();

  await page.setInputFiles('#noa-photo', { name: 'wall.heic', mimeType: 'image/heic', buffer: Buffer.from('not a picture') });
  await expect(page.locator('#noa-log')).toContainText('לא הצלחנו לקרוא את התמונה');
  await expect(page.locator('#noa-skip')).toBeEnabled();

  await page.setInputFiles('#noa-photo', { name: 'wall.png', mimeType: 'image/png', buffer: await page.screenshot() });
  await expect(page.locator('img[alt="תמונת הקיר שלכם"]')).toBeVisible();
  await page.fill('#noa-storage', 'תלייה ומגירות'); await page.click('#noa-send');
  await expect(page.locator('.proposal')).toHaveCount(3);
  await expect(page.locator('#noa')).toContainText('המידות הן הערכה מהתמונה. יש למדוד לפני ייצור.');

  await page.fill('#noa-text', 'יותר מגירות'); await page.press('#noa-text', 'Enter');
  await expect(page.locator('#noa-apply')).toBeVisible();
  expect(await saved()).toBe(before);
  await page.click('#noa-apply');
  await expect(page.locator('#drawers0')).toHaveValue(String(before + 1));
  await page.click('#undo'); await expect(page.locator('#drawers0')).toHaveValue(String(before));
  await page.reload(); await expect(page.locator('#width')).toBeVisible(); // Noa does not come back by herself
  await page.click('#noa-open'); await expect(page.locator('img[alt="תמונת הקיר שלכם"]')).toBeVisible();

  const office = await (await browser.newContext()).newPage();
  office.on('pageerror', (e) => errors.push(e.message));
  await office.goto('/admin');
  await office.fill('#password', process.env.OWNER_PASSWORD!); await office.press('#password', 'Enter');
  await office.getByRole('link', { name }).click();
  await expect(office.getByAltText('תמונת הקיר שהלקוח שלח')).toBeVisible();
  expect(errors).toEqual([]);
});

test('leaving while Noa is thinking, a new photo, and the keyboard', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#start');
  await page.fill('#name', 'נועה ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go');
  const photo = { name: 'wall.png', mimeType: 'image/png', buffer: await page.screenshot() };
  let release = () => {};
  const held = new Promise<void>((done) => { release = done; });
  await page.route('**/noa/propose', async (route) => { await held; await route.continue(); }, { times: 1 });
  await page.setInputFiles('#noa-photo', photo);
  await page.click('#noa-send'); await expect(page.locator('#noa-photo')).toBeDisabled();
  await page.click('#noa-skip'); await page.click('#noa-open');
  const answered = page.waitForResponse('**/noa/propose');
  release(); await answered; await page.waitForTimeout(500);
  await expect(page.locator('.proposal')).toHaveCount(0);

  await page.click('#noa-send'); await expect(page.locator('.proposal')).toHaveCount(3);
  await page.locator('.proposal').nth(1).press('Enter');
  await expect(page.locator('.proposal').nth(1)).toBeFocused();
  await page.setInputFiles('#noa-photo', photo);
  await expect(page.locator('.proposal')).toHaveCount(0);
  expect(errors).toEqual([]);
});
