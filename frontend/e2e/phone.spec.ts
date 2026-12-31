import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true });

const box = async (page: Page, q: string) => (await page.locator(q).boundingBox())!;
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
/** Visible controls smaller than a fingertip. */
const small = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#nav :is(a,button), .plan :is(button, input:not([type=checkbox]), label.chk)')]
  .filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => ({ what: e.id || e.textContent || e.ariaLabel, w: e.offsetWidth, h: e.offsetHeight })).filter((e) => e.w < 44 || e.h < 44));
/** Fingers on the glass, as the browser itself reports them. */
async function touch(page: Page, type: 'touchStart' | 'touchMove' | 'touchEnd', ...touchPoints: { x: number; y: number }[]) {
  const all = page.context() as unknown as { cdp?: Awaited<ReturnType<ReturnType<Page['context']>['newCDPSession']>> };
  all.cdp ??= await page.context().newCDPSession(page);
  await all.cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
}
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await touch(page, 'touchStart', from);
  for (let i = 1; i <= 6; i++) await touch(page, 'touchMove', { x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6 });
  await touch(page, 'touchEnd');
}
const middle = (b: { x: number; y: number; width: number; height: number }) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };

async function plan(page: Page) {
  // The local server may run without a key, so the agent is switched on here.
  await page.route(/\/api\/p\//, async (route) => { const response = await route.fetch(), json = await response.json(); if (json.design) json.voice = true; return route.fulfill({ response, json }); });
  await page.goto('/#start'); await page.fill('#name', 'טלפון ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok'); await page.click('#begin .go');
  await expect(page.locator('#width')).toHaveValue('240');
}

test('the wardrobe above, the options in a sheet with three heights', async ({ page }) => {
  await plan(page); await page.waitForTimeout(400); await shot(page, 'phone');
  const sheet = page.locator('#sheet'), at = page.locator('.plan'), high = async () => (await box(page, '#sheet')).height;
  const stage = await box(page, '#stage'); expect(stage.width).toBe(375); expect(stage.height).toBeGreaterThan(220);
  const half = await high();

  // The price is exactly between the two buttons, and in the middle of the screen.
  const [prev, price, next] = [await box(page, '#prev'), await box(page, '#pricebar strong'), await box(page, '#next')];
  expect(Math.abs(middle(price).x - 187.5)).toBeLessThan(1); expect(Math.abs((middle(prev).x + middle(next).x) / 2 - middle(price).x)).toBeLessThan(1);
  expect(prev.x).toBeGreaterThan(price.x + price.width); expect(next.x + next.width).toBeLessThan(price.x);

  await drag(page, middle(await box(page, '#handle')), { x: 187, y: 90 }); await expect(at).toHaveAttribute('data-height', 'full'); await page.waitForTimeout(350); expect(await high()).toBeGreaterThan(half * 1.4);
  await expect(page.locator('canvas.gl')).toHaveJSProperty('inert', true); expect((await box(page, '#handle')).y).toBeGreaterThanOrEqual((await box(page, '#light')).y + 44); await shot(page, 'phone-full');
  await drag(page, middle(await box(page, '#handle')), { x: 187, y: 690 }); await expect(at).toHaveAttribute('data-height', 'peek'); await page.waitForTimeout(350); expect(await high()).toBeLessThan(half / 2);
  expect((await box(page, '#stage')).height).toBeGreaterThan(stage.height * 1.5); await expect(page.locator('#width')).toBeHidden(); await shot(page, 'phone-peek');
  await page.click('#handle'); await expect(at).toHaveAttribute('data-height', 'half');
  await page.focus('#handle'); await page.keyboard.press('ArrowDown'); await expect(at).toHaveAttribute('data-height', 'peek');
  await page.keyboard.press('ArrowUp'); await expect(page.locator('#handle')).toHaveAttribute('aria-label', /חצי מסך/);
  await expect(sheet).toBeVisible();
});

test('five tabs, by touch, by swipe and by the buttons, up to the summary', async ({ page }) => {
  await plan(page);
  const now = page.locator('#tabs [aria-current]'), prev = page.locator('#prev'), next = page.locator('#next');
  await expect(prev).toBeDisabled(); await expect(next).toHaveText('הבא');
  for (const [i, name] of ['מידות', 'דלתות', 'חומר', 'פנים', 'פרזול'].entries()) {
    await page.click(`#tabs [data-tab="${i}"]`); await expect(now).toContainText(name); await expect(page.locator('#panel section:visible')).toHaveCount(1);
    expect(await small(page), name).toEqual([]); expect(await overflow(page), name).toBeLessThanOrEqual(0); await shot(page, `phone-tab${i}`);
  }
  await expect(next).toHaveText('לסיכום'); await prev.click(); await expect(now).toContainText('פנים');
  const p = await box(page, '#panel'), y = p.y + 20;
  await drag(page, { x: 90, y }, { x: 280, y: y + 8 }); await expect(now).toContainText('פרזול'); await expect(page.locator('#live')).toHaveText('פרזול');
  await drag(page, { x: 280, y }, { x: 90, y: y + 8 }); await expect(now).toContainText('פנים');

  // A remark in a tab that is not on screen is marked on its name.
  await page.click('#tabs [data-tab="1"]'); await page.click('[data-set="doors:sliding"]'); await expect(page.locator('#tabs [data-tab="0"]')).toContainText('יש הערה');
  await page.click('#tabs [data-tab="0"]'); await expect(page.locator('#panel section:visible .note')).toBeVisible(); expect(await small(page)).toEqual([]);
  await page.click('#tabs [data-tab="4"]'); await next.click(); await expect(page.locator('#app h1')).toContainText('עוד כמה פרטים'); expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test('two tools stay, the rest slide under a button that does not move', async ({ page }) => {
  await plan(page);
  const more = page.locator('#more'), shown = page.locator('.tools > button:visible');
  await expect(shown).toHaveCount(3); await expect(more).toHaveText('עוד');
  await more.click(); await expect(more).toHaveText('פחות'); await expect(more).toHaveAttribute('aria-expanded', 'true'); expect(await small(page)).toEqual([]);
  const before = await box(page, '#more'); expect(before.x).toBeLessThan(20); await shot(page, 'phone-tools');
  await drag(page, { x: 120, y: middle(before).y }, { x: 330, y: middle(before).y }); await expect.poll(() => page.locator('.tools').evaluate((e) => Math.abs(e.scrollLeft))).toBeGreaterThan(60);
  expect((await box(page, '#more')).x).toBeCloseTo(before.x, 0); await shot(page, 'phone-tools-end');
  await page.locator('.tools').evaluate((e) => { e.scrollLeft = -9999; }); await expect(page.locator('#center')).toBeInViewport(); const last = await box(page, '#center'); expect(last.x).toBeGreaterThanOrEqual(before.x + before.width);
  await more.click(); await expect(shown).toHaveCount(3);
  await page.click('#light'); await expect(page.locator('#room')).toBeVisible(); expect(await small(page)).toEqual([]); await shot(page, 'phone-light');
});

test('Noa opens over the options, and a small sun shines once', async ({ page }) => {
  await plan(page);
  await expect(page.locator('#noa')).toBeVisible(); await expect(page.locator('#talk')).toBeHidden();
  await page.click('#noa'); await expect(page.locator('#sun i')).toHaveCount(16); await expect(page.locator('#talk-go')).toBeVisible();
  if (process.env.SHOTS) for (const t of [500, 500, 500, 500, 500]) { await page.waitForTimeout(t); await page.screenshot({ path: `${process.env.SHOTS}/sun${Date.now()}.png` }); }
  await expect(page.locator('#talk-fold')).toBeFocused(); await expect(page.locator('#sheet')).toBeHidden();
  const talk = await box(page, '#talk'), stage = await box(page, '#stage'); expect(stage.height).toBeGreaterThan(200); expect(await small(page)).toEqual([]);
  expect(stage.y + stage.height - talk.y).toBeLessThan(20); expect(talk.y + talk.height).toBeLessThanOrEqual((await box(page, '#pricebar')).y + 1); // the price stays
  await expect(page.locator('#sun')).toHaveCount(0, { timeout: 5000 });
  await page.keyboard.press('Escape'); await expect(page.locator('#talk')).toBeHidden(); await expect(page.locator('#noa')).toBeFocused();
  await page.click('#noa'); await expect(page.locator('#talk')).toBeVisible(); await expect(page.locator('#sun')).toHaveCount(0);
  await page.click('#talk-go'); await expect(page.locator('#talk-notice')).toContainText('OpenAI'); await expect(page.locator('#talk-go')).toBeInViewport({ ratio: 1 }); expect(await small(page)).toEqual([]); await shot(page, 'phone-notice');
  await page.click('#talk-no'); await page.click('#talk-fold'); await expect(page.locator('#sheet')).toBeVisible();
});

test('no sun when motion is stopped; large text still fits', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await plan(page);
  await page.click('#noa'); await expect(page.locator('#talk')).toBeVisible(); await expect(page.locator('#sun')).toHaveCount(0); await page.click('#talk-fold');
  for (const size of ['1', '2']) {
    await page.click('#access-open'); await page.click(`#access [data-size="${size}"]`); await page.click('#access-open');
    for (const width of [375, 360]) { await page.setViewportSize({ width, height: 740 }); expect(await overflow(page), `size ${size} at ${width}`).toBeLessThanOrEqual(0); }
    const strong = await box(page, '#pricebar strong'), next = await box(page, '#next'); expect(strong.y + strong.height).toBeLessThanOrEqual(next.y + 1); expect(next.y + next.height).toBeLessThanOrEqual(741);
    await shot(page, `phone-size${size}`);
  }
});

test('fingers on the wardrobe: tap, long press, double tap and two fingers', async ({ page }) => {
  await plan(page); await page.waitForTimeout(600);
  const at = async () => { const b = await box(page, 'canvas.gl'); return { x: b.x + b.width / 2, y: b.y + b.height * 0.55 }; };
  let spot = await at(); await touch(page, 'touchStart', spot); await touch(page, 'touchEnd');
  await expect(page.locator('#tabs [aria-current]')).toContainText('פנים'); await expect(page.locator('#cell1')).toHaveClass(/on/); await expect(page.locator('#cell1')).toBeInViewport();

  await page.click('#tabs [data-tab="0"]'); spot = await at(); await touch(page, 'touchStart', spot); await expect(page.locator('#quick')).toBeVisible(); await touch(page, 'touchEnd');
  const quick = page.locator('#quick'); await expect(quick).toContainText('תא 2'); await expect(quick.locator('output').first()).toHaveText('5'); expect(await small(page)).toEqual([]); await shot(page, 'phone-quick');
  await quick.locator('[data-step="shelves1:-1"]').click(); await expect(quick.locator('output').first()).toHaveText('4'); await expect(quick).toBeVisible();
  await quick.locator('[data-rod]').click(); await expect(quick.locator('[data-rod]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#tabs [aria-current]')).toContainText('מידות'); // the long press did not count as a tap
  await page.keyboard.press('Escape'); await expect(quick).toBeHidden();

  const width = () => page.evaluate(() => { const d = document.querySelector('.dims path')!.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number); return Math.abs(d[2] - d[0]); });
  await page.waitForTimeout(500); const normal = await width(); spot = await at();
  await touch(page, 'touchStart', { x: spot.x - 30, y: spot.y }, { x: spot.x + 30, y: spot.y });
  for (const by of [40, 50, 60]) await touch(page, 'touchMove', { x: spot.x - by, y: spot.y }, { x: spot.x + by, y: spot.y });
  await touch(page, 'touchEnd'); await expect.poll(width).toBeGreaterThan(normal * 1.3);
  await Promise.all([touch(page, 'touchStart', spot), touch(page, 'touchEnd'), touch(page, 'touchStart', spot), touch(page, 'touchEnd')]); // without waiting between them, as a drawing in software is slower than a finger
  await expect.poll(async () => Math.abs(await width() - normal)).toBeLessThan(3); await expect(page.locator('#tabs [aria-current]')).toContainText('מידות');
});
