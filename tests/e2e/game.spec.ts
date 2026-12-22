import { expect, test } from '@playwright/test';
import { clean, enter, meetBoss, open, phase, ready } from './helpers';

test('nueva partida: menú, héroe, prólogo, radio y nivel jugable', async ({ page }) => {
  const errors = await open(page);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'NUEVA PARTIDA' }).click();
  await page.getByRole('button', { name: /^NOVA/ }).click();
  await expect(page.locator('.cinema')).toBeVisible();
  await page.getByRole('button', { name: 'SALTAR' }).click();
  await ready(page, 'level-1');
  await expect(page.locator('.radio .who')).toHaveText('DRA. VEGA');
  // Un toque completa la frase y el siguiente avanza: ahora debe responder NOVA, la elegida.
  await page.locator('.radio').click();
  await expect(page.locator('.radio p')).toContainText('NOVA, aquí laboratorio Helix');
  await page.locator('.radio').click();
  await expect(page.locator('.radio .who')).toHaveText('NOVA');
  await page.getByRole('button', { name: 'SALTAR' }).click();
  await phase(page, 'play');
  const x = await page.evaluate(() => window.dimensionX.world?.players[0]?.x ?? 0);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyJ');
  await page.waitForFunction((x0) => (window.dimensionX.world?.players[0]?.x ?? 0) > x0 + 80, x);
  expect(await page.evaluate(() => window.dimensionX.world?.bullets.length)).toBeGreaterThan(0);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('KeyJ');
  await expect(page.locator('.hud')).toContainText('NOVA');
  clean(errors);
});

test('la pausa detiene el tiempo y permite continuar', async ({ page }) => {
  const errors = await open(page);
  await enter(page, 1, 0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'PAUSA' })).toBeVisible();
  const t = await page.evaluate(() => window.dimensionX.world?.t);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.dimensionX.world?.t)).toBe(t);
  await page.keyboard.press('Enter');
  await page.waitForFunction((n) => (window.dimensionX.world?.t ?? 0) > (n ?? 0) + 10, t);
  clean(errors);
});

test('vencer a un jefe a tiros abre los resultados y la siguiente dimensión', async ({ page }) => {
  const errors = await open(page);
  await enter(page, 1, 99);
  await meetBoss(page);
  await expect(page.locator('.bossbar')).toContainText('TYRANT');
  await page.evaluate(() => {
    const b = window.dimensionX.world?.boss;
    if (b) b.hp = 6;
  });
  await page.keyboard.down('KeyJ');
  // El jefe se mueve: se gira hacia él hasta que cae.
  await page.waitForFunction(
    () => {
      const w = window.dimensionX.world,
        p = w?.players[0];
      if (w?.boss && p) {
        p.dir = w.boss.x > p.x ? 1 : -1;
      }
      return w?.done === 'clear';
    },
    null,
    { timeout: 40000, polling: 50 },
  );
  await page.keyboard.up('KeyJ');
  await expect(page.getByRole('heading', { name: 'FRAGMENTO RECUPERADO' })).toBeVisible();
  expect(await page.evaluate(() => window.dimensionX.save.data.unlocked)).toBe(2);
  expect(await page.evaluate(() => window.dimensionX.save.data.achievements)).toContain('first');
  await page.getByRole('button', { name: 'SIGUIENTE DIMENSIÓN' }).click();
  await ready(page, 'level-2');
  await expect(page.locator('.radio')).toContainText('DRA. VEGA');
  clean(errors);
});

test('el jefe final tiene tres fases y lleva al final, los créditos y el ranking', async ({ page }) => {
  const errors = await open(page);
  await enter(page, 10, 99);
  await meetBoss(page);
  const phases = await page
    .evaluate(async () => {
      const seen = new Set<number>(),
        w = window.dimensionX.world;
      if (!w?.boss) return [];
      const until = Date.now() + 40000;
      while (!w.done && Date.now() < until) {
        const b = w.boss;
        seen.add(b.phase);
        if (b.active) b.damage(w, 40, b.x, b.y, true);
        await new Promise((r) => setTimeout(r, 30));
      }
      return [...seen];
    })
    .catch((e: Error) => [e.message]);
  expect(phases).toEqual([1, 2, 3]);
  await page.getByRole('button', { name: 'FINAL' }).click();
  await expect(page.locator('.cinema')).toBeVisible();
  await page.getByRole('button', { name: 'SALTAR' }).click();
  await expect(page.getByRole('heading', { name: 'REALIDAD RESTAURADA' })).toBeVisible();
  await page.getByRole('button', { name: 'CONTINUAR' }).click();
  await page.getByLabel('Tu nombre').fill('ariel');
  await page.keyboard.press('Enter');
  await expect(page.locator('tr.me')).toContainText('ARIEL');
  clean(errors);
});

test('la grieta del nivel 3 lleva a la Dimensión 0 y devuelve al nivel 3', async ({ page }) => {
  const errors = await open(page);
  await enter(page, 3, 0);
  await page.evaluate(() => {
    const w = window.dimensionX.world,
      r = w?.props.find((p) => p.kind === 'rift');
    if (r) w?.players[0]?.place(r.x, r.y);
    w?.snapCamera();
  });
  await ready(page, 'level-11');
  expect(await page.evaluate(() => window.dimensionX.save.data.achievements)).toContain('rift');
  await page.getByRole('button', { name: 'SALTAR' }).click();
  await phase(page, 'play');
  await page.evaluate(() => {
    const w = window.dimensionX.world;
    if (w) {
      w.enemies = [];
      w.players[0]?.place(w.level.end.x, w.level.end.y);
      w.snapCamera();
    }
  });
  await page.getByRole('button', { name: 'SIGUIENTE DIMENSIÓN' }).click({ timeout: 20000 });
  await ready(page, 'level-3');
  expect(await page.evaluate(() => window.dimensionX.world?.checkpoint)).toBeGreaterThan(0);
  clean(errors);
});

test('guardar, recargar la página y continuar en el punto de control', async ({ page }) => {
  const errors = await open(page);
  await enter(page, 4, 0);
  await page.evaluate(() => {
    const w = window.dimensionX.world,
      c = w?.level.checkpoints[1];
    if (c) w?.players[0]?.place(c.x + 10, c.y);
    w?.snapCamera();
  });
  await page.waitForFunction(() => window.dimensionX.save.data.run?.checkpoint === 1);
  await page.reload();
  await ready(page, 'title');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /CONTINUAR/ }).click();
  await ready(page, 'level-4');
  expect(await page.evaluate(() => window.dimensionX.world?.checkpoint)).toBe(1);
  clean(errors);
});

test('cooperativo: cada jugador mueve a su héroe', async ({ page }) => {
  const errors = await open(page);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /COOPERATIVO/ }).click();
  await page.getByRole('button', { name: /^AXEL/ }).click();
  await expect(page.getByRole('heading', { name: /JUGADOR 2/ })).toBeVisible();
  await page.getByRole('button', { name: /^TITAN/ }).click();
  await page.getByRole('button', { name: 'SALTAR' }).click();
  await ready(page, 'level-1');
  await page.getByRole('button', { name: 'SALTAR' }).click();
  await phase(page, 'play');
  const pos = (): Promise<number[]> =>
    page.evaluate(() => window.dimensionX.world?.players.map((p) => p.x) ?? []);
  const a = await pos();
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(700);
  const b = await pos();
  await page.keyboard.up('ArrowRight');
  expect(b[0]).toBeCloseTo(a[0] ?? 0, 0);
  expect(b[1]).toBeGreaterThan((a[1] ?? 0) + 20);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  const c = await pos();
  await page.keyboard.up('KeyD');
  expect(c[0]).toBeGreaterThan((b[0] ?? 0) + 20);
  clean(errors);
});

test('un mando controla menús y héroe', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = {
      index: 0,
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      vibrationActuator: null,
    };
    Object.assign(window, { pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  const errors = await open(page),
    tap = async (i: number): Promise<void> => {
      await page.evaluate((n) => {
        (window as unknown as { pad: { buttons: object[] } }).pad.buttons[n] = {
          pressed: true,
          value: 1,
          touched: true,
        };
      }, i);
      await page.waitForTimeout(90);
      await page.evaluate((n) => {
        (window as unknown as { pad: { buttons: object[] } }).pad.buttons[n] = {
          pressed: false,
          value: 0,
          touched: false,
        };
      }, i);
      await page.waitForTimeout(250);
    };
  await tap(0);
  await expect(page.getByRole('button', { name: 'NUEVA PARTIDA' })).toBeFocused();
  await tap(13);
  await expect(page.getByRole('button', { name: /COOPERATIVO/ })).toBeFocused();
  await tap(12);
  await tap(0);
  await expect(page.getByRole('heading', { name: 'ELIGE A TU HÉROE' })).toBeVisible();
  await enter(page, 1, 0);
  const x = await page.evaluate(() => window.dimensionX.world?.players[0]?.x ?? 0);
  await page.evaluate(() => {
    (window as unknown as { pad: { axes: number[] } }).pad.axes[0] = 1;
  });
  await page.waitForFunction((x0) => (window.dimensionX.world?.players[0]?.x ?? 0) > x0 + 40, x);
  await page.evaluate(() => {
    (window as unknown as { pad: { axes: number[] } }).pad.axes[0] = 0;
  });
  await tap(9);
  await expect(page.getByRole('heading', { name: 'PAUSA' })).toBeVisible();
  clean(errors);
});

test('el código secreto libera a ECHO y las opciones se guardan', async ({ page }) => {
  const errors = await open(page);
  for (const k of [
    'ArrowUp',
    'ArrowUp',
    'ArrowDown',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowLeft',
    'ArrowRight',
    'KeyB',
    'KeyA',
  ])
    await page.keyboard.press(k);
  await page.getByRole('button', { name: 'SALTAR' }).click();
  await expect(page.getByRole('button', { name: /^ECHO/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'OPCIONES' }).click();
  await page.getByLabel('Música').fill('3');
  await page.reload();
  await ready(page, 'title');
  expect(
    await page.evaluate(() => [window.dimensionX.save.data.settings.music, window.dimensionX.save.data.echo]),
  ).toEqual([3, true]);
  clean(errors);
});

test('quedarse sin vidas: fin de partida y continuar', async ({ page }) => {
  const errors = await open(page);
  await enter(page, 1, 1);
  await page.evaluate(() => {
    const w = window.dimensionX.world,
      p = w?.players[0];
    if (w && p) {
      p.member.lives = 1;
      p.inv = 0;
      w.hurt(p, 99, 0, true);
    }
  });
  await page.getByRole('button', { name: 'GUARDAR MARCA' }).click({ timeout: 15000 });
  await page.getByRole('button', { name: 'VOLVER' }).click();
  await expect(page.getByRole('heading', { name: 'SEÑAL PERDIDA' })).toBeVisible();
  await page.getByRole('button', { name: /CONTINUAR/ }).click();
  await phase(page, 'play');
  expect(
    await page.evaluate(() => [
      window.dimensionX.world?.checkpoint,
      window.dimensionX.run?.members[0]?.lives,
    ]),
  ).toEqual([1, 3]);
  clean(errors);
});
