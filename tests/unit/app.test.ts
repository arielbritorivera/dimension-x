import { describe, expect, it } from 'vitest';
import { SecretCode } from '../../src/app/input';
import { ACHIEVEMENTS, betterRank, grade, levelAchievements, totalShards } from '../../src/app/progress';
import { SaveFile, freshSave, type Store } from '../../src/app/save';
import { levelDef } from '../../src/content/campaign';
import { newMember } from '../../src/sim/player';
import { World } from '../../src/sim/world';

const memory = (seed: Record<string, string> = {}): Store => ({
  getItem: (k) => seed[k] ?? null,
  setItem: (k, v) => {
    seed[k] = v;
  },
});
const entry = (score: number) => ({
  name: 'A',
  score,
  heroes: ['axel' as const],
  level: 1,
  difficulty: 1 as const,
  won: false,
});
describe('Guardado', () => {
  it('recupera lo guardado', () => {
    const s = memory(),
      a = new SaveFile(s);
    a.data.unlocked = 6;
    a.data.settings.music = 2;
    a.write();
    const b = new SaveFile(s);
    expect(b.data.unlocked).toBe(6);
    expect(b.data.settings.music).toBe(2);
  });
  it('sobrevive a datos dañados o a un navegador sin guardado', () => {
    expect(new SaveFile(memory({ 'dimension-x-v1': '{roto' })).data).toEqual(freshSave());
    const bad: Store = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(() => new SaveFile(bad).write()).not.toThrow();
  });
  it('el ranking ordena y conserva las 10 mejores', () => {
    const f = new SaveFile(memory());
    for (let i = 1; i <= 12; i++) f.rank(entry(i * 100));
    expect(f.data.ranking).toHaveLength(10);
    expect(f.data.ranking[0]?.score).toBe(1200);
    expect(f.qualifies(300)).toBe(false);
    expect(f.qualifies(5000)).toBe(true);
    expect(f.qualifies(0)).toBe(false);
  });
});
describe('Notas y logros', () => {
  const done = (id: number, hurt: number, combo: number): World => {
    const w = new World(levelDef(id), [newMember('axel')]);
    w.t = 60 * 120;
    w.stats.hurt = hurt;
    w.stats.bestCombo = combo;
    w.stats.shards = w.level.items.filter((i) => i.kind === 'shard').length;
    return w;
  };
  it('premia jugar bien', () => {
    expect(grade(done(1, 0, 20)).rank).toBe('S');
    expect(grade(done(1, 30, 0)).rank).toMatch(/[CD]/);
    expect(grade(done(1, 0, 20)).total).toBeGreaterThan(grade(done(1, 30, 0)).total);
    expect(betterRank('A', 'C')).toBe('A');
    expect(betterRank('B', 'S')).toBe('S');
  });
  it('entrega cada logro una sola vez', () => {
    const d = freshSave(),
      w = done(1, 0, 20),
      got = levelAchievements(d, w, grade(w), totalShards());
    expect(got).toEqual(expect.arrayContaining(['first', 'clean', 'rankS']));
    d.achievements.push(...got);
    expect(levelAchievements(d, w, grade(w), totalShards())).toEqual([]);
    for (const g of got) expect(ACHIEVEMENTS.some((a) => a.id === g)).toBe(true);
  });
});
describe('Código secreto', () => {
  const keys = [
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
    ],
    feed = (list: string[]): boolean => {
      const c = new SecretCode();
      return list.map((k) => c.feed(k)).some(Boolean);
    };
  it('se activa con teclado, mando y pantalla táctil', () => {
    expect(feed(keys)).toBe(true);
    expect(feed(['ArrowUp', ...keys])).toBe(true);
    expect(
      feed([
        'pad-up',
        'pad-up',
        'pad-down',
        'pad-down',
        'pad-left',
        'pad-right',
        'pad-left',
        'pad-right',
        'pad-back',
        'pad-ok',
      ]),
    ).toBe(true);
    expect(feed(['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'tap', 'tap'])).toBe(true);
  });
  it('no se activa con errores', () => {
    expect(feed(keys.slice(0, 9))).toBe(false);
    expect(feed([...keys.slice(0, 5), 'KeyX', ...keys.slice(5)])).toBe(false);
  });
});
