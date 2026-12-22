import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEMES } from '../../src/art/themes';
import { SFX } from '../../src/audio/sfx';
import { AMBIENCE, SONGS } from '../../src/audio/songs';
import { CAMPAIGN, type LevelDef } from '../../src/content/campaign';
import { HEROES } from '../../src/content/heroes';
import { perform } from '../../src/content/story';
import { TileMap } from '../../src/sim/physics';
import { VIEW_H, VIEW_W, type HeroId } from '../../src/sim/types';
import { bossPart } from '../../src/art/bosses';
import { createBoss, type BossId } from '../../src/sim/bosses';
import { PROLOGUE, SECRET, ending } from '../../src/ui/cinema';

const levels = CAMPAIGN.map((def) => ({ def, level: def.build() })),
  main = levels.filter((l) => l.def.id <= 10);
describe('Contenido de la campaña', () => {
  it('hay 10 niveles con jefe, tema, mecánica e historia propios', () => {
    expect(main).toHaveLength(10);
    for (const key of ['boss', 'theme', 'mechanic', 'name'] as const)
      expect(new Set(main.map((l) => l.def[key])).size).toBe(10);
    for (const { def } of main) {
      expect(def.boss).toBeTruthy();
      expect(def.intro.length).toBeGreaterThan(1);
    }
  });
  it('hay al menos 8 tipos de enemigo y cada nivel combina varios', () => {
    expect(new Set(levels.flatMap((l) => l.level.enemies.map((e) => e.type))).size).toBeGreaterThanOrEqual(8);
    const mixes = main.map((l) => [...new Set(l.level.enemies.map((e) => e.type))].sort().join());
    expect(new Set(mixes).size).toBe(10);
    for (const m of mixes) expect(m.split(',').length).toBeGreaterThanOrEqual(3);
  });
  it('cada nivel tiene puntos de control, secretos y objetos destructibles', () => {
    for (const { def, level } of main) {
      expect(level.checkpoints.length, def.name).toBeGreaterThanOrEqual(3);
      expect(level.items.filter((i) => i.kind === 'shard').length, def.name).toBeGreaterThanOrEqual(1);
      expect(
        level.props.filter((p) => ['crate', 'barrel', 'pod', 'icicle'].includes(p.kind)).length,
        def.name,
      ).toBeGreaterThan(0);
    }
  });
  it('ningún enemigo espera en un foso sin sitio para esquivarlo', () => {
    for (const { def, level } of levels) {
      const map = new TileMap(level);
      for (const e of level.enemies) {
        const col = Math.floor(e.x / 16),
          row = Math.floor((e.y - 8) / 16);
        // Los que cuelgan del techo o vuelan no encierran a nadie.
        if (e.flip || TileMap.solid(map.at(col, row)) || !TileMap.solid(map.at(col, row + 1))) continue;
        const wall = (side: number): number => {
          for (let i = 1; i < 14; i++)
            if (TileMap.solid(map.at(col + side * i, row)) && TileMap.solid(map.at(col + side * i, row - 1)))
              return i;
          return 99;
        };
        expect(wall(-1) + wall(1) - 1, `${def.name}: ${e.type} en la columna ${col}`).toBeGreaterThanOrEqual(
          8,
        );
      }
    }
  });
  it('la arena de cada jefe cabe entera en pantalla', () => {
    for (const { def, level } of main) {
      const a = level.arena;
      expect(a, def.name).not.toBeNull();
      if (!a) continue;
      expect(a.x + VIEW_W).toBeLessThanOrEqual(level.cols * 16);
      expect(a.y).toBeGreaterThan(VIEW_H * 0.55);
    }
  });
});
describe('Música y sonido', () => {
  it('cada dimensión tiene canción y ambiente propios', () => {
    expect(new Set(CAMPAIGN.map((l) => THEMES[l.theme].song)).size).toBe(11);
    for (const l of CAMPAIGN) {
      expect(SONGS[THEMES[l.theme].song]).toBeDefined();
      expect(AMBIENCE[l.theme]).toBeDefined();
    }
    for (const s of ['title', 'boss', 'final', 'victory', 'gameover']) expect(SONGS[s]).toBeDefined();
  });
  it('las partituras tienen compases de 16 pasos', () => {
    for (const [name, s] of Object.entries(SONGS)) {
      expect(s.bass, name).toHaveLength(16);
      for (const p of [...s.lead, ...s.drums]) expect(p, name).toHaveLength(16);
    }
  });
  it('las melodías no se repiten entre canciones', () => {
    const all = Object.values(SONGS).map((s) => s.lead.join(''));
    expect(new Set(all).size).toBe(all.length);
  });
  it('todo suceso de la simulación tiene sonido', () => {
    const files = [
        ...readdirSync('src/sim')
          .filter((f) => f.endsWith('.ts'))
          .map((f) => `src/sim/${f}`),
        ...readdirSync('src/sim/bosses').map((f) => `src/sim/bosses/${f}`),
      ],
      names = new Set(
        files.flatMap((f) =>
          [...readFileSync(f, 'utf8').matchAll(/emit\('([a-z]+)'/g)].map((m) => m[1] ?? ''),
        ),
      );
    expect(names.size).toBeGreaterThan(50);
    expect([...names].filter((n) => !(n in SFX))).toEqual([]);
  });
});
describe('Historia', () => {
  const ids: HeroId[] = ['axel', 'nova', 'titan', 'echo'],
    names = ids.map((id) => HEROES[id].name),
    lines = CAMPAIGN.flatMap((l) => l.intro);
  it('en cada nivel solo habla el héroe con el que se juega', () => {
    for (const def of CAMPAIGN)
      for (const id of ids) {
        const heroes = perform(def.intro, [id])
          .map(([who]) => who)
          .filter((who) => names.includes(who));
        expect(heroes, `${def.name} con ${id}`).toEqual([HEROES[id].name]);
      }
  });
  it('en cooperativo responden los dos jugadores, en su orden', () => {
    for (const def of CAMPAIGN)
      expect(
        perform(def.intro, ['titan', 'nova'])
          .map(([who]) => who)
          .filter((who) => names.includes(who)),
        def.name,
      ).toEqual(['TITAN', 'NOVA']);
  });
  it('la doctora llama por su nombre a quien juega y le habla en singular o plural', () => {
    const [, solo] = perform((CAMPAIGN[0] as LevelDef).intro, ['nova'])[0] ?? [],
      [, duo] = perform((CAMPAIGN[0] as LevelDef).intro, ['nova', 'titan'])[0] ?? [];
    expect(solo).toMatch(/^NOVA, .*tú puedes/);
    expect(duo).toMatch(/^NOVA y TITAN, .*ustedes pueden/);
  });
  it('no quedan marcas sin resolver y cada héroe tiene frases propias', () => {
    for (const heroes of [['axel'], ['axel', 'echo']] as HeroId[][])
      for (const [, text] of perform(lines, heroes)) expect(text).not.toMatch(/[{}|]/);
    for (const l of lines) if (!Array.isArray(l)) expect(new Set(Object.values(l)).size).toBe(4);
  });
  it('el final lo protagoniza quien jugó', () => {
    for (const id of ids) {
      const speakers = ending([id]).flatMap((s) => (s.who ? [s.who] : []));
      expect(speakers).toEqual(['DRA. VEGA', HEROES[id].name]);
    }
  });
  it('los jefes de las escenas salen de cuerpo entero y con piezas que existen', () => {
    const cast = [...PROLOGUE, ...SECRET, ...ending(['axel'])]
      .flatMap((s) => s.actors)
      .filter((a) => a.kind === 'boss');
    expect(cast.map((a) => a.id)).toEqual(['rex', 'architect']);
    const parts = (id: string): string[] =>
      createBoss(id as BossId, 0, 0, 1, 1)
        .portrait()
        .map((p) => p.tex);
    for (const a of cast)
      for (const tex of parts(a.id)) expect(() => bossPart(tex, 0xffffff), `${a.id}: ${tex}`).not.toThrow();
    expect(parts('rex').sort()).toEqual([
      'rex-body',
      'rex-head',
      'rex-jaw',
      'rex-leg',
      'rex-leg',
      'rex-tail',
    ]);
    expect(parts('architect').sort()).toEqual(['arch-crown', 'arch-face', 'arch-hand', 'arch-hand']);
  });
});
