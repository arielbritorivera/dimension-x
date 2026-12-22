/**
 * La forja: un pequeño motor que dibuja pixel art con volumen.
 *
 * Cada pieza (cápsula, elipse, polígono) calcula hacia dónde mira cada píxel
 * de su superficie, mide cuánta luz recibe y elige un color de una rampa corta.
 * Por eso todo el juego comparte la misma luz y el mismo estilo.
 */
export interface Material {
  ramp: number[];
  glow?: boolean;
  flat?: boolean;
}

const rgb = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
export const mix = (a: number, b: number, k: number): number => {
  const [r, g, u] = rgb(a),
    [s, h, v] = rgb(b),
    f = (x: number, y: number): number => Math.max(0, Math.min(255, Math.round(x + (y - x) * k)));
  return (f(r, s) << 16) | (f(g, h) << 8) | f(u, v);
};
export const css = (c: number, a = 1): string => {
  const [r, g, b] = rgb(c);
  return `rgba(${r},${g},${b},${a})`;
};

/** Rampa de 6 tonos: sombras hacia el azul violeta y luces hacia el blanco cálido. */
export function ramp(base: number, contrast = 1): Material {
  return {
    ramp: [
      mix(base, 0x070514, 0.82 * contrast),
      mix(base, 0x0d0a26, 0.62 * contrast),
      mix(base, 0x151038, 0.34 * contrast),
      base,
      mix(base, 0xfff3dc, 0.26 * contrast),
      mix(base, 0xffffff, 0.6 * contrast),
    ],
  };
}
export const neon = (c: number): Material => ({
  ramp: [mix(c, 0x000000, 0.25), c, mix(c, 0xffffff, 0.45)],
  glow: true,
});
export const flat = (c: number): Material => ({ ramp: [c], flat: true });

const LIGHT = [-0.42, -0.72, 0.55] as const;

export class Forge {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  /** Luz de contorno: el color del ambiente recorta la silueta por detrás. */
  rim = 0x5ad7ff;
  rimPower = 0.75;
  private ox = 0;
  private oy = 0;
  private s = 1;
  private flip = 1;

  constructor(w: number, h: number) {
    this.w = Math.ceil(w);
    this.h = Math.ceil(h);
    this.data = new Uint8ClampedArray(new ArrayBuffer(this.w * this.h * 4));
  }

  /** Coloca el origen del dibujo y su escala. */
  at(x: number, y: number, scale = 1, flip: 1 | -1 = 1): this {
    this.ox = x;
    this.oy = y;
    this.s = scale;
    this.flip = flip;
    return this;
  }
  private tx(x: number): number {
    return this.ox + x * this.s * this.flip;
  }
  private ty(y: number): number {
    return this.oy + y * this.s;
  }

  put(x: number, y: number, c: number, a = 255): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = c >> 16;
    this.data[i + 1] = (c >> 8) & 255;
    this.data[i + 2] = c & 255;
    this.data[i + 3] = a;
  }
  private darken(x: number, y: number, k: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    if (!this.data[i + 3]) return;
    for (let j = 0; j < 3; j++) this.data[i + j] = (this.data[i + j] ?? 0) * k;
  }
  private paint(x: number, y: number, nx: number, ny: number, nz: number, m: Material): void {
    const n = m.ramp.length;
    if (m.flat) {
      this.put(x, y, m.ramp[0] ?? 0);
      return;
    }
    const d = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    let k = 0.14 + d * 0.86;
    if (d > 0.93) k += 0.14;
    // Trama de 2x2 para suavizar el salto entre tonos sin perder el aire pixelado.
    const v = k * (n - 0.6) + (((x + y) & 1) - 0.5) * 0.22;
    let c = m.ramp[Math.max(0, Math.min(n - 1, Math.floor(v)))] ?? 0;
    if (!m.glow && nx * this.flip * this.flip > 0.55 && ny < 0.45 && nz < 0.72)
      c = mix(c, this.rim, this.rimPower * Math.min(1, (nx - 0.5) * 2));
    this.put(x, y, c);
  }

  /** Miembro redondeado entre dos puntos, con radio distinto en cada extremo. */
  limb(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number, m: Material): this {
    const s = this.s,
      ax = this.tx(x1),
      ay = this.ty(y1),
      bx = this.tx(x2),
      by = this.ty(y2),
      ra = r1 * s,
      rb = r2 * s,
      R = Math.max(ra, rb) + 2;
    const dx = bx - ax,
      dy = by - ay,
      L = dx * dx + dy * dy || 1;
    for (const pass of [0, 1])
      for (let y = Math.floor(Math.min(ay, by) - R); y <= Math.max(ay, by) + R; y++)
        for (let x = Math.floor(Math.min(ax, bx) - R); x <= Math.max(ax, bx) + R; x++) {
          const px = x + 0.5,
            py = y + 0.5,
            t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)),
            r = ra + (rb - ra) * t;
          const ex = px - (ax + dx * t),
            ey = py - (ay + dy * t),
            q = Math.hypot(ex, ey);
          if (pass === 0) {
            if (q >= r && q < r + Math.max(1, s * 0.6)) this.darken(x, y, 0.45);
          } else if (q < r) {
            const u = ex / r,
              v = ey / r;
            this.paint(x, y, u, v, Math.sqrt(Math.max(0, 1 - u * u - v * v)), m);
          }
        }
    return this;
  }
  ball(x: number, y: number, rx: number, ry: number, m: Material, rot = 0): this {
    const s = this.s,
      cx = this.tx(x),
      cy = this.ty(y),
      a = rx * s,
      b = ry * s,
      R = Math.max(a, b) + 2,
      co = Math.cos(rot * this.flip),
      si = Math.sin(rot * this.flip);
    for (const pass of [0, 1])
      for (let j = Math.floor(cy - R); j <= cy + R; j++)
        for (let i = Math.floor(cx - R); i <= cx + R; i++) {
          const dx = i + 0.5 - cx,
            dy = j + 0.5 - cy,
            u = (dx * co + dy * si) / a,
            v = (-dx * si + dy * co) / b,
            q = u * u + v * v;
          if (pass === 0) {
            if (q >= 1 && q < (1 + 1.2 / Math.min(a, b)) ** 2) this.darken(i, j, 0.45);
          } else if (q < 1) this.paint(i, j, u * co - v * si, u * si + v * co, Math.sqrt(1 - q), m);
        }
    return this;
  }
  /** Placa con bisel: blindajes, máquinas y cristales. */
  plate(points: readonly [number, number][], m: Material, bevel = 2.2): this {
    const p = points.map(([x, y]) => [this.tx(x), this.ty(y)] as const),
      n = p.length,
      bv = bevel * this.s;
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = p[i],
        b = p[(i + 1) % n];
      if (a && b) area += a[0] * b[1] - b[0] * a[1];
    }
    const w = area > 0 ? 1 : -1,
      xs = p.map((q) => q[0]),
      ys = p.map((q) => q[1]);
    const edges = p.map((a, i) => {
      const b = p[(i + 1) % n] ?? a,
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy) || 1;
      return { x: a[0], y: a[1], dx, dy, l, nx: (dy / l) * w, ny: (-dx / l) * w };
    });
    for (const pass of [0, 1])
      for (let y = Math.floor(Math.min(...ys) - 2); y <= Math.max(...ys) + 2; y++)
        for (let x = Math.floor(Math.min(...xs) - 2); x <= Math.max(...xs) + 2; x++) {
          const px = x + 0.5,
            py = y + 0.5;
          let inside = false,
            best = Infinity,
            bx = 0,
            by = 0;
          for (const e of edges) {
            const y2 = e.y + e.dy;
            if (e.y > py !== y2 > py && px < e.x + ((py - e.y) / e.dy) * e.dx) inside = !inside;
            const t = Math.max(0, Math.min(1, ((px - e.x) * e.dx + (py - e.y) * e.dy) / (e.l * e.l))),
              d = Math.hypot(px - e.x - e.dx * t, py - e.y - e.dy * t);
            if (d < best) {
              best = d;
              bx = e.nx;
              by = e.ny;
            }
          }
          if (pass === 0) {
            if (!inside && best < Math.max(1, this.s * 0.6)) this.darken(x, y, 0.45);
            continue;
          }
          if (!inside) continue;
          if (best < bv) {
            const k = 0.8 * (1 - (best / bv) * 0.5);
            this.paint(x, y, bx * k, by * k, Math.sqrt(1 - k * k), m);
          } else this.paint(x, y, -0.05, -0.12, 0.9, m);
        }
    return this;
  }
  /** Rectángulo girado, por comodidad. */
  box(cx: number, cy: number, w: number, h: number, m: Material, rot = 0, bevel = 1.6): this {
    const c = Math.cos(rot),
      s = Math.sin(rot),
      q = (x: number, y: number): [number, number] => [cx + x * c - y * s, cy + x * s + y * c];
    return this.plate([q(-w / 2, -h / 2), q(w / 2, -h / 2), q(w / 2, h / 2), q(-w / 2, h / 2)], m, bevel);
  }
  line(x1: number, y1: number, x2: number, y2: number, c: number, width = 1): this {
    const ax = this.tx(x1),
      ay = this.ty(y1),
      bx = this.tx(x2),
      by = this.ty(y2),
      n = Math.ceil(Math.hypot(bx - ax, by - ay)) + 1,
      r = Math.max(1, Math.round(width * this.s));
    for (let i = 0; i <= n; i++) {
      const x = Math.floor(ax + ((bx - ax) * i) / n),
        y = Math.floor(ay + ((by - ay) * i) / n);
      for (let j = 0; j < r; j++)
        for (let k = 0; k < r; k++) this.put(x + j - ((r - 1) >> 1), y + k - ((r - 1) >> 1), c);
    }
    return this;
  }
  dot(x: number, y: number, c: number, r = 0.6): this {
    return r * this.s < 1.2 ? this.line(x, y, x, y, c, 1) : this.ball(x, y, r, r, flat(c));
  }

  /** Contorno oscuro de un píxel: separa las figuras del fondo. */
  outline(c = 0x05030d): this {
    const src = this.data.slice(),
      on = (x: number, y: number): boolean =>
        x >= 0 && y >= 0 && x < this.w && y < this.h && (src[(y * this.w + x) * 4 + 3] ?? 0) > 100;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) this.put(x, y, c);
    return this;
  }
  /** Copia otra pieza de la forja dentro de esta (para armar hojas de animación). */
  stamp(f: Forge, x: number, y: number): void {
    for (let j = 0; j < f.h; j++)
      this.data.set(f.data.subarray(j * f.w * 4, (j + 1) * f.w * 4), ((y + j) * this.w + x) * 4);
  }

  toCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    c.getContext('2d')?.putImageData(new ImageData(this.data, this.w, this.h), 0, 0);
    return c;
  }
}
