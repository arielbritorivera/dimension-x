import { describe, expect, it } from 'vitest';
import { CAMPAIGN } from '../../src/content/campaign';
import { newMember } from '../../src/sim/player';
import { World } from '../../src/sim/world';
import { Bot } from './bot';

describe('Campaña completa en cooperativo', () => {
  for (const def of CAMPAIGN)
    it(`${def.id} ${def.name}: dos jugadores llegan juntos al final`, () => {
      for (const seed of [5, 6, 7]) {
        const members = [newMember('nova'), newMember('titan')];
        const w = new World(def, members, 1, seed);
        const bots = w.players.map((p) => new Bot(w, p));
        while (!w.done && w.t < 60 * 60 * 12) {
          for (const p of w.players) p.hp = p.maxHp;
          for (const m of members) m.lives = 3;
          w.update(bots.map((b) => b.think()));
          for (const p of w.players)
            if (p.state === 'play' && w.map.solidAt(p.x, p.y - (p.h / 2) * p.grav))
              throw new Error(`${p.def.id} quedó dentro de una pared en ${p.x}, ${p.y}`);
          w.events.length = 0;
        }
        const where = w.players.map((p) => `${Math.round(p.x / 16)},${Math.round(p.y / 16)}`).join(' y ');
        expect(['clear', 'exit', 'rift'], `${w.mode} en ${where} de ${w.level.cols}`).toContain(w.done);
      }
    });
  it('quien se queda muy atrás reaparece junto a su compañero', () => {
    const w = new World(
      CAMPAIGN[0] as (typeof CAMPAIGN)[number],
      [newMember('axel'), newMember('nova')],
      1,
      1,
    );
    w.enemies = [];
    const [a, b] = w.players;
    if (!a || !b) throw new Error('faltan jugadores');
    a.place(a.x + 620, a.y);
    for (let i = 0; i < 130; i++) w.update([]);
    expect(Math.abs(a.x - b.x)).toBeLessThan(60);
  });
});
