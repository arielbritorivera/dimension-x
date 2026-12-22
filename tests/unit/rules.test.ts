import { describe, expect, it } from 'vitest';
import { levelDef } from '../../src/content/campaign';
import { newMember } from '../../src/sim/player';
import { noButtons, type Buttons, type Difficulty, type HeroId } from '../../src/sim/types';
import { World } from '../../src/sim/world';

const world = (heroes: HeroId[] = ['axel'], level = 1, checkpoint = 0, difficulty: Difficulty = 1): World => {
  const w = new World(levelDef(level), heroes.map(newMember), difficulty, 7, checkpoint);
  w.enemies = [];
  for (const p of w.players) p.inv = 0;
  return w;
};
const press = (...k: (keyof Buttons)[]): Buttons => {
  const b = noButtons();
  for (const q of k) b[q] = true;
  return b;
};
const run = (w: World, n: number, a = noButtons(), b = noButtons()): string[] => {
  const seen: string[] = [];
  for (let i = 0; i < n && !w.done; i++) {
    w.update([a, b]);
    seen.push(...w.events.map((e) => e.type));
    w.events.length = 0;
  }
  return seen;
};
const first = (w: World) => {
  const p = w.players[0];
  if (!p) throw new Error('sin jugador');
  return p;
};
const foeShot = (w: World): void => {
  const p = first(w);
  w.shoot({ kind: 'orb', team: 'foe', x: p.x + 60, y: p.y - 20, vx: -5, vy: 0 });
};

describe('Movimiento', () => {
  it('camina, se agacha y salta', () => {
    const w = world(),
      p = first(w),
      x = p.x;
    run(w, 30, press('right'));
    expect(p.x).toBeGreaterThan(x + 30);
    run(w, 20, press('down'));
    expect(p.crouch).toBe(true);
    expect(p.h).toBe(p.def.crouchH);
    run(w, 10);
    const y = p.y;
    let top = y;
    for (let i = 0; i < 30; i++) {
      run(w, 1, press('jump'));
      top = Math.min(top, p.y);
    }
    expect(y - top).toBeGreaterThan(48);
  });
  it('dispara en ocho direcciones', () => {
    const w = world(),
      p = first(w),
      angles = new Set<number>();
    for (const k of [
      ['right'],
      ['left'],
      ['up'],
      ['up', 'right'],
      ['up', 'left'],
      ['down', 'right', 'lock'],
      ['down', 'left', 'lock'],
      ['down', 'lock'],
    ] as (keyof Buttons)[][]) {
      run(w, 3, press(...k));
      angles.add(Math.round(((p.aim * 180) / Math.PI + 360) % 360));
    }
    expect(angles.size).toBeGreaterThanOrEqual(7);
  });
  it('dejar de pulsar corta el salto', () => {
    const height = (hold: number): number => {
      const w = world(),
        p = first(w);
      run(w, 10);
      const y = p.y;
      let top = y;
      for (let i = 0; i < 50; i++) {
        run(w, 1, i < hold ? press('jump') : noButtons());
        top = Math.min(top, p.y);
      }
      return y - top;
    };
    expect(height(30)).toBeGreaterThan(height(3) + 15);
  });
});

describe('Los héroes se juegan distinto', () => {
  it('AXEL absorbe un disparo con el escudo y contraataca', () => {
    const w = world(['axel']),
      p = first(w),
      hp = p.hp;
    run(w, 2, press('special'));
    foeShot(w);
    const seen = run(w, 160);
    expect(p.hp).toBe(hp);
    expect(seen).toContain('absorb');
    expect(seen).toContain('counter');
  });
  it('NOVA salta dos veces y su dash atraviesa balas', () => {
    const w = world(['nova']),
      p = first(w);
    run(w, 10);
    run(w, 8, press('jump'));
    run(w, 6);
    expect(run(w, 3, press('jump'))).toContain('airjump');
    run(w, 90);
    const hp = p.hp;
    foeShot(w);
    run(w, 6);
    expect(run(w, 10, press('special'))).toContain('dash');
    expect(p.hp).toBe(hp);
  });
  it('AXEL no tiene doble salto', () => {
    const w = world(['axel']);
    run(w, 10);
    run(w, 8, press('jump'));
    run(w, 6);
    expect(run(w, 3, press('jump'))).not.toContain('airjump');
  });
  it('la onda de TITAN borra las balas enemigas', () => {
    const w = world(['titan']);
    run(w, 10);
    foeShot(w);
    expect(run(w, 6, press('special'))).toContain('shockwave');
    expect(w.bullets.filter((b) => b.team === 'foe')).toHaveLength(0);
  });
  it('ECHO vuelve al lugar donde estaba', () => {
    const w = world(['echo']),
      p = first(w),
      x = p.x;
    run(w, 90, press('right'));
    const far = p.x;
    expect(run(w, 4, press('special'))).toContain('rewind');
    expect(p.x).toBeLessThan(far - 60);
    expect(Math.abs(p.x - x)).toBeLessThan(90);
  });
  it('vida, velocidad y potencia son diferentes', () => {
    const f = (h: HeroId): string => {
      const d = first(world([h])).def;
      return `${d.hp}/${d.speed}/${d.power}`;
    };
    expect(new Set((['axel', 'nova', 'titan', 'echo'] as HeroId[]).map(f)).size).toBe(4);
  });
});

describe('Daño, vidas y puntos de control', () => {
  it('tras un golpe hay invulnerabilidad temporal', () => {
    const w = world(),
      p = first(w),
      hp = p.hp;
    w.hurt(p, 1, 0);
    w.hurt(p, 1, 0);
    expect(p.hp).toBe(hp - 1);
    run(w, 120);
    w.hurt(p, 1, 0);
    expect(p.hp).toBe(hp - 2);
  });
  it('empieza con 3 vidas, reaparece en el punto de control y termina al agotarlas', () => {
    const w = world(['axel'], 1, 1),
      p = first(w),
      cp = w.level.checkpoints[1];
    expect(p.member.lives).toBe(3);
    expect(p.x).toBeCloseTo(cp?.x ?? 0, 0);
    p.place(p.x + 200, p.y);
    w.hurt(p, 99, 0);
    run(w, 112);
    expect(p.member.lives).toBe(2);
    expect(p.state).toBe('play');
    expect(p.hp).toBe(p.maxHp);
    expect(Math.abs(p.x - (cp?.x ?? 0))).toBeLessThan(5);
    for (let i = 0; i < 2; i++) {
      p.inv = 0;
      w.hurt(p, 99, 0);
      run(w, 115);
    }
    expect(w.done).toBe('over');
  });
  it('en cooperativo, quien cae puede tomar una vida de su compañero', () => {
    const w = world(['axel', 'nova']),
      [a, b] = w.players;
    if (!a || !b) throw new Error();
    b.member.lives = 1;
    w.hurt(b, 99, 0);
    run(w, 115);
    expect(b.state).toBe('out');
    expect(w.done).toBe('');
    run(w, 2, noButtons(), press('fire'));
    expect(b.state).toBe('play');
    expect(a.member.lives).toBe(2);
    expect(b.member.lives).toBe(1);
  });
  it('la dificultad cambia la resistencia', () => {
    const hp = (d: Difficulty): number => first(world(['axel'], 1, 0, d)).maxHp;
    expect(hp(0)).toBeGreaterThan(hp(1));
    expect(hp(1)).toBeGreaterThan(hp(2));
  });
});

describe('Armas y objetos', () => {
  for (const kind of ['pulse', 'spread', 'laser', 'flame', 'rocket'] as const)
    it(`el arma ${kind} dispara y hace daño`, () => {
      const w = world(),
        p = first(w);
      p.member.weapons = [{ id: kind, level: 1 }];
      const seen = run(w, 40, press('fire'));
      expect(seen).toContain('fire');
      expect(
        w.bullets.some((b) => b.team === 'hero' && b.dmg > 0) ||
          seen.includes('spark') ||
          seen.includes('explode'),
      ).toBe(true);
    });
  const give = (w: World, kind: 'speed' | 'armor' | 'life' | 'heal' | 'laser'): void => {
    const p = first(w);
    w.items.push({ id: 9e5, kind, x: p.x, y: p.y - 12, vy: 0, t: 0, still: true });
    run(w, 3);
  };
  it('la velocidad acelera de verdad', () => {
    const dist = (boost: boolean): number => {
      const w = world();
      if (boost) give(w, 'speed');
      const p = first(w),
        x = p.x;
      run(w, 40, press('right'));
      return p.x - x;
    };
    expect(dist(true)).toBeGreaterThan(dist(false) * 1.1);
  });
  it('la protección absorbe un golpe', () => {
    const w = world(),
      p = first(w);
    give(w, 'armor');
    const hp = p.hp,
      n = p.armor;
    expect(n).toBeGreaterThan(0);
    w.hurt(p, 1, 0);
    expect(p.hp).toBe(hp);
    expect(p.armor).toBe(n - 1);
  });
  it('la vida extra y la curación funcionan', () => {
    const w = world(),
      p = first(w);
    give(w, 'life');
    expect(p.member.lives).toBe(4);
    p.hp = 1;
    give(w, 'heal');
    expect(p.hp).toBeGreaterThan(1);
  });
  it('un arma nueva se equipa y se puede cambiar', () => {
    const w = world(),
      p = first(w);
    give(w, 'laser');
    expect(p.weapon.id).toBe('laser');
    run(w, 2, press('swap'));
    expect(p.weapon.id).toBe('pulse');
  });
});

it('la simulación es determinista: misma semilla, mismo resultado', () => {
  const play = (): string => {
    const w = new World(levelDef(1), [newMember('axel')], 1, 42);
    for (let i = 0; i < 900; i++) {
      w.update([press('right', 'fire')]);
      w.events.length = 0;
    }
    const p = first(w);
    return `${p.x}|${p.y}|${w.score}|${w.enemies.length}`;
  };
  expect(play()).toBe(play());
});

describe('Trato justo', () => {
  it('tras morder, el rapaz se aparta aunque el héroe esté contra un muro', () => {
    let touching = 0;
    for (let gap = 40; gap <= 100; gap += 10) {
      const w = world(['axel']),
        p = first(w);
      p.place(p.x + 130, p.y);
      p.inv = 0;
      const wall = Math.floor(p.x / 16) + 2,
        row = Math.floor(p.y / 16);
      for (let r = row - 6; r < row; r++) w.map.set(wall, r, 1);
      const e = w.spawn('raptor', p.x - gap, p.y);
      e.awake = true;
      let bitten = false;
      for (let i = 0; i < 200 && !bitten; i++) bitten = run(w, 1).includes('hurt');
      expect(bitten, `distancia ${gap}`).toBe(true);
      run(w, 25);
      for (let i = 0; i < 40; i++) {
        run(w, 1);
        if (Math.abs(e.x - p.x) < 40) touching++;
      }
    }
    // 7 encuentros × 40 pasos: encima del héroe, menos de una décima parte del tiempo.
    expect(touching).toBeLessThan(28);
  });
});
