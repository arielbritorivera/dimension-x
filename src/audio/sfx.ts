import type { GameEvent } from '../sim/types';
import type { AudioEngine } from './engine';

type Sfx = (a: AudioEngine, e: GameEvent) => void;
const V = (): number => 0.94 + Math.random() * 0.12;
const boom = (a: AudioEngine, size: number): void => {
  a.hiss({ from: 2600, to: 60, len: 0.25 + size * 0.45, vol: 0.4 + size * 0.35 });
  a.tone({ type: 'sine', from: 150 * V(), to: 26, len: 0.25 + size * 0.4, vol: 0.5 });
};
const chime = (
  a: AudioEngine,
  notes: number[],
  gap: number,
  vol = 0.16,
  type: OscillatorType = 'triangle',
): void => notes.forEach((f, i) => a.tone({ type, from: f, at: i * gap, len: 0.26, vol }));
const SHOTS: Record<string, Sfx> = {
  pulse: (a) => {
    a.tone({ type: 'square', from: 980 * V(), to: 210, len: 0.09, vol: 0.09, cut: 4200 });
    a.hiss({ from: 6000, to: 1800, len: 0.04, vol: 0.09 });
  },
  smg: (a) => {
    a.tone({ type: 'sawtooth', from: 1250 * V(), to: 420, len: 0.05, vol: 0.07, cut: 5200 });
    a.hiss({ from: 7000, to: 3000, len: 0.025, vol: 0.07 });
  },
  cannon: (a) => {
    a.tone({ type: 'sawtooth', from: 330 * V(), to: 52, len: 0.17, vol: 0.2, cut: 2600 });
    a.hiss({ from: 3200, to: 300, len: 0.1, vol: 0.2 });
  },
  spread: (a) => {
    a.tone({ type: 'square', from: 620 * V(), to: 120, len: 0.13, vol: 0.12, cut: 3400 });
    a.hiss({ from: 4200, to: 600, len: 0.12, vol: 0.2 });
  },
  laser: (a) => {
    a.tone({ type: 'sawtooth', from: 2100, to: 330, len: 0.2, vol: 0.1, cut: 7000 });
    a.tone({ type: 'sine', from: 1050, to: 160, len: 0.24, vol: 0.14 });
  },
  flame: (a) => a.hiss({ from: 1500, to: 500, len: 0.11, vol: 0.12, kind: 'bandpass', q: 0.8 }),
  rocket: (a) => {
    a.hiss({ from: 900, to: 3600, len: 0.32, vol: 0.2, kind: 'bandpass' });
    a.tone({ type: 'sawtooth', from: 160, to: 60, len: 0.25, vol: 0.16, cut: 1200 });
  },
};
/** Un sonido por suceso. Los que comparten carácter comparten función. */
export const SFX: Record<string, Sfx> = {
  fire: (a, e) => SHOTS[e.s]?.(a, e),
  foefire: (a) => a.tone({ type: 'square', from: 420 * V(), to: 150, len: 0.13, vol: 0.07, cut: 2200 }),
  cannonfire: (a) => boom(a, 0.4),
  flameburst: (a) => a.hiss({ from: 900, to: 400, len: 0.16, vol: 0.16, kind: 'bandpass' }),
  launch: (a) => a.hiss({ from: 700, to: 2600, len: 0.24, vol: 0.14, kind: 'bandpass' }),
  spit: (a) => a.tone({ type: 'sine', from: 320, to: 700, len: 0.12, vol: 0.14 }),
  arc: (a) => a.tone({ type: 'sine', from: 500, to: 260, len: 0.1, vol: 0.1 }),
  hit: (a) => a.hiss({ from: 5200 * V(), to: 900, len: 0.045, vol: 0.16 }),
  bosshit: (a) => {
    a.hiss({ from: 3800 * V(), to: 700, len: 0.05, vol: 0.15 });
    a.tone({ type: 'square', from: 190 * V(), to: 120, len: 0.05, vol: 0.05 });
  },
  clang: (a) => {
    a.tone({ type: 'square', from: 1700 * V(), to: 1500, len: 0.07, vol: 0.05 });
    a.tone({ type: 'triangle', from: 2630 * V(), len: 0.09, vol: 0.06 });
  },
  chip: (a) => a.hiss({ from: 2400, to: 800, len: 0.04, vol: 0.1 }),
  spark: () => {},
  sparks: (a) => a.hiss({ from: 8000, to: 4000, len: 0.08, vol: 0.06, kind: 'highpass' }),
  fizzle: (a) => a.hiss({ from: 5000, to: 900, len: 0.1, vol: 0.06 }),
  kill: (a, e) => {
    boom(a, Math.min(0.7, e.n / 70));
    a.tone({ type: 'square', from: 700, to: 90, len: 0.16, vol: 0.08, cut: 3000 });
  },
  explode: (a, e) => boom(a, Math.min(1, e.n / 90)),
  break: (a) => {
    a.hiss({ from: 1800, to: 200, len: 0.17, vol: 0.28 });
    a.tone({ type: 'triangle', from: 160 * V(), to: 60, len: 0.12, vol: 0.2 });
  },
  crate: (a) => a.hiss({ from: 3000, to: 400, len: 0.15, vol: 0.25 }),
  shatter: (a) => {
    for (let i = 0; i < 4; i++)
      a.tone({ type: 'triangle', from: 1900 + Math.random() * 2400, at: i * 0.025, len: 0.13, vol: 0.07 });
  },
  splat: (a) => {
    a.hiss({ from: 900, to: 160, len: 0.2, vol: 0.28 });
    a.tone({ type: 'sine', from: 260, to: 70, len: 0.16, vol: 0.2 });
  },
  jump: (a) => a.tone({ type: 'triangle', from: 240, to: 470, len: 0.1, vol: 0.13 }),
  airjump: (a) => a.tone({ type: 'triangle', from: 420, to: 900, len: 0.13, vol: 0.14 }),
  land: (a, e) => a.hiss({ from: 700, to: 120, len: 0.07, vol: Math.min(0.25, 0.05 + e.n * 0.02) }),
  drop: (a) => a.tone({ type: 'triangle', from: 300, to: 180, len: 0.07, vol: 0.08 }),
  swap: (a) => {
    a.tone({ type: 'square', from: 700, len: 0.04, vol: 0.06 });
    a.tone({ type: 'square', from: 1050, at: 0.045, len: 0.05, vol: 0.06 });
  },
  deny: (a) => a.tone({ type: 'square', from: 150, to: 110, len: 0.13, vol: 0.09 }),
  shield: (a) => {
    a.tone({ type: 'sine', from: 260, to: 880, len: 0.28, vol: 0.2 });
    a.tone({ type: 'triangle', from: 520, to: 1760, len: 0.22, vol: 0.08 });
  },
  shieldoff: (a) => a.tone({ type: 'sine', from: 640, to: 200, len: 0.2, vol: 0.14 }),
  absorb: (a) => a.tone({ type: 'sine', from: 1200 * V(), to: 1700, len: 0.1, vol: 0.12 }),
  perfect: (a) => chime(a, [1046, 1568, 2093, 2637], 0.05, 0.17),
  counter: (a) => {
    a.tone({ type: 'sawtooth', from: 240, to: 1500, len: 0.2, vol: 0.13, cut: 6000 });
    boom(a, 0.3);
  },
  dash: (a) => {
    a.hiss({ from: 700, to: 6500, len: 0.2, vol: 0.24, kind: 'bandpass' });
    a.tone({ type: 'sawtooth', from: 220, to: 900, len: 0.14, vol: 0.08, cut: 4000 });
  },
  slamstart: (a) => a.tone({ type: 'sawtooth', from: 900, to: 160, len: 0.24, vol: 0.12, cut: 3000 }),
  shockwave: (a) => {
    boom(a, 1);
    a.tone({ type: 'sine', from: 90, to: 24, len: 0.7, vol: 0.55 });
  },
  stomp: (a) => boom(a, 0.3),
  rewind: (a) => {
    for (let i = 0; i < 7; i++)
      a.tone({ type: 'square', from: 300 + i * 190, to: 200 + i * 240, at: i * 0.035, len: 0.05, vol: 0.07 });
  },
  arrive: (a) => boom(a, 0.5),
  ghost: () => {},
  hurt: (a) => {
    a.tone({ type: 'sawtooth', from: 380, to: 90, len: 0.28, vol: 0.22, cut: 2600 });
    a.hiss({ from: 2500, to: 300, len: 0.16, vol: 0.26 });
  },
  armorhit: (a) => {
    a.tone({ type: 'triangle', from: 1400, to: 700, len: 0.2, vol: 0.16 });
    a.hiss({ from: 5000, to: 900, len: 0.12, vol: 0.2 });
  },
  die: (a) => {
    boom(a, 0.8);
    a.tone({ type: 'sawtooth', from: 520, to: 40, len: 0.95, vol: 0.2, cut: 3000 });
  },
  fell: (a) => a.tone({ type: 'sine', from: 700, to: 120, len: 0.35, vol: 0.18 }),
  respawn: (a) => chime(a, [392, 523, 659, 1046], 0.06, 0.14),
  borrow: (a) => chime(a, [523, 659], 0.09, 0.14),
  over: (a) => chime(a, [392, 330, 262, 196], 0.18, 0.18, 'sawtooth'),
  item: (a, e) =>
    e.s === 'chip'
      ? a.tone({ type: 'square', from: 1318 * V(), to: 1760, len: 0.06, vol: 0.05 })
      : e.s === 'shard'
        ? chime(a, [784, 988, 1175, 1568, 1976, 2349], 0.07, 0.17)
        : e.s === 'life'
          ? chime(a, [659, 784, 1318, 1046, 1175, 1568], 0.07, 0.15, 'square')
          : chime(a, [523, 784, 1046], 0.055, 0.16),
  checkpoint: (a) => chime(a, [523, 659, 784, 1046], 0.08, 0.16),
  switch: (a) => {
    a.tone({ type: 'square', from: 300, len: 0.05, vol: 0.12 });
    a.tone({ type: 'square', from: 600, at: 0.06, len: 0.1, vol: 0.12 });
  },
  door: (a) => {
    a.hiss({ from: 300, to: 120, len: 0.7, vol: 0.35 });
    a.tone({ type: 'sawtooth', from: 60, to: 90, len: 0.6, vol: 0.14, cut: 500 });
  },
  lamp: (a) => chime(a, [880, 1318, 1760], 0.04, 0.12, 'sine'),
  chrono: (a) => {
    a.tone({ type: 'sine', from: 1400, to: 220, len: 0.7, vol: 0.22 });
    a.tone({ type: 'triangle', from: 700, to: 110, len: 0.8, vol: 0.14 });
  },
  pad: (a) => a.tone({ type: 'sine', from: 180, to: 1100, len: 0.26, vol: 0.24 }),
  jet: (a) => a.hiss({ from: 500, to: 1400, len: 0.5, vol: 0.16, kind: 'bandpass' }),
  slam: (a) => boom(a, 0.45),
  stepheavy: (a) => {
    a.tone({ type: 'sine', from: 85, to: 32, len: 0.18, vol: 0.4 });
    a.hiss({ from: 500, to: 90, len: 0.1, vol: 0.2 });
  },
  jumpheavy: (a) => boom(a, 0.35),
  shake: (a) => a.tone({ type: 'sine', from: 70, to: 28, len: 0.3, vol: 0.35 }),
  crumble: (a) => a.hiss({ from: 900, to: 120, len: 0.35, vol: 0.22 }),
  creak: (a) => a.tone({ type: 'sawtooth', from: 130, to: 170, len: 0.16, vol: 0.07, cut: 900 }),
  portal: (a) => {
    a.tone({ type: 'sine', from: 200, to: 1800, len: 0.6, vol: 0.2 });
    a.hiss({ from: 400, to: 6000, len: 0.6, vol: 0.16, kind: 'bandpass' });
  },
  flip: (a) => a.tone({ type: 'triangle', from: 260, to: 1040, len: 0.3, vol: 0.18 }),
  blink: (a) => a.tone({ type: 'sine', from: 1500, to: 380, len: 0.14, vol: 0.13 }),
  spawn: (a) => a.tone({ type: 'triangle', from: 220, to: 660, len: 0.18, vol: 0.09 }),
  lock: (a) => a.tone({ type: 'square', from: 1800, len: 0.06, vol: 0.05 }),
  dig: (a) => a.hiss({ from: 400, to: 160, len: 0.12, vol: 0.14 }),
  dirt: (a) => a.hiss({ from: 900, to: 120, len: 0.3, vol: 0.3 }),
  burst: (a) => boom(a, 0.6),
  screech: (a) => a.tone({ type: 'sawtooth', from: 1500, to: 700, len: 0.26, vol: 0.08, cut: 5000 }),
  roar: (a) => {
    a.tone({ type: 'sawtooth', from: 170, to: 48, len: 1.1, vol: 0.3, cut: 1300 });
    a.tone({ type: 'sawtooth', from: 118, to: 40, len: 1.2, vol: 0.26, cut: 900, detune: 30 });
    a.hiss({ from: 1300, to: 180, len: 1, vol: 0.34, kind: 'bandpass' });
  },
  bite: (a) => a.hiss({ from: 2400, to: 300, len: 0.1, vol: 0.3 }),
  charge: (a) => a.tone({ type: 'sawtooth', from: 90, to: 420, len: 0.7, vol: 0.13, cut: 2000 }),
  beam: (a) => {
    a.tone({ type: 'sawtooth', from: 190, to: 130, len: 0.6, vol: 0.17, cut: 3400 });
    a.tone({ type: 'square', from: 760, to: 520, len: 0.5, vol: 0.05, cut: 4000 });
  },
  alarm: (a) => {
    for (let i = 0; i < 2; i++)
      a.tone({ type: 'square', from: 620, to: 880, at: i * 0.26, len: 0.22, vol: 0.09, cut: 3000 });
  },
  ambush: (a) => {
    for (let i = 0; i < 3; i++)
      a.tone({ type: 'sawtooth', from: 440, to: 330, at: i * 0.22, len: 0.18, vol: 0.12, cut: 2600 });
  },
  ambushend: (a) => chime(a, [523, 784, 1046, 1568], 0.07, 0.15),
  gustwarn: (a) => a.hiss({ from: 300, to: 1700, len: 1, vol: 0.2, kind: 'bandpass' }),
  lavastart: (a) => {
    boom(a, 1);
    a.tone({ type: 'sine', from: 44, to: 70, len: 1.4, vol: 0.4 });
  },
  boss: (a) => {
    for (let i = 0; i < 4; i++)
      a.tone({ type: 'sawtooth', from: 220, to: 165, at: i * 0.5, len: 0.42, vol: 0.15, cut: 1800 });
  },
  bossdying: (a) => {
    boom(a, 1);
    a.tone({ type: 'sawtooth', from: 900, to: 30, len: 1.7, vol: 0.2, cut: 4000 });
  },
  bossdead: (a) => {
    for (let i = 0; i < 3; i++) setTimeout(() => boom(a, 1), i * 150);
    a.tone({ type: 'sine', from: 60, to: 20, len: 1.6, vol: 0.5 });
  },
  phase: (a) => {
    boom(a, 1);
    chime(a, [220, 277, 330, 440, 554], 0.09, 0.16, 'sawtooth');
  },
};
const GAP: Record<string, number> = {
  hit: 35,
  bosshit: 45,
  clang: 60,
  flameburst: 90,
  chip: 40,
  dig: 110,
  explode: 35,
  foefire: 40,
  ghost: 0,
  creak: 120,
};
const last = new Map<string, number>();
/** Reproduce un suceso evitando que decenas de sonidos iguales se amontonen en el mismo instante. */
export function playSfx(a: AudioEngine, e: GameEvent): void {
  const f = SFX[e.type];
  if (!f) return;
  const now = performance.now(),
    key = e.type + (e.type === 'fire' ? e.s : '');
  if (now - (last.get(key) ?? -1e4) < (GAP[e.type] ?? 25)) return;
  last.set(key, now);
  f(a, e);
}
export const uiSound = (a: AudioEngine, kind: 'move' | 'ok' | 'back' | 'secret' | 'type'): void => {
  if (kind === 'move') a.tone({ type: 'square', from: 620, len: 0.035, vol: 0.05 });
  else if (kind === 'ok') {
    a.tone({ type: 'square', from: 660, len: 0.05, vol: 0.08 });
    a.tone({ type: 'square', from: 990, at: 0.05, len: 0.1, vol: 0.08 });
  } else if (kind === 'back') a.tone({ type: 'square', from: 440, to: 280, len: 0.09, vol: 0.07 });
  else if (kind === 'type')
    a.tone({ type: 'square', from: 380 + Math.random() * 120, len: 0.02, vol: 0.022 });
  else chime(a, [330, 415, 494, 659, 831, 988, 1318], 0.08, 0.16, 'square');
};
