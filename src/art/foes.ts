import type { EnemyId } from '../sim/level';
import { Forge, flat, mix, neon, ramp, type Material } from './forge';

/** Colores del ejército en cada dimensión: el mismo enemigo cambia de uniforme. */
export interface Skin {
  armor: number;
  cloth: number;
  light: number;
  rim: number;
}
export interface FoeSheet {
  w: number;
  h: number;
  frames: number;
  forge: Forge;
}
interface Kit {
  armor: Material;
  cloth: Material;
  dark: Material;
  light: Material;
  c: number;
}
type Draw = (f: Forge, k: Kit, i: number) => void;

/** Cada enemigo tiene 8 cuadros: 0-5 movimiento y 6-7 ataque. */
export const FOE_FRAMES = 8;
const TAU = Math.PI * 2;

/** Soldado bípedo reutilizable. `step` < 0 = quieto. */
function soldier(
  f: Forge,
  k: Kit,
  step: number,
  aim: number,
  o: { gun?: number; bulk?: number; jet?: boolean; float?: boolean } = {},
): [number, number] {
  const b = o.bulk ?? 1,
    moving = step >= 0,
    p = step * TAU,
    hy = -18 + (moving ? -Math.abs(Math.cos(p)) * 1.2 : 0),
    lean = moving ? 0.14 : 0.04;
  for (const i of [1, 0]) {
    const q = p + i * Math.PI,
      a = o.float ? 0.35 - i * 0.5 : moving ? 0.1 + 0.6 * Math.sin(q) : i ? -0.22 : 0.2,
      n = a - (o.float ? 0.9 : moving ? 0.15 + 0.9 * Math.max(0, Math.cos(q)) : 0.15),
      kx = Math.sin(a) * 9,
      ky = hy + Math.cos(a) * 9,
      ax = kx + Math.sin(n) * 9,
      ay = ky + Math.cos(n) * 9;
    const m = i ? k.dark : k.cloth;
    f.limb(0, hy, 3 * b, kx, ky, 2.6 * b, m)
      .limb(kx, ky, 2.5 * b, ax, ay, 1.9 * b, m)
      .limb(kx, ky + 1, 2.6 * b, (kx + ax) / 2, (ky + ay) / 2, 2.3 * b, i ? k.dark : k.armor)
      .limb(ax - 1, ay, 1.8 * b, ax + 3.2, ay + 0.4, 1.5 * b, k.dark);
  }
  const nx = lean * 13,
    ny = hy - 12.5;
  if (o.jet) {
    f.limb(nx - 6, ny + 1, 3, nx - 7, ny + 9, 2.6, k.armor).ball(nx - 7.4, ny + 12.5, 1.8, 3, neon(0xffa52e));
  }
  f.limb(0, hy, 3.6 * b, nx * 0.5, hy - 6, 4 * b, k.dark)
    .limb(nx * 0.5, hy - 6, 4.4 * b, nx, ny + 3, 4.8 * b, k.cloth)
    .plate(
      [
        [nx - 3.6 * b, ny - 0.5],
        [nx + 4.4 * b, ny - 0.5],
        [nx + 5.4 * b, ny + 4],
        [nx + 2, ny + 8],
        [nx - 3.4 * b, ny + 7],
      ],
      k.armor,
      1.5,
    );
  // Casco angular con visor en V: silueta hostil, distinta de la de los héroes.
  const hx = nx + 1,
    y = ny - 4.6;
  f.plate(
    [
      [hx - 4.6, y - 3],
      [hx - 1, y - 5.6],
      [hx + 4, y - 3.6],
      [hx + 5.4, y + 0.6],
      [hx + 2.6, y + 4.2],
      [hx - 4, y + 3.4],
    ],
    k.armor,
    1.8,
  ).limb(hx + 0.8, y - 0.6, 1.1, hx + 4.4, y + 0.6, 1, k.light);
  const c = Math.cos(aim),
    s = Math.sin(aim),
    gx = nx + c * 8,
    gy = ny + 4 + s * 8,
    len = o.gun ?? 10,
    q = (u: number, v: number): [number, number] => [gx + c * u - s * v, gy + s * u + c * v];
  f.plate([q(-4, -1.6), q(4, -1.6), q(4, 1.8), q(-4, 1.8)], ramp(0x3a3f4f), 1)
    .limb(...q(4, 0), 1, ...q(len, 0), 1, k.dark)
    .dot(...q(1, -0.4), k.c);
  f.limb(nx, ny + 3, 2.4 * b, nx + c * 2, ny + 8 + s * 2, 2.1, k.cloth)
    .limb(nx + c * 2, ny + 8 + s * 2, 2.1, gx, gy, 1.8, k.cloth)
    .ball(nx - 0.6, ny + 2, 3.4 * b, 3 * b, k.armor);
  return [nx, ny];
}

const DRAW: Record<EnemyId, { w: number; h: number; ox: number; oy: number; draw: Draw }> = {
  trooper: {
    w: 60,
    h: 56,
    ox: 26,
    oy: 50,
    draw: (f, k, i) => {
      soldier(f, k, i < 6 ? i / 6 : -1, 0);
    },
  },
  sniper: {
    w: 72,
    h: 60,
    ox: 28,
    oy: 54,
    draw: (f, k, i) => {
      const [x, y] = soldier(f, k, -1, i < 6 ? -0.05 : 0, { gun: 20 });
      f.plate(
        [
          [x - 6, y + 2],
          [x - 3, y - 1],
          [x - 7, y + 20 + (i % 3)],
          [x - 12, y + 18],
        ],
        k.dark,
        1.5,
      ).limb(x + 6, y + 1.4, 1.2, x + 11, y + 1.4, 1.2, k.light);
    },
  },
  jetter: {
    w: 64,
    h: 64,
    ox: 30,
    oy: 54,
    draw: (f, k, i) => {
      soldier(f, k, -1, 0, { jet: true, float: true });
      f.ball(-5.6, -16 + (i % 2) * 2, 1.4, 2.6 + (i % 3), neon(0xffd24a));
    },
  },
  mirror: {
    w: 60,
    h: 60,
    ox: 26,
    oy: 54,
    draw: (f, k, i) => {
      const m = {
        ...k,
        armor: ramp(0x2a1d4a),
        cloth: ramp(0x150e28),
        dark: ramp(0x0c0818),
        light: neon(0xff3fa4),
      };
      soldier(f, m, i < 6 ? i / 6 : -1, 0, { gun: 14 });
      for (let j = 0; j < 5; j++)
        f.line(
          -9 + ((i * 7 + j * 5) % 12),
          -34 + j * 7,
          -4 + ((i * 7 + j * 5) % 14),
          -34 + j * 7,
          j % 2 ? 0xff3fa4 : 0xb06bff,
        );
    },
  },
  bulwark: {
    w: 72,
    h: 62,
    ox: 30,
    oy: 56,
    draw: (f, k, i) => {
      soldier(f, k, i < 6 ? i / 6 : -1, 0, { bulk: 1.25 });
      const x = i < 6 ? 13 : 4;
      f.plate(
        [
          [x - 3, -40],
          [x + 5, -36],
          [x + 7, -20],
          [x + 5, -5],
          [x - 3, -1],
        ],
        k.armor,
        2.4,
      ).plate(
        [
          [x, -31],
          [x + 4, -29],
          [x + 4, -13],
          [x, -10],
        ],
        k.light,
        1.2,
      );
    },
  },
  brute: {
    w: 92,
    h: 78,
    ox: 42,
    oy: 70,
    draw: (f, k, i) => {
      const s = i < 6 ? Math.sin((i / 6) * TAU) : 0,
        crouch = i >= 6 ? 5 : 0;
      f.limb(-7, -20 + crouch, 6, -10 - s * 6, -4, 5, k.dark)
        .limb(-10 - s * 6, -4, 5, -6 - s * 6, -2, 4, k.dark)
        .limb(6, -20 + crouch, 6.4, 8 + s * 6, -4, 5.4, k.cloth)
        .limb(8 + s * 6, -5, 5, 13 + s * 6, -2.4, 4, k.armor);
      f.limb(-3, -24 + crouch, 11, 6, -40 + crouch, 13, k.cloth)
        .plate(
          [
            [-9, -52 + crouch],
            [8, -56 + crouch],
            [20, -46 + crouch],
            [19, -32 + crouch],
            [6, -27 + crouch],
            [-8, -33 + crouch],
          ],
          k.armor,
          3.4,
        )
        .ball(9, -38 + crouch, 4, 4, k.light);
      f.plate(
        [
          [13, -55 + crouch],
          [23, -53 + crouch],
          [27, -46 + crouch],
          [22, -42 + crouch],
          [13, -44 + crouch],
        ],
        k.armor,
        2,
      ).limb(20, -48 + crouch, 1.4, 25, -47 + crouch, 1.3, k.light);
      const h = i >= 6 ? -8 : 0;
      f.limb(0, -46 + crouch, 8, 9 - s * 5, -28 + h, 6.4, k.cloth)
        .limb(9 - s * 5, -28 + h, 6.6, 20 - s * 5, -15 + h, 8, k.armor)
        .line(14 - s * 5, -20 + h, 24 - s * 5, -12 + h, k.c)
        .ball(-1, -48 + crouch, 9, 8, k.armor);
    },
  },
  raptor: {
    w: 72,
    h: 48,
    ox: 34,
    oy: 42,
    draw: (f, k, i) => {
      const hide = ramp(mix(k.c, 0x4a5a30, 0.72)),
        p = (i / 6) * TAU,
        leap = i >= 6;
      for (const j of [1, 0]) {
        const a = leap ? (j ? -0.9 : 0.8) : Math.sin(p + j * Math.PI) * 0.9,
          kx = -2 + Math.sin(a) * 8,
          ky = -15 + Math.cos(a) * 8,
          n = a - 0.9,
          ax = kx + Math.sin(n + 0.5) * 8,
          ay = Math.min(-1, ky + Math.cos(n) * 8);
        f.limb(-2, -16, 4, kx, ky, 3, j ? k.dark : hide)
          .limb(kx, ky, 2.4, ax, ay, 1.6, j ? k.dark : hide)
          .limb(ax, ay, 1.3, ax + 4, ay + 0.4, 1, k.dark);
      }
      f.limb(-6, -18, 4.5, -18, -21, 2.6, hide)
        .limb(-18, -21, 2.6, -31, -18 + Math.sin(p) * 3, 0.9, hide)
        .limb(-6, -18, 5, 6, -21, 5.6, hide)
        .limb(6, -22, 4, 13, -30, 3, hide)
        .plate(
          [
            [10, -34],
            [18, -36],
            [28, -30],
            [27, -27],
            [12, -27],
          ],
          hide,
          2,
        )
        .plate(
          [
            [13, -26.5],
            [26, -26 + (leap ? 4 : 1)],
            [24, -23 + (leap ? 4 : 1)],
            [13, -24],
          ],
          k.dark,
          1,
        );
      f.plate(
        [
          [-9, -23],
          [2, -27],
          [8, -25],
          [4, -20],
          [-6, -19],
        ],
        k.armor,
        1.4,
      )
        .line(-5, -22, 3, -24, k.c)
        .dot(18, -32, k.c, 1.2)
        .limb(8, -18, 1.4, 13, -14, 1, hide);
      for (let j = 0; j < 4; j++) f.line(16 + j * 3, -27, 16 + j * 3, -26, 0xf3ead6);
    },
  },
  talon: {
    w: 80,
    h: 56,
    ox: 40,
    oy: 32,
    draw: (f, k, i) => {
      const hide = ramp(mix(k.c, 0x5a4632, 0.7)),
        a = i >= 6 ? -0.5 : Math.sin((i / 6) * TAU) * 0.9;
      for (const s of [-1, 1]) {
        const m = s < 0 ? k.dark : hide,
          x = s * 13,
          y = -10 - a * 11;
        f.plate(
          [
            [-1, -12],
            [x, y - 3],
            [x + s * 17, y + 3 + a * 9],
            [x + s * 8, y + 6 + a * 5],
            [x, y + 8],
            [0, -4],
          ],
          m,
          1.4,
        );
      }
      f.limb(-14, -8, 2, 6, -9, 4.4, hide)
        .plate(
          [
            [4, -14],
            [11, -15],
            [25, -8],
            [11, -5],
          ],
          hide,
          1.6,
        )
        .plate(
          [
            [-2, -14],
            [7, -14],
            [5, -9],
            [-4, -9],
          ],
          k.armor,
          1.3,
        )
        .dot(11, -11, k.c, 1.2);
    },
  },
  drone: {
    w: 48,
    h: 44,
    ox: 24,
    oy: 32,
    draw: (f, k, i) => {
      const b = Math.sin((i / 6) * TAU);
      for (const s of [-1, 1])
        f.limb(s * 7, -12, 1.6, s * 15, -16, 1.4, k.dark)
          .ball(s * 16, -17, 6, 1.4 + Math.abs(b), flat(mix(k.c, 0x0b0b1c, 0.55)))
          .ball(s * 16, -15.5, 2, 2.4, k.armor);
      f.plate(
        [
          [-9, -15],
          [-4, -21],
          [4, -21],
          [9, -15],
          [6, -6],
          [-6, -6],
        ],
        k.armor,
        2.4,
      )
        .ball(0, -12, 4.2, 4.2, flat(0x0b0716))
        .ball(0, -12, i >= 6 ? 3.4 : 2.6, i >= 6 ? 3.4 : 2.6, k.light)
        .limb(0, -5, 1.4, 0, -2, 1.4, k.dark);
    },
  },
  turret: {
    w: 48,
    h: 44,
    ox: 24,
    oy: 36,
    draw: (f, k, i) => {
      f.plate(
        [
          [-13, 0],
          [-9, -9],
          [9, -9],
          [13, 0],
        ],
        k.dark,
        2,
      )
        .ball(0, -13, 9, 8.6, k.armor)
        .ball(0, -13, 4, 4, flat(0x0b0716))
        .ball(0, -13, i >= 6 ? 3.4 : 2.4, i >= 6 ? 3.4 : 2.4, k.light)
        .line(-10, -3, 10, -3, k.c);
    },
  },
  crawler: {
    w: 48,
    h: 32,
    ox: 24,
    oy: 26,
    draw: (f, k, i) => {
      const p = (i / 6) * TAU;
      for (let j = 0; j < 4; j++) {
        const x = -9 + j * 6,
          s = Math.sin(p + j * 1.7) * 3;
        f.limb(x, -6, 1.5, x + s + (j - 1.5) * 1.5, -0.8, 1, k.dark);
      }
      f.ball(0, -7, 13, 5.6, k.armor);
      for (let j = 0; j < 4; j++)
        f.plate(
          [
            [-10 + j * 6, -9],
            [-6 + j * 6, -18 - (j % 2) * 3],
            [-4 + j * 6, -9],
          ],
          k.light,
          1.3,
        );
      f.dot(11, -6, 0xffffff, 1);
    },
  },
  burrower: {
    w: 56,
    h: 56,
    ox: 26,
    oy: 50,
    draw: (f, k, i) => {
      const o = i >= 6 ? 4 : 1 + Math.sin((i / 6) * TAU),
        hide = ramp(mix(k.armor.ramp[3] ?? 0, 0x7a5a38, 0.6));
      f.limb(-2, 0, 11, 0, -14, 10, hide).limb(0, -14, 9.6, 4, -26, 8, hide);
      for (let j = 0; j < 3; j++)
        f.plate(
          [
            [-10, -4 - j * 8],
            [10, -6 - j * 8],
            [9, -10 - j * 8],
            [-8, -9 - j * 8],
          ],
          k.armor,
          1.3,
        );
      f.plate(
        [
          [4, -30],
          [14, -36 - o],
          [22, -30 - o],
          [12, -26],
        ],
        k.armor,
        1.4,
      )
        .plate(
          [
            [4, -22],
            [14, -17 + o],
            [21, -22 + o],
            [12, -25],
          ],
          k.armor,
          1.4,
        )
        .ball(9, -26, 3, 2 + o * 0.5, k.light)
        .dot(3, -31, k.c, 1.3);
    },
  },
  phantom: {
    w: 56,
    h: 60,
    ox: 28,
    oy: 52,
    draw: (f, k, i) => {
      const s = Math.sin((i / 6) * TAU) * 2,
        m = ramp(mix(k.c, 0x2a2448, 0.72));
      f.plate(
        [
          [-9, -30],
          [0, -34],
          [9, -30],
          [11, -12],
          [6 + s, 0],
          [2, -7],
          [-3 + s, 2],
          [-7, -7],
          [-11 - s, -2],
          [-11, -14],
        ],
        m,
        2.4,
      )
        .ball(1, -34, 7.4, 8, m)
        .ball(2.4, -33, 5, 5.6, flat(0x05030d))
        .limb(1, -34, 1.2, 5.4, -33, 1.2, k.light);
      const u = i >= 6 ? -12 : 0;
      for (const q of [-1, 1])
        f.limb(q * 8, -27, 2.4, q * 14, -20 + u, 1.8, m).ball(q * 15, -19 + u, 2.4, 2.4, k.light);
    },
  },
  bomber: {
    w: 76,
    h: 44,
    ox: 38,
    oy: 30,
    draw: (f, k, i) => {
      f.plate(
        [
          [-24, -14],
          [-8, -20],
          [16, -19],
          [26, -12],
          [14, -5],
          [-16, -6],
        ],
        k.armor,
        3,
      )
        .plate(
          [
            [-30, -22],
            [-20, -20],
            [-16, -12],
            [-26, -12],
          ],
          k.dark,
          1.5,
        )
        .limb(-6, -4, 4, 6, -4, 4, k.dark)
        .ball(0, -2, 3, 3, i % 2 ? k.light : k.dark)
        .limb(17, -13, 2, 22, -11.6, 1.6, k.light);
      for (const x of [-14, 8]) f.ball(x, -3, 2.4, 3 + (i % 3), neon(0xffa52e));
    },
  },
  hopper: {
    w: 56,
    h: 48,
    ox: 28,
    oy: 42,
    draw: (f, k, i) => {
      const q = i >= 6 ? 0.3 : i > 2 ? -0.15 : 0,
        y = -13 + q * 12;
      for (const s of [-1, 1])
        f.limb(s * 7, y + 2, 4, s * 13, y - 3 + q * 10, 3, k.cloth).limb(
          s * 13,
          y - 3 + q * 10,
          3,
          s * 12,
          -1.5,
          2.2,
          k.dark,
        );
      f.ball(0, y, 11 * (1 + q * 0.4), 9.4 * (1 - q * 0.4), k.cloth)
        .plate(
          [
            [-9, y - 5],
            [0, y - 11],
            [9, y - 5],
            [6, y],
            [-6, y],
          ],
          k.armor,
          2,
        )
        .limb(-4, y + 3, 1.6, 6, y + 3, 1.6, k.light)
        .ball(6, y - 3, 2.2, 2.2, k.light);
    },
  },
  spitter: {
    w: 56,
    h: 56,
    ox: 26,
    oy: 50,
    draw: (f, k, i) => {
      const s = i >= 6 ? 3 : Math.sin((i / 6) * TAU),
        m = ramp(mix(k.c, 0x35502e, 0.65));
      for (let j = -2; j < 3; j++) f.limb(j * 2, -2, 2.4, j * 7, -1, 1, m);
      f.limb(0, 0, 5, -3 + s, -14, 4, m)
        .limb(-3 + s, -14, 4, 1 + s, -25, 5, m)
        .ball(4 + s, -29, 9.4 + (i >= 6 ? 1.5 : 0), 8.4, m)
        .ball(9 + s, -31, 4.4, 4 + (i >= 6 ? 1 : 0), flat(0x12060f))
        .ball(9 + s, -31, 2.4, 2.4, k.light);
      for (let j = 0; j < 4; j++)
        f.plate(
          [
            [-3 + s + j * 3, -36],
            [-4 + s + j * 4, -43 + (j % 2) * 2],
            [1 + s + j * 3, -36],
          ],
          k.armor,
          1,
        );
    },
  },
  splitter: {
    w: 60,
    h: 48,
    ox: 30,
    oy: 42,
    draw: (f, k, i) => {
      const q = Math.sin((i / 6) * TAU) * 1.8,
        m = ramp(mix(k.c, 0x2f4a3a, 0.5));
      f.ball(0, -13 + q * 0.5, 17 + q, 13 - q, m)
        .ball(-6, -17, 6, 5.4, m)
        .ball(7, -15, 5, 5.4, m)
        .ball(-6, -17, 3, 3, k.light)
        .ball(7, -15, 2.4, 2.4, k.light)
        .limb(-9, -6, 1.3, 9, -6, 1.3, flat(0x0c0614));
      for (let j = 0; j < 5; j++) f.line(-8 + j * 4, -7, -8 + j * 4, -5, 0xe9f7d6);
    },
  },
  mite: {
    w: 32,
    h: 26,
    ox: 16,
    oy: 21,
    draw: (f, k, i) => {
      const m = ramp(mix(k.c, 0x2f4a3a, 0.5)),
        s = Math.sin((i / 6) * TAU) * 1.5;
      for (const q of [-1, 1]) f.limb(q * 4, -5, 1.2, q * 8 + s, -0.8, 0.8, k.dark);
      f.ball(0, -7, 7.4, 5.8, m).ball(3, -8, 2, 2, k.light);
    },
  },
  seeker: {
    w: 44,
    h: 40,
    ox: 22,
    oy: 30,
    draw: (f, k, i) => {
      const a = (i / 6) * TAU;
      for (let j = 0; j < 4; j++) {
        const q = a + (j * TAU) / 4,
          c = Math.cos(q),
          s = Math.sin(q);
        f.plate(
          [
            [c * 7 - s * 3, -10 + s * 7 + c * 3],
            [c * 14, -10 + s * 14],
            [c * 7 + s * 3, -10 + s * 7 - c * 3],
          ],
          k.armor,
          1.2,
        );
      }
      f.ball(0, -10, 8, 8, k.dark).ball(0, -10, 4.6, 4.6, k.light);
    },
  },
};

export function foeSheet(type: EnemyId, skin: Skin): FoeSheet {
  const d = DRAW[type],
    k: Kit = {
      armor: ramp(skin.armor),
      cloth: ramp(skin.cloth),
      dark: ramp(mix(skin.cloth, 0x0b0916, 0.5)),
      light: neon(skin.light),
      c: skin.light,
    },
    sheet = new Forge(d.w * FOE_FRAMES, d.h);
  for (let i = 0; i < FOE_FRAMES; i++) {
    const c = new Forge(d.w, d.h);
    c.rim = skin.rim;
    c.at(d.ox, d.oy);
    d.draw(c, k, i);
    c.outline();
    sheet.stamp(c, i * d.w, 0);
  }
  return { w: d.w, h: d.h, frames: FOE_FRAMES, forge: sheet };
}
/** Punto de apoyo (pies) dentro del cuadro, como fracción. */
export const foeOrigin = (type: EnemyId): { x: number; y: number } => {
  const d = DRAW[type];
  return { x: d.ox / d.w, y: d.oy / d.h };
};
