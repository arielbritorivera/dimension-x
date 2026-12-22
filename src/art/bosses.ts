import { Forge, flat, mix, neon, ramp, type Material } from './forge';

type Sculpt = [w: number, h: number, draw: (f: Forge) => void];
type P = [number, number][];
const TAU = Math.PI * 2;
const polar = (n: number, r: (i: number) => number, start = 0): P =>
  Array.from({ length: n }, (_, i) => {
    const a = start + (i / n) * TAU;
    return [Math.cos(a) * r(i), Math.sin(a) * r(i)];
  });

// Paletas de cada jefe
const HIDE = ramp(0x4f6b3a),
  HIDE_D = ramp(0x33472b),
  STEEL = ramp(0x7c8798),
  STEEL_D = ramp(0x3a4152),
  BONE = ramp(0xe6dcc0),
  RED = neon(0xff3b2e),
  HOLE = flat(0x07040f);
const POLICE = ramp(0x2f3b63),
  POLICE_L = ramp(0x8c9cc4),
  CYAN = neon(0x35e0ff),
  PINK = neon(0xff3f8a);
const GEM = ramp(0x37b7d6),
  GEM_D = ramp(0x5a46b8),
  GEM_CORE = neon(0xc7f7ff);
const RUST = ramp(0x8a4a2c),
  OLIVE = ramp(0x5a5f45),
  AMBER = neon(0xffa52e),
  BLACK = ramp(0x23242c);
const SAND = ramp(0xa8794a),
  SAND_D = ramp(0x6e4a30),
  MAW = neon(0xff6a2e);
const ICE = ramp(0x8fc6e6),
  ICE_D = ramp(0x4d7fae),
  FROST = neon(0xbdf3ff);
const IRON = ramp(0x4a3c3c),
  IRON_D = ramp(0x2a2024),
  LAVA = neon(0xff7a1f),
  BRASS = ramp(0xb07a35);
const FLESH = ramp(0x7a9a4a),
  FLESH_D = ramp(0x4a5f3a),
  PURPLE = ramp(0x7a3f7a),
  ACID = neon(0xb6ff3a);
const WHITE = ramp(0xc4cbe0),
  NAVY = ramp(0x27315a),
  GOLD = neon(0xffd24a);
const MASK = ramp(0xdcd4ee),
  VOIDM = ramp(0x2a1d4a),
  VOID_D = ramp(0x150d2b),
  VIOLET = neon(0xb06bff),
  MAGENTA = neon(0xff3fa4);

const tread = (phase: number): Sculpt => [
  176,
  44,
  (f) => {
    f.plate(
      [
        [-70, -17],
        [70, -17],
        [84, -4],
        [80, 10],
        [66, 18],
        [-66, 18],
        [-80, 10],
        [-84, -4],
      ],
      BLACK,
      4,
    );
    for (let i = -5; i <= 5; i++) f.ball(i * 13, 3, 8, 8, STEEL_D).ball(i * 13, 3, 3, 3, RUST);
    for (let i = -21; i < 21; i++) {
      const x = i * 8 + phase * 2;
      if (Math.abs(x) < 76) f.box(x, -17, 5, 4, STEEL_D, 0, 1).box(x, 18, 5, 4, STEEL_D, 0, 1);
    }
  },
];
const archBody = (cast: boolean): Sculpt => [
  80,
  100,
  (f) => {
    f.limb(-5, 12, 5, -7, 34, 3.4, VOID_D)
      .limb(5, 12, 5, 6, 34, 3.4, VOIDM)
      .limb(-7, 34, 3, -6, 44, 2, VOID_D)
      .limb(6, 34, 3, 9, 44, 2, VOIDM);
    f.limb(0, 14, 7, 0, -4, 8, VOIDM)
      .plate(
        [
          [-13, -18],
          [0, -13],
          [13, -18],
          [10, -2],
          [4, 9],
          [-4, 9],
          [-10, -2],
        ],
        VOIDM,
        3,
      )
      .plate(
        [
          [-6, -14],
          [0, -11],
          [6, -14],
          [4, 0],
          [0, 5],
          [-4, 0],
        ],
        MASK,
        1.8,
      )
      .ball(0, -5, 3, 3, VIOLET);
    f.limb(-11, -14, 4.6, -17, 2, 3.4, VOID_D).limb(-17, 2, 3.2, -14, 14, 2.4, VOID_D);
    if (cast)
      f.limb(11, -14, 4.6, 20, -18, 3.4, VOIDM)
        .limb(20, -18, 3.2, 30, -10, 2.4, VOIDM)
        .ball(33, -9, 4, 4, MAGENTA);
    else f.limb(11, -14, 4.6, 16, 1, 3.4, VOIDM).limb(16, 1, 3.2, 21, 11, 2.4, VOIDM);
    f.plate(
      [
        [-17, -20],
        [-7, -21],
        [-9, -13],
        [-19, -12],
      ],
      MASK,
      1.6,
    ).plate(
      [
        [17, -20],
        [7, -21],
        [9, -13],
        [19, -12],
      ],
      MASK,
      1.6,
    );
    f.plate(
      [
        [-7, -40],
        [0, -44],
        [7, -40],
        [8, -31],
        [4, -23],
        [0, -21],
        [-4, -23],
        [-8, -31],
      ],
      MASK,
      2.4,
    )
      .line(0, -42, 0, -36, 0xb06bff)
      .ball(2, -32, 4.2, 4.2, HOLE)
      .ball(2, -32, 2.4, 2.4, VIOLET);
  },
];
const mask = (s: 1 | -1): Sculpt => [
  56,
  104,
  (f) => {
    f.plate(
      (
        [
          [-14, -46],
          [12, -38],
          [20, -8],
          [12, 24],
          [-14, 46],
          [-8, 22],
          [-18, 6],
          [-6, -8],
          [-16, -24],
        ] as P
      ).map(([x, y]) => [x * s, y]),
      MASK,
      4,
    );
    f.plate(
      (
        [
          [-6, -14],
          [10, -18],
          [12, -6],
          [-4, -4],
        ] as P
      ).map(([x, y]) => [x * s, y]),
      HOLE,
      1,
    )
      .line(8 * s, -36, 14 * s, -20, 0xb06bff)
      .line(-4 * s, 30, 6 * s, 16, 0xb06bff);
  },
];

/** Piezas de los jefes, centradas en su punto de giro y mirando a la derecha. */
export const BOSS_PARTS: Record<string, Sculpt> = {
  'rex-body': [
    150,
    92,
    (f) => {
      f.ball(0, 0, 52, 29, HIDE)
        .ball(-34, 4, 24, 22, HIDE)
        .ball(38, -10, 24, 21, HIDE)
        .ball(4, 14, 40, 13, HIDE_D);
      f.plate(
        [
          [-40, -22],
          [-10, -34],
          [30, -34],
          [50, -24],
          [36, -8],
          [-24, -6],
        ],
        STEEL,
        4,
      ).plate(
        [
          [-18, -30],
          [16, -31],
          [12, -14],
          [-14, -13],
        ],
        STEEL_D,
        3,
      );
      for (let i = 0; i < 4; i++) f.box(-10 + i * 7, -22, 4, 9, RED, 0.15, 1);
      for (let i = 0; i < 6; i++)
        f.plate(
          [
            [-48 + i * 17, -23 - (i > 0 && i < 5 ? 7 : 0)],
            [-42 + i * 17, -38 - (i > 0 && i < 5 ? 5 : 0)],
            [-36 + i * 17, -24 - (i > 0 && i < 5 ? 7 : 0)],
          ],
          STEEL_D,
          1.4,
        );
      f.line(-30, 0, 20, 4, 0xff3b2e).limb(50, 8, 5, 62, 18, 3.4, HIDE).limb(62, 18, 2.6, 68, 14, 1.4, BONE);
    },
  ],
  'rex-head': [
    116,
    74,
    (f) => {
      f.limb(-34, 10, 17, -14, -2, 17, HIDE)
        .plate(
          [
            [-24, -20],
            [2, -25],
            [28, -17],
            [50, -4],
            [50, 7],
            [20, 10],
            [-22, 12],
          ],
          HIDE,
          5,
        )
        .plate(
          [
            [-26, -22],
            [4, -27],
            [12, -12],
            [2, 0],
            [-22, -2],
          ],
          STEEL,
          3,
        )
        .plate(
          [
            [22, -16],
            [46, -4],
            [48, 2],
            [24, -4],
          ],
          HIDE_D,
          2,
        );
      f.ball(6, -11, 6.5, 6, HOLE).ball(7, -11, 4, 3.6, RED).dot(43, -1, 0x07040f, 1.4);
      for (let i = 0; i < 9; i++)
        f.plate(
          [
            [8 + i * 4.6, 7],
            [12 + i * 4.6, 7],
            [10 + i * 4.6, 13 + (i % 2) * 3],
          ],
          BONE,
          0.9,
        );
      f.line(-20, -14, -4, -18, 0xff3b2e);
    },
  ],
  'rex-jaw': [
    80,
    40,
    (f) => {
      f.plate(
        [
          [-24, -8],
          [30, -5],
          [34, 1],
          [18, 10],
          [-14, 12],
          [-26, 4],
        ],
        HIDE_D,
        3,
      ).plate(
        [
          [-22, 1],
          [10, 5],
          [-6, 11],
          [-22, 8],
        ],
        STEEL_D,
        1.6,
      );
      for (let i = 0; i < 7; i++)
        f.plate(
          [
            [-6 + i * 5, -6],
            [-2 + i * 5, -6],
            [-4 + i * 5, -12 - (i % 2) * 2],
          ],
          BONE,
          0.9,
        );
    },
  ],
  'rex-leg': [
    64,
    92,
    (f) => {
      f.limb(-4, -26, 17, 4, -4, 12, HIDE)
        .limb(4, -4, 10, -8, 18, 7.5, HIDE)
        .limb(-8, 18, 7, -1, 32, 6, STEEL)
        .plate(
          [
            [-8, 26],
            [6, 26],
            [22, 33],
            [20, 38],
            [-10, 38],
          ],
          STEEL_D,
          2,
        )
        .ball(4, -3, 6, 6, STEEL)
        .ball(4, -3, 2.4, 2.4, RED);
      for (const x of [6, 13, 20])
        f.plate(
          [
            [x, 32],
            [x + 5, 33],
            [x + 6, 39],
            [x, 38],
          ],
          BONE,
          1,
        );
    },
  ],
  'rex-tail': [
    132,
    52,
    (f) => {
      f.limb(48, -2, 18, 6, 0, 12, HIDE).limb(6, 0, 12, -30, -4, 7, HIDE).limb(-30, -4, 7, -60, -10, 2, HIDE);
      for (let i = 0; i < 6; i++)
        f.plate(
          [
            [40 - i * 15, -14 + i * 1.6],
            [32 - i * 15, -24 + i * 2.4],
            [28 - i * 15, -11 + i * 1.6],
          ],
          STEEL,
          1.3,
        );
    },
  ],

  'warden-body': [
    170,
    80,
    (f) => {
      f.plate(
        [
          [-60, -6],
          [-36, -20],
          [36, -20],
          [60, -6],
          [44, 14],
          [-44, 14],
        ],
        POLICE,
        5,
      )
        .plate(
          [
            [-30, -28],
            [30, -28],
            [40, -18],
            [-40, -18],
          ],
          POLICE_L,
          3,
        )
        .plate(
          [
            [-52, -4],
            [-34, -13],
            [-28, 6],
            [-42, 10],
          ],
          POLICE_L,
          2.4,
        )
        .plate(
          [
            [52, -4],
            [34, -13],
            [28, 6],
            [42, 10],
          ],
          POLICE_L,
          2.4,
        );
      f.box(-14, -31, 14, 5, RED, 0, 1)
        .box(14, -31, 14, 5, CYAN, 0, 1)
        .line(-38, -17, 38, -17, 0x35e0ff)
        .line(-40, 11, -20, 11, 0xffd24a)
        .line(20, 11, 40, 11, 0xffd24a);
      for (const s of [-1, 1]) f.limb(s * 52, -2, 6, s * 74, 0, 5, STEEL_D);
    },
  ],
  'warden-core': [
    64,
    56,
    (f) => {
      f.plate(
        polar(8, () => 23, TAU / 16),
        STEEL_D,
        4,
      )
        .ball(0, 0, 15, 15, HOLE)
        .ball(0, 0, 11, 11, PINK)
        .ball(-2, -2, 5, 5, flat(0xffe3f0));
    },
  ],
  'warden-pod': [
    56,
    64,
    (f) => {
      f.plate(
        [
          [-14, -20],
          [14, -20],
          [18, -4],
          [12, 14],
          [-12, 14],
          [-18, -4],
        ],
        POLICE_L,
        3.4,
      )
        .box(0, -8, 20, 5, CYAN, 0, 1)
        .ball(0, 16, 9, 5, STEEL_D)
        .ball(0, 20, 6, 7, neon(0x6ac8ff));
    },
  ],
  'warden-gun': [
    96,
    32,
    (f) => {
      f.limb(0, 0, 9, 14, 0, 7, STEEL_D)
        .box(24, -4, 28, 5, STEEL, 0, 1.4)
        .box(24, 4, 28, 5, STEEL, 0, 1.4)
        .box(40, 0, 6, 12, STEEL_D, 0, 1.4)
        .ball(0, 0, 5, 5, PINK);
    },
  ],

  'prisma-core': [
    80,
    96,
    (f) => {
      f.plate(
        [
          [0, -42],
          [18, -16],
          [22, 6],
          [0, 42],
          [-22, 6],
          [-18, -16],
        ],
        GEM,
        5,
      )
        .plate(
          [
            [0, -42],
            [18, -16],
            [0, -8],
          ],
          GEM_CORE,
          2,
        )
        .plate(
          [
            [0, -8],
            [22, 6],
            [0, 42],
          ],
          GEM_D,
          4,
        )
        .plate(
          [
            [-18, -16],
            [0, -42],
            [0, -8],
          ],
          GEM,
          3,
        )
        .ball(0, -2, 10, 12, HOLE)
        .ball(0, -2, 6.5, 8.5, GEM_CORE);
    },
  ],
  'prisma-shard': [
    36,
    52,
    (f) => {
      f.plate(
        [
          [0, -23],
          [9, -3],
          [0, 23],
          [-9, -3],
        ],
        GEM_D,
        3,
      )
        .plate(
          [
            [0, -23],
            [9, -3],
            [0, 2],
          ],
          GEM,
          1.8,
        )
        .line(-3, -6, 0, -17, 0xe9fdff);
    },
  ],

  'jug-hull': [
    170,
    64,
    (f) => {
      f.plate(
        [
          [-74, 6],
          [-60, -14],
          [50, -18],
          [78, 0],
          [72, 18],
          [-70, 18],
        ],
        OLIVE,
        5,
      )
        .plate(
          [
            [38, -14],
            [74, 0],
            [68, 14],
            [30, 10],
          ],
          RUST,
          3,
        )
        .plate(
          [
            [-64, -8],
            [-34, -13],
            [-34, 10],
            [-66, 10],
          ],
          STEEL_D,
          2.6,
        );
      for (let i = 0; i < 6; i++) f.dot(-24 + i * 10, 12, 0x15161c, 1.2);
      for (let i = 0; i < 7; i++)
        f.plate(
          [
            [36 + i * 5, 14],
            [39 + i * 5, 14],
            [35 + i * 5, 18],
            [32 + i * 5, 18],
          ],
          i % 2 ? AMBER : BLACK,
          0.8,
        );
      f.box(-50, 0, 16, 6, AMBER, 0, 1);
    },
  ],
  'jug-turret': [
    96,
    60,
    (f) => {
      f.plate(
        [
          [-34, 14],
          [-30, -10],
          [-12, -20],
          [22, -18],
          [36, -2],
          [32, 14],
        ],
        OLIVE,
        4.4,
      )
        .plate(
          [
            [-28, -8],
            [-12, -17],
            [4, -16],
            [-6, 2],
            [-26, 4],
          ],
          RUST,
          2.4,
        )
        .ball(16, -2, 12, 12, HOLE)
        .ball(16, -2, 8.5, 8.5, AMBER)
        .ball(14, -4, 3.4, 3.4, flat(0xfff3c9));
    },
  ],
  'jug-barrel': [
    130,
    34,
    (f) => {
      f.limb(-10, 0, 10, 20, 0, 8, STEEL_D)
        .limb(20, 0, 7, 50, 0, 6, OLIVE)
        .box(54, 0, 12, 20, STEEL, 0, 2.4)
        .box(28, 0, 7, 18, RUST, 0, 2);
    },
  ],
  'jug-hatch': [
    52,
    24,
    (f) => {
      f.plate(
        [
          [-20, 6],
          [-15, -5],
          [15, -5],
          [20, 6],
        ],
        STEEL_D,
        2.4,
      ).box(0, 0, 18, 4, RED, 0, 1);
    },
  ],
  'jug-tread0': tread(0),
  'jug-tread1': tread(1),
  'jug-tread2': tread(2),
  'jug-tread3': tread(3),

  'levi-head': [
    96,
    84,
    (f) => {
      f.ball(-6, 0, 30, 29, SAND)
        .plate(
          [
            [-30, -22],
            [-4, -32],
            [18, -24],
            [6, -12],
            [-26, -10],
          ],
          SAND_D,
          3.4,
        )
        .plate(
          [
            [-30, 22],
            [-4, 32],
            [18, 24],
            [6, 12],
            [-26, 10],
          ],
          SAND_D,
          3.4,
        )
        .ball(16, 0, 17, 21, HOLE)
        .ball(17, 0, 10, 14, MAW);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU,
          c = Math.cos(a),
          s = Math.sin(a);
        f.plate(
          [
            [16 + c * 17 - s * 3, s * 21 + c * 3],
            [16 + c * 8, s * 11],
            [16 + c * 17 + s * 3, s * 21 - c * 3],
          ],
          BONE,
          1.2,
        );
      }
      for (const s of [-1, 1]) f.ball(-2, s * 19, 3.6, 3, MAW);
    },
  ],
  'levi-seg': [
    70,
    72,
    (f) => {
      f.ball(0, 0, 25, 27, SAND)
        .plate(
          [
            [-13, -28],
            [9, -31],
            [15, -12],
            [15, 12],
            [9, 31],
            [-13, 28],
            [-7, 0],
          ],
          SAND_D,
          4,
        )
        .plate(
          [
            [-6, -28],
            [4, -38],
            [9, -28],
          ],
          BONE,
          1.6,
        )
        .plate(
          [
            [-6, 28],
            [4, 38],
            [9, 28],
          ],
          BONE,
          1.6,
        )
        .ball(4, 0, 3, 8, MAW);
    },
  ],
  'levi-jaw': [
    64,
    40,
    (f) => {
      f.plate(
        [
          [-12, 2],
          [4, 12],
          [28, 10],
          [40, -4],
          [22, 0],
          [2, 0],
        ].map(([x, y]) => [(x ?? 0) - 6, y ?? 0]) as P,
        BONE,
        2.6,
      ).limb(-18, 2, 5, -4, 8, 4, SAND_D);
    },
  ],

  'cryo-torso': [
    150,
    116,
    (f) => {
      f.plate(
        [
          [-56, -44],
          [-22, -52],
          [22, -52],
          [56, -44],
          [48, -8],
          [26, 40],
          [-26, 40],
          [-48, -8],
        ],
        ICE_D,
        7,
      )
        .plate(
          [
            [-60, -50],
            [-30, -56],
            [-24, -34],
            [-48, -24],
          ],
          ICE,
          4,
        )
        .plate(
          [
            [60, -50],
            [30, -56],
            [24, -34],
            [48, -24],
          ],
          ICE,
          4,
        )
        .plate(
          [
            [-18, -38],
            [18, -38],
            [14, 6],
            [0, 24],
            [-14, 6],
          ],
          ICE,
          4,
        )
        .plate(
          [
            [-7, -26],
            [7, -26],
            [4, 2],
            [0, 10],
            [-4, 2],
          ],
          FROST,
          2,
        );
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          f.plate(
            [
              [s * (30 + i * 9), -52 + i * 3],
              [s * (36 + i * 10), -72 + i * 9],
              [s * (38 + i * 9), -48 + i * 4],
            ],
            ICE,
            1.8,
          );
    },
  ],
  'cryo-head': [
    80,
    76,
    (f) => {
      f.plate(
        [
          [-22, -18],
          [-8, -26],
          [8, -26],
          [22, -18],
          [25, 6],
          [14, 20],
          [-14, 20],
          [-25, 6],
        ],
        ICE,
        5,
      )
        .plate(
          [
            [-22, -10],
            [0, -4],
            [22, -10],
            [20, 2],
            [0, 6],
            [-20, 2],
          ],
          HOLE,
          1,
        )
        .plate(
          [
            [-17, -6],
            [-4, -2],
            [-6, 3],
            [-16, 1],
          ],
          FROST,
          1,
        )
        .plate(
          [
            [17, -6],
            [4, -2],
            [6, 3],
            [16, 1],
          ],
          FROST,
          1,
        );
      for (const [x, h] of [
        [-18, 12],
        [-9, 19],
        [0, 24],
        [9, 19],
        [18, 12],
      ] as P)
        f.plate(
          [
            [x - 5, -20],
            [x, -22 - h * 0.6],
            [x + 5, -20],
          ],
          ICE_D,
          1.6,
        );
    },
  ],
  'cryo-jaw': [
    56,
    32,
    (f) => {
      f.plate(
        [
          [-16, -8],
          [16, -8],
          [12, 6],
          [0, 11],
          [-12, 6],
        ],
        ICE_D,
        3,
      );
      for (let i = -2; i < 3; i++)
        f.plate(
          [
            [i * 6 - 2, -7],
            [i * 6 + 2, -7],
            [i * 6, -12],
          ],
          ICE,
          0.8,
        );
    },
  ],
  'cryo-fist': [
    76,
    72,
    (f) => {
      f.plate(
        [
          [-24, -20],
          [-4, -29],
          [20, -24],
          [28, -4],
          [22, 22],
          [-8, 27],
          [-27, 14],
        ],
        ICE_D,
        6,
      );
      for (let i = 0; i < 4; i++)
        f.plate(
          [
            [-20 + i * 11, 6],
            [-11 + i * 11, 6],
            [-11 + i * 11, 25],
            [-20 + i * 11, 25],
          ],
          ICE,
          3,
        );
      f.plate(
        [
          [-14, -22],
          [-6, -36],
          [2, -23],
        ],
        ICE,
        1.6,
      )
        .plate(
          [
            [4, -24],
            [13, -35],
            [18, -20],
          ],
          ICE,
          1.6,
        )
        .line(-16, -4, 18, -8, 0xbdf3ff);
    },
  ],
  'cryo-link': [
    30,
    30,
    (f) => {
      f.plate(
        polar(5, () => 11),
        ICE_D,
        3,
      ).line(-4, -2, 3, -5, 0xdffaff);
    },
  ],

  'forge-body': [
    124,
    116,
    (f) => {
      f.ball(0, 18, 36, 27, IRON)
        .plate(
          [
            [-44, -26],
            [-20, -44],
            [26, -42],
            [44, -22],
            [38, 18],
            [-34, 20],
          ],
          IRON,
          6,
        )
        .plate(
          [
            [-40, -28],
            [-20, -44],
            [0, -44],
            [-10, -20],
            [-34, -8],
          ],
          BRASS,
          3.6,
        );
      for (let i = 0; i < 3; i++)
        f.limb(-34 + i * 11, -40, 4, -36 + i * 11, -53, 3.4, IRON_D).ball(-36 + i * 11, -54, 3, 2, LAVA);
      f.plate(
        [
          [-30, 24],
          [30, 24],
          [24, 38],
          [-24, 38],
        ],
        IRON_D,
        3,
      );
    },
  ],
  'forge-core': [
    70,
    62,
    (f) => {
      f.plate(
        polar(8, () => 25, TAU / 16),
        BRASS,
        4,
      )
        .ball(0, 0, 18, 18, HOLE)
        .ball(0, 0, 15, 15, LAVA)
        .ball(-2, 2, 8, 8, flat(0xffe48a));
      for (let i = -2; i < 3; i++) f.line(i * 7, -17, i * 7, 17, 0x2a1a18, 2);
    },
  ],
  'forge-head': [
    58,
    50,
    (f) => {
      f.plate(
        [
          [-16, -10],
          [2, -17],
          [17, -8],
          [18, 6],
          [8, 15],
          [-14, 13],
        ],
        IRON,
        3.6,
      )
        .plate(
          [
            [-16, -12],
            [2, -19],
            [16, -11],
            [4, -6],
            [-14, -4],
          ],
          BRASS,
          2,
        )
        .limb(4, 1, 2.6, 14, 1, 2.4, LAVA);
      f.limb(-8, -14, 3.4, -20, -20, 1.4, BONE);
    },
  ],
  'forge-shoulder': [
    58,
    54,
    (f) => {
      f.ball(0, 0, 21, 19, BRASS).ball(2, 2, 9, 9, IRON_D).ball(2, 2, 4, 4, LAVA);
    },
  ],
  'forge-leg': [
    58,
    60,
    (f) => {
      f.limb(0, -18, 13, 0, 4, 10, IRON_D)
        .plate(
          [
            [-15, 2],
            [13, 2],
            [22, 18],
            [20, 24],
            [-16, 24],
          ],
          IRON,
          4,
        )
        .line(-10, 14, 14, 14, 0xff7a1f);
    },
  ],
  'forge-hammer': [
    150,
    78,
    (f) => {
      f.limb(-62, 0, 9, -24, 0, 7, IRON)
        .limb(-24, 0, 6, 0, 0, 5, IRON_D)
        .plate(
          [
            [-10, -30],
            [24, -30],
            [30, -22],
            [30, 22],
            [24, 30],
            [-10, 30],
          ],
          IRON,
          6,
        )
        .box(26, 0, 7, 46, LAVA, 0, 2)
        .box(8, -30, 30, 6, BRASS, 0, 1.6)
        .box(8, 30, 30, 6, BRASS, 0, 1.6);
    },
  ],

  'spec-body': [
    164,
    128,
    (f) => {
      f.ball(0, 22, 72, 34, FLESH_D)
        .ball(0, 0, 56, 44, FLESH)
        .ball(-34, 8, 26, 30, FLESH)
        .ball(36, 12, 27, 27, FLESH);
      for (let i = 0; i < 9; i++)
        f.limb(-62 + i * 15.5, 34, 7, -66 + i * 16.5, 50, 4, i % 2 ? FLESH_D : PURPLE);
      for (const [x, y, r] of [
        [-44, -14, 8],
        [22, -30, 7],
        [50, -4, 6],
        [-14, -36, 6],
        [-20, 18, 9],
        [28, 24, 8],
      ] as [number, number, number][])
        f.ball(x, y, r, r, ACID);
      f.limb(-26, 32, 3, 28, 32, 3, HOLE);
      for (let i = 0; i < 9; i++)
        f.plate(
          [
            [-26 + i * 6, 30],
            [-22 + i * 6, 30],
            [-24 + i * 6, 39],
          ],
          BONE,
          1,
        );
      f.limb(-50, -10, 3, -10, -30, 2, PURPLE).limb(10, -36, 2, 46, -18, 3, PURPLE);
    },
  ],
  'spec-eye': [
    44,
    44,
    (f) => {
      f.ball(0, 0, 17, 17, PURPLE)
        .ball(0, 0, 13.5, 13.5, ramp(0xe8e2c8))
        .ball(2, 1, 7.5, 7.5, ACID)
        .ball(3, 1, 2.4, 6, flat(0x0c1206));
      f.line(-11, -4, -5, -2, 0xb04a4a).line(-10, 5, -5, 3, 0xb04a4a);
    },
  ],
  'spec-tentacle': [
    48,
    132,
    (f) => {
      let x = 0;
      for (let i = 0; i < 9; i++) {
        const n = Math.sin(i * 0.8) * 7,
          r = 11 - (8 - i) * 1.05;
        f.limb(x, -54 + i * 13, r, n, -41 + i * 13, r + 1, i % 2 ? PURPLE : FLESH);
        f.ball(n + 6, -44 + i * 13, 2.6, 2.6, ACID);
        x = n;
      }
      f.plate(
        [
          [-6, -50],
          [0, -64],
          [6, -50],
        ],
        BONE,
        1.6,
      );
    },
  ],

  'halo-ring': [
    190,
    190,
    (f) => {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU,
          b = ((i + 0.86) / 16) * TAU,
          q = (t: number, r: number): [number, number] => [Math.cos(t) * r, Math.sin(t) * r];
        f.plate([q(a, 66), q(a, 82), q((a + b) / 2, 85), q(b, 82), q(b, 66)], i % 4 === 0 ? NAVY : WHITE, 3);
        if (i % 2) f.line(...q((a + b) / 2, 71), ...q((a + b) / 2, 78), 0xffd24a, 2);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + TAU / 8;
        f.limb(Math.cos(a) * 30, Math.sin(a) * 30, 3.4, Math.cos(a) * 68, Math.sin(a) * 68, 2.6, NAVY);
      }
    },
  ],
  'halo-core': [
    84,
    84,
    (f) => {
      f.plate(
        polar(6, () => 35),
        WHITE,
        5,
      )
        .plate(
          polar(6, () => 25, TAU / 12),
          NAVY,
          3.4,
        )
        .ball(0, 0, 16, 16, HOLE)
        .ball(0, 0, 11.5, 11.5, GOLD)
        .ball(-3, -3, 4, 4, flat(0xffffff));
    },
  ],
  'halo-turret': [
    56,
    44,
    (f) => {
      f.ball(0, 0, 14, 14, WHITE).box(16, 0, 18, 8, NAVY, 0, 2).ball(0, 0, 6, 6, CYAN);
    },
  ],

  'arch-body': archBody(false),
  'arch-cast': archBody(true),
  'arch-cape': [
    90,
    110,
    (f) => {
      f.plate(
        [
          [-10, -34],
          [8, -34],
          [16, 6],
          [24, 40],
          [10, 34],
          [2, 46],
          [-10, 36],
          [-22, 48],
          [-26, 30],
          [-38, 34],
          [-22, 0],
        ],
        VOID_D,
        4,
      )
        .line(-14, 0, -24, 34, 0x6a3fb0)
        .line(2, 4, 2, 38, 0x6a3fb0);
    },
  ],
  'arch-cube': [
    28,
    28,
    (f) => {
      f.plate(
        [
          [0, -11],
          [10, -5],
          [0, 1],
          [-10, -5],
        ],
        VIOLET,
        1.2,
      )
        .plate(
          [
            [-10, -5],
            [0, 1],
            [0, 11],
            [-10, 5],
          ],
          VOIDM,
          1.6,
        )
        .plate(
          [
            [10, -5],
            [0, 1],
            [0, 11],
            [10, 5],
          ],
          MAGENTA,
          1.4,
        );
    },
  ],
  'arch-face': [
    124,
    136,
    (f) => {
      f.plate(
        [
          [-44, -40],
          [-22, -60],
          [0, -64],
          [22, -60],
          [44, -40],
          [46, -4],
          [30, 34],
          [10, 60],
          [-10, 60],
          [-30, 34],
          [-46, -4],
        ],
        MASK,
        7,
      )
        .plate(
          [
            [-34, -10],
            [-10, -4],
            [-14, 8],
            [-34, 4],
          ],
          HOLE,
          1,
        )
        .plate(
          [
            [34, -10],
            [10, -4],
            [14, 8],
            [34, 4],
          ],
          HOLE,
          1,
        )
        .ball(-22, 0, 6, 4.4, MAGENTA)
        .ball(22, 0, 6, 4.4, MAGENTA);
      f.plate(
        [
          [0, -50],
          [11, -36],
          [0, -22],
          [-11, -36],
        ],
        HOLE,
        1,
      )
        .ball(0, -36, 6, 7, VIOLET)
        .plate(
          [
            [-14, 34],
            [14, 34],
            [8, 42],
            [-8, 42],
          ],
          VOIDM,
          1.4,
        )
        .line(-40, -30, -24, -14, 0xb06bff, 2)
        .line(40, -30, 24, -14, 0xb06bff, 2)
        .line(-24, 10, -18, 36, 0x8a7ab8)
        .line(24, 10, 18, 36, 0x8a7ab8);
    },
  ],
  'arch-crown': [
    216,
    216,
    (f) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU,
          r = i % 3 === 0 ? 100 : 86,
          c = Math.cos(a),
          s = Math.sin(a),
          q = (u: number, v: number): [number, number] => [c * u - s * v, s * u + c * v];
        f.plate([q(66, -6), q(r, 0), q(66, 6), q(58, 0)], i % 3 === 0 ? VIOLET : VOIDM, 2);
      }
    },
  ],
  'arch-hand': [
    84,
    92,
    (f) => {
      f.plate(
        [
          [-22, -4],
          [-4, -12],
          [18, -8],
          [24, 14],
          [12, 32],
          [-14, 32],
          [-24, 16],
        ],
        MASK,
        5,
      );
      for (let i = 0; i < 4; i++)
        f.limb(-16 + i * 10, -6, 4.4, -20 + i * 12, -24, 3.6, MASK).limb(
          -20 + i * 12,
          -24,
          3.6,
          -18 + i * 11,
          -39,
          2,
          VOIDM,
        );
      f.limb(20, 10, 5, 32, -4, 3, MASK).ball(0, 12, 8, 8, HOLE).ball(0, 12, 5, 5, MAGENTA);
    },
  ],
  'arch-orbit': [
    200,
    200,
    (f) => {
      for (let i = 0; i < 48; i++)
        if (i % 6 < 4) {
          const a = (i / 48) * TAU;
          f.box(Math.cos(a) * 92, Math.sin(a) * 92, 11, 3.6, i % 12 < 6 ? VIOLET : MAGENTA, a + TAU / 4, 1);
        }
    },
  ],
  'arch-maskl': mask(-1),
  'arch-maskr': mask(1),
  'arch-core': [
    84,
    84,
    (f) => {
      f.plate(
        polar(10, (i) => (i % 2 ? 22 : 38)),
        VOIDM,
        4,
      )
        .ball(0, 0, 21, 21, HOLE)
        .ball(0, 0, 17, 17, MAGENTA)
        .ball(0, 0, 9, 9, flat(0xffffff));
    },
  ],
};
export const PART_TINT: Record<string, number> = {
  rex: 0xff3b2e,
  warden: 0x35e0ff,
  prisma: 0x8ff0ff,
  juggernaut: 0xffa52e,
  leviathan: 0xff6a2e,
  colossus: 0xbdf3ff,
  forgemaster: 0xff7a1f,
  specimen: 0xb6ff3a,
  halo: 0xffd24a,
  architect: 0xb06bff,
};

export function bossPart(name: string, rim: number): Forge {
  const spec = BOSS_PARTS[name];
  // Sin este aviso, un nombre mal escrito dejaba al jefe invisible sin que nadie se enterara.
  if (!spec) throw new Error(`No existe la pieza de jefe «${name}»`);
  const [w, h, draw] = spec,
    f = new Forge(w, h);
  f.rim = rim;
  f.at(w / 2, h / 2);
  draw(f);
  return f.outline();
}
export const bossPartNames = (prefix: string): string[] =>
  Object.keys(BOSS_PARTS).filter((n) => n.startsWith(prefix));
export { mix, type Material };
