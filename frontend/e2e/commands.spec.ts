import { expect, test } from '@playwright/test';

/* The browser's recognition is replaced by a stand-in that "hears" what the test says. */
test('spoken commands press the planner buttons', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    (window as any).webkitSpeechRecognition = class {
      onresult: any; onend: any;
      start() { (window as any).say = (t: string) => this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }); }
      stop() { this.onend?.(); }
    };
    (window as any).SpeechRecognition = (window as any).webkitSpeechRecognition;
  });
  await page.goto('/#start');
  await page.fill('#name', 'פקודות ' + Date.now()); await page.fill('#phone', '050-1234567'); await page.check('#ok');
  await page.click('#begin .go'); await page.click('#noa-skip');
  await expect(page.locator('#width')).toHaveValue('240', { timeout: 20_000 });
  const say = (t: string) => page.evaluate((s) => (window as any).say(s), t);
  await page.click('#commands'); await expect(page.locator('#commands')).toHaveAttribute('aria-pressed', 'true');

  await expect(page.locator('#cmds button')).toHaveCount(8);
  await say('תסגור את הדלתות');
  await expect(page.locator('[data-cmd="1"]')).toHaveClass(/lit/);
  await expect(page.locator('#doors')).toHaveText('הצגת הפנים'); await expect(page.locator('#doors')).toHaveClass(/lit/);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/commands.png` });
  await say('תסגור את הדלתות'); // already shut: stays shut
  await expect(page.locator('#doors')).toHaveText('הצגת הפנים');
  await say('תפתח דלתות'); await expect(page.locator('#doors')).toHaveText('עם דלתות');
  await say('תוריד את הבגדים'); await expect(page.locator('#clothes')).toHaveText('הצגת בגדים');
  await say('תראה לי בגדים'); await expect(page.locator('#clothes')).toHaveText('הסתרת בגדים');
  await say('תדליק את האור'); await expect(page.locator('#light')).toHaveAttribute('aria-pressed', 'true');
  await say('לסיכום'); await expect(page.locator('#commands')).toHaveCount(0);
  expect(errors).toEqual([]);
});
