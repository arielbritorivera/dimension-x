import type { HeroId } from '../sim/types';
import { Forge, flat, mix, neon, ramp, type Material } from './forge';

/** Postura de una figura humana. Ángulos en radianes: 0 = hacia abajo, positivo = hacia delante. */
export interface Pose {
  thigh: [number, number];
  knee: [number, number];
  hip: number;
  lean: number;
  aim: number;
  recoil: number;
  head: number;
  sway: number;
}

export const AIMS = [-Math.PI / 2, -Math.PI / 4, 0, Math.PI / 4, Math.PI / 2];
/** Orden de las columnas en la hoja de animación. */
export const POSES = { idle: 0, run: 4, rise: 14, fall: 15, crouch: 16, dash: 17, back: 18 } as const;
export const POSE_COUNT = 20,
  RUN_FRAMES = 10;
export const HERO_CELL = { w: 88, h: 76, ox: 40, oy: 64 };

const still: Pose = {
  thigh: [0.16, -0.2],
  knee: [-0.12, -0.16],
  hip: 0,
  lean: 0.06,
  aim: 0,
  recoil: 0,
  head: 0,
  sway: 0,
};
export function poseAt(column: number, aim: number): Pose {
  if (column < 4) {
    const b = Math.sin((column / 4) * Math.PI * 2);
    return { ...still, aim, hip: b * 0.5, sway: b * 0.12 };
  }
  if (column < 14 || column >= 18) {
    const p = ((column < 14 ? column - 4 : (column - 18) * 5) / RUN_FRAMES) * Math.PI * 2,
      leg = (q: number): [number, number] => [
        0.18 + 0.86 * Math.sin(q),
        -(0.22 + 1.25 * Math.max(0, Math.cos(q)) ** 1.3),
      ];
    const a = leg(p),
      b = leg(p + Math.PI);
    return {
      thigh: [a[0], b[0]],
      knee: [a[1], b[1]],
      hip: -Math.abs(Math.cos(p)) * 1.8 + 1,
      lean: 0.24,
      aim,
      recoil: 0,
      head: -0.06,
      sway: Math.sin(p),
    };
  }
  if (column === POSES.rise)
    return {
      thigh: [1.05, -0.25],
      knee: [-1.25, -0.55],
      hip: 0,
      lean: 0.12,
      aim,
      recoil: 0,
      head: 0,
      sway: 0.8,
    };
  if (column === POSES.fall)
    return {
      thigh: [0.6, -0.5],
      knee: [-0.7, -0.9],
      hip: 0,
      lean: 0.02,
      aim,
      recoil: 0,
      head: 0.1,
      sway: -0.9,
    };
  if (column === POSES.crouch)
    return {
      thigh: [1.5, 0.35],
      knee: [-1.85, -1.95],
      hip: 11,
      lean: 0.3,
      aim,
      recoil: 0,
      head: -0.1,
      sway: 0,
    };
  return {
    thigh: [0.5, -1.1],
    knee: [-0.4, -0.5],
    hip: 3,
    lean: 1.0,
    aim: 0,
    recoil: 0,
    head: -0.5,
    sway: 1,
  };
}

interface Look {
  thigh: number;
  shin: number;
  torso: number;
  legR: number;
  armR: number;
  chest: number;
  headR: number;
  suit: Material;
  plate: Material;
  dark: Material;
  light: Material;
  accent: number;
  skin?: Material;
  hair?: Material;
}
const GUN = ramp(0x4a5266),
  GUN_DARK = ramp(0x262a38);
const LOOKS: Record<HeroId, Look> = {
  axel: {
    thigh: 9.5,
    shin: 9.5,
    torso: 13,
    legR: 3.1,
    armR: 2.4,
    chest: 5.4,
    headR: 4.3,
    suit: ramp(0x27385c),
    plate: ramp(0x7f93b5),
    dark: ramp(0x1a2238),
    light: neon(0x35d6ff),
    accent: 0x35d6ff,
  },
  nova: {
    thigh: 9.5,
    shin: 9.5,
    torso: 11.5,
    legR: 2.5,
    armR: 1.9,
    chest: 4.1,
    headR: 3.9,
    suit: ramp(0x2c2140),
    plate: ramp(0x5d4a80),
    dark: ramp(0x181226),
    light: neon(0xff3fa4),
    accent: 0xff3fa4,
    skin: ramp(0xc98a6a),
    hair: ramp(0xd42c86),
  },
  titan: {
    thigh: 9.5,
    shin: 10,
    torso: 15,
    legR: 4.6,
    armR: 3.8,
    chest: 8.4,
    headR: 4.4,
    suit: ramp(0x30343d),
    plate: ramp(0xb5651d),
    dark: ramp(0x1c1e26),
    light: neon(0xffb03a),
    accent: 0xffa52e,
  },
  echo: {
    thigh: 9.5,
    shin: 9.5,
    torso: 12,
    legR: 2.7,
    armR: 2.1,
    chest: 4.5,
    headR: 4.1,
    suit: ramp(0x12261c),
    plate: ramp(0x1f4a33),
    dark: ramp(0x0a1410),
    light: neon(0x9dff4a),
    accent: 0x9dff4a,
  },
};

/** Dibuja un héroe con los pies en el origen, mirando a la derecha. */
export function drawHero(f: Forge, id: HeroId, p: Pose, portrait = false): void {
  const L = LOOKS[id],
    heavy = id === 'titan',
    hy = -(L.thigh + L.shin + 1.5) + p.hip,
    hx = -Math.sin(p.lean) * 3;
  const nx = hx + Math.sin(p.lean) * L.torso,
    ny = hy - Math.cos(p.lean) * L.torso;
  const leg = (i: 0 | 1, back: boolean): void => {
    const a = p.thigh[i],
      k = a + p.knee[i],
      x0 = hx + (back ? -1 : 1) * (heavy ? 2.4 : 1),
      kx = x0 + Math.sin(a) * L.thigh,
      ky = hy + Math.cos(a) * L.thigh,
      ax = kx + Math.sin(k) * L.shin,
      ay = ky + Math.cos(k) * L.shin;
    const cloth = back ? L.dark : L.suit;
    f.limb(x0, hy, L.legR, kx, ky, L.legR * 0.85, cloth).limb(
      kx,
      ky,
      L.legR * 0.85,
      ax,
      ay,
      L.legR * 0.62,
      cloth,
    );
    const armor = back ? L.suit : L.plate;
    f.limb(
      kx + Math.sin(k) * 2,
      ky + Math.cos(k) * 2,
      L.legR * 0.95,
      ax - Math.sin(k) * 1.5,
      ay - Math.cos(k) * 1.5,
      L.legR * 0.8,
      armor,
    );
    f.ball(kx, ky, L.legR * 0.75, L.legR * 0.75, armor);
    const foot = k * 0.45;
    f.limb(
      ax - 0.8,
      ay + 0.4,
      L.legR * 0.62,
      ax + Math.cos(foot) * L.legR * 1.25,
      ay + 0.6 - Math.sin(foot) * 2,
      L.legR * 0.5,
      back ? L.dark : GUN_DARK,
    );
    if (!back)
      f.line(
        kx + Math.sin(k) * 3 + 1,
        ky + Math.cos(k) * 3,
        kx + Math.sin(k) * 6 + 1,
        ky + Math.cos(k) * 6,
        L.accent,
      );
  };
  const sx = nx - Math.sin(p.lean) * 2,
    sy = ny + (heavy ? 3.5 : 2.5),
    ux = Math.cos(p.aim),
    uy = Math.sin(p.aim),
    kick = p.recoil;
  // Brazo trasero, piernas y mochila quedan detrás del torso.
  const gx = sx + ux * (heavy ? 9 : 9.5 - kick),
    gy = sy + uy * (heavy ? 9 : 9.5 - kick) + 1.5;
  if (id === 'nova' && !portrait) {
    const ex = sx + ux * 5 + 2,
      ey = sy + uy * 5 + 3.5;
    f.limb(sx + 1, sy, 1.8, ex, ey, 1.6, L.dark).limb(ex, ey, 1.6, gx + 2, gy + 2, 1.5, L.dark);
    smg(f, gx + 3, gy + 2.5, p.aim, L);
  }
  if (!portrait) leg(1, true);
  if (id === 'axel') {
    f.box(nx - 6.4 - Math.sin(p.lean) * 3, ny + 5.5, 5, 9, L.dark, p.lean);
    f.line(nx - 8, ny + 3, nx - 8.4, ny + 7, L.accent);
  }
  if (heavy) {
    f.box(nx - 9, ny + 6, 7, 12, L.dark, p.lean);
    f.limb(nx - 11, ny - 2, 1.7, nx - 11, ny + 4, 1.7, GUN).dot(nx - 11, ny - 3.4, 0xff6a1f, 1);
  }
  if (id === 'nova' && L.hair) {
    const s = p.sway;
    f.limb(nx - 2, ny - 5, 2.4, nx - 8, ny - 3 - s * 2.5, 2, L.hair).limb(
      nx - 8,
      ny - 3 - s * 2.5,
      2,
      nx - 13 - Math.abs(s),
      ny + 1 - s * 5,
      0.8,
      L.hair,
    );
  }
  if (!portrait) leg(0, false);
  // Torso: cintura, pecho y placa.
  const wx = hx + (nx - hx) * 0.25,
    wy = hy + (ny - hy) * 0.25,
    cx = hx + (nx - hx) * 0.68,
    cy = hy + (ny - hy) * 0.68;
  f.limb(hx, hy, L.chest * 0.72, wx, wy, L.chest * 0.66, L.dark).limb(
    wx,
    wy,
    L.chest * 0.7,
    cx,
    cy,
    L.chest,
    L.suit,
  );
  if (heavy)
    f.plate(
      [
        [cx - 7, cy - 6],
        [cx + 6, cy - 7],
        [cx + 9, cy - 1],
        [cx + 5, cy + 6],
        [cx - 5, cy + 5],
      ],
      L.plate,
      2.4,
    ).ball(cx + 4, cy - 0.5, 2.6, 2.6, L.light);
  else if (id === 'nova')
    f.line(cx + 2, cy - 4, cx + 3, cy + 1, L.accent)
      .line(cx + 3, cy + 1, wx + 2, wy, L.accent)
      .limb(wx - 2, wy + 1.5, 1.2, wx + 3, wy + 1.5, 1.2, L.plate);
  else if (id === 'echo')
    f.line(cx + 3, cy - 4, cx, cy + 2, L.accent)
      .line(cx, cy + 2, cx + 3, cy + 5, L.accent)
      .line(cx - 3, cy - 2, cx - 1, cy + 5, mix(L.accent, 0x000000, 0.45));
  else
    f.plate(
      [
        [cx - 3.5, cy - 5],
        [cx + 4.5, cy - 5],
        [cx + 6, cy - 0.5],
        [cx + 3, cy + 4],
        [cx - 3, cy + 3],
      ],
      L.plate,
      1.6,
    ).dot(cx + 3.4, cy - 1.4, L.accent, 0.9);
  if (!heavy) f.box(hx + 0.5, hy - 1, L.chest * 1.7, 2.4, GUN_DARK, p.lean * 0.5);
  head(
    f,
    id,
    L,
    nx + (heavy ? 2 : 0) + Math.sin(p.lean + p.head) * (L.headR + 0.4),
    ny - Math.cos(p.lean + p.head) * (L.headR + 0.4),
    p,
  );
  if (portrait) return;
  // Arma y brazo delantero.
  if (heavy) {
    const ex = sx + ux * 6 - uy * 1.5,
      ey = sy + uy * 6 + 2.5;
    f.limb(sx, sy + 1, 4, ex, ey, 3.6, L.suit);
    cannon(f, ex + ux * 3, ey + uy * 3, p.aim, L, kick);
    f.ball(sx - 1, sy - 0.5, 6, 5.2, L.plate, p.lean).line(
      sx - 4,
      sy - 3,
      sx + 1,
      sy - 4.5,
      mix(L.accent, 0xffffff, 0.4),
    );
  } else {
    if (id === 'nova') smg(f, gx - 1, gy, p.aim, L);
    else rifle(f, gx, gy, p.aim, L);
    const ex = sx - ux * 1 + 0.6 + Math.abs(uy) * 1.5,
      ey = sy + 6 + uy * 2;
    f.limb(sx, sy + 0.5, L.armR * 1.1, ex, ey, L.armR, L.suit)
      .limb(
        ex,
        ey,
        L.armR,
        gx - ux * 1.5,
        gy - uy * 1.5 + 0.6,
        L.armR * 0.85,
        id === 'axel' ? L.plate : L.suit,
      )
      .ball(gx - ux * 1, gy - uy * 1 + 0.6, L.armR * 0.85, L.armR * 0.85, GUN_DARK);
    f.ball(sx - 0.4, sy, L.armR * 1.75, L.armR * 1.6, L.plate, p.lean);
    f.dot(sx - 0.5, sy - 0.5, L.accent);
  }
}

function head(f: Forge, id: HeroId, L: Look, x: number, y: number, p: Pose): void {
  const r = L.headR,
    look = p.aim * 0.32,
    vx = Math.cos(look),
    vy = Math.sin(look);
  if (id === 'titan') {
    f.box(x + 0.5, y, 9, 8, L.suit, look * 0.5, 2).plate(
      [
        [x - 4, y - 5],
        [x + 4, y - 5],
        [x + 6, y - 2],
        [x - 4, y - 1.5],
      ],
      L.plate,
      1.4,
    );
    f.limb(x + 2, y + 0.8 + vy * 2, 1.1, x + 5, y + 0.8 + vy * 3, 1.1, L.light);
    return;
  }
  if (id === 'nova' && L.skin && L.hair) {
    f.ball(x + 0.4, y, r, r * 1.08, L.skin);
    f.ball(x - 1.1, y - 1.2, r * 1.02, r * 1.02, L.hair).limb(
      x - 1,
      y - r,
      1.8,
      x + 2.6,
      y - r + 0.9,
      1.2,
      L.hair,
    );
    f.limb(x - 1.5 * vx, y + 0.1 - vy, 1.35, x + 3.7 * vx, y + 0.1 + vy * 3, 1.35, L.light);
    return;
  }
  f.ball(x, y, r, r * 1.08, id === 'echo' ? L.suit : L.plate);
  f.limb(x + 0.4, y + 2.4, 2, x + 3, y + 2.6, 1.7, L.dark);
  f.limb(x + 0.2, y - 0.2 + vy, 1.5, x + 3.5, y - 0.2 + vy * 2.6, 1.4, L.light);
  if (id === 'axel') f.line(x - 3, y - 3.4, x + 1.6, y - 4.2, mix(L.accent, 0xffffff, 0.25));
  else f.line(x - 3, y + 3, x - 1, y - 3, L.accent);
}
function rifle(f: Forge, x: number, y: number, a: number, L: Look): void {
  const c = Math.cos(a),
    s = Math.sin(a),
    q = (u: number, v: number): [number, number] => [x + c * u - s * v, y + s * u + c * v];
  f.limb(...q(-6, 0), 1.7, ...q(-2, 0), 1.7, GUN_DARK)
    .limb(...q(1, 2), 1.1, ...q(0, 5), 1, GUN_DARK)
    .plate([q(-3, -2), q(8, -2), q(9, 0), q(8, 2), q(-3, 2)], GUN, 1)
    .limb(...q(8, 0), 1.1, ...q(14, 0), 1.1, GUN_DARK);
  f.line(...q(0, -0.4), ...q(6, -0.4), L.accent).line(
    ...q(14, 0),
    ...q(14.6, 0),
    mix(L.accent, 0xffffff, 0.5),
  );
}
function smg(f: Forge, x: number, y: number, a: number, L: Look): void {
  const c = Math.cos(a),
    s = Math.sin(a),
    q = (u: number, v: number): [number, number] => [x + c * u - s * v, y + s * u + c * v];
  f.limb(...q(-1, 1), 0.9, ...q(-1.5, 4), 0.9, GUN_DARK)
    .plate([q(-3, -1.5), q(6, -1.5), q(6, 1.3), q(-3, 1.3)], GUN, 0.9)
    .line(...q(6, 0), ...q(9, 0), 0x181b26)
    .line(...q(-1, -0.4), ...q(4, -0.4), L.accent);
}
function cannon(f: Forge, x: number, y: number, a: number, L: Look, kick: number): void {
  const c = Math.cos(a),
    s = Math.sin(a),
    q = (u: number, v: number): [number, number] => [x + c * (u - kick) - s * v, y + s * (u - kick) + c * v];
  f.limb(...q(-2, 0), 4.2, ...q(8, 0), 3.8, GUN)
    .limb(...q(8, 0), 4.4, ...q(12, 0), 4.2, L.plate)
    .ball(...q(14.6, 0), 2.4, 2.4, L.light)
    .line(...q(0, -2), ...q(6, -2), L.accent);
}

/** Hoja completa: filas = dirección de disparo, columnas = postura. */
export function heroSheet(id: HeroId, rim = 0x7ab8ff): Forge {
  const { w, h, ox, oy } = HERO_CELL,
    sheet = new Forge(w * POSE_COUNT, h * AIMS.length);
  AIMS.forEach((aim, row) => {
    for (let col = 0; col < POSE_COUNT; col++) {
      const cell = new Forge(w, h);
      cell.rim = rim;
      cell.at(ox, oy);
      drawHero(cell, id, poseAt(col, aim));
      cell.outline();
      sheet.stamp(cell, col * w, row * h);
    }
  });
  return sheet;
}
/** Figura grande para la selección de personaje. */
export function heroPortrait(id: HeroId, scale = 4): Forge {
  const f = new Forge(46 * scale, 58 * scale);
  f.rim = LOOKS[id].accent;
  f.at(19 * scale, 53 * scale, scale);
  drawHero(f, id, {
    ...still,
    aim: id === 'titan' ? 0.35 : -0.3,
    thigh: [0.32, -0.34],
    knee: [-0.2, -0.18],
    lean: 0.02,
  });
  return f.outline();
}

export type Speaker = HeroId | 'vega' | 'architect' | 'unknown';
/** Retrato de radio: primer plano de 64x64. */
export function bust(who: Speaker): Forge {
  const f = new Forge(64, 64);
  f.rim = 0x5ad7ff;
  if (who === 'vega') {
    const skin = ramp(0xb98067),
      hair = ramp(0x8a8fa8),
      coat = ramp(0xc9d3e6);
    f.at(32, 34);
    f.ball(-3, 0, 15, 17, hair)
      .limb(-13, 4, 6, -14, 20, 5, hair)
      .plate(
        [
          [-26, 32],
          [-15, 19],
          [0, 24],
          [15, 19],
          [26, 32],
        ],
        coat,
        3,
      )
      .limb(1, 12, 5, 1, 22, 5, skin)
      .ball(2, 1, 11, 14, skin);
    f.limb(-8, -11, 5, 9, -10, 3.5, hair)
      .box(6, 0, 8, 5, neon(0x35d6ff), 0, 1)
      .box(-4, 0, 7, 5, neon(0x35d6ff), 0, 1)
      .line(-1, 0, 2, 0, 0x202636)
      .line(3, 9, 8, 9, 0x6b3a35)
      .line(5, 3, 7, 6, 0x8a5a48);
    return f.outline();
  }
  if (who === 'architect' || who === 'unknown') {
    const c = who === 'architect' ? 0xb06bff : 0x9dff4a,
      mask = ramp(who === 'architect' ? 0xd8d2ea : 0x1f4a33),
      robe = ramp(0x231a3a);
    f.rim = c;
    f.at(32, 34);
    f.plate(
      [
        [-27, 32],
        [-18, 12],
        [0, 18],
        [18, 12],
        [27, 32],
      ],
      robe,
      3,
    )
      .ball(0, -2, 17, 20, robe)
      .plate(
        [
          [-10, -14],
          [0, -18],
          [10, -14],
          [12, 0],
          [6, 13],
          [0, 17],
          [-6, 13],
          [-12, 0],
        ],
        mask,
        3,
      );
    f.line(0, -16, 0, -8, c)
      .line(0, 6, 0, 14, c)
      .ball(0, -1, 6.5, 6.5, flat(0x0b0716))
      .ball(0, -1, 4, 4, neon(c));
    return f.outline();
  }
  const big = who === 'titan';
  f.at(big ? 24 : 28, big ? 154 : 172, big ? 3.2 : 3.9);
  f.rim = LOOKS[who].accent;
  drawHero(f, who, { ...still, lean: 0.02 }, true);
  return f.outline();
}
