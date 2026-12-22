import type { ThemeId } from '../content/campaign';
import type { Level } from '../sim/level';
import { T, TILE } from '../sim/types';
import { Rng } from '../sim/util';
import { mix } from './forge';
import { THEMES, type GroundStyle, type Theme } from './themes';

/** Lienzo de píxeles con azar propio: base de fondos y terreno. */
export class Canvas {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.data = new Uint8ClampedArray(new ArrayBuffer(w * h * 4));
  }
  put(x: number, y: number, c: number, a = 1): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (y < 0 || y >= this.h || x < 0 || x >= this.w) return;
    const i = (y * this.w + x) * 4,
      d = this.data,
      k = a + ((d[i + 3] ?? 0) / 255) * (1 - a);
    if (k <= 0) return;
    const q = a / k;
    d[i] = (d[i] ?? 0) * (1 - q) + (c >> 16) * q;
    d[i + 1] = (d[i + 1] ?? 0) * (1 - q) + ((c >> 8) & 255) * q;
    d[i + 2] = (d[i + 2] ?? 0) * (1 - q) + (c & 255) * q;
    d[i + 3] = k * 255;
  }
  rect(x: number, y: number, w: number, h: number, c: number, a = 1): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, c, a);
  }
  /** Igual que rect, pero continúa por el otro lado: la capa se repite sin costura. */
  wrap(x: number, y: number, w: number, h: number, c: number, a = 1): void {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) this.put((((x + i) % this.w) + this.w) % this.w, y + j, c, a);
  }
  toCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    c.getContext('2d')?.putImageData(new ImageData(this.data, this.w, this.h), 0, 0);
    return c;
  }
}

const hash = (x: number, y: number): number => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Relieve periódico: suma de ondas cuyo periodo encaja en el ancho. */
const ridge = (rng: Rng, w: number, amp: number, detail: number): number[] => {
  const waves = Array.from({ length: detail }, (_, i) => ({
    f: i + 1 + Math.floor(rng.next() * 2),
    a: amp / (i * 0.8 + 1),
    p: rng.next() * 6.28,
  }));
  return Array.from({ length: w }, (_, x) =>
    waves.reduce((s, q) => s + Math.sin((x / w) * Math.PI * 2 * q.f + q.p) * q.a, 0),
  );
};

// ---------------------------------------------------------------- Fondos

export const LAYER_W = 960,
  LAYER_H = 360;
export function skyLayer(id: ThemeId): Canvas {
  const t = THEMES[id],
    c = new Canvas(640, 360),
    rng = new Rng(id.length * 77 + 5),
    [a, b, d] = t.sky;
  for (let y = 0; y < 360; y++)
    for (let x = 0; x < 640; x++) {
      // Trama ordenada: degradado de pocos tonos, como en las consolas clásicas.
      const n = ((x & 1) * 2 + ((y & 1) ^ (x & 1)) + 0.5) / 4 - 0.5,
        k = Math.floor((y / 300) * 22 + n) / 22;
      c.put(x, y, k < 0.55 ? mix(a, b, Math.max(0, k / 0.55)) : mix(b, d, Math.min(1, (k - 0.55) / 0.45)));
    }
  const orb = (cx: number, cy: number, r: number, col: number, shade: number, rings = false): void => {
    for (let y = -r * 3; y <= r * 3; y++)
      for (let x = -r * 3; x <= r * 3; x++) {
        const q = Math.hypot(x, y) / r;
        if (q > 1 && q < 3) c.put(cx + x, cy + y, col, 0.16 * (1 - (q - 1) / 2) ** 2);
      }
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const q = Math.hypot(x, y);
        if (q < r) {
          const l = (-x * 0.6 - y * 0.6) / r + (hash((cx + x) >> 2, (cy + y) >> 1) - 0.5) * 0.35;
          c.put(
            cx + x,
            cy + y,
            mix(shade, col, Math.max(0, Math.min(1, Math.round((l * 0.6 + 0.55) * 5) / 5))),
          );
        }
      }
    if (rings)
      for (let i = 0; i < 1400; i++) {
        const g = (i / 1400) * Math.PI * 2,
          x = Math.cos(g) * r * 1.9,
          y = Math.sin(g) * r * 0.4;
        if (y > 0 || Math.hypot(x, y) > r)
          for (let k = 0; k < 5; k += 2)
            c.put(cx + x * (1 + k * 0.03), cy + y * (1 + k * 0.03) + x * 0.2, col, 0.6);
      }
  };
  const stars = (n: number, max: number): void => {
    for (let i = 0; i < n; i++) {
      const x = rng.int(0, 639),
        y = rng.int(0, max),
        v = rng.next();
      c.put(x, y, 0xffffff, 0.25 + v * 0.7);
      if (v > 0.93)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const)
          c.put(x + dx, y + dy, 0xffffff, 0.35);
    }
  };
  const clouds = (n: number, y0: number, y1: number, col: number, al: number): void => {
    for (let i = 0; i < n; i++) {
      const cx = rng.int(-40, 680),
        cy = rng.int(y0, y1),
        w = rng.int(40, 130);
      for (let j = 0; j < 9; j++) {
        const ww = w * (1 - Math.abs(j - 5) / 7);
        c.rect(cx - ww + rng.int(-10, 10), cy + j * 2, ww * 2, 2, col, al * (1 - j * 0.06));
      }
    }
  };
  switch (id) {
    case 'jungle':
      orb(470, 150, 44, 0xffe2a8, 0xffb060);
      clouds(16, 110, 230, 0xffc98a, 0.13);
      clouds(8, 30, 110, 0x3f8a80, 0.12);
      break;
    case 'neon':
      stars(60, 120);
      orb(150, 95, 52, 0xff8ac0, 0x8a2f7a);
      clouds(14, 120, 260, 0xff3f9a, 0.07);
      break;
    case 'crystal':
      for (let i = 0; i < 40; i++) {
        const x = rng.int(0, 640),
          w = rng.int(6, 26),
          h = rng.int(60, 220);
        for (let y = 0; y < h; y++) c.rect(x + (y * w) / h / 2, y, w * (1 - y / h), 1, 0x02030a, 0.4);
      }
      break;
    case 'iron':
      clouds(26, 20, 260, 0x1a0e14, 0.3);
      clouds(10, 150, 290, 0xff8a4a, 0.1);
      break;
    case 'desert':
      orb(180, 110, 34, 0xfff0c0, 0xffd080);
      orb(290, 70, 13, 0xffd8c0, 0xe08a70);
      clouds(12, 150, 260, 0xffd0a0, 0.13);
      break;
    case 'frozen':
      orb(440, 95, 30, 0xf4fdff, 0xb0d8ee);
      stars(70, 130);
      for (let k = 0; k < 4; k++) {
        const r = ridge(rng, 640, 22, 4);
        for (let x = 0; x < 640; x++)
          for (let y = 0; y < 60; y++)
            c.put(x, 40 + k * 18 + (r[x] ?? 0) + y, k % 2 ? 0x7affd0 : 0x8ac8ff, 0.055 * (1 - y / 60));
      }
      break;
    case 'inferno':
      clouds(30, 0, 240, 0x0c0406, 0.3);
      clouds(10, 160, 300, 0xff7a2a, 0.14);
      break;
    case 'lab':
      for (let x = 0; x < 640; x += 40) c.rect(x, 0, 2, 360, 0x061614, 0.5);
      for (let y = 0; y < 360; y += 40) c.rect(0, y, 640, 2, 0x061614, 0.5);
      break;
    case 'orbit':
      stars(320, 360);
      orb(470, 250, 150, 0x6aa8ff, 0x16264f);
      orb(120, 80, 18, 0xe0d8c8, 0x5a5468);
      break;
    case 'void':
      stars(160, 360);
      for (let i = 0; i < 2600; i++) {
        const g = i * 0.045,
          r = 6 + i * 0.12;
        c.put(
          330 + Math.cos(g) * r,
          160 + Math.sin(g) * r * 0.55,
          i % 3 ? 0xc05aff : 0xff6ad0,
          0.5 * (1 - i / 2600),
        );
      }
      orb(330, 160, 22, 0x000000, 0x000000);
      for (let i = 0; i < 400; i++) {
        const g = (i / 400) * 6.283;
        c.put(330 + Math.cos(g) * 23, 160 + Math.sin(g) * 23, 0xffd0ff, 0.9);
      }
      break;
    case 'glitch':
      for (let y = 180; y < 360; y += Math.max(3, (y - 170) >> 3)) c.rect(0, y, 640, 1, 0x5aff9a, 0.4);
      for (let i = -20; i <= 20; i++)
        for (let y = 180; y < 360; y++) c.put(320 + i * 8 * (1 + (y - 180) * 0.09), y, 0x5aff9a, 0.3);
      for (let i = 0; i < 90; i++)
        c.rect(
          rng.int(0, 640),
          rng.int(0, 170),
          rng.int(4, 40),
          rng.int(1, 3),
          rng.chance(0.2) ? 0xff3fa4 : 0x5aff9a,
          0.18,
        );
      break;
  }
  return c;
}

/** Capa de paralaje. depth 0 = lejos, 1 = media, 2 = cerca. */
export function parallaxLayer(id: ThemeId, depth: 0 | 1 | 2): Canvas {
  const t = THEMES[id],
    c = new Canvas(LAYER_W, LAYER_H),
    rng = new Rng(id.charCodeAt(0) * 31 + depth * 101 + id.length),
    W = LAYER_W;
  const col = [t.far, t.mid, t.near][depth] ?? t.near,
    lit = mix(col, t.haze, 0.22),
    dark = mix(col, 0x000008, 0.3),
    base = [205, 235, 268][depth] ?? 240,
    amp = [34, 26, 18][depth] ?? 20;
  const mist = (): void => {
    for (let y = base; y < 360; y++)
      c.rect(0, y, W, 1, t.haze, 0.0021 * (y - base) * (depth === 2 ? 0.25 : 1));
  };
  const hills = (jag: number): number[] => {
    const r = ridge(rng, W, amp, jag);
    for (let x = 0; x < W; x++) {
      const y0 = Math.floor(base + (r[x] ?? 0)),
        slope = (r[(x + 3) % W] ?? 0) - (r[x] ?? 0);
      for (let y = y0; y < 360; y++)
        c.put(
          x,
          y,
          y - y0 < 2
            ? lit
            : slope < -0.4 && y - y0 < 26 + hash(x >> 2, y >> 2) * 16
              ? mix(col, lit, 0.45)
              : hash(x >> 1, y >> 1) > 0.93
                ? dark
                : col,
        );
    }
    return r;
  };
  const poly = (
    x0: number,
    w0: number,
    x1: number,
    w1: number,
    y0: number,
    y1: number,
    fill: (k: number, u: number) => number,
  ): void => {
    for (let y = y0; y < y1; y++) {
      const k = (y - y0) / (y1 - y0),
        cx = x0 + (x1 - x0) * k,
        w = w0 + (w1 - w0) * k;
      for (let i = 0; i < w; i++) c.wrap(Math.floor(cx - w / 2 + i), y, 1, 1, fill(k, i / w));
    }
  };
  const side = (_: number, u: number): number => (u < 0.18 ? lit : u > 0.7 ? dark : col);
  switch (id) {
    case 'jungle': {
      hills(5);
      if (depth === 0) {
        poly(620, 26, 620, 230, 92, 230, side);
        c.rect(608, 90, 24, 3, 0xffa04a);
        for (let i = 0; i < 30; i++) c.rect(600 + rng.int(-8, 26) - i, 88 - i * 2, 10 + i, 3, 0xffd8a8, 0.1);
      }
      for (let i = 0; i < [0, 13, 9][depth]!; i++) {
        const x = (i / [1, 13, 9][depth]!) * W + rng.int(-20, 20),
          w = rng.int(9, 15) * depth,
          top = rng.int(20, 80) - depth * 20;
        poly(x, w * 0.7, x + rng.int(-12, 12), w * 1.7, top, 360, side);
        for (let k = 0; k < 16; k++) {
          const cx = x + rng.int(-60, 60),
            cy = top + rng.int(-28, 42),
            r = rng.int(14, 30);
          for (let a = 0; a < r * r * 1.5; a++) {
            const g = rng.next() * 6.28,
              q = Math.sqrt(rng.next()) * r;
            const px = cx + Math.cos(g) * q * 1.5,
              py = cy + Math.sin(g) * q * 0.7;
            c.wrap(px, py, 2, 1, py < cy - r * 0.25 ? lit : rng.chance(0.5) ? col : dark);
          }
        }
        for (let k = 0; k < 3; k++) {
          const vx = x + rng.int(-50, 50),
            l = rng.int(40, 130);
          for (let y = 0; y < l; y++) c.wrap(vx + Math.sin(y * 0.07) * 3, top + 20 + y, 1, 1, dark);
        }
      }
      break;
    }
    case 'neon': {
      let x = 0;
      while (x < W) {
        const w = rng.int(34, 78),
          top = base - rng.int(30, 165) + depth * 12;
        c.wrap(x, top, w, 360 - top, col);
        c.wrap(x, top, 2, 360 - top, lit);
        c.wrap(x + w - 5, top, 5, 360 - top, dark);
        if (rng.chance(0.5)) c.wrap(x + w / 2, top - 22, 2, 22, col);
        if (rng.chance(0.4)) {
          c.wrap(x + 6, top - 7, w - 18, 7, col);
        }
        const wc = rng.pick([0xffc86a, 0x5ae0ff, 0xff6ab0]);
        for (let j = top + 7; j < 330; j += 7)
          for (let i = 5; i < w - 8; i += 6)
            if (rng.chance(depth === 2 ? 0.1 : 0.27)) c.wrap(x + i, j, 3, 3, wc, 0.35 + depth * 0.2);
        if (depth > 0 && rng.chance(0.5)) {
          const sc = rng.pick([0xff3f9a, 0x35e0ff, 0xffd24a, 0x9a5aff]),
            sx = x + rng.int(4, w - 16),
            sy = top + rng.int(14, 60),
            sh = rng.int(34, 70);
          c.wrap(sx - 1, sy - 1, 14, sh + 2, dark);
          for (let j = 0; j < sh; j += 9) {
            c.wrap(sx + 2, sy + j + 1, 8, 1, sc);
            c.wrap(sx + 2, sy + j + 6, 8, 1, sc);
            c.wrap(sx + (hash(j, x) > 0.5 ? 2 : 9), sy + j + 1, 1, 6, sc);
            c.wrap(sx + 5, sy + j + 2, 1, 4, sc);
          }
          c.wrap(sx - 5, sy - 5, 22, sh + 10, sc, 0.09);
        }
        x += w + rng.int(-3, depth === 2 ? 40 : 10);
      }
      break;
    }
    case 'crystal': {
      hills(7);
      for (let i = 0; i < 26 + depth * 5; i++) {
        const up = rng.chance(0.62),
          x = rng.int(0, W),
          h = rng.int(40, 130),
          w = rng.int(12, 30),
          lean = rng.int(-34, 34),
          g = mix(col, depth === 2 ? 0x3a4aa0 : 0x4ac8ff, 0.24);
        if (up)
          poly(x + lean, 1, x, w, base + 40 - h, base + 70, (_, u) =>
            u < 0.32 ? mix(g, 0xffffff, 0.22) : u < 0.62 ? g : mix(g, 0x02040f, 0.5),
          );
        else poly(x, w, x + lean * 0.5, 1, 0, h, (_, u) => (u < 0.4 ? col : dark));
      }
      for (let x = 0; x < W; x++)
        c.rect(x, 0, 1, 14 + hash(x >> 4, depth) * 30 + Math.sin(x * 0.0131 * 5) * 8, dark);
      break;
    }
    case 'iron':
    case 'inferno': {
      const hot = id === 'inferno' ? 0xff7a1f : 0xffa04a;
      let x = 0;
      while (x < W) {
        const w = rng.int(50, 110),
          top = base - rng.int(10, 90);
        c.wrap(x, top, w, 360 - top, col);
        c.wrap(x, top, w, 2, lit);
        for (let j = top + 12; j < 340; j += 14) c.wrap(x, j, w, 1, dark);
        if (rng.chance(0.75)) {
          const cw = rng.int(12, 22),
            ch = rng.int(50, 120),
            cx = x + rng.int(4, w - 24);
          c.wrap(cx, top - ch, cw, ch, col);
          c.wrap(cx, top - ch, 3, ch, lit);
          c.wrap(cx + cw - 4, top - ch, 4, ch, dark);
          c.wrap(cx - 2, top - ch, cw + 4, 5, lit);
          for (let k = 0; k < 26; k++)
            c.wrap(
              cx + rng.int(-6, 8) + k * 1.4,
              top - ch - 6 - k * 3,
              12 + k,
              4,
              id === 'inferno' ? 0x0a0305 : 0x140a10,
              0.1,
            );
          if (depth > 0) c.wrap(cx, top - ch + 12, cw, 2, hot, 0.8);
        }
        for (let j = 0; j < 5; j++)
          if (rng.chance(0.55))
            c.wrap(x + rng.int(6, w - 14), top + 14 + j * 14, rng.int(5, 12), 4, hot, 0.75);
        x += w + rng.int(-6, 14);
      }
      if (depth === 1)
        for (let i = 0; i < 5; i++) {
          const gx = rng.int(0, W),
            gy = rng.int(150, 230),
            r = rng.int(24, 42);
          for (let a = 0; a < 6.28; a += 0.008)
            for (let q = r * 0.55; q < r; q += 0.8)
              c.wrap(gx + Math.cos(a) * q, gy + Math.sin(a) * q, 1, 1, q > r - 3 ? lit : dark);
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * 6.28;
            c.wrap(gx + Math.cos(a) * r - 4, gy + Math.sin(a) * r - 4, 8, 8, dark);
          }
        }
      if (id === 'inferno')
        for (let i = 0; i < 3; i++) {
          const fx = rng.int(0, W),
            fw = rng.int(8, 20) * (depth * 0.4 + 0.6);
          for (let y = base - 60; y < 360; y++) {
            c.wrap(fx + Math.sin(y * 0.1) * 2, y, fw, 1, hash(y >> 2, i) > 0.6 ? 0xffc04a : 0xff6a14, 0.9);
            c.wrap(fx - 10, y, fw + 20, 1, 0xff5a10, 0.12);
          }
        }
      break;
    }
    case 'desert': {
      hills(depth === 0 ? 3 : 2);
      for (let i = 0; i < 5 - depth; i++) {
        const x = rng.int(0, W),
          w = rng.int(60, 130),
          top = base - rng.int(40, 100);
        poly(x, w, x, w * 1.35, top, 340, (k, u) =>
          Math.floor(k * 16 + hash(Math.floor(u * 9), i) * 1.4) % 3 === 0 ? dark : u < 0.12 ? lit : col,
        );
      }
      if (depth === 1) {
        const x = 300;
        for (let k = 0; k < 9; k++)
          poly(x + k * 21 - 80, 7, x + k * 25 - 100, 10, 120 + Math.abs(k - 4) * 17, 300, side);
      }
      break;
    }
    case 'frozen': {
      const r = ridge(rng, W, amp * 1.5, 9);
      for (let x = 0; x < W; x++) {
        const y0 = base - 40 + (r[x] ?? 0) + Math.abs(((x * 5) % 160) - 80) * 0.42,
          s = (r[(x + 4) % W] ?? 0) - (r[x] ?? 0) + ((x * 5) % 160 < 80 ? -1 : 1);
        for (let y = Math.floor(y0); y < 360; y++)
          c.put(
            x,
            y,
            y - y0 < 20 + hash(x >> 2, 3) * 16
              ? s < 0
                ? 0x9cc4de
                : mix(col, 0x9cc4de, 0.4)
              : s < 0
                ? lit
                : col,
          );
      }
      if (depth === 1)
        for (const x of [180, 640]) {
          for (let a = 0; a < 6.28; a += 0.006)
            for (let q = 54; q < 62; q++)
              c.wrap(x + Math.cos(a) * q, 150 + Math.sin(a) * q, 1, 1, q > 59 ? 0x8fb8d4 : col);
          for (let k = 0; k < 12; k++)
            c.wrap(x + Math.cos(k * 0.5236) * 47 - 1, 150 + Math.sin(k * 0.5236) * 47 - 1, 3, 3, 0x8fb8d4);
          for (let k = 0; k < 42; k++) {
            c.wrap(x, 150 - k, 2, 1, 0x8fb8d4);
            if (k < 28) c.wrap(x + k * 0.5, 150 - k * 0.86, 2, 1, 0x8fb8d4);
          }
        }
      break;
    }
    case 'lab': {
      let x = 0;
      while (x < W) {
        const w = rng.int(56, 100);
        c.wrap(x, 70 + depth * 26, w, 290, col);
        c.wrap(x, 70 + depth * 26, w, 3, lit);
        if (depth < 2 && rng.chance(0.75)) {
          const tx = x + 12,
            ty = 104 + depth * 24,
            tw = 34,
            th = 96;
          c.wrap(tx - 4, ty - 8, tw + 8, 8, dark);
          c.wrap(tx - 4, ty + th, tw + 8, 10, dark);
          c.wrap(tx, ty, tw, th, mix(0x4aff7a, col, 0.5));
          c.wrap(tx + 3, ty, 3, th, 0xd0ffd0, 0.35);
          c.wrap(tx - 8, ty - 8, tw + 16, th + 16, 0x6aff7a, 0.05);
          const b = rng.int(0, 2);
          for (let k = 0; k < 260; k++) {
            const g = rng.next() * 6.28,
              q = Math.sqrt(rng.next()) * (12 - b * 2);
            c.wrap(
              tx + tw / 2 + Math.cos(g) * q,
              ty + 50 + Math.sin(g) * q * 1.6 + b * 8,
              2,
              2,
              0x0c2a1c,
              0.7,
            );
          }
          c.wrap(tx + tw / 2 + 2, ty + 42 + b * 8, 3, 2, 0xffe04a);
        } else
          for (let j = 0; j < 7; j++) {
            c.wrap(x + 8, 116 + depth * 20 + j * 13, w - 18, 7, dark);
            for (let k = 0; k < 6; k++)
              if (rng.chance(0.5))
                c.wrap(
                  x + 11 + k * 6,
                  118 + depth * 20 + j * 13,
                  3,
                  2,
                  rng.pick([0xa6ff4a, 0xff5a4a, 0x5ae0ff]),
                );
          }
        x += w + rng.int(4, 18);
      }
      for (let i = 0; i < 5; i++) {
        const y = 20 + i * 15 + depth * 6;
        c.wrap(0, y, W, 6, col);
        c.wrap(0, y, W, 1, lit);
        for (let k = 0; k < W; k += 80) c.wrap(k + i * 17, y - 2, 6, 10, dark);
      }
      break;
    }
    case 'orbit': {
      if (depth === 0) {
        for (let x = 0; x < W; x += 1) {
          c.put(x, 214 + Math.sin(x * 0.0131) * 6, lit);
          c.put(x, 230 + Math.sin(x * 0.0131) * 6, lit);
          if (x % 16 < 1)
            for (let k = 0; k < 16; k++) c.wrap(x + k, 214 + k + Math.sin(x * 0.0131) * 6, 1, 1, col);
        }
        for (const x of [120, 430, 760]) {
          c.wrap(x, 196, 60, 52, col);
          c.wrap(x, 196, 60, 2, lit);
          for (const s of [-1, 1])
            for (let k = 0; k < 4; k++) {
              c.wrap(x + (s < 0 ? -66 : 66), 150 + k * 34, 60, 30, 0x2a4a9a);
              for (let g = 0; g < 60; g += 10)
                c.wrap(x + (s < 0 ? -66 : 66) + g, 150 + k * 34, 1, 30, 0x6a9aff);
            }
        }
      } else
        for (let x = 0; x < W; x += 160) {
          c.wrap(x, 0, 160, 34 + depth * 14, col);
          c.wrap(x, 34 + depth * 14, 160, 2, lit);
          c.wrap(x, 292 - depth * 6, 160, 90, col);
          c.wrap(x, 292 - depth * 6, 160, 2, lit);
          c.wrap(x, 0, 20, 360, col);
          c.wrap(x, 0, 2, 360, lit);
          c.wrap(x + 16, 0, 4, 360, dark);
          for (let k = 0; k < 30; k++) {
            c.wrap(x + 20 + k, 34 + depth * 14 + (30 - k), 1, 2, col);
            c.wrap(x + 160 - k, 34 + depth * 14 + (30 - k), 1, 2, col);
          }
          c.wrap(x + 6, 120, 6, 40, 0xffd24a, 0.6);
        }
      break;
    }
    case 'void':
    case 'glitch': {
      for (let i = 0; i < 16 - depth * 3; i++) {
        const x = rng.int(0, W),
          y = rng.int(40, 300),
          s = rng.int(12, 34) * (0.7 + depth * 0.5),
          line = id === 'glitch' ? 0x5aff9a : 0xb06bff;
        for (let j = 0; j < s; j++) {
          const w = s * (1 - Math.abs(j - s / 2) / (s / 2)) * 2;
          c.wrap(x - w / 2, y - s / 2 + j * 0.55, w, 1, lit);
        }
        for (let j = 0; j < s * 0.9; j++) {
          c.wrap(x - s, y + j - s * 0.23, s, 1, col);
          c.wrap(x, y + j - s * 0.23, s, 1, dark);
        }
        if (id === 'glitch' || i % 3 === 0) {
          c.wrap(x - s, y - s * 0.23, 1, s * 0.9, line, 0.8);
          c.wrap(x + s - 1, y - s * 0.23, 1, s * 0.9, line, 0.8);
          c.wrap(x, y + 3, 1, s * 0.9, line, 0.8);
        }
      }
      if (depth > 0)
        for (let i = 0; i < 6; i++) {
          const x = rng.int(0, W);
          poly(x, 16 * depth, x + rng.int(-10, 10), 26 * depth, rng.int(150, 250), 360, side);
        }
      break;
    }
  }
  if (!['orbit', 'void', 'glitch'].includes(id)) mist();
  return c;
}

// ---------------------------------------------------------------- Terreno

/** Textura continua del material: depende de la posición global, así nunca se nota la casilla. */
function grain(style: GroundStyle, x: number, y: number): number {
  switch (style) {
    case 'rock': {
      const r = Math.floor(y / 9 + Math.sin(x * 0.03) * 1.2),
        o = hash(r, 7) * 26,
        c = Math.floor((x + o) / (15 + hash(r, 3) * 14));
      const fx = (x + o) % (15 + hash(r, 3) * 14),
        fy = (y + Math.sin(x * 0.03) * 10.8) % 9;
      return (
        (hash(c, r) - 0.5) * 0.5 +
        (fx < 1.2 || fy < 1.2 ? -0.42 : fy < 2.4 ? 0.18 : 0) +
        (hash(x, y) > 0.94 ? -0.2 : 0)
      );
    }
    case 'metal': {
      const c = Math.floor(x / 32),
        r = Math.floor(y / 32),
        fx = x - c * 32,
        fy = y - r * 32;
      if (fx < 1 || fy < 1) return -0.6;
      if (fx < 2 || fy < 2) return 0.35;
      if ((fx === 4 || fx === 28) && (fy === 4 || fy === 28)) return 0.6;
      return (
        (hash(c, r) - 0.5) * 0.28 +
        (hash(c + 5, r) > 0.7 && fy > 10 && fy < 22 && fx > 6 && fx < 26 ? (fy % 4 < 2 ? -0.4 : 0.1) : 0) +
        (hash(x >> 1, y >> 2) > 0.95 ? -0.14 : 0)
      );
    }
    case 'tech': {
      const c = Math.floor(x / 48),
        r = Math.floor(y / 16),
        fx = (x + (r % 2) * 24) % 48,
        fy = y - r * 16;
      if (fx < 1 || fy < 1) return -0.55;
      if (fy < 2) return 0.22;
      return (
        (hash(c, r) - 0.5) * 0.22 + (hash(c, r + 9) > 0.8 && fy > 5 && fy < 9 && fx > 8 && fx < 30 ? 0.42 : 0)
      );
    }
    case 'crystal':
    case 'ice': {
      const a = Math.floor((x + y * 0.6) / 19),
        b = Math.floor((x * 0.4 - y) / 15),
        e = (((x + y * 0.6) % 19) + 19) % 19;
      return (hash(a, b) - 0.5) * 0.7 + (e < 1.3 ? 0.4 : 0);
    }
    case 'flesh':
      return Math.sin(x * 0.11 + Math.sin(y * 0.09) * 2) * 0.2 + (hash(x >> 2, y >> 2) - 0.5) * 0.3;
    case 'void': {
      const c = Math.floor(x / 24),
        r = Math.floor(y / 24),
        fx = x - c * 24,
        fy = y - r * 24;
      return (fx + fy < 24 ? 0.12 : -0.12) + (hash(c, r) - 0.5) * 0.4 + (fx < 1 || fy < 1 ? 0.4 : 0);
    }
  }
}

/** Pinta el nivel completo (sin cambios de casillas) en trozos de `chunk` píxeles de ancho. */
export function paintTerrain(level: Level, id: ThemeId, chunk = 512): { x: number; canvas: Canvas }[] {
  const t = THEMES[id],
    { cols, rows, tiles } = level,
    W = cols * TILE,
    H = rows * TILE,
    out: { x: number; canvas: Canvas }[] = [];
  for (let x = 0; x < W; x += chunk) out.push({ x, canvas: new Canvas(Math.min(chunk, W - x), H) });
  const at = (c: number, r: number): number =>
    c < 0 || c >= cols ? T.SOLID : r < 0 ? (tiles[c] ?? 0) : r >= rows ? T.SOLID : (tiles[r * cols + c] ?? 0);
  const open = (c: number, r: number): boolean => {
    const v = at(c, r);
    return v === T.EMPTY || v === T.ONEWAY || v === T.HAZARD || v === T.BREAK;
  };
  const put = (x: number, y: number, c: number, a = 1): void => {
    const q = out[Math.floor(x / chunk)];
    if (q) q.canvas.put(x - q.x, y, c, a);
  };
  const shades = [
    mix(t.ground, 0x030208, 0.88),
    mix(t.ground, 0x05030f, 0.7),
    mix(t.ground, 0x0a0620, 0.45),
    t.ground,
    mix(t.ground, 0xffffff, 0.16),
    mix(t.ground, 0xffffff, 0.34),
  ];

  // Pared de fondo en interiores: hay techo sólido por encima.
  for (let c = 0; c < cols; c++) {
    let roof = -1;
    for (let r = 0; r < rows; r++) {
      const v = at(c, r);
      if (v === T.SOLID) roof = r;
      else if (roof >= 0 && at(c, 0) === T.SOLID)
        for (let y = 0; y < TILE; y++)
          for (let x = 0; x < TILE; x++) {
            const gx = c * TILE + x,
              gy = r * TILE + y,
              bay = gx % 192,
              win = bay > 30 && bay < 162 && r - roof > 1 && gy % 176 > 24 && gy % 176 < 136;
            if (win && t.style !== 'rock' && t.style !== 'crystal') {
              if (bay < 33 || bay > 159 || gy % 176 < 27 || gy % 176 > 133 || Math.abs(bay - 96) < 2)
                put(gx, gy, mix(t.wall, t.accent, 0.35));
              continue;
            }
            const edge = Math.min(1, (r - roof) / 5),
              n = grain(t.style, gx * 0.75 + 400, gy * 0.75);
            put(
              gx,
              gy,
              mix(mix(t.wall, 0x000004, 0.55 - edge * 0.45), mix(t.wall, 0xffffff, 0.13), Math.max(0, n)),
              t.style === 'crystal' || t.style === 'rock' ? 0.86 : 0.95,
            );
          }
    }
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const v = at(c, r);
      if (v === T.EMPTY || v === T.BREAK) continue;
      const X = c * TILE,
        Y = r * TILE;
      if (v === T.ONEWAY) {
        paintLedge(put, t, X, Y, at(c - 1, r) !== T.ONEWAY, at(c + 1, r) !== T.ONEWAY);
        continue;
      }
      if (v === T.HAZARD) {
        paintHazard(put, t, X, Y);
        continue;
      }
      // Distancia en píxeles al aire más cercano: marca bordes y hunde el interior en la sombra.
      let up = 99,
        down = 99,
        left = 99,
        right = 99;
      for (let k = 6; k >= 1; k--) {
        if (open(c, r - k)) up = (k - 1) * TILE;
        if (open(c, r + k)) down = (k - 1) * TILE;
        if (open(c - k, r)) left = (k - 1) * TILE;
        if (open(c + k, r)) right = (k - 1) * TILE;
      }
      for (let y = 0; y < TILE; y++)
        for (let x = 0; x < TILE; x++) {
          const gx = X + x,
            gy = Y + y,
            du = up + y,
            dd = down + 15 - y,
            dl = left + x,
            dr = right + 15 - x,
            d = Math.min(du, dd * 0.8, dl, dr),
            lip = Math.floor(hash(gx >> 1, 5) * 3 + hash(gx, 9) * 2);
          let k = 3 + grain(t.style, gx, gy) * 2 - Math.min(2.7, d / 15);
          if (du < 9) k += 0.7;
          if (dl < 2) k += 1;
          if (dr < 2) k -= 1.2;
          if (dd < 3) k -= 1.3;
          let col =
            shades[Math.max(0, Math.min(5, Math.round(k + (((gx + gy) & 1) - 0.5) * 0.4)))] ?? t.ground;
          if (dr < 2 && t.style !== 'rock') col = mix(col, t.accent, 0.25);
          if (v === T.SOLID || v === T.SAND || v === T.ICE) {
            const cap = v === T.ICE ? 0xbfeaff : v === T.SAND ? 0xe8b464 : t.top,
              soft = t.style === 'rock' || t.style === 'ice' || v !== T.SOLID;
            if (du < (soft ? 5 + lip : 4))
              col =
                du === 0
                  ? mix(cap, 0xffffff, 0.45)
                  : du === 1
                    ? mix(cap, 0xffffff, 0.15)
                    : soft
                      ? du > 3 + lip * 0.6
                        ? mix(cap, 0x0a0620, 0.5)
                        : cap
                      : du === 3
                        ? mix(cap, 0x000000, 0.6)
                        : cap;
            if (v === T.ICE && du < 14 && (gx + gy * 2) % 23 < 2) col = 0xffffff;
            if (v === T.SAND && du < 14 && hash(gx, gy) > 0.7) col = 0xc88a48;
          } else if (du < 10)
            col =
              du < 2
                ? 0x9aa4b8
                : du > 7
                  ? 0x1a1c26
                  : (gx + (v === T.BELT_R ? -1 : 1) * Math.abs((gy % 16) - 5) * 1.2) % 16 < 5
                    ? 0xffc23a
                    : 0x30333f;
          if (t.style === 'crystal' && du > 3 && hash(gx >> 1, gy >> 1) > 0.985) col = t.accent;
          put(gx, gy, col);
        }
    }
  decorate(put, level, id, at);
  return out;
}

type Put = (x: number, y: number, c: number, a?: number) => void;
function paintLedge(put: Put, t: Theme, X: number, Y: number, first: boolean, last: boolean): void {
  const wood = t.style === 'rock';
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < TILE; x++) {
      if ((first && x < y * 0.6) || (last && 15 - x < y * 0.6)) continue;
      const c = wood
        ? y === 0
          ? mix(t.top, 0xffffff, 0.35)
          : y < 3
            ? t.top
            : hash((X + x) >> 2, Y + y) > 0.6
              ? mix(t.ground, 0x000000, 0.35)
              : t.ground
        : y === 0
          ? mix(t.top, 0xffffff, 0.6)
          : y < 3
            ? t.top
            : y === 3
              ? mix(t.top, 0x000000, 0.6)
              : (X + x) % 8 < 1
                ? mix(t.ground, 0x000000, 0.6)
                : mix(t.ground, 0x000000, 0.2);
      put(X + x, Y + y, c);
    }
  if (!wood) for (let x = 3; x < 13; x++) put(X + x, Y + 6, t.accent, 0.8);
}
function paintHazard(put: Put, t: Theme, X: number, Y: number): void {
  const spikes = ['ice', 'crystal', 'void', 'tech'].includes(t.style) && t.weather !== 'bubbles';
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      if (spikes) {
        const q = (X + x) % 8,
          h = 13 - hash((X + x) >> 3, 2) * 4;
        if (15 - y < h * (1 - Math.abs(q - 3.5) / 4))
          put(X + x, Y + y, q < 3 ? mix(t.hazardTop, 0xffffff, 0.3) : q < 5 ? t.hazardTop : t.hazard);
      } else {
        const s = 3 + Math.sin((X + x) * 0.3) * 1.5;
        if (y > s)
          put(
            X + x,
            Y + y,
            y < s + 2
              ? mix(t.hazardTop, 0xffffff, 0.4)
              : y < s + 5
                ? t.hazardTop
                : hash((X + x) >> 1, (Y + y) >> 1) > 0.7
                  ? t.hazardTop
                  : t.hazard,
          );
      }
    }
}

/** Decoración: detalles pequeños que cuentan dónde estamos. */
function decorate(put: Put, level: Level, id: ThemeId, at: (c: number, r: number) => number): void {
  const t = THEMES[id],
    rng = new Rng(id.length + 91),
    rect = (x: number, y: number, w: number, h: number, c: number, a = 1): void => {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c, a);
    };
  const busy = (x: number): boolean =>
    level.props.some((p) => Math.abs(p.x - x) < p.w / 2 + 22 && !['flip', 'well', 'pool'].includes(p.kind)) ||
    level.checkpoints.some((p) => Math.abs(p.x - x) < 40);
  for (let c = 2; c < level.cols - 2; c++)
    for (let r = 3; r < level.rows; r++) {
      const v = at(c, r),
        solid = v === T.SOLID || v === T.ICE || v === T.SAND,
        x = c * TILE + rng.int(0, 10);
      if (solid && at(c, r - 1) === T.EMPTY) {
        const y = r * TILE;
        if (id === 'jungle') {
          for (let k = 0; k < 5; k++) {
            const h = rng.int(2, 8),
              q = c * TILE + rng.int(0, 15);
            for (let j = 0; j < h; j++)
              put(q + (j > h * 0.6 ? 1 : 0), y - j, j > h - 2 ? 0x9ad05a : 0x4a7a34);
          }
          if (rng.chance(0.13) && !busy(x))
            for (let k = 0; k < 9; k++) {
              const a = -Math.PI * (0.08 + (k / 8) * 0.84),
                l = rng.int(16, 30);
              for (let j = 0; j < l; j++)
                rect(
                  x + Math.cos(a) * j,
                  y + Math.sin(a) * j + (j / l) ** 2 * 14,
                  2,
                  2,
                  j % 4 < 2 ? 0x2f6a3a : 0x4f8f42,
                );
            }
          else if (rng.chance(0.05)) {
            rect(x, y - 10, 4, 10, 0xd8c8a0);
            rect(x - 6, y - 15, 16, 6, 0xd05a3a);
            rect(x - 3, y - 17, 10, 3, 0xff8a5a);
            rect(x - 2, y - 13, 2, 2, 0xffe0c0);
          }
        }
        if (id === 'desert' && rng.chance(0.1) && !busy(x)) {
          if (rng.chance(0.5)) {
            const h = rng.int(18, 34);
            rect(x, y - h, 6, h, 0x4a7a5a);
            rect(x, y - h, 2, h, 0x7ab07a);
            rect(x - 7, y - h * 0.7, 7, 4, 0x4a7a5a);
            rect(x - 7, y - h * 0.7 - 9, 4, 10, 0x4a7a5a);
          } else {
            for (let k = 0; k < 5; k++)
              for (let j = 0; j < 18 - Math.abs(k - 2) * 4; j++)
                put(x + k * 7 + Math.sin(j * 0.16) * 4, y - j, 0xe8d8b8);
          }
        }
        if (id === 'crystal' && rng.chance(0.2) && !busy(x))
          for (let k = 0; k < 3; k++) {
            const h = rng.int(8, 26),
              w = rng.int(4, 8),
              q = x + k * 7;
            for (let j = 0; j < h; j++) {
              const ww = w * (1 - j / h);
              for (let i = 0; i < ww; i++)
                put(
                  q + i + j * (k - 1) * 0.3,
                  y - j,
                  i < ww * 0.4 ? 0xbdf6ff : i < ww * 0.7 ? 0x4ac0e8 : 0x3a4ab0,
                );
            }
          }
        if (id === 'frozen') {
          if (rng.chance(0.09) && !busy(x))
            for (let k = 0; k < 4; k++) {
              const h = rng.int(14, 36),
                q = x + k * 6;
              for (let j = 0; j < h; j++) {
                const ww = 7 * (1 - j / h);
                for (let i = 0; i < ww; i++)
                  put(q + i + j * (k - 1.5) * 0.2, y - j, i < 2 ? 0xffffff : i < 4 ? 0xa8dcf4 : 0x5f94c0);
              }
            }
        }
        if ((id === 'neon' || id === 'orbit') && rng.chance(0.07) && !busy(x)) {
          rect(x, y - 44, 3, 44, 0x20243a);
          rect(x + 1, y - 44, 1, 44, 0x5a6488);
          rect(x - 6, y - 47, 15, 4, 0x20243a);
          rect(x - 5, y - 43, 13, 2, t.accent);
          for (let j = 0; j < 40; j++) rect(x - 4 - j * 0.3, y - 41 + j, 11 + j * 0.6, 1, t.accent, 0.05);
        }
        if (id === 'neon' && rng.chance(0.06) && !busy(x)) {
          rect(x, y - 13, 20, 13, 0x2a2f48);
          rect(x, y - 13, 20, 1, 0x7a84a8);
          rect(x + 3, y - 9, 14, 2, 0x11131f);
          rect(x + 3, y - 5, 14, 2, 0x11131f);
        }
        if ((id === 'iron' || id === 'inferno') && rng.chance(0.09) && !busy(x)) {
          const h = rng.int(20, 50);
          rect(x, y - h, 9, h, mix(t.ground, 0x000000, 0.25));
          rect(x + 1, y - h, 2, h, mix(t.ground, 0xffffff, 0.25));
          rect(x - 2, y - h, 13, 4, mix(t.ground, 0xffffff, 0.12));
          rect(x - 2, y - 5, 13, 5, mix(t.ground, 0xffffff, 0.12));
          rect(x + 3, y - h / 2, 3, 3, t.accent);
        }
        if (id === 'lab') {
          if (rng.chance(0.06) && !busy(x)) {
            rect(x, y - 30, 20, 30, 0x24403c);
            rect(x + 2, y - 28, 16, 12, 0x0a1a18);
            rect(x + 4, y - 25, 9, 1, 0xa6ff4a);
            rect(x + 4, y - 22, 6, 1, 0xa6ff4a);
            rect(x + 3, y - 12, 3, 3, 0xff5a4a);
            rect(x, y - 30, 20, 1, 0x7aa09a);
          } else if (rng.chance(0.12))
            for (let k = 0; k < 24; k++)
              rect(x + rng.int(-10, 14), y - rng.int(0, 5), 3, 2, rng.pick([0x5a8a3a, 0x8ac04a, 0x3f6a30]));
        }
        if ((id === 'void' || id === 'glitch') && rng.chance(0.09) && !busy(x)) {
          const h = rng.int(18, 48);
          for (let j = 0; j < h; j++) {
            const w = 9 * (1 - j / h) + 1;
            rect(x - w / 2, y - j, w / 2, 1, mix(t.top, 0xffffff, 0.2));
            rect(x, y - j, w / 2, 1, mix(t.ground, 0x000000, 0.2));
          }
          rect(x - 1, y - h - 5, 3, 3, t.accent);
        }
      }
      if (solid && at(c, r + 1) === T.EMPTY && r + 1 < level.rows) {
        const y = (r + 1) * TILE;
        if (id === 'jungle' && rng.chance(0.35)) {
          const l = rng.int(10, 46);
          for (let j = 0; j < l; j++) {
            put(x + Math.sin(j * 0.12) * 2, y + j, 0x3f6a34);
            if (j % 5 === 0) rect(x + Math.sin(j * 0.12) * 2 - 1, y + j, 3, 2, 0x6aa04a);
          }
        }
        if ((id === 'crystal' || id === 'frozen') && rng.chance(0.4)) {
          const h = rng.int(6, 26);
          for (let j = 0; j < h; j++) {
            const w = 6 * (1 - j / h);
            for (let i = 0; i < w; i++)
              put(x + i + 3 - w / 2, y + j, i < w * 0.4 ? mix(t.top, 0xffffff, 0.5) : t.top, 0.9);
          }
        }
        if (['iron', 'inferno', 'lab', 'orbit', 'neon'].includes(id) && rng.chance(0.09)) {
          rect(x - 6, y, 16, 4, 0x20222e);
          rect(x - 4, y + 4, 12, 2, mix(t.accent, 0xffffff, 0.4));
          for (let j = 0; j < 46; j++)
            rect(x - 4 - j * 0.45, y + 6 + j, 12 + j * 0.9, 1, t.accent, 0.05 * (1 - j / 46));
        }
        if (['iron', 'inferno', 'lab'].includes(id) && rng.chance(0.1)) {
          const l = rng.int(14, 60);
          for (let j = 0; j < l; j++) put(x + Math.sin((j / l) * 3.14) * 6, y + j, 0x14141c);
        }
      }
    }
}
/** Bloque rompible: una casilla con grietas. */
export function breakTile(id: ThemeId): Canvas {
  const t = THEMES[id],
    c = new Canvas(TILE, TILE);
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const e = Math.min(x, y, 15 - x, 15 - y),
        crack = Math.abs(x - 8 - Math.sin(y * 0.8) * 3) < 0.8 || (Math.abs(y - 7 + x * 0.3) < 0.7 && x > 7);
      c.put(
        x,
        y,
        crack
          ? 0x0a0812
          : e === 0
            ? mix(t.ground, 0x000000, 0.5)
            : x === 1 || y === 1
              ? mix(t.top, 0xffffff, 0.2)
              : mix(t.ground, t.top, 0.3 + hash(x >> 1, y >> 1) * 0.25),
      );
    }
  return c;
}
