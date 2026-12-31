import { expect, test, type Page } from '@playwright/test';

const SHOTS = process.env.SHOTS;
async function plan(page: Page) {
  await page.goto('/#start');
  await page.fill('#name', 'הישג יד ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go');
  await expect(page.locator('#width')).toHaveValue('240');
}
const type = async (page: Page, id: string, v: string) => { await page.fill(id, v); await page.press(id, 'Enter'); };
const marks = (page: Page) => page.locator('.reach .mark'), figures = (page: Page) => page.locator('.reach .figure');

test('a height marks what is out of reach, for one or two people', async ({ page }) => {
  await plan(page);
  const button = page.locator('#reach'), note = page.locator('#reachnote'), live = page.locator('#live'), price = await page.textContent('#pricebar strong');
  await expect(button).toHaveAttribute('aria-pressed', 'false'); await expect(page.locator('#people')).toBeHidden(); await expect(note).toBeHidden();

  // The doors make way, and nothing is drawn before there is a height.
  await page.click('#doors'); await expect(page.locator('#doors')).toHaveText('הצגת הפנים');
  await button.focus(); await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#tall0')).toBeFocused(); await expect(page.locator('#tall0')).toHaveValue('');
  await expect(page.locator('#doors')).toHaveText('עם דלתות'); await expect(figures(page)).toHaveCount(0); await expect(note).toBeHidden(); await expect(page.locator('#more')).toBeHidden();

  await type(page, '#tall0', '160');
  await expect(figures(page)).toHaveCount(1); await expect(marks(page)).toHaveCount(3); await expect(page.locator('.reach .tag')).toHaveText(['גבוה מדי', 'גבוה מדי', 'גבוה מדי']);
  await expect(note).toContainText('הערכה: היד מגיעה עד כ־192 ס״מ'); await expect(live).toContainText('תא 2: מדף 5 מלמטה');
  expect(await page.evaluate(() => { const all = [...document.querySelectorAll('.reach .mark, .reach .tag')].map((e) => e.getAttribute('class')); return all.lastIndexOf('mark') < all.indexOf('tag'); }), 'no strip covers the words').toBe(true);
  await type(page, '#tall0', '192'); await expect(marks(page)).toHaveCount(0); await expect(note).toContainText('בהישג יד, לפי ההערכה');

  // The shorter of two decides, and one wrong height leaves the other.
  await page.click('#more'); await expect(page.locator('#tall1')).toBeFocused(); await type(page, '#tall1', '158');
  await expect(figures(page)).toHaveCount(2); await expect(marks(page)).toHaveCount(3); await expect(note).toContainText('(192) ועד כ־190 ס״מ (158)');
  await type(page, '#tall0', '120'); await expect(page.locator('#tall0-wrong')).toHaveText('אפשר להזין גובה בין 140 ל־210 ס״מ'); await expect(page.locator('#tall0')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#tall0')).toHaveValue('120'); await expect(figures(page)).toHaveCount(1); await expect(marks(page)).toHaveCount(3);
  await type(page, '#tall0', 'גבוה'); await expect(page.locator('#tall0-wrong')).toHaveText('צריך להקליד מספר');
  await type(page, '#tall0', '192'); await expect(page.locator('#tall0-wrong')).toBeHidden(); await page.click('#less'); await expect(page.locator('#more')).toBeFocused(); await expect(marks(page)).toHaveCount(0);

  // Buttons: from an empty field, by one, by ten, and not past the end.
  await type(page, '#tall0', ''); await expect(figures(page)).toHaveCount(0);
  await page.click('[data-tall="0:1"]'); await expect(page.locator('#tall0')).toHaveValue('165');
  await page.click('[data-tall="0:-1"]'); await expect(page.locator('#tall0')).toHaveValue('164');
  await page.click('[data-tall="0:1"]', { modifiers: ['Shift'] }); await expect(page.locator('#tall0')).toHaveValue('174');
  await type(page, '#tall0', '205'); await page.click('[data-tall="0:1"]', { modifiers: ['Shift'] }); await expect(page.locator('#tall0')).toHaveValue('210');

  // Off and on again keeps the height during this visit.
  await type(page, '#tall0', '160'); await button.click(); await expect(figures(page)).toHaveCount(0); await expect(marks(page)).toHaveCount(0); await expect(note).toBeHidden();
  await button.click(); await expect(marks(page)).toHaveCount(3);
  await expect(page.locator('#pricebar strong')).toHaveText(price!); await expect(page.locator('#undo')).toBeDisabled();
});

test('the marks follow the wardrobe and the doors, and the height stays in the page', async ({ page }) => {
  const sent: { url: string; body: string }[] = []; page.on('request', (r) => sent.push({ url: r.url(), body: r.postData() ?? '' }));
  await plan(page); await page.click('#reach'); await type(page, '#tall0', '163'); await expect(marks(page)).toHaveCount(3);

  // One sentence says what changed in the wardrobe and what is out of reach now.
  await type(page, '#height', '200'); await expect(marks(page)).toHaveCount(0);
  await expect(page.locator('#live')).toHaveText(/גובה 200 ס״מ.*טווח מחיר.*הערכה: היד מגיעה/);
  await type(page, '#height', '240'); await expect(marks(page)).toHaveCount(3);
  await page.click('[data-tone="walnut"]'); await expect(page.locator('#doors')).toHaveText('הצגת הפנים');
  await expect(marks(page)).toHaveCount(0); await expect(figures(page)).toHaveCount(1); await expect(page.locator('#reachnote')).toContainText('גבוהים מדי');
  await page.click('#doors'); await expect(marks(page)).toHaveCount(3);

  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]));
  expect(kept).not.toMatch(/163|tall/);
  expect(sent.filter((s) => s.url.endsWith('/action')).length).toBeGreaterThan(2);
  for (const { url, body } of sent) { expect(url + body).not.toContain('tall'); expect(body).not.toMatch(/\b163\d?\b/); }

  await page.click('#next'); await expect(page.locator('.reach .figure')).toHaveCount(0); await expect(page.locator('#reach')).toHaveCount(0);
  await page.reload(); await expect(page.locator('#width')).toHaveValue('240');
  await expect(page.locator('#reach')).toHaveAttribute('aria-pressed', 'false'); await page.click('#reach'); await expect(page.locator('#tall0')).toHaveValue('');
});

test('everything stays in the picture and clear of the toolbar', async ({ page }) => {
  // The voice panel, shown only with a key, makes the picture lower.
  await page.route(/\/api\/p\/[^/]+(\/action)?$/, async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, json: { ...await r.json(), voice: true } }); });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await plan(page); await expect(page.locator('#talk')).toBeVisible();
  await page.click('#light'); await page.click('#reach'); await type(page, '#tall0', '158'); await page.click('#more'); await type(page, '#tall1', '210');
  /* Measured in one go, because the layer is drawn again with every frame. */
  const check = (what: string) => expect(async () => {
    const out = await page.evaluate(() => {
      const box = (q: string) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect()).filter((b) => b.height);
      const [stage] = box('#stage'), top = Math.max(...box('.tools > *').map((b) => b.bottom)), all = box('.reach .tag rect, .reach .mark, .reach .figure');
      return { all: all.length, bad: all.filter((b) => b.top < top || b.left < stage.left || b.right > stage.right || b.bottom > stage.bottom).length };
    });
    expect(out.all, what).toBeGreaterThan(3); expect(out.bad, `${what}: outside the picture or under the toolbar`).toBe(0);
  }).toPass({ timeout: 10_000 });
  await check('240'); if (SHOTS) await page.screenshot({ path: `${SHOTS}/reach-evening.png` });
  await page.click('[data-turn="0"]'); await check('front');
  const size = async (w: string, h: string) => { for (const [id, v] of [['#width', w], ['#height', h]]) if (await page.inputValue(id) !== v) await type(page, id, v); await expect(page.locator('.dims text')).toHaveText([w, h]); };
  await size('600', '240'); await check('600 wide');
  await size('100', '300'); await check('300 high');
  await size('240', '240'); await page.click('#light');
  await page.setViewportSize({ width: 390, height: 844 }); await check('phone'); if (SHOTS) await page.screenshot({ path: `${SHOTS}/reach-phone.png` });
  for (const width of [1920, 1024, 360]) { await page.setViewportSize({ width, height: 800 }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `at ${width}`).toBeLessThanOrEqual(0); }
});

test('without 3D the answer is still given in words', async ({ page }) => {
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) { return String(a[0]).startsWith('webgl') ? null : get.apply(this, a); } as never; });
  await plan(page); await expect(page.locator('#no3d')).toBeVisible();
  await page.click('#reach'); await type(page, '#tall0', '160'); await expect(page.locator('#reachnote')).toContainText('הערכה'); await expect(page.locator('#reachnote')).toContainText('גבוהים מדי');
});

test('pictures', async ({ page }) => {
  test.skip(!SHOTS, 'set SHOTS to a folder to save the pictures');
  await page.emulateMedia({ reducedMotion: 'reduce' }); await plan(page); await page.click('#reach'); await type(page, '#tall0', '160');
  const shot = async (name: string) => { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/reach-${name}.png` }); };
  await shot('oak-160'); await page.click('#more'); await type(page, '#tall0', '158'); await type(page, '#tall1', '182'); await shot('oak-pair');
  await page.click('[data-tone="walnut"]'); await expect(page.locator('#doors')).toHaveText('הצגת הפנים'); await page.click('#doors'); await page.click('[data-turn="0"]'); await shot('walnut');
  await page.click('#light'); await page.focus('#dark'); await page.keyboard.press('End'); await shot('night');
  await page.click('#light'); await page.click('#access-open'); await page.click('#access-contrast'); await page.keyboard.press('Escape'); await shot('contrast');
});
