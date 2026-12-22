import type { HeroId } from '../sim/types';

export interface HeroDef {
  id: HeroId;
  name: string;
  role: string;
  ability: string;
  passive: string;
  quote: string;
  hp: number;
  speed: number;
  jump: number;
  airJumps: number;
  accel: number;
  w: number;
  h: number;
  crouchH: number;
  /** Multiplicadores de arma: cadencia (más bajo = más rápido) y daño. */
  cadence: number;
  power: number;
  specialCost: number;
  color: number;
}

export const HEROES: Record<HeroId, HeroDef> = {
  axel: {
    id: 'axel',
    name: 'AXEL',
    role: 'Soldado equilibrado',
    quote: 'Si la realidad se rompe, la sostengo yo.',
    ability: 'Escudo energético: absorbe disparos y los devuelve al soltarlo.',
    passive: 'Defensa perfecta: activa el escudo justo antes del impacto y el contraataque se duplica.',
    hp: 5,
    speed: 2.5,
    jump: 7.1,
    airJumps: 0,
    accel: 0.35,
    w: 16,
    h: 40,
    crouchH: 25,
    cadence: 1,
    power: 1,
    specialCost: 40,
    color: 0x35d6ff,
  },
  nova: {
    id: 'nova',
    name: 'NOVA',
    role: 'Exploradora ágil',
    quote: 'No esquivo el peligro. Lo atravieso.',
    ability: 'Dash de fase: atraviesa balas y enemigos, y los corta al pasar.',
    passive: 'Doble salto. Sus subfusiles disparan casi el doble de rápido.',
    hp: 4,
    speed: 3.05,
    jump: 6.9,
    airJumps: 1,
    accel: 0.55,
    w: 14,
    h: 37,
    crouchH: 23,
    cadence: 0.6,
    power: 0.62,
    specialCost: 26,
    color: 0xff3fa4,
  },
  titan: {
    id: 'titan',
    name: 'TITAN',
    role: 'Androide pesado',
    quote: 'Obstáculo detectado. Obstáculo eliminado.',
    ability: 'Onda expansiva: borra las balas cercanas. En el aire se convierte en un pisotón sísmico.',
    passive: 'Blindaje: resiste más, no retrocede y aplasta a los enemigos al caer sobre ellos.',
    hp: 7,
    speed: 2.0,
    jump: 6.75,
    airJumps: 0,
    accel: 0.24,
    w: 22,
    h: 44,
    crouchH: 30,
    cadence: 1.7,
    power: 2.2,
    specialCost: 45,
    color: 0xffa52e,
  },
  echo: {
    id: 'echo',
    name: 'ECHO',
    role: 'Anomalía temporal',
    quote: 'Ya estuve aquí. Y aquí. Y aquí.',
    ability: 'Rebobinar: vuelve a donde estaba hace dos segundos y detona su sombra.',
    passive: 'Doble salto. Recupera la vida que tenía al rebobinar.',
    hp: 4,
    speed: 2.75,
    jump: 7,
    airJumps: 1,
    accel: 0.45,
    w: 14,
    h: 38,
    crouchH: 24,
    cadence: 0.85,
    power: 0.9,
    specialCost: 50,
    color: 0x9dff4a,
  },
};
export const HERO_ORDER: HeroId[] = ['axel', 'nova', 'titan', 'echo'];
