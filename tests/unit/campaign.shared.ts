import { describe, expect, it } from 'vitest';
import { CAMPAIGN } from '../../src/content/campaign';
import type { HeroId } from '../../src/sim/types';
import { playLevel } from './bot';

/** Cada héroe tiene su propio archivo para que Vitest los reparta entre los núcleos del equipo. */
export function campaignSuite(hero: HeroId): void {
  describe(`Campaña completa con ${hero}`, () => {
    for (const level of CAMPAIGN)
      it(`${level.id} ${level.name}: se cruza y se vence al jefe`, () => {
        const goal = level.boss ? 'clear' : 'exit',
          ends: string[] = [];
        for (const seed of [1, 2, 3]) {
          const r = playLevel(level.id, hero, seed);
          ends.push(r.world.done);
          // En el nivel 3 el robot a veces encuentra la grieta secreta: también es una salida válida.
          expect(level.id === 3 ? [goal, 'rift'] : [goal], `semilla ${seed}: ${r.target}`).toContain(
            r.world.done,
          );
        }
        expect(ends).toContain(goal);
      });
  });
}
