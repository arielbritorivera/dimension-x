import type { Script } from './story';
import type { BossId } from '../sim/bosses';
import { LevelBuilder, type Level } from '../sim/level';
import { T } from '../sim/types';

export type ThemeId =
  | 'jungle'
  | 'neon'
  | 'crystal'
  | 'iron'
  | 'desert'
  | 'frozen'
  | 'inferno'
  | 'lab'
  | 'orbit'
  | 'void'
  | 'glitch';

export interface LevelDef {
  id: number;
  name: string;
  place: string;
  theme: ThemeId;
  boss: BossId | null;
  /** Mecánica exclusiva, explicada en una frase al empezar. */
  mechanic: string;
  /** Transmisión de radio que abre el nivel. Ver `story.ts`. */
  intro: Script;
  outro: string;
  gravity?: number;
  dark?: boolean;
  wind?: { power: number; period: number };
  build: () => Level;
}

const COLS = 420;

// Alturas de salto: AXEL y NOVA llegan a 4 casillas y TITAN también, por poco.
// Regla de diseño: en el camino principal, escalones de hasta 4 y fosos de hasta 4.

const primalEarth = (): Level =>
  new LevelBuilder(COLS, 28, 21)
    .flat(16)
    .start(-12)
    .prop('sign', -7, 0, { text: 'move' })
    .chips(1, 5)
    .prop('sign', 5, 0, { text: 'jump' })
    .flat(12)
    .rise(2)
    .flat(8)
    .rise(2)
    .flat(9)
    .prop('sign', -4, 0, { text: 'fire' })
    .foe('raptor', 6)
    .flat(12)
    .rise(-3)
    .flat(7)
    .prop('crate', -3, 0, { loot: 'spread' })
    .prop('sign', -6, 0, { text: 'aim' })
    .foe('talon', 8, 9)
    .flat(14)
    .prop('sign', -3, 0, { text: 'special' })
    .foe('raptor', 4)
    .foe('raptor', 8)
    .flat(12)
    .gap(3)
    .flat(8)
    .check(-6)
    // Puentes que se derrumban: la mecánica del nivel, primero sin peligro y luego sobre el vacío.
    .prop('sign', -3, 0, { text: 'crumble' })
    .prop('crumble', 1.5, 0, { w: 48 })
    .prop('crumble', 4.8, 0, { w: 48 })
    .prop('crumble', 8.1, 0, { w: 48 })
    .chips(2, 5, 2)
    .gap(10)
    .flat(10)
    .foe('spitter', -2)
    .plat(-7, 4, 5)
    .plat(-1, 8, 5)
    .item('shard', 1, 9)
    .rise(2)
    .flat(10)
    .foe('raptor', -2)
    .foe('talon', 2, 9)
    .prop('barrel', -5, 0)
    .rise(2)
    .flat(8)
    .ambush(
      -3,
      [
        ['raptor', -14, 2],
        ['raptor', 16, 2],
      ],
      [
        ['talon', 14, 10],
        ['talon', -14, 10],
        ['raptor', 17, 2],
      ],
    )
    .flat(8)
    .check(-4)
    .item('heal', -2)
    .rise(-2)
    .prop('crumble', 1.5, 0, { w: 40 })
    .prop('crumble', 5, 1, { w: 40 })
    .prop('crumble', 8.5, 2, { w: 40 })
    .prop('crumble', 12, 1, { w: 40 })
    .foe('talon', 8, 10)
    .gap(14, 4)
    .flat(19)
    .foe('spitter', -3)
    .foe('raptor', -5)
    .block(-13, 0, 2, 2)
    .item('speed', -12, 3)
    .rise(3)
    .flat(9)
    .foe('spitter', -2)
    .plat(-6, 4, 4)
    .item('laser', -4, 5)
    .rise(-4)
    .flat(6)
    .block(1, 0, 3, 5, T.BREAK)
    .flat(9)
    .prop('barrel', -9.5, 0)
    .item('shard', -1, 1)
    .foe('raptor', 6)
    .foe('raptor', 9)
    .foe('talon', 10, 8)
    .flat(16)
    .prop('crate', -4, 0, { loot: 'armor' })
    .arena([
      [4, 4, 6],
      [30, 4, 6],
    ])
    .build();

const neonRuins = (): Level =>
  new LevelBuilder(COLS, 34, 27)
    .flat(14)
    .start()
    .foe('trooper', 4)
    .flat(14)
    .foe('drone', 2, 8)
    .prop('crate', -4, 0, { loot: 'spread' })
    .rise(3)
    .flat(10)
    .foe('trooper', -2)
    .rise(3)
    .flat(10)
    .foe('sniper', -2)
    .prop('sign', -7, 0, { text: 'phase' })
    // Pasarelas de holograma que se encienden y se apagan al ritmo de la ciudad.
    .prop('phase', 2, 0, { w: 64, period: 200 })
    .prop('phase', 7, 1, { w: 64, period: 200, offset: 100 })
    .prop('phase', 12, 0, { w: 64, period: 200 })
    .chips(2, 7, 2)
    .gap(14)
    .flat(10)
    .check(-7)
    .foe('trooper', -2)
    .foe('drone', 3, 8)
    .plat(-6, 4, 5)
    .plat(-1, 8, 6)
    .foe('sniper', 2, 8)
    .item('shard', 4, 9)
    .flat(12)
    .rise(-4)
    .flat(12)
    .foe('bulwark', -3)
    .prop('barrel', -6, 0)
    .prop('barrel', -4.5, 0)
    // Tráfico: los coches voladores son el puente.
    .prop('mover', 2, 0, { w: 72, dx: 80, period: 240 })
    .prop('mover', 11, 0, { w: 72, dx: 80, period: 240, offset: 120 })
    .foe('drone', 10, 8)
    .gap(19)
    .flat(12)
    .check(-9)
    .foe('trooper', -2)
    .foe('trooper', 0)
    .ambush(
      -4,
      [
        ['trooper', 16, 1],
        ['drone', -14, 9],
      ],
      [
        ['bulwark', 17, 1],
        ['trooper', -15, 1],
      ],
      [
        ['drone', 14, 10],
        ['drone', -14, 10],
        ['trooper', 17, 1],
      ],
    )
    .flat(20)
    .item('heal', -14)
    .shaft(16, 12, 1)
    .chips(-10, 4, 2)
    .flat(12)
    .foe('sniper', -2)
    .foe('trooper', -4)
    .foe('turret', -5, 6)
    .prop('phase', 1.5, 1, { w: 72, period: 180 })
    .prop('phase', 5.5, 3, { w: 72, period: 180, offset: 60 })
    .prop('phase', 9.5, 5, { w: 72, period: 180, offset: 120 })
    .gap(12)
    .rise(5)
    .flat(9)
    .check(-5)
    .item('rocket', -2)
    .foe('drone', 2, 8)
    .foe('drone', 6, 8)
    .rise(-3)
    .flat(10)
    .foe('bulwark', -2)
    .block(1, 0, 3, 5, T.BREAK)
    .item('life', 2.6, 6)
    .rise(-3)
    .flat(12)
    .item('shard', -9, 9)
    .foe('trooper', -2)
    .rise(-3)
    .flat(12)
    .prop('crate', -5, 0, { loot: 'armor' })
    .arena([
      [3, 4, 7],
      [16, 7, 8],
      [30, 4, 7],
    ])
    .build();

const crystalAbyss = (): Level =>
  new LevelBuilder(COLS, 72, 16)
    .roof(12)
    .flat(14)
    .start()
    .prop('lamp', -4, 0)
    .prop('sign', -7, 0, { text: 'lamp' })
    .foe('crawler', 6)
    .flat(13)
    .foe('crawler', -2)
    .rise(-2)
    .flat(9)
    .prop('lamp', -2, 0)
    .prop('sign', -6, 0, { text: 'switch' })
    .prop('switch', 3, 1, { link: 1 })
    .prop('door', 7, 0, { w: 16, h: 176, link: 1 })
    .flat(12)
    .shaft(16, 16, -1)
    .flat(10)
    .prop('lamp', -7, 0)
    .check(-5)
    .foe('spitter', -1)
    .foe('turret', 5, 10, true)
    .foe('crawler', 6)
    .flat(14)
    .chips(1, 4, 3, 1)
    .gap(4, 3)
    .flat(7)
    .foe('crawler', -2)
    .gap(4, 3)
    .flat(8)
    .prop('crate', -4, 0, { loot: 'laser' })
    .foe('talon', 4, 8)
    .prop('lamp', 2, 0)
    .rise(3)
    .flat(12)
    .foe('splitter', -3)
    .block(-4, 3, 4, 1, T.BREAK)
    .item('shard', -2.5, 5)
    .shaft(18, 16, -1)
    .flat(9)
    .check(-5)
    .prop('lamp', -3, 0)
    .ambush(
      -1,
      [
        ['crawler', -14, 3],
        ['crawler', 14, 3],
        ['talon', 0, 9],
      ],
      [
        ['splitter', 14, 3],
        ['splitter', -14, 3],
      ],
    )
    .flat(14)
    .item('heal', -8)
    // Tras este muro frágil late una grieta hacia una dimensión que no figura en el mapa.
    .plat(-12, 4, 5)
    .plat(-6, 7, 6)
    .block(0, 7, 3, 4, T.BREAK)
    .prop('rift', 5, 7)
    .prop('switch', 6, 1, { link: 2 })
    .prop('door', 11, 0, { w: 16, h: 176, link: 2 })
    .plat(3, 7, 6)
    .foe('turret', 8, 10, true)
    .flat(16)
    .prop('mover', 2, 0, { w: 64, dx: 64, period: 210 })
    .prop('mover', 9, 0, { w: 64, dx: 48, dy: -40, period: 240, offset: 60 })
    .gap(14)
    .rise(2)
    .flat(9)
    .check(-6)
    .prop('lamp', -5, 0)
    .foe('spitter', -1)
    .foe('crawler', 5)
    .rise(3)
    .flat(9)
    .item('spread', -4)
    .foe('talon', 2, 8)
    .foe('talon', 6, 8)
    .rise(-3)
    .spikes(3)
    .flat(6)
    .spikes(4)
    .flat(10)
    .foe('splitter', -3)
    .item('shard', -6, 7)
    .plat(-8, 5, 4)
    .prop('lamp', -2, 0)
    .flat(8)
    .prop('crate', -4, 0, { loot: 'armor' })
    .arena(
      [
        [4, 4, 5],
        [31, 4, 5],
      ],
      18,
    )
    .build();

const ironDominion = (): Level =>
  new LevelBuilder(COLS, 34, 27)
    .roof(13)
    .flat(14)
    .start()
    .foe('trooper', 2)
    .prop('sign', -5, 0, { text: 'belt' })
    .surface(T.BELT_L)
    .flat(14)
    .foe('bulwark', -3)
    .surface(T.BELT_R)
    .flat(12)
    .foe('trooper', -2)
    .surface(T.SOLID)
    .flat(6)
    // Prensas: se avisan con un temblor y siguen un compás fijo.
    .prop('sign', -3, 0, { text: 'crusher' })
    .prop('crusher', 4, 13, { w: 44, h: 204, period: 170 })
    .flat(8)
    .prop('crusher', 3, 13, { w: 44, h: 204, period: 170, offset: 85 })
    .flat(8)
    .check(-2)
    .prop('crate', 1, 0, { loot: 'flame' })
    .foe('turret', 7, 11, true)
    .foe('trooper', 8)
    .flat(13)
    .rise(3)
    .flat(9)
    .foe('bulwark', -2)
    .rise(3)
    .flat(9)
    .foe('sniper', -1)
    .item('shard', -6, 7)
    .plat(-8, 4, 4)
    .prop('mover', 2, -1, { w: 64, dy: -64, period: 220 })
    .gap(5)
    .rise(4)
    .flat(9)
    .foe('drone', 2, 7)
    .surface(T.BELT_R)
    .flat(10)
    .surface(T.SOLID)
    .gap(4, 4)
    .surface(T.BELT_L)
    .flat(12)
    .foe('bulwark', -3)
    .foe('trooper', -5)
    .surface(T.SOLID)
    .flat(5)
    .check(-2)
    .ambush(
      2,
      [
        ['trooper', 14, 1],
        ['trooper', -14, 1],
        ['drone', 0, 9],
      ],
      [['brute', 15, 1]],
      [
        ['bulwark', -15, 1],
        ['bulwark', 15, 1],
      ],
    )
    .flat(14)
    .item('heal', -7)
    .item('energy', -5)
    .rise(-4)
    .flat(8)
    .prop('crusher', 2, 13, { w: 44, h: 204, period: 140 })
    .prop('crusher', 7, 13, { w: 44, h: 204, period: 140, offset: 47 })
    .prop('crusher', 12, 13, { w: 44, h: 204, period: 140, offset: 94 })
    .surface(T.BELT_L)
    .flat(15)
    .surface(T.SOLID)
    .flat(8)
    .check(-5)
    .item('rocket', -3)
    .foe('sniper', 4)
    .foe('turret', 2, 11, true)
    .flat(9)
    .block(-3, 0, 3, 6, T.BREAK)
    .item('shard', -5, 1)
    .rise(-3)
    .flat(8)
    .foe('brute', -1)
    .prop('barrel', -5, 0)
    .prop('mover', 2.5, 0, { w: 64, dx: 72, period: 220 })
    .foe('drone', 5, 8)
    .gap(11, 4)
    .flat(12)
    .foe('bulwark', -3)
    .foe('trooper', -5)
    .prop('crate', -8, 0, { loot: 'armor' })
    .roof(18)
    .arena(
      [
        [2, 4, 6],
        [10, 8, 7],
        [23, 8, 7],
        [32, 4, 6],
      ],
      19,
    )
    .build();

const sandstorm = (): Level =>
  new LevelBuilder(COLS, 37, 29)
    .flat(16)
    .start()
    .prop('sign', -7, 0, { text: 'wind' })
    .foe('raptor', 4)
    .flat(12)
    .rise(2)
    .flat(8)
    .foe('burrower', -3)
    .gap(3)
    .flat(8)
    .surface(T.SAND)
    .flat(12)
    .foe('burrower', -5)
    .foe('talon', 0, 10)
    .surface(T.SOLID)
    .rise(3)
    .flat(8)
    .foe('jetter', 3, 8)
    .gap(3)
    .flat(6)
    .gap(3)
    .rise(1)
    .flat(9)
    .check(-6)
    .prop('crate', -3, 0, { loot: 'rocket' })
    .plat(3, 4, 5)
    .plat(9, 8, 5)
    .item('shard', 11, 9)
    .surface(T.SAND)
    .flat(16)
    .foe('burrower', -8)
    .foe('burrower', -3)
    .surface(T.SOLID)
    .rise(-3)
    .flat(9)
    .foe('sniper', -1)
    .prop('barrel', -4, 0)
    .prop('crumble', 2, 0, { w: 48 })
    .prop('crumble', 6, 1, { w: 48 })
    .prop('crumble', 10, 0, { w: 48 })
    .foe('talon', 7, 9)
    .gap(12)
    .flat(9)
    .check(-6)
    .ambush(
      1,
      [
        ['burrower', 8, 0],
        ['raptor', -15, 1],
      ],
      [
        ['jetter', 14, 9],
        ['jetter', -14, 9],
      ],
      [
        ['raptor', 15, 1],
        ['raptor', -15, 1],
        ['talon', 0, 11],
      ],
    )
    .flat(16)
    .item('heal', -8)
    .rise(4)
    .flat(8)
    .foe('sniper', -2)
    .rise(-2)
    .flat(6)
    .gap(4)
    .flat(5)
    .foe('jetter', 2, 8)
    .gap(3)
    .rise(2)
    .flat(6)
    .gap(4)
    .rise(-3)
    .flat(10)
    .check(-7)
    .item('laser', -4)
    .surface(T.SAND)
    .flat(14)
    .foe('burrower', -9)
    .foe('burrower', -2)
    .foe('talon', 0, 9)
    .surface(T.SOLID)
    .rise(3)
    .flat(8)
    .block(-3, 0, 3, 4, T.BREAK)
    .item('life', -1.5, 5)
    .foe('raptor', 3)
    .flat(8)
    .rise(3)
    .flat(7)
    .foe('jetter', 2, 7)
    .item('shard', 2, -3)
    .gap(4)
    .rise(-4)
    .flat(12)
    .foe('sniper', -2)
    .prop('crate', -6, 0, { loot: 'armor' })
    .flat(6)
    .arena([
      [6, 4, 5],
      [17, 7, 6],
      [29, 4, 5],
    ])
    .build();

const frozenReality = (): Level =>
  new LevelBuilder(COLS, 42, 33)
    .surface(T.ICE)
    .flat(15)
    .start()
    .prop('sign', -6, 0, { text: 'ice' })
    .foe('trooper', 5)
    .flat(12)
    .rise(-2)
    .flat(10)
    .foe('hopper', -2)
    .gap(3)
    .flat(9)
    .foe('sniper', -1)
    .surface(T.SOLID)
    .rise(3)
    .flat(8)
    .check(-5)
    // Cristales de tiempo: congelan todo lo hostil a su alrededor.
    .prop('sign', -3, 0, { text: 'chrono' })
    .roof(13)
    .prop('chrono', 3, 0)
    .prop('crusher', 8, 13, { w: 44, h: 204, period: 74 })
    .prop('crusher', 12, 13, { w: 44, h: 204, period: 74, offset: 25 })
    .flat(17)
    .prop('icicle', 3, 10, { w: 16, h: 40 })
    .prop('icicle', 6, 10, { w: 16, h: 40 })
    .prop('icicle', 9, 10, { w: 16, h: 40 })
    .surface(T.ICE)
    .flat(14)
    .foe('phantom', -3, 2)
    .roof(0)
    .rise(2)
    .flat(8)
    .foe('drone', 2, 8)
    .gap(3)
    .flat(7)
    .gap(3)
    .rise(2)
    .flat(9)
    .prop('crate', -4, 0, { loot: 'flame' })
    .foe('hopper', 0)
    .plat(-7, 4, 5)
    .plat(-2, 8, 5)
    .item('shard', 0, 9)
    .rise(-4)
    .flat(12)
    .check(-9)
    .foe('trooper', -2)
    .foe('trooper', -4)
    .ambush(
      0,
      [
        ['phantom', 8, 4],
        ['trooper', -14, 1],
      ],
      [
        ['hopper', 14, 1],
        ['hopper', -14, 1],
      ],
      [
        ['phantom', 8, 4],
        ['phantom', -8, 4],
        ['sniper', 13, 1],
      ],
    )
    .flat(22)
    .item('heal', -14)
    .shaft(16, 16, 1)
    .surface(T.ICE)
    .flat(9)
    .foe('sniper', -1)
    .prop('mover', 2, 0, { w: 56, dx: 64, period: 200 })
    .foe('talon', 6, 8)
    .gap(9)
    .flat(8)
    .check(-5)
    .item('laser', -3)
    .surface(T.SOLID)
    .roof(13)
    .prop('chrono', 2, 0)
    .prop('icicle', 6, 10, { w: 16, h: 40 })
    .prop('crusher', 9, 13, { w: 44, h: 204, period: 70 })
    .prop('icicle', 12, 10, { w: 16, h: 40 })
    .prop('crusher', 15, 13, { w: 44, h: 204, period: 70, offset: 35 })
    .foe('phantom', 10, 2)
    .flat(20)
    .roof(0)
    .surface(T.ICE)
    .rise(-4)
    .flat(10)
    .foe('hopper', -3)
    .rise(-4)
    .flat(9)
    .block(-4, 0, 3, 4, T.BREAK)
    .item('shard', -5.5, 1)
    .foe('brute', 3)
    .flat(10)
    .gap(4)
    .flat(12)
    .foe('trooper', -4)
    .foe('hopper', -2)
    .prop('crate', -7, 0, { loot: 'armor' })
    .arena([
      [5, 4, 5],
      [30, 4, 5],
    ])
    .build();

const infernoFactory = (): Level =>
  new LevelBuilder(COLS, 118, 104)
    .roof(13)
    .flat(14)
    .start()
    .foe('trooper', 3)
    .prop('sign', -6, 0, { text: 'jet' })
    .prop('jet', 2, 0, { w: 26, h: 96, period: 150 })
    .prop('jet', 7, 0, { w: 26, h: 96, period: 150, offset: 75 })
    .flat(12)
    .foe('bomber', 2, 8)
    .gap(4, 3)
    .flat(8)
    .foe('hopper', -2)
    .gap(4, 3)
    .rise(2)
    .flat(9)
    .prop('crate', -4, 0, { loot: 'flame' })
    .check(-7)
    .foe('bulwark', 3)
    .surface(T.BELT_L)
    .flat(12)
    .prop('jet', -6, 0, { w: 26, h: 96, period: 130 })
    .surface(T.SOLID)
    .flat(8)
    .prop('sign', -5, 0, { text: 'lava' })
    // El pozo: la lava sube y no espera.
    .lava(1, 17, 5, 42)
    .shaft(18, 48, 1)
    .flat(9)
    .check(-5)
    .item('heal', -3)
    .foe('turret', 4, 11, true)
    .foe('trooper', 6)
    .flat(12)
    .prop('jet', 2, 0, { w: 26, h: 110, period: 120 })
    .prop('jet', 6, 0, { w: 26, h: 110, period: 120, offset: 40 })
    .prop('jet', 10, 0, { w: 26, h: 110, period: 120, offset: 80 })
    .flat(14)
    .plat(-6, 4, 4)
    .plat(-10, 8, 4)
    .item('shard', -8, 9)
    .foe('hopper', 3)
    .foe('bomber', 6, 8)
    .flat(12)
    .ambush(
      -2,
      [
        ['hopper', 13, 1],
        ['hopper', -13, 1],
      ],
      [
        ['bomber', -16, 9],
        ['trooper', 14, 1],
        ['trooper', -14, 1],
      ],
      [
        ['brute', 15, 1],
        ['bomber', 16, 9],
      ],
    )
    .flat(12)
    .item('energy', -6)
    .prop('mover', 2, 0, { w: 64, dx: 80, period: 210 })
    .foe('bomber', 6, 9)
    .gap(11, 4)
    .flat(8)
    .check(-5)
    .item('rocket', -3)
    .lava(1, 17, 5, 26)
    .shaft(18, 32, 1)
    .flat(8)
    .foe('bulwark', -2)
    .prop('crumble', 2, 0, { w: 44 })
    .prop('crumble', 6, 1, { w: 44 })
    .prop('crumble', 10, 0, { w: 44 })
    .gap(12, 4)
    .flat(9)
    .foe('sniper', -1)
    .block(-4, 0, 3, 5, T.BREAK)
    .item('shard', -5.5, 1)
    .foe('hopper', 4)
    .flat(10)
    .check(-5)
    .prop('crate', -3, 0, { loot: 'armor' })
    .arena(
      [
        [3, 4, 6],
        [31, 4, 6],
      ],
      19,
    )
    .build();

const biohazard = (): Level =>
  new LevelBuilder(COLS, 52, 26)
    .roof(13)
    .flat(15)
    .start()
    .foe('mite', 3)
    .foe('mite', 5)
    .prop('sign', -5, 0, { text: 'pool' })
    // Las mareas de ácido suben y bajan: hay que cruzar con la marea baja.
    .prop('pool', 6, -2, { w: 192, h: 52, period: 260 })
    .rise(-2)
    .flat(13)
    .rise(2)
    .flat(8)
    .foe('spitter', -2)
    .prop('sign', -5, 0, { text: 'pod' })
    .prop('pod', 6, 0, { loot: 'energy' })
    .flat(14)
    .foe('splitter', -2)
    .check(0)
    .flat(7)
    .prop('crate', -3, 0, { loot: 'spread' })
    .foe('turret', 5, 11, true)
    .rise(3)
    .flat(8)
    .foe('spitter', -1)
    .rise(3)
    .flat(8)
    .foe('trooper', -2)
    .prop('pool', 8, -6, { w: 256, h: 74, period: 300, offset: 90 })
    .rise(-6)
    .plat(3, 4, 4)
    .plat(10, 4, 4)
    .flat(16)
    .rise(3)
    .flat(9)
    .check(-6)
    .foe('splitter', -1)
    .foe('spitter', -3)
    .plat(-8, 4, 4)
    .plat(-3, 8, 5)
    .item('shard', -1, 9)
    .prop('pod', 5, 0, { loot: 'heal' })
    .foe('phantom', 9, 2)
    .flat(14)
    .ambush(
      -1,
      [
        ['splitter', 14, 1],
        ['splitter', -14, 1],
      ],
      [
        ['spitter', 13, 1],
        ['spitter', -13, 1],
        ['phantom', 0, 4],
      ],
      [
        ['brute', 15, 1],
        ['mite', -12, 1],
        ['mite', -14, 1],
      ],
    )
    .flat(14)
    .item('heal', -8)
    .gap(4, 4)
    .flat(6)
    .foe('mite', -2)
    .gap(4, 4)
    .flat(8)
    .foe('spitter', -2)
    .item('flame', -4)
    .shaft(16, 16, -1)
    .flat(9)
    .check(-6)
    .prop('pod', -2, 0, { loot: 'speed' })
    .foe('turret', 4, 11, true)
    .prop('pool', 8, -2, { w: 256, h: 58, period: 240 })
    .rise(-2)
    .plat(4, 4, 3)
    .plat(10, 4, 3)
    .flat(16)
    .foe('mite', -4)
    .rise(2)
    .flat(8)
    .foe('splitter', -2)
    .block(-3, 0, 3, 5, T.BREAK)
    .item('shard', -4.5, 1)
    .flat(6)
    .foe('brute', 4)
    .flat(12)
    .prop('crate', -5, 0, { loot: 'armor' })
    .check(-3)
    .arena(
      [
        [4, 4, 5],
        [31, 4, 5],
      ],
      19,
    )
    .build();

const zeroGravity = (): Level =>
  new LevelBuilder(COLS, 40, 30)
    .roof(16)
    .flat(14)
    .start()
    .prop('sign', -6, 0, { text: 'lowg' })
    .foe('jetter', 6, 7)
    .flat(9)
    .chips(1, 5, 4, 3)
    .gap(7)
    .flat(8)
    .foe('seeker', 2, 8)
    .foe('trooper', -2)
    .gap(7)
    .rise(4)
    .flat(8)
    .check(-5)
    .prop('crate', -3, 0, { loot: 'laser' })
    // Columnas antigravitatorias.
    .prop('sign', -5.5, 0, { text: 'well' })
    .roof(22)
    .prop('well', 4, 0, { w: 72, h: 200 })
    .flat(9)
    .rise(10)
    .flat(9)
    .foe('jetter', 2, 7)
    .foe('turret', -3, 0)
    .gap(7)
    .flat(6)
    .foe('seeker', 2, 7)
    .foe('seeker', 5, 9)
    .gap(9)
    .rise(-4)
    .flat(10)
    .check(-7)
    .item('heal', -5)
    .foe('bulwark', -2)
    .prop('mover', 4, 1, { w: 56, dx: 90, period: 220 })
    .foe('jetter', 8, 7)
    .gap(16)
    .plat(-9, 9, 4)
    .item('shard', -7, 10)
    .rise(-4)
    .flat(12)
    .ambush(
      -4,
      [
        ['jetter', 14, 8],
        ['jetter', -14, 8],
      ],
      [
        ['seeker', 14, 6],
        ['seeker', -14, 6],
        ['trooper', 14, 1],
      ],
      [
        ['jetter', 14, 8],
        ['bulwark', -14, 1],
        ['sniper', 14, 1],
      ],
    )
    .flat(12)
    .prop('well', 3, -10, { w: 72, h: 300 })
    .gap(7)
    .rise(8)
    .flat(10)
    .foe('sniper', -2)
    .item('spread', -6)
    .prop('jet', 2, 0, { w: 26, h: 90, period: 130 })
    .prop('jet', 7, 0, { w: 26, h: 90, period: 130, offset: 65 })
    .flat(12)
    .foe('turret', -3, 12, true)
    .gap(10)
    .rise(-6)
    .flat(9)
    .check(-6)
    .foe('phantom', 0, 3)
    .foe('jetter', 6, 7)
    .prop('phase', 3, 1, { w: 56, period: 160 })
    .prop('phase', 9, 2, { w: 56, period: 160, offset: 80 })
    .gap(14)
    .rise(-3)
    .flat(8)
    .foe('seeker', 3, 7)
    .block(-3, 0, 3, 6, T.BREAK)
    .item('shard', -4.5, 1)
    .flat(14)
    .foe('brute', -3)
    .item('life', -8, 9)
    .prop('crate', -6, 0, { loot: 'armor' })
    .arena(
      [
        [5, 5, 5],
        [30, 5, 5],
      ],
      20,
    )
    .build();

const dimensionX = (): Level =>
  new LevelBuilder(COLS, 60, 50)
    .roof(13)
    .flat(14)
    .start()
    .foe('mirror', 8, 1)
    .prop('sign', -5, 0, { text: 'flip' })
    .flat(10)
    // Gravedad invertida: el foso solo se cruza caminando por el techo.
    .prop('flip', 10, 0, { w: 288, h: 208 })
    .flat(5)
    .spikes(10)
    .flat(5)
    .check(0)
    .foe('trooper', 4)
    .flat(8)
    .prop('portal', 1, 0, { link: 1 })
    .flat(3)
    .block(0, 0, 3, 13)
    .flat(3)
    .prop('portal', 2, 0, { link: 1 })
    .foe('phantom', 9, 3)
    .flat(14)
    .roof(0)
    .prop('phase', 2, 1, { w: 56, period: 150 })
    .prop('phase', 6.5, 2, { w: 56, period: 150, offset: 75 })
    .foe('drone', 6, 9)
    .foe('talon', 9, 9)
    .gap(10)
    .rise(3)
    .surface(T.ICE)
    .flat(10)
    .foe('hopper', -2)
    .surface(T.SOLID)
    .check(-7)
    .prop('crate', -4, 0, { loot: 'rocket' })
    .prop('crumble', 2, 0, { w: 44 })
    .prop('crumble', 6, 1, { w: 44 })
    .prop('crumble', 10, 0, { w: 44 })
    .gap(12)
    .flat(8)
    .plat(-7, 4, 4)
    .plat(-3, 8, 5)
    .item('shard', -1, 9)
    .foe('sniper', -1)
    .roof(13)
    .surface(T.BELT_L)
    .prop('crusher', 4, 13, { w: 44, h: 204, period: 130 })
    .prop('crusher', 9, 13, { w: 44, h: 204, period: 130, offset: 65 })
    .flat(13)
    .surface(T.SOLID)
    .flat(8)
    .check(-5)
    .ambush(
      0,
      [
        ['mirror', 10, 1],
        ['raptor', -14, 1],
        ['raptor', 14, 1],
      ],
      [
        ['jetter', 13, 8],
        ['burrower', 6, 0],
        ['bulwark', -14, 1],
      ],
      [
        ['brute', 14, 1],
        ['phantom', -8, 4],
        ['phantom', 8, 4],
      ],
    )
    .flat(14)
    .item('heal', -8)
    .item('energy', -6)
    .prop('flip', 14, 0, { w: 416, h: 208 })
    .flat(6)
    .spikes(16)
    .flat(12)
    .foe('turret', -26, 0)
    .foe('turret', -14, 0)
    .roof(0)
    .lava(1, 17, 5, 18)
    .shaft(18, 24, 1)
    .flat(8)
    .check(-4)
    .item('laser', -2)
    .foe('seeker', 2, 8)
    .foe('seeker', 6, 8)
    .prop('mover', 3, 0, { w: 56, dx: 90, period: 210 })
    .foe('jetter', 8, 7)
    .gap(13)
    .flat(8)
    .foe('mirror', -1, 1)
    .prop('portal', 2, 0, { link: 2 })
    .flat(4)
    .block(0, 0, 3, 24)
    .flat(3)
    .prop('portal', 2, 0, { link: 2 })
    .item('shard', 6, 7)
    .plat(4, 5, 5)
    .flat(12)
    .foe('brute', -1)
    .prop('crate', -4, 0, { loot: 'armor' })
    .flat(8)
    .item('life', -4)
    .arena([
      [4, 4, 6],
      [30, 4, 6],
    ])
    .build();

/** Dimensión 0: el borrador que The Architect descartó. Sin jefe, llena de premios. */
const dimensionZero = (): Level =>
  new LevelBuilder(COLS, 34, 26)
    .flat(14)
    .start()
    .chips(2, 8, 2, 3)
    .flat(14)
    .foe('mirror', 0, 1)
    .gap(3)
    .rise(3)
    .flat(6)
    .gap(3)
    .rise(3)
    .flat(6)
    .item('life', -3)
    .prop('phase', 2, 1, { w: 56, period: 130 })
    .prop('phase', 6.5, 3, { w: 56, period: 130, offset: 43 })
    .prop('phase', 11, 2, { w: 56, period: 130, offset: 86 })
    .chips(2, 8, 5)
    .gap(13)
    .flat(10)
    .foe('phantom', -3, 3)
    .foe('seeker', 4, 8)
    .item('rocket', -6)
    .ambush(
      0,
      [
        ['mirror', 10, 1],
        ['mirror', -10, 1],
      ],
      [
        ['splitter', 13, 1],
        ['phantom', -8, 4],
        ['jetter', 13, 9],
      ],
    )
    .flat(14)
    .chips(-12, 8, 1)
    .prop('pad', 4, 0)
    .flat(6)
    .rise(9)
    .flat(8)
    .chips(-7, 5, 1)
    .item('laser', -2)
    .prop('mover', 3, 0, { w: 56, dx: 96, period: 170 })
    .foe('drone', 8, 8)
    .gap(14)
    .rise(-5)
    .flat(10)
    .foe('brute', -1)
    .item('shard', -5, 6)
    .plat(-7, 4, 5)
    .flat(10)
    .chips(-9, 6, 2, 2)
    .item('life', -3)
    .flat(12)
    .build();

export const CAMPAIGN: LevelDef[] = [
  {
    id: 1,
    name: 'PRIMAL EARTH',
    place: 'Selva prehistórica · hace 68 millones de años',
    theme: 'jungle',
    boss: 'rex',
    mechanic: 'Los puentes de liana se derrumban: no te detengas.',
    intro: [
      [
        'DRA. VEGA',
        '{heroes}, aquí laboratorio Helix. El núcleo dimensional se partió en diez fragmentos. Solo {tú puedes|ustedes pueden} reunirlos.',
      ],
      {
        axel: 'La brújula marca la Tierra. Pero no nuestra Tierra.',
        nova: '¿Dinosaurios? Bien. Por fin alguien que corre tanto como yo.',
        titan: 'Vegetación: excesiva. Dientes: excesivos. Procediendo.',
        echo: 'La selva otra vez. Esta vez sí recuerdo dónde muerden.',
      },
      [
        'DRA. VEGA',
        'Alguien pone implantes de combate a los dinosaurios. {Encuentra|Encuentren} el fragmento y {averigua|averigüen} quién.',
      ],
    ],
    outro: 'El implante del tiranosaurio lleva un sello: un ojo dentro de un cubo.',
    build: primalEarth,
  },
  {
    id: 2,
    name: 'NEON RUINS',
    place: 'Ciudad Kaido · 2241',
    theme: 'neon',
    boss: 'warden',
    mechanic: 'Las pasarelas de holograma se encienden y se apagan.',
    intro: [
      [
        'DRA. VEGA',
        'Ciudad Kaido, 2241. Toda la policía es automática y alguien le dio una orden: {detenerte|detenerlos}.',
      ],
      {
        axel: 'Una ciudad entera y ni una luz en las ventanas. Alguien va a responder por esto.',
        nova: 'Conozco estas calles. Nací aquí... dentro de cincuenta y cinco años.',
        titan: 'Población detectada: cero. Policía detectada: toda.',
        echo: 'En otro intento me atraparon en la segunda azotea. No pienso repetirlo.',
      },
      ['DRA. VEGA', 'Entonces {ve|vayan} por los tejados.'],
    ],
    outro: 'En los registros del WARDEN-9 hay una firma: THE ARCHITECT.',
    build: neonRuins,
  },
  {
    id: 3,
    name: 'CRYSTAL ABYSS',
    place: 'Cavernas cristalinas · profundidad 9 km',
    theme: 'crystal',
    boss: 'prisma',
    dark: true,
    mechanic: 'Dispara a los cristales para encender la luz.',
    intro: [
      ['DRA. VEGA', 'Nueve kilómetros bajo tierra. Ahí abajo no llega ninguna luz.'],
      {
        axel: 'No veo nada. Menos mal que el casco brilla un poco.',
        nova: 'Oscuro, hondo y lleno de cosas que muerden. Me encanta.',
        titan: 'Los cristales responden a la energía. Conclusión: dispararles.',
        echo: 'Dispara al cristal y mira arriba. Sí, estoy hablando conmigo.',
      },
      ['DRA. VEGA', 'Cuidado: detecto una grieta que no figura en ningún mapa, detrás de un muro.'],
    ],
    outro: 'Dentro del cristal hay una memoria: el experimento no fue un accidente.',
    build: crystalAbyss,
  },
  {
    id: 4,
    name: 'IRON DOMINION',
    place: 'Imperio de máquinas · línea temporal 7',
    theme: 'iron',
    boss: 'juggernaut',
    mechanic: 'Cintas y prensas: escucha el compás antes de cruzar.',
    intro: [
      [
        'DRA. VEGA',
        'Este imperio fabrica soldados día y noche. Los androides de Helix salieron de una línea idéntica.',
      ],
      {
        axel: 'Entonces le debemos a TITAN apagarla. Voy.',
        nova: 'TITAN nunca quiso hablar de este sitio. Ahora entiendo por qué.',
        titan: 'Yo salí de aquí. Hoy vuelvo para apagarla.',
        echo: 'He visto a TITAN apagar este lugar. Hoy me toca a mí.',
      },
      ['DRA. VEGA', 'Las prensas no distinguen a nadie. {Escucha|Escuchen} el compás.'],
    ],
    outro: 'La línea de montaje se detiene. El último molde lleva un nombre grabado: TITAN.',
    build: ironDominion,
  },
  {
    id: 5,
    name: 'SANDSTORM',
    place: 'Desierto de Ossa · sistema Kepler',
    theme: 'desert',
    boss: 'leviathan',
    wind: { power: 1.25, period: 420 },
    mechanic: 'Las ráfagas empujan: salta entre una y otra.',
    intro: [
      [
        'DRA. VEGA',
        'Las tormentas borran la señal. Si {dejas|dejan} de oírme, {sigue|sigan} el viento en contra.',
      ],
      {
        axel: 'Algo se mueve bajo la arena.',
        nova: 'Algo muy grande se mueve bajo la arena. Y es rápido.',
        titan: 'Vibración bajo mis pies. Masa estimada: demasiada.',
        echo: 'Bajo la arena hay algo enorme. Siempre finge que no está.',
      },
    ],
    outro: 'Cinco fragmentos. La brújula empieza a latir como un corazón.',
    build: sandstorm,
  },
  {
    id: 6,
    name: 'FROZEN REALITY',
    place: 'Dimensión congelada · hora 00:00',
    theme: 'frozen',
    boss: 'colossus',
    mechanic: 'Los cristales de tiempo frenan todo lo hostil.',
    intro: [
      ['THE ARCHITECT', 'Hermoso, ¿verdad? Una realidad sin errores. Sin cambios. Sin {ti|ustedes}.'],
      {
        axel: 'El reloj no avanza. ¿A esto lo llamas salvar el mundo?',
        nova: 'Un mundo donde nadie se mueve. Mi peor pesadilla.',
        titan: 'Realidad detenida. Error detectado: el arquitecto.',
        echo: 'Yo sí sé lo que es quedarse en un mismo instante. No es hermoso.',
      },
      ['DRA. VEGA', 'Esa voz... no puede ser él.'],
    ],
    outro: 'Al caer el coloso, el reloj da un solo paso. Alguien tiene miedo.',
    build: frozenReality,
  },
  {
    id: 7,
    name: 'INFERNO FACTORY',
    place: 'Fábrica volcánica · nivel de forja',
    theme: 'inferno',
    boss: 'forgemaster',
    mechanic: 'Cuando la lava suba, sube más rápido.',
    intro: [
      [
        'DRA. VEGA',
        'Aquí se forjan las piezas de su ejército. Si {oyes|oyen} la alarma, no {mires|miren} abajo.',
      ],
      {
        axel: 'Voy a mirar abajo. Siempre miro abajo.',
        nova: 'Si la lava sube, yo subo más rápido.',
        titan: 'Temperatura: peligrosa. Para la fábrica, no para mí.',
        echo: 'La alarma suena tarde. Hay que correr antes de oírla.',
      },
    ],
    outro: 'La forja se apaga. En los planos, una máquina con forma de rostro.',
    build: infernoFactory,
  },
  {
    id: 8,
    name: 'BIOHAZARD X',
    place: 'Laboratorio mutante · Helix, 2186',
    theme: 'lab',
    boss: 'specimen',
    mechanic: 'El ácido sube y baja: cruza con la marea baja.',
    intro: [
      {
        axel: 'Esta puerta la crucé mil veces. Es nuestro laboratorio.',
        nova: 'Un momento. Estas paredes... es nuestro laboratorio.',
        titan: 'Coincidencia de planos: cien por ciento. Esto es Helix.',
        echo: 'Aquí empezó todo. Y aquí empecé a repetirlo.',
      },
      ['DRA. VEGA', 'Es Helix, tres días después del experimento. No quería que {lo vieras|lo vieran}.'],
      ['DRA. VEGA', '{Encuentra|Encuentren} los registros. {Mereces|Merecen} saber quién lo dirigía.'],
    ],
    outro: 'El director del proyecto era Elías Vega, el hermano de la doctora. The Architect.',
    build: biohazard,
  },
  {
    id: 9,
    name: 'ZERO GRAVITY',
    place: 'Estación orbital Aurora',
    theme: 'orbit',
    boss: 'halo',
    gravity: 0.45,
    mechanic: 'Gravedad reducida: salta lejos, cae despacio.',
    intro: [
      [
        'DRA. VEGA',
        'Elías quería una realidad perfecta. Le dije que la perfección no deja sitio para nadie.',
      ],
      {
        axel: 'Queda un fragmento aquí arriba. Después, él.',
        nova: 'Que nos mire todo lo que quiera. No va a poder seguirme.',
        titan: 'Ocho fragmentos a bordo. El noveno nos observa.',
        echo: 'Desde aquí se ven todas mis partidas. Esta es la buena.',
      },
    ],
    outro: 'Con nueve fragmentos, la brújula ya no apunta a un lugar. Apunta a él.',
    build: zeroGravity,
  },
  {
    id: 10,
    name: 'DIMENSION X',
    place: 'Centro de la realidad',
    theme: 'void',
    boss: 'architect',
    mechanic: 'Arriba y abajo son solo sugerencias.',
    intro: [
      ['THE ARCHITECT', '{Llegaste|Llegaron}. {El error que no logré|Los errores que no logré} corregir.'],
      {
        axel: 'No soy un error. Soy quien sostiene esto cuando se rompe.',
        nova: 'Pues intenta corregirme. Primero tendrás que alcanzarme.',
        titan: 'Corrección: no soy un error. Soy una decisión.',
        echo: 'Me borraste muchas veces. Mírame: sigo aquí.',
      },
      ['DRA. VEGA', 'Elías... {deja que lo arregle|deja que lo arreglen}. Déjame arreglarlo.'],
    ],
    outro: '',
    build: dimensionX,
  },
  {
    id: 11,
    name: 'DIMENSION 0',
    place: 'Borrador descartado',
    theme: 'glitch',
    boss: null,
    mechanic: 'Este lugar no debería existir. Llévate todo.',
    intro: [
      ['¿¿¿???', 'n0 d3b3r1as p0d3r l33r 3st0'],
      {
        axel: 'Esto es un mundo a medio hacer. Alguien lo abandonó.',
        nova: 'Es un borrador. El mundo que intentó antes que el nuestro.',
        titan: 'Datos incompletos. Este lugar fue descartado.',
        echo: 'Conozco este sitio. De aquí salí yo.',
      },
    ],
    outro: '',
    build: dimensionZero,
  },
];
export const SECRET_LEVEL = 11;
export const LAST_LEVEL = 10;
export const levelDef = (id: number): LevelDef => CAMPAIGN[id - 1] ?? (CAMPAIGN[0] as LevelDef);

/** Textos del tutorial interactivo; [tecla] se sustituye según el mando en uso. */
export const HINTS: Record<string, string> = {
  move: 'Muévete con [move]',
  jump: 'Salta con [jump]. Mantén para llegar más alto.',
  fire: 'Dispara con [fire]',
  aim: 'Apunta en 8 direcciones. [lock] te deja quieto para apuntar.',
  special: 'Usa tu habilidad con [special]. Agáchate con abajo.',
  crumble: 'Los puentes caen al pisarlos: ¡corre!',
  phase: 'Los hologramas parpadean antes de apagarse.',
  lamp: 'Dispara al cristal para iluminar la cueva.',
  switch: 'Un disparo activa el interruptor y abre la compuerta.',
  belt: 'Las cintas te arrastran.',
  crusher: 'La prensa tiembla justo antes de caer.',
  wind: 'Agáchate o espera: la ráfaga pasa.',
  ice: 'El hielo resbala: frena antes.',
  chrono: 'Dispara al cristal de tiempo y cruza.',
  jet: 'La llama avisa con una chispa.',
  lava: '¡La lava va a subir! Trepa sin parar.',
  pool: 'Espera a que baje el ácido.',
  pod: 'Destruye las vainas o seguirán naciendo.',
  lowg: 'Gravedad reducida: controla el aire.',
  well: 'La columna te eleva.',
  flip: 'Dentro de la zona, el techo es el suelo.',
};
