import type { PropKind } from '../sim/level';
import type { BulletKind, ItemKind } from '../sim/types';
import { Forge, flat, mix, neon, ramp } from './forge';
import type { Theme } from './themes';

const draw = (w: number, h: number, fn: (f: Forge) => void, line = true): Forge => {
  const f = new Forge(w, h);
  f.at(w / 2, h / 2);
  fn(f);
  return line ? f.outline() : f;
};
const WHITE = flat(0xffffff);

export const BULLET_COLOR: Record<BulletKind, number> = {
  pulse: 0x6fe8ff,
  smg: 0xff6ac0,
  cannon: 0xffb03a,
  spread: 0xffd24a,
  laser: 0xff4fd8,
  flame: 0xff8a2e,
  rocket: 0xff7a4a,
  counter: 0x9af4ff,
  orb: 0xff4a5e,
  dart: 0xffe04a,
  arc: 0xb6ff4a,
  fire: 0xff6a1f,
  wave: 0xff9a3a,
  shard: 0xc08aff,
  missile: 0xff5a3a,
  bomb: 0xffa03a,
  spore: 0x9aff5a,
};
/** Las balas enemigas son redondas y con centro blanco; las del héroe, alargadas. Se distinguen de un vistazo. */
export function bulletArt(kind: BulletKind): Forge {
  const c = BULLET_COLOR[kind],
    n = neon(c);
  const bolt = (len: number, r: number): Forge =>
    draw(
      len + r * 2 + 4,
      r * 2 + 4,
      (f) => {
        f.limb(-len / 2, 0, r * 0.5, len / 2, 0, r, flat(c)).limb(
          -len / 6,
          0,
          r * 0.35,
          len / 2,
          0,
          r * 0.55,
          WHITE,
        );
      },
      false,
    );
  switch (kind) {
    case 'pulse':
      return bolt(11, 2.2);
    case 'smg':
      return bolt(8, 1.6);
    case 'cannon':
      return bolt(9, 4.6);
    case 'spread':
      return bolt(5, 2.6);
    case 'laser':
      return bolt(36, 2.6);
    case 'counter':
      return bolt(6, 3.6);
    case 'dart':
      return draw(24, 10, (f) => {
        f.limb(-7, 0, 1.4, 6, 0, 2.6, flat(c)).limb(0, 0, 1, 6, 0, 1.4, WHITE);
      });
    case 'flame':
    case 'fire':
      return draw(
        20,
        20,
        (f) => {
          f.ball(0, 0, 8, 8, flat(c)).ball(1, 0, 5, 5, flat(0xffd25a)).ball(2, 0, 2.4, 2.4, WHITE);
        },
        kind === 'fire',
      );
    case 'rocket':
    case 'missile':
      return draw(26, 14, (f) => {
        f.limb(-7, 0, 2.6, 5, 0, 2.8, ramp(kind === 'rocket' ? 0xc8d0e0 : 0x8a3a3a))
          .plate(
            [
              [5, -3],
              [11, 0],
              [5, 3],
            ],
            n,
            1,
          )
          .plate(
            [
              [-9, -5],
              [-4, -2],
              [-4, 2],
              [-9, 5],
            ],
            ramp(0x4a5266),
            1,
          );
      });
    case 'bomb':
      return draw(20, 20, (f) => {
        f.ball(0, 0, 6.6, 6.6, ramp(0x3a3f4f)).ball(0, 0, 2.6, 2.6, n).box(0, -7, 4, 3, ramp(0x8a90a0));
      });
    case 'wave':
      return draw(
        26,
        22,
        (f) => {
          f.plate(
            [
              [-9, 9],
              [-4, -4],
              [3, -9],
              [9, 9],
            ],
            n,
            2,
          ).plate(
            [
              [-4, 9],
              [0, 0],
              [4, 9],
            ],
            WHITE,
            1,
          );
        },
        false,
      );
    case 'shard':
      return draw(24, 12, (f) => {
        f.plate(
          [
            [-9, 0],
            [0, -4],
            [10, 0],
            [0, 4],
          ],
          ramp(c),
          1.6,
        ).plate(
          [
            [0, -3],
            [9, 0],
            [0, 0],
          ],
          WHITE,
          0.6,
        );
      });
    case 'arc':
    case 'spore':
      return draw(18, 18, (f) => {
        f.ball(0, 0, 6.4, 6.4, ramp(c)).ball(-1.6, -1.8, 2, 2, WHITE);
      });
    default:
      return draw(18, 18, (f) => {
        f.ball(0, 0, 6.6, 6.6, flat(c))
          .ball(0, 0, 4, 4, flat(mix(c, 0xffffff, 0.65)))
          .ball(0, 0, 2.2, 2.2, WHITE);
      });
  }
}

export const ITEM_COLOR: Record<ItemKind, number> = {
  pulse: 0x6fe8ff,
  spread: 0xffd24a,
  laser: 0xff4fd8,
  flame: 0xff7a2e,
  rocket: 0xff5a4a,
  speed: 0x5affc8,
  armor: 0x6a9aff,
  life: 0xff4a6e,
  heal: 0x7aff6a,
  energy: 0x35d6ff,
  shard: 0xd0a0ff,
  chip: 0x5ae8ff,
};
export function itemArt(kind: ItemKind): Forge {
  const c = ITEM_COLOR[kind],
    n = flat(mix(c, 0xffffff, 0.35));
  if (kind === 'chip')
    return draw(12, 12, (f) => {
      f.plate(
        [
          [0, -4.4],
          [4, 0],
          [0, 4.4],
          [-4, 0],
        ],
        neon(c),
        1.2,
      );
    });
  if (kind === 'shard')
    return draw(30, 38, (f) => {
      f.plate(
        [
          [0, -16],
          [9, -4],
          [6, 11],
          [-3, 16],
          [-9, 2],
        ],
        ramp(0x8a5ad8),
        3,
      )
        .plate(
          [
            [0, -16],
            [9, -4],
            [1, 2],
          ],
          neon(0xe6c8ff),
          1.4,
        )
        .line(-4, 2, -2, 11, 0xffffff);
    });
  return draw(30, 30, (f) => {
    f.plate(
      [
        [-7, -12],
        [7, -12],
        [12, 0],
        [7, 12],
        [-7, 12],
        [-12, 0],
      ],
      ramp(mix(c, 0x1c2030, 0.62)),
      2.6,
    ).plate(
      [
        [-5, -8],
        [5, -8],
        [8.6, 0],
        [5, 8],
        [-5, 8],
        [-8.6, 0],
      ],
      flat(0x0d0f1c),
      0.5,
    );
    switch (kind) {
      case 'spread':
        f.line(-5, 0, 5, -5, c).line(-5, 0, 6, 0, c).line(-5, 0, 5, 5, c);
        break;
      case 'laser':
        f.limb(-6, 0, 1.2, 6, 0, 1.2, n).line(-2, -4, 2, -4, c).line(-2, 4, 2, 4, c);
        break;
      case 'flame':
        f.plate(
          [
            [-4, 4],
            [-2, -2],
            [0, -7],
            [3, -1],
            [4, 4],
            [0, 6],
          ],
          flat(c),
          0.5,
        ).ball(0, 2, 2, 2.4, WHITE);
        break;
      case 'rocket':
        f.limb(-4, 4, 1.8, 3, -3, 2, n).dot(-5, 5, c, 1.4);
        break;
      case 'speed':
        f.line(-4, -4, 0, 0, c).line(0, 0, -4, 4, c).line(1, -4, 5, 0, c).line(5, 0, 1, 4, c);
        break;
      case 'armor':
        f.plate(
          [
            [-5, -5],
            [0, -7],
            [5, -5],
            [4, 2],
            [0, 6],
            [-4, 2],
          ],
          ramp(c),
          1.6,
        );
        break;
      case 'life':
        f.ball(-2, -2, 3, 3, flat(c))
          .ball(2, -2, 3, 3, flat(c))
          .plate(
            [
              [-5, 0],
              [5, 0],
              [0, 6],
            ],
            flat(c),
            0.5,
          );
        break;
      case 'heal':
        f.box(0, 0, 10, 3, n, 0, 0.4).box(0, 0, 3, 10, n, 0, 0.4);
        break;
      case 'energy':
        f.plate(
          [
            [1, -7],
            [-4, 1],
            [0, 1],
            [-1, 7],
            [4, -1],
            [0, -1],
          ],
          flat(c),
          0.4,
        );
        break;
      default:
        f.limb(-4, 0, 1.6, 4, 0, 1.6, n);
    }
  });
}

/** Piezas del escenario. El origen es el centro de la base (los pies). */
export function propArt(kind: PropKind, t: Theme, w: number, h: number): Forge | null {
  const body = ramp(t.top),
    dark = ramp(mix(t.ground, 0x101020, 0.4)),
    glow = neon(t.accent),
    base = (fw: number, fh: number, fn: (f: Forge) => void): Forge => {
      const f = new Forge(fw, fh);
      f.rim = t.accent;
      f.at(fw / 2, fh - 2);
      fn(f);
      return f.outline();
    };
  switch (kind) {
    case 'mover':
      return base(w + 6, 26, (f) => {
        f.plate(
          [
            [-w / 2, -22],
            [w / 2, -22],
            [w / 2 - 6, -10],
            [-w / 2 + 6, -10],
          ],
          body,
          2.4,
        ).box(0, -15, w * 0.5, 3, glow, 0, 0.6);
        for (const s of [-1, 1])
          f.ball(s * w * 0.3, -8, 6, 3.4, dark).ball(s * w * 0.3, -6, 4, 2.4, neon(0x9ae8ff));
      });
    case 'crumble':
      return base(w + 6, 24, (f) => {
        for (let i = 0; i < w / 8; i++)
          f.box(
            -w / 2 + 4 + i * 8,
            -16 + (i % 2),
            7,
            9,
            ramp(i % 3 ? 0x8a6238 : 0x6e4a2c),
            ((i % 3) - 1) * 0.05,
            1.6,
          );
        f.line(-w / 2, -21, w / 2, -21, 0xc8b080).line(-w / 2, -12, w / 2, -12, 0x4a3420);
      });
    case 'phase':
      return base(w + 6, 18, (f) => {
        f.plate(
          [
            [-w / 2, -14],
            [w / 2, -14],
            [w / 2 - 4, -8],
            [-w / 2 + 4, -8],
          ],
          neon(t.accent),
          1,
        );
        for (let i = -w / 2 + 6; i < w / 2 - 4; i += 6) f.line(i, -12, i + 2, -10, 0xffffff);
      });
    case 'crusher':
      return base(w + 8, 60, (f) => {
        f.plate(
          [
            [-w / 2, -56],
            [w / 2, -56],
            [w / 2, -12],
            [w / 2 - 6, -2],
            [-w / 2 + 6, -2],
            [-w / 2, -12],
          ],
          ramp(0x6a7080),
          4,
        );
        for (let i = -w / 2; i < w / 2 - 4; i += 8)
          f.plate(
            [
              [i, -16],
              [i + 4, -16],
              [i + 8, -10],
              [i + 4, -10],
            ],
            flat(0xffc23a),
            0.4,
          );
        f.box(0, -36, w * 0.5, 12, dark, 0, 2).box(0, -36, w * 0.3, 4, neon(0xff4a3a), 0, 0.6);
      });
    case 'jet':
      return base(40, 16, (f) => {
        f.plate(
          [
            [-17, 0],
            [-12, -10],
            [12, -10],
            [17, 0],
          ],
          dark,
          2,
        ).box(0, -10, 18, 4, neon(0xff7a2a), 0, 0.8);
      });
    case 'pad':
      return base(44, 16, (f) => {
        f.plate(
          [
            [-19, 0],
            [-15, -8],
            [15, -8],
            [19, 0],
          ],
          dark,
          2,
        ).plate(
          [
            [-8, -5],
            [0, -12],
            [8, -5],
          ],
          glow,
          1,
        );
      });
    case 'door':
      return base(w + 6, h + 4, (f) => {
        f.box(0, -h / 2, w, h, ramp(0x5a6478), 0, 3);
        for (let y = 12; y < h; y += 22) f.box(0, -y, w - 4, 8, glow, 0, 1);
      });
    case 'switch':
      return base(34, 46, (f) => {
        f.plate(
          [
            [-7, 0],
            [-4, -16],
            [4, -16],
            [7, 0],
          ],
          dark,
          2,
        )
          .ball(0, -26, 11, 11, ramp(0x5a6478))
          .ball(0, -26, 7, 7, flat(0x0b0914))
          .ball(0, -26, 4.6, 4.6, neon(0xff4a4a));
      });
    case 'barrel':
      return base(28, 32, (f) => {
        f.limb(0, -5, 9.6, 0, -20, 9.6, ramp(0xb03a2e))
          .box(0, -20, 20, 2, ramp(0x4a4e5a), 0, 0.6)
          .box(0, -7, 20, 2, ramp(0x4a4e5a), 0, 0.6)
          .plate(
            [
              [0, -18],
              [5, -10],
              [-5, -10],
            ],
            flat(0xffd24a),
            0.4,
          )
          .line(0, -15, 0, -13, 0x1a1208);
      });
    case 'crate':
      return base(28, 30, (f) => {
        f.box(0, -12, 24, 23, ramp(0x46597a), 0, 3)
          .box(0, -12, 24, 4, ramp(0x8fa3c4), 0, 1)
          .box(0, -12, 7, 9, glow, 0, 1);
      });
    case 'lamp':
    case 'chrono':
      return base(38, 46, (f) => {
        const c = kind === 'lamp' ? 0x7af0ff : 0xffe08a;
        f.plate(
          [
            [-13, 0],
            [-9, -7],
            [9, -7],
            [13, 0],
          ],
          dark,
          2,
        )
          .plate(
            [
              [-9, -6],
              [-13, -22],
              [-6, -34],
              [-2, -8],
            ],
            ramp(mix(c, 0x2a3a8a, 0.4)),
            2,
          )
          .plate(
            [
              [-3, -6],
              [-6, -28],
              [1, -42],
              [7, -26],
              [4, -6],
            ],
            ramp(c),
            2.4,
          )
          .plate(
            [
              [4, -6],
              [8, -20],
              [13, -26],
              [12, -8],
            ],
            ramp(mix(c, 0x2a3a8a, 0.4)),
            1.6,
          );
        if (kind === 'chrono')
          f.ball(0, -22, 4.4, 4.4, flat(0x1a1430))
            .line(0, -22, 0, -25, 0xffffff)
            .line(0, -22, 2, -21, 0xffffff);
      });
    case 'icicle':
      return base(22, h + 6, (f) => {
        f.plate(
          [
            [-8, -h],
            [8, -h],
            [1, 0],
            [-1, 0],
          ],
          ramp(0x9ad4ee),
          2.6,
        ).line(-3, -h + 4, 0, -10, 0xffffff);
      });
    case 'pod':
      return base(48, 56, (f) => {
        f.ball(0, -20, 18, 21, ramp(0x5a7a3a))
          .ball(-4, -24, 11, 13, neon(0x9aff4a))
          .ball(-3, -20, 5, 7, ramp(0x2a4a20));
        for (let i = -2; i < 3; i++) f.limb(i * 5, -6, 3, i * 10, 0, 1.6, ramp(0x7a3f7a));
        f.line(8, -36, 13, -22, 0xc8ff9a);
      });
    case 'portal':
    case 'rift':
      return null;
    default:
      return null;
  }
}
/** Hito del punto de control. */
export function beaconArt(on: boolean, accent: number): Forge {
  const f = new Forge(34, 62);
  f.at(17, 60);
  const c = on ? 0x7affb0 : accent;
  f.rim = c;
  return f
    .plate(
      [
        [-13, 0],
        [-9, -7],
        [9, -7],
        [13, 0],
      ],
      ramp(0x3a4258),
      2,
    )
    .limb(0, -6, 3, 0, -34, 2.4, ramp(0x6a7690))
    .plate(
      [
        [0, -57],
        [9, -45],
        [0, -33],
        [-9, -45],
      ],
      on ? neon(c) : ramp(mix(c, 0x20243a, 0.55)),
      2.4,
    )
    .outline();
}
