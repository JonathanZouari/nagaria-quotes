import { expect, test, type Page } from '@playwright/test';
import { ask, emit, open, say } from './agent';

/* Noam, the carpenter beside the wardrobe, shows what Noa talks about. canvas[data-act] names what he is doing now. */
const man = (page: Page) => page.locator('canvas.man3d');
const does = (page: Page, act: string) => expect(man(page)).toHaveAttribute('data-act', act);
const begin = async (page: Page) => { await page.click('#talk-go'); await page.click('#talk-ok'); await expect(page.locator('#talk-time')).toBeVisible(); await emit(page, { type: 'response.done', response: { output: [] } }); };
/** Space between her words and the top of the wardrobe, in pixels. */
const gap = (page: Page) => page.evaluate(() => { const top = document.querySelectorAll('.dims path')[1].getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number), stage = document.getElementById('stage')!.getBoundingClientRect(); return Math.round(stage.y + Math.min(top[1], top[3]) - document.getElementById('man-say')!.getBoundingClientRect().bottom); });

test('he waves, and while Noa talks he writes, thinks, knocks, points and shows a size', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await open(page); await does(page, 'wave'); await does(page, 'rest');
  await expect(page.locator('#man-foot')).toContainText('נועם, נגר ממוחשב'); await expect(page.locator('#talk-go')).toHaveText('לדבר עם נועה'); await expect(page.locator('#talk-noam')).toHaveText('לדבר עם נועם');
  await begin(page); await does(page, 'listen'); await expect(page.locator('#talk figure')).toContainText('סוכנת אוטומטית');
  await emit(page, { type: 'input_audio_buffer.speech_started' }); await does(page, 'write');
  await emit(page, { type: 'response.created' }); await does(page, 'think');
  await ask(page, 'update_section', { section: 1, drawers: 3 }); await does(page, 'snap');
  // His light ends inside the frame of the drawers, and three lines of words stay above the wardrobe although the camera is close.
  await say(page, 'a1', 'במגירות בתא הימני יש עכשיו מקום לשלוש ערימות של לבנים, וגם לגרביים ולחגורות. ' + 'אפשר לספר לי עוד קצת על מה שחשוב לכם שיהיה קרוב ליד בכל בוקר, ומה פחות דחוף ויכול לחכות למעלה. '.repeat(2)); await does(page, 'point'); await expect(page.locator('#man-say')).toHaveText(/^נועה: במגירות/);
  await expect(page.locator('#beam path').first()).toHaveAttribute('d', /^M/); await expect(page.locator('canvas.gl')).not.toHaveAttribute('data-ghost', /./); await page.waitForTimeout(2200);
  const end = await page.locator('#beam path').first().evaluate((p) => { const n = p.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number), [x1, , x2] = document.querySelector('.dims path')!.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number); return { from: n[0], at: (n[2] - x1) / (x2 - x1), left: x1 }; });
  expect(end.from).toBeLessThan(end.left); expect(end.at).toBeGreaterThan(0.66); expect(end.at).toBeLessThan(1); expect(await gap(page)).toBeGreaterThanOrEqual(0);
  await emit(page, { type: 'output_audio_buffer.stopped' }); await does(page, 'listen'); await expect(page.locator('#beam path').first()).toHaveAttribute('d', '');
  await say(page, 'a2', 'רשמתי רוחב 240 סנטימטר'); await does(page, 'measure'); await does(page, 'talk');
  await page.click('#talk-end'); await does(page, 'rest'); await expect(page.locator('#man-say')).toBeHidden(); expect(errors).toEqual([]);
});

test('the customer talks with Noa or with Noam', async ({ page }) => {
  const asked: string[] = []; await open(page); page.on('request', (r) => { if (r.url().endsWith('/voice')) asked.push(r.postDataJSON().agent); });
  await page.click('#talk-noam'); await expect(page.locator('#talk-notice')).toContainText('נועם, סוכן אוטומטי'); await page.click('#talk-no'); await expect(page.locator('#talk-noam')).toBeFocused();
  await page.click('#talk-noam'); await page.click('#talk-ok'); await expect(page.locator('#talk-time')).toBeVisible(); await emit(page, { type: 'response.done', response: { output: [] } });
  await expect(page.locator('#talk-state')).toHaveText('מקשיב'); await expect(page.locator('#talk figure')).toContainText('סוכן אוטומטי');
  await say(page, 'm1', 'המגירות בתא הימני'); await does(page, 'point'); await expect(page.locator('#man-say')).toHaveText(/^נועם: המגירות/);
  await page.click('#talk-end'); await page.click('#talk-go'); await expect(page.locator('#talk-time')).toBeVisible(); await say(page, 'n1', 'המדפים בתא 2'); // the notice is shown once
  await does(page, 'point'); await expect(page.locator('#man-say')).toHaveText(/^נועה: המדפים/); await expect(page.locator('#talk-state')).toHaveText('מדברת'); expect(asked).toEqual(['noam', 'noa']);
});

test('he can be hidden, and Noa goes on without him', async ({ page }) => {
  await open(page); await page.click('#man-hide'); await expect(man(page)).toHaveCount(0); await expect(page.locator('#man-hide')).toHaveText('הצגת נועם'); await expect(page.locator('#man-hide')).toBeFocused();
  await page.reload(); await expect(page.locator('#talk-go')).toBeVisible(); await expect(man(page)).toHaveCount(0);
  await begin(page); await say(page, 'a1', 'המגירות בתא הימני'); await expect(page.locator('#man-say')).toContainText('המגירות'); await expect(page.locator('canvas.gl')).toHaveAttribute('data-spot', 'drawers:0');
  await page.click('#man-hide'); await expect(man(page)).toBeVisible();
  // A narrow screen has room only for the wardrobe, and her words go back to the conversation.
  await page.setViewportSize({ width: 390, height: 800 }); await expect(man(page)).toHaveCount(0); await expect(page.locator('#talk-log')).toContainText('המגירות'); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1440, height: 860 }); await expect(man(page)).toBeVisible();
  await emit(page, { type: 'output_audio_buffer.stopped' }); await ask(page, 'open_summary'); await expect(page.locator('#address')).toBeVisible(); await expect(man(page)).toHaveCount(0); await expect(page.locator('#talk figure')).toContainText('נועה');
});

test('without motion he stands, and only his arm points', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await does(page, 'rest'); await begin(page);
  await say(page, 'c1', 'המגירות בתא הימני'); await does(page, 'point'); await expect(page.locator('#beam path').first()).toHaveAttribute('d', /^M/);
  // Only he is compared: the edges of the light beside him are not drawn the same twice.
  const box = (await man(page).boundingBox())!, clip = { x: box.x, y: box.y, width: 300, height: box.height - 8 };
  const still = async () => (await page.screenshot({ clip })).toString('base64'), first = await still(); await page.waitForTimeout(2500); expect(await still() === first).toBe(true);
});
