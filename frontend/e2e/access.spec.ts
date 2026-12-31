import { expect, test, type Page } from '@playwright/test';

const focused = (page: Page) => page.evaluate(() => { const e = document.activeElement as HTMLElement; return e.id || e.dataset.set || e.dataset.tone || e.tagName; });
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const start = async (page: Page) => { await page.goto('/#start'); await page.fill('#name', 'נגישות ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok'); };

test('the menu works from the keyboard and its choices last', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab'); await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter'); await expect(page.locator('#app')).toBeFocused(); expect(new URL(page.url()).hash).toBe('');
  await page.focus('#access-open'); await page.keyboard.press('Enter'); await expect(page.locator('#access')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('#access')).toBeHidden(); expect(await focused(page)).toBe('access-open');
  await page.click('#access-open'); await page.click('[data-size="2"]'); await page.click('#access-contrast'); await page.click('#access-still');
  await page.reload();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-size', '2'); await expect(html).toHaveAttribute('data-contrast', ''); await expect(html).toHaveAttribute('data-still', '');
  expect(await page.evaluate(() => getComputedStyle(document.body).fontSize)).toBe('25.5px');
  for (const path of ['/', '/accessibility', '/admin']) for (const width of [1920, 1024, 360]) {
    await page.setViewportSize({ width, height: 800 }); await page.goto(path); await expect(page.locator('#app h1').first()).toBeAttached();
    expect(await overflow(page), `${path} at ${width}`).toBeLessThanOrEqual(0);
  }
});

test('the opening wardrobe can be stopped, and follows the computer', async ({ page }) => {
  await page.goto('/');
  const height = () => page.evaluate(() => document.getElementById('hero')!.offsetHeight);
  const moving = await height();
  await page.click('#still'); await expect(page.locator('#still')).toHaveText('הפעלת תנועה');
  expect(await height()).toBeLessThan(moving / 3); await expect(page.locator('.parts h3').first()).toBeVisible();
  await page.click('#still'); expect(await height()).toBe(moving);
  // Choosing a text size must not freeze the motion setting.
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.click('#access-open'); await page.click('[data-size="1"]'); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload();
  await expect(page.locator('#still')).toHaveText('הפעלת תנועה');
});

test('mistakes are listed, explained beside the field and cleared', async ({ page }) => {
  await page.goto('/#start'); await page.fill('#phone', '12'); await page.click('#begin .go');
  await expect(page.locator('.mistakes')).toBeFocused(); await expect(page.locator('.mistakes li')).toHaveCount(2);
  await page.click('.mistakes a[href="#name"]'); await expect(page.locator('#name')).toBeFocused();
  await expect(page.locator('#name')).toHaveAttribute('aria-describedby', 'name-error');
  await page.fill('#name', 'נועה'); await expect(page.locator('#name-error')).toHaveCount(0);
  await page.check('#ok'); await page.fill('#phone', '   '); await page.click('#begin .go'); await expect(page.locator('#phone-error')).toHaveText('צריך למלא');
  await page.fill('#phone', '12'); await page.click('#begin .go');
  await expect(page.locator('#phone-error')).toContainText('לא תקין'); await expect(page.locator('.mistakes li')).toHaveCount(1);
});

test('planning is described, announced and keeps the keyboard in place', async ({ page }) => {
  await start(page); await page.click('#begin .go'); await expect(page.locator('#width')).toHaveValue('240');
  await expect(page).toHaveTitle(/תכנון הארון/);
  const canvas = page.locator('canvas.gl'), live = page.locator('#live');
  await expect(canvas).toHaveAttribute('aria-label', /ברוחב 240.*תא 1, מימין: תלייה, מדף אחד, 2 מגירות\. תא 2: 5 מדפים\./);
  await page.locator('[data-step="width:1"]').click(); await expect(page.locator('#width')).toHaveValue('241'); // the first click after arriving once missed
  await page.click('#undo'); await expect(page.locator('#width')).toHaveValue('240');
  await page.focus('[data-step="shelves1:-1"]'); await expect(page.locator('#cell1')).toHaveClass(/on/); await page.keyboard.press('Enter');
  await expect(live).toHaveText(/תא 2: 4 מדפים\. טווח מחיר: .*₪/); await expect(canvas).toHaveAttribute('aria-label', /תא 2: 4 מדפים/);
  await page.focus('[data-set="doors:sliding"]'); await page.keyboard.press('Enter');
  await expect(live).toContainText('דלתות הזזה'); await expect(live).toContainText('שימו לב'); expect(await focused(page)).toBe('doors:sliding');
  await page.click('#call'); await expect(page.locator('#call')).toHaveAttribute('aria-disabled', 'true'); await expect(page.locator('#call')).toBeFocused();
  await page.focus('[data-fix]'); await page.keyboard.press('Enter'); await expect(page.locator('#depth')).toHaveValue('70'); expect(await focused(page)).toBe('panel');
  await page.click('#access-open'); await page.click('[data-size="2"]'); await page.keyboard.press('Escape');
  for (const width of [1920, 1024, 360]) { await page.setViewportSize({ width, height: 800 }); expect(await overflow(page), `plan at ${width}`).toBeLessThanOrEqual(0); }
  await page.click('#tabs [data-tab="4"]'); // at 360 the button walks through the tabs, and leads on from the last one
  await page.click('#next'); await expect(page.locator('#app h1')).toBeFocused(); await expect(page).toHaveTitle(/עוד כמה פרטים/);
  await page.fill('#floor', '99'); await page.click('.side .go'); await expect(page.locator('#floor-error')).toContainText('בין -2 ל־60');
});

test('whoever cannot plan here can ask for a call', async ({ page }) => {
  await start(page); await page.click('#callme'); await expect(page.locator('#thanks')).toBeFocused();
  await page.click('#foot a'); await expect(page.locator('h1')).toHaveText('הצהרת נגישות'); await expect(page.locator('#app h1')).toBeFocused();
});
