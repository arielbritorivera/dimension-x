// Vocabulario compartido de la simulación. Aquí no hay nada de Phaser ni del
// navegador: por eso las pruebas pueden jugar niveles enteros sin pantalla.

export const TILE = 16;
export const VIEW_W = 640;
export const VIEW_H = 360;
export const GRAVITY = 0.36;
export const MAX_FALL = 8;

export type HeroId = 'axel' | 'nova' | 'titan' | 'echo';
export type WeaponId = 'pulse' | 'spread' | 'laser' | 'flame' | 'rocket';
export type ItemKind = WeaponId | 'speed' | 'armor' | 'life' | 'heal' | 'energy' | 'shard' | 'chip';
export type Difficulty = 0 | 1 | 2;

/** Botones que un jugador mantiene pulsados durante un paso de simulación. */
export interface Buttons {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  fire: boolean;
  special: boolean;
  swap: boolean;
  lock: boolean;
}
export const noButtons = (): Buttons => ({
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  fire: false,
  special: false,
  swap: false,
  lock: false,
});

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
} // esquina superior izquierda
export interface Point {
  x: number;
  y: number;
}

/** Casillas del mapa. */
export const T = {
  EMPTY: 0,
  SOLID: 1,
  ONEWAY: 2,
  HAZARD: 3,
  BREAK: 4,
  ICE: 5,
  BELT_R: 6,
  BELT_L: 7,
  SAND: 8,
} as const;

/** Cuerpo físico. `x` es el centro e `y` son los pies. */
export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  ground: boolean;
  wall: number;
  grav: 1 | -1;
}

export type BulletKind =
  | 'pulse'
  | 'smg'
  | 'cannon'
  | 'spread'
  | 'laser'
  | 'flame'
  | 'rocket'
  | 'counter'
  | 'orb'
  | 'dart'
  | 'arc'
  | 'fire'
  | 'wave'
  | 'shard'
  | 'missile'
  | 'bomb'
  | 'spore';

export interface Bullet {
  id: number;
  kind: BulletKind;
  team: 'hero' | 'foe';
  owner: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  life: number;
  age: number;
  pierce: boolean;
  g: number;
  homing: number;
  splash: number;
  hit: Set<object>;
  ghost: boolean;
}

/** Rayo: avisa durante `warn` pasos y luego daña durante `live`. */
export interface Beam {
  id: number;
  x: number;
  y: number;
  ang: number;
  len: number;
  width: number;
  warn: number;
  live: number;
  t: number;
  spin: number;
  tint: number;
}

export interface Item {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vy: number;
  t: number;
  still: boolean;
}

/** Lo que la simulación cuenta al mundo exterior: efectos, sonidos y mensajes. */
export interface GameEvent {
  type: string;
  x: number;
  y: number;
  n: number;
  s: string;
}
