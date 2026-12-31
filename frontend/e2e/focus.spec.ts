import { expect, test, type Page } from '@playwright/test';
import { ask, emit, fake, open, say } from './agent';

/* What the agent talks about is framed in the picture. canvas[data-spot] names the framed parts, cells counted from 0 at the right. */
const spot = (page: Page, parts: string) => expect(page.locator('canvas.gl')).toHaveAttribute('data-spot', parts);
/** Length of the line under the wardrobe, for a stage 1000 high: longer when the camera is closer. The stage itself shrinks as the conversation grows. */
const near = (page: Page) => page.evaluate(() => { const [x1, y1, x2, y2] = document.querySelector('.dims path')!.getAttribute('d')!.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number); return Math.hypot(x2 - x1, y2 - y1) * 1000 / document.getElementById('stage')!.clientHeight; });
const begin = async (page: Page) => { await page.click('#talk-go'); await page.click('#talk-ok'); await expect(page.locator('#talk-time')).toBeVisible(); await emit(page, { type: 'response.done', response: { output: [] } }); };
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) { await page.waitForTimeout(2600); await page.screenshot({ path: `${process.env.SHOTS}/focus-${name}.png` }); } };
/** The middle cell on the screen: above the middle of the line under the wardrobe. */
const centre = (page: Page) => page.evaluate((): [number, number] => { const s = document.getElementById('stage')!.getBoundingClientRect(), [x1, y1, x2, y2] = document.querySelector('.dims path')!.getAttribute('d')!.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number); return [s.x + (x1 + x2) / 2, s.y + (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * 0.5]; });
const quiet = (page: Page) => emit(page, { type: 'output_audio_buffer.stopped' });

test('the picture follows his words', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await open(page); const price = await page.textContent('#pricebar strong'), log = page.locator('#talk-log');
  await begin(page); // the first design has drawers only in cell 1, and five shelves in cell 2
  await say(page, 'g0', 'באיזה גוון תרצו?'); await quiet(page); await spot(page, ''); await expect.poll(() => near(page)).toBeGreaterThan(0); await page.waitForTimeout(1500);
  const whole = await near(page);

  // On the word: not when the sentence begins, although its text is already here.
  await say(page, 'a1', 'אפשר לשים את כל הדברים הקטנים שלכם במגירות שבתא הימני');
  await page.waitForTimeout(700); await spot(page, ''); await spot(page, 'drawers:0'); await expect.poll(() => near(page)).toBeGreaterThan(whole * 1.15);
  await shot(page, 'drawers');
  // The text comes in pieces. "The shelves" alone would mean the cell before; nothing may light up until it says cell 2.
  await quiet(page); await page.evaluate(() => { const gl = document.querySelector<HTMLElement>('canvas.gl')!, w = window as unknown as { seen: string[] }; w.seen = []; new MutationObserver(() => w.seen.push(gl.dataset.spot!)).observe(gl, { attributeFilter: ['data-spot'] }); });
  await emit(page, { type: 'response.created' }, { type: 'output_audio_buffer.started' });
  for (const delta of ['המדפים', ' בתא', ' 2', ' מתאימים לבגדים']) { await emit(page, { type: 'response.output_audio_transcript.delta', item_id: 'd1', delta }); await page.waitForTimeout(150); }
  await spot(page, 'shelves:1'); expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen.filter((s) => s !== 'shelves:1'))).toEqual([]); await emit(page, { type: 'response.done', response: { output: [] } });
  // Two parts in one sentence are shown together, from a little further away.
  await quiet(page); await say(page, 'a2', 'מגירות בתא הימני, ומדפים בתא 2'); await spot(page, 'drawers:0 shelves:1'); await shot(page, 'two');
  // Interrupted: what was not heard is not shown.
  await emit(page, { type: 'output_audio_buffer.cleared' }); await say(page, 'a3', 'ועכשיו נעבור לדבר בנחת ובלי למהר על המדפים שבתא 2'); await emit(page, { type: 'output_audio_buffer.cleared' }); await page.waitForTimeout(600); await spot(page, 'drawers:0 shelves:1');
  // A size lights its line, with the whole wardrobe in view.
  await say(page, 'a4', 'רשמתי רוחב 240 סנטימטר'); await expect(page.locator('.dims g.lit')).toHaveText('240'); await spot(page, ''); await expect.poll(() => near(page)).toBeLessThan(whole * 1.02); await quiet(page); await shot(page, 'width');
  // The words stay in the conversation, and lead back to the part.
  await page.click('#talk-all'); await log.getByRole('button', { name: 'במגירות, הצגה בארון' }).click(); await spot(page, 'drawers:0'); await expect(page.locator('.dims g.lit')).toHaveCount(0); await expect(page.locator('#man-say')).toBeHidden(); await page.click('#talk-all');
  await expect(page.locator('#pricebar strong')).toHaveText(price!);
  // Motion stopped from the menu while the camera is close: it goes back at once, and the frame stays.
  await expect.poll(() => near(page)).toBeGreaterThan(whole * 1.15); await page.click('#access-open'); await page.click('#access-still'); await page.keyboard.press('Escape'); await expect.poll(() => near(page)).toBeLessThan(whole * 1.02); await spot(page, 'drawers:0');
  await page.click('#talk-end'); await spot(page, ''); expect(errors).toEqual([]);
});

test('the customer points too, and a new part is announced by its shadow', async ({ page }) => {
  await open(page); const gl = page.locator('canvas.gl'); let middle = await centre(page);
  await page.mouse.click(...middle); await expect(page.locator('#cell1')).toHaveClass(/on/); await spot(page, ''); // no conversation: a click only chooses the cell
  await begin(page); await page.waitForTimeout(1200); middle = await centre(page); await page.mouse.click(...middle); await expect(gl).toHaveAttribute('data-spot', /^\w+:1$/);
  const told = async () => (await fake(page)).sent.filter((e) => e.item?.role === 'system' && e.item.content![0].text.includes('לחץ בארון')).length;
  expect(await told()).toBe(1); await page.waitForTimeout(1300);

  await page.click('#doors'); await expect(page.locator('#doors')).toHaveText('הצגת הפנים');
  await ask(page, 'update_section', { section: 1, hanging_rod: true, shelves: 1, drawers: 3 });
  await expect(gl).toHaveAttribute('data-ghost', /\d/); await spot(page, 'drawers:0'); await expect(gl).not.toHaveAttribute('data-ghost', /./); await expect(page.locator('#drawers0')).toHaveValue('3');
  await shot(page, 'doors'); // only the doors of that cell are open
  // Turned by hand while he still speaks: the camera stays with the customer until the subject changes.
  await say(page, 'b1', 'מגירות בתא הימני. ואז אפשר לדבר גם על מה שיש לנו למעלה, המוט בתא הימני'); await page.waitForTimeout(500);
  await page.mouse.move(...middle); await page.mouse.down(); await page.mouse.move(middle[0] + 60, middle[1], { steps: 4 }); await page.mouse.up(); await spot(page, 'drawers:0');
  await spot(page, 'rod:0'); await quiet(page); await shot(page, 'rod');
  await page.click('[data-step="shelves1:1"]'); await spot(page, ''); // the customer moved on to something else
});

test('without motion: the frame and a label, and the camera stays', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await begin(page);
  await say(page, 'c0', 'באיזה גוון?'); await quiet(page); await spot(page, ''); await page.waitForTimeout(300); const whole = await near(page);
  await say(page, 'c1', 'המגירות בתא הימני'); await spot(page, 'drawers:0'); await expect(page.locator('#spot')).toHaveText('המגירות, תא 1'); await page.waitForTimeout(500); expect(Math.abs(await near(page) - whole)).toBeLessThan(5);
  await shot(page, 'calm');
});
