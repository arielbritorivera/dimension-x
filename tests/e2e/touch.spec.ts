import { expect, test } from '@playwright/test';
import { clean, enter, open } from './helpers';

test('los controles táctiles mueven, saltan y pausan', async ({ page }) => {
  const errors = await open(page);
  await enter(page, 1, 0);
  await expect(page.locator('.touch')).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: { x: number; y: number; id: number }[],
  ): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const x = await page.evaluate(() => window.dimensionX.world?.players[0]?.x ?? 0);
  await touch('touchStart', [{ x: 120, y: 260, id: 1 }]);
  await touch('touchMove', [{ x: 170, y: 256, id: 1 }]);
  await page.waitForFunction((x0) => (window.dimensionX.world?.players[0]?.x ?? 0) > x0 + 60, x);
  const jump = await page.locator('.tb.jump').boundingBox();
  if (!jump) throw new Error('sin botón');
  await touch('touchStart', [
    { x: 170, y: 256, id: 1 },
    { x: jump.x + 40, y: jump.y + 40, id: 2 },
  ]);
  await page.waitForFunction(() => window.dimensionX.world?.players[0]?.ground === false);
  await touch('touchEnd', []);
  expect(await page.evaluate(() => Object.values(window.dimensionX.input.touch).some(Boolean))).toBe(false);
  await page.getByRole('button', { name: 'Pausa' }).tap();
  await expect(page.getByRole('heading', { name: 'PAUSA' })).toBeVisible();
  for (const b of await page.locator('.pause .item').all())
    expect((await b.boundingBox())?.height).toBeGreaterThanOrEqual(43);
  expect(await page.evaluate(() => window.dimensionX.audio.state)).toBe('activo');
  clean(errors);
});
