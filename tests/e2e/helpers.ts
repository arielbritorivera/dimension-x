import { expect, type Page } from '@playwright/test';
import type { Game } from '../../src/app/game';

declare global {
  interface Window {
    dimensionX: Game;
  }
}
/** Abre el juego y falla si aparece cualquier error de página durante la prueba. */
export async function open(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await ready(page, 'title');
  return errors;
}
export const ready = (page: Page, name: string): Promise<unknown> =>
  page.waitForFunction((n) => document.body.dataset['ready'] === n, name, { timeout: 30000 });
export const phase = (page: Page, name: string): Promise<unknown> =>
  page.waitForFunction((n) => window.dimensionX.phase === n, name, { timeout: 20000 });
/** Entra en un nivel por un punto de control, como al pulsar CONTINUAR. */
export async function enter(page: Page, level: number, checkpoint: number, heroes = ['axel']): Promise<void> {
  await page.evaluate(
    ({ level, checkpoint, heroes }) => {
      const g = window.dimensionX;
      g.run = {
        members: heroes.map((hero) => ({
          hero: hero as 'axel',
          lives: 3,
          weapons: [{ id: 'spread' as const, level: 3 }],
          slot: 0,
        })),
        level,
        checkpoint,
        score: 1000,
        difficulty: 1,
        time: 0,
        hurt: 0,
        continues: 0,
        back: null,
      };
      g.enter(level, checkpoint, false);
    },
    { level, checkpoint, heroes },
  );
  await ready(page, `level-${level}`);
  await phase(page, 'play');
}
/** Pone al héroe en la entrada de la arena y espera a que el jefe esté activo. */
export async function meetBoss(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window.dimensionX.world,
      p = w?.players[0],
      a = w?.level.arena;
    if (!p || !a) throw new Error('sin arena');
    p.place(a.x - 20, a.y);
    p.inv = 1e6;
  });
  await page.keyboard.down('KeyD');
  await page.waitForFunction(() => window.dimensionX.world?.boss, null, { timeout: 15000 });
  await page.keyboard.up('KeyD');
  await page.waitForFunction(() => window.dimensionX.world?.boss?.active, null, { timeout: 15000 });
}
export const clean = (errors: string[]): void => expect(errors).toEqual([]);
