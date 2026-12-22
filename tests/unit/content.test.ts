import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEMES } from '../../src/art/themes';
import { SFX } from '../../src/audio/sfx';
import { AMBIENCE, SONGS } from '../../src/audio/songs';
import { CAMPAIGN } from '../../src/content/campaign';
import { TileMap } from '../../src/sim/physics';
import { VIEW_H, VIEW_W } from '../../src/sim/types';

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
