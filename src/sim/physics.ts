import { GRAVITY, MAX_FALL, T, TILE, type Body, type Rect } from './types';
import type { Level } from './level';

/** Plataforma móvil: solo sostiene por arriba. */
export interface Deck {
  x: number;
  y: number;
  w: number;
  vx: number;
  vy: number;
  solid: boolean;
}

export const bodyRect = (b: Body): Rect => ({
  x: b.x - b.w / 2,
  y: b.grav === 1 ? b.y - b.h : b.y,
  w: b.w,
  h: b.h,
});

export class TileMap {
  readonly tiles: Uint8Array;
  constructor(readonly level: Level) {
    this.tiles = level.tiles.slice();
  }

  at(c: number, r: number): number {
    if (c < 0 || c >= this.level.cols) return T.SOLID;
    if (r < 0 || r >= this.level.rows) return T.EMPTY;
    return this.tiles[r * this.level.cols + c] ?? T.EMPTY;
  }
  atPx(x: number, y: number): number {
    return this.at(Math.floor(x / TILE), Math.floor(y / TILE));
  }
  static solid(t: number): boolean {
    return t !== T.EMPTY && t !== T.ONEWAY && t !== T.HAZARD;
  }
  solidAt(x: number, y: number): boolean {
    return TileMap.solid(this.atPx(x, y));
  }

  blocked(r: Rect, doors: readonly Rect[]): boolean {
    for (let c = Math.floor(r.x / TILE); c <= Math.floor((r.x + r.w - 0.01) / TILE); c++)
      for (let q = Math.floor(r.y / TILE); q <= Math.floor((r.y + r.h - 0.01) / TILE); q++)
        if (TileMap.solid(this.at(c, q))) return true;
    return doors.some((d) => r.x < d.x + d.w && d.x < r.x + r.w && r.y < d.y + d.h && d.y < r.y + r.h);
  }
  touches(r: Rect, tile: number): boolean {
    for (let c = Math.floor(r.x / TILE); c <= Math.floor((r.x + r.w - 0.01) / TILE); c++)
      for (let q = Math.floor(r.y / TILE); q <= Math.floor((r.y + r.h - 0.01) / TILE); q++)
        if (this.at(c, q) === tile) return true;
    return false;
  }
  set(c: number, r: number, t: number): void {
    if (c >= 0 && c < this.level.cols && r >= 0 && r < this.level.rows)
      this.tiles[r * this.level.cols + c] = t;
  }
}

export interface MoveOptions {
  gravity: number;
  stepUp: boolean;
  dropThrough: boolean;
  decks: readonly Deck[];
  doors: readonly Rect[];
}

/**
 * Mueve un cuerpo respetando el mapa. Primero en horizontal y luego en
 * vertical: así, chocar con una pared nunca interrumpe la caída.
 * Devuelve la plataforma móvil sobre la que quedó, si la hay.
 */
export function moveBody(map: TileMap, b: Body, o: MoveOptions): Deck | null {
  b.wall = 0;
  if (b.vx !== 0) {
    b.x += b.vx;
    if (map.blocked(bodyRect(b), o.doors)) {
      // Escalón de una casilla: se sube corriendo, sin cortar el ritmo.
      const y0 = b.y;
      let climbed = false;
      if (o.stepUp && b.ground) {
        b.y -= TILE * b.grav;
        climbed = !map.blocked(bodyRect(b), o.doors);
        if (!climbed) b.y = y0;
      }
      if (!climbed) {
        const s = Math.sign(b.vx);
        b.x -= b.vx;
        for (let i = 0; i < Math.ceil(Math.abs(b.vx)); i++) {
          b.x += s;
          if (map.blocked(bodyRect(b), o.doors)) {
            b.x -= s;
            break;
          }
        }
        b.wall = s;
        b.vx = 0;
      }
    }
  }
  b.vy += GRAVITY * o.gravity * b.grav;
  b.vy = Math.max(-MAX_FALL * 1.4, Math.min(MAX_FALL * 1.4, b.vy));
  if (b.vy * b.grav > MAX_FALL) b.vy = MAX_FALL * b.grav;
  const before = b.y;
  b.y += b.vy;
  b.ground = false;
  const falling = b.vy * b.grav >= 0;
  if (map.blocked(bodyRect(b), o.doors)) {
    b.y = before;
    const s = Math.sign(b.vy) || b.grav;
    for (let i = 0; i < Math.ceil(Math.abs(b.vy)); i++) {
      b.y += s;
      if (map.blocked(bodyRect(b), o.doors)) {
        b.y -= s;
        break;
      }
    }
    if (falling) {
      b.y = b.grav === 1 ? Math.round(b.y) : Math.round(b.y);
      b.ground = true;
    }
    b.vy = 0;
    if (falling) return null;
  }
  if (falling && b.grav === 1 && !o.dropThrough) {
    const row = Math.floor(b.y / TILE),
      top = row * TILE;
    if (before <= top + 0.01 && b.y >= top)
      for (let c = Math.floor((b.x - b.w / 2) / TILE); c <= Math.floor((b.x + b.w / 2 - 0.01) / TILE); c++)
        if (map.at(c, row) === T.ONEWAY) {
          b.y = top;
          b.vy = 0;
          b.ground = true;
          return null;
        }
    for (const d of o.decks) {
      if (!d.solid || b.x + b.w / 2 < d.x || b.x - b.w / 2 > d.x + d.w) continue;
      if (before <= d.y - d.vy + 3 && b.y >= d.y - 1) {
        b.y = d.y;
        b.vy = 0;
        b.ground = true;
        return d;
      }
    }
  }
  return null;
}
