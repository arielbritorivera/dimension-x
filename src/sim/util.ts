import type { Rect } from './types';

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const approach = (v: number, target: number, step: number): number =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);
export const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export const circleHits = (x: number, y: number, r: number, b: Rect): boolean => {
  const dx = x - clamp(x, b.x, b.x + b.w),
    dy = y - clamp(y, b.y, b.y + b.h);
  return dx * dx + dy * dy < r * r;
};

/** Azar con semilla: la misma semilla repite la misma partida (Mulberry32). */
export class Rng {
  constructor(private seed: number) {}
  next(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  int(a: number, b: number): number {
    return Math.floor(this.range(a, b + 1));
  }
  pick<V>(list: readonly V[]): V {
    return list[Math.floor(this.next() * list.length)] as V;
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
}
