import { BULLET_COLOR, ITEM_COLOR } from '../art/objects';
import type { Theme } from '../art/themes';
import { HEROES } from '../content/heroes';
import { WEAPONS } from '../content/weapons';
import type { BulletKind, GameEvent, ItemKind, WeaponId } from '../sim/types';
import type { World } from '../sim/world';
import type { Particles } from './particles';

/** Lo que un efecto puede pedirle a la escena, además de partículas. */
export interface Stage {
  particles: Particles;
  theme: Theme;
  shake(power: number): void;
  freeze(steps: number): void;
  slow(steps: number): void;
  flash(color: number, alpha: number): void;
  wave(x: number, y: number, power: number): void;
  chroma(power: number): void;
  glitch(power: number): void;
  light(x: number, y: number, radius: number, color: number, life: number): void;
  popup(x: number, y: number, text: string, color: string): void;
}
type Effect = (s: Stage, e: GameEvent, w: World) => void;
const UP = -Math.PI / 2,
  R = Math.random;

const smoke = (s: Stage, x: number, y: number, n: number, size: number, tint = 0x4a4458): void => {
  for (let i = 0; i < n; i++)
    s.particles.add({
      tex: 'puff',
      x: x + (R() - 0.5) * size,
      y: y + (R() - 0.5) * size,
      vx: (R() - 0.5) * 1.4,
      vy: -0.3 - R() * 0.9,
      drag: 0.96,
      life: 34 + R() * 26,
      tint,
      s0: size / 40 + 0.25,
      s1: size / 22 + 0.5,
      a0: 0.55,
      add: false,
      depth: 46,
      spin: (R() - 0.5) * 0.05,
    });
};
const debris = (s: Stage, x: number, y: number, n: number, tint: number, speed = 4): void =>
  s.particles.burst(
    n,
    speed,
    {
      tex: 'bit',
      x,
      y,
      g: 0.24,
      life: 60,
      tint,
      s0: 1,
      s1: 0.6,
      add: false,
      spin: 0.3,
      bounce: 0.45,
      depth: 47,
    },
    UP,
    2.6,
  );
const sparks = (
  s: Stage,
  x: number,
  y: number,
  n: number,
  tint: number,
  speed = 4,
  from = 0,
  spread = 6.28,
): void =>
  s.particles.burst(
    n,
    speed,
    { tex: 'streak', x, y, g: 0.06, drag: 0.93, life: 18, tint, s0: 1, s1: 0.2 },
    from,
    spread,
  );
const ring = (s: Stage, x: number, y: number, r: number, tint: number, life = 20): void =>
  s.particles.add({ tex: 'ring', x, y, life, tint, s0: r / 180, s1: r / 58, a0: 0.9 });
const glow = (s: Stage, x: number, y: number, r: number, tint: number, life = 8): void => {
  s.particles.add({ tex: 'soft', x, y, life, tint, s0: r / 40, s1: r / 90 });
  s.light(x, y, r * 2.6, tint, life + 4);
};

export function boom(s: Stage, x: number, y: number, r: number, tint = 0xff9a3a): void {
  s.particles.add({ tex: 'star', x, y, life: 7, tint: 0xfff0c0, s0: r / 26, s1: r / 60, rot: R() * 3 });
  glow(s, x, y, r * 1.5, tint, 14);
  ring(s, x, y, r * 1.1, tint);
  for (let i = 0; i < 6 + r / 7; i++) {
    const a = R() * 6.28,
      q = R() * r * 0.6;
    s.particles.add({
      tex: 'puff',
      x: x + Math.cos(a) * q,
      y: y + Math.sin(a) * q,
      vx: Math.cos(a) * 0.8,
      vy: Math.sin(a) * 0.8 - 0.4,
      drag: 0.94,
      life: 16 + R() * 16,
      tint: R() < 0.4 ? 0xffe08a : tint,
      s0: r / 34,
      s1: 0.1,
    });
  }
  sparks(s, x, y, 8 + r / 8, 0xffd27a, 5.5);
  debris(s, x, y, 5 + r / 14, 0x5a5464);
  smoke(s, x, y, 4 + r / 16, r * 0.7);
}

/** Tabla de efectos: cada suceso de la simulación tiene su respuesta visual. */
export const EFFECTS: Record<string, Effect> = {
  fire(s, e) {
    const c = e.s in WEAPONS ? WEAPONS[e.s as WeaponId].color : e.s === 'smg' ? 0xff6ac0 : 0xffb03a,
      big = e.s === 'cannon' || e.s === 'rocket' ? 1.5 : e.s === 'smg' ? 0.7 : 1;
    if (e.s === 'flame') {
      s.light(e.x, e.y, 110, c, 3);
      return;
    }
    s.particles.add({
      tex: 'star',
      x: e.x + Math.cos(e.n) * 5,
      y: e.y + Math.sin(e.n) * 5,
      life: 4,
      tint: 0xffffff,
      s0: 0.42 * big,
      s1: 0.2,
      rot: e.n + R(),
    });
    glow(s, e.x, e.y, 20 * big, c, 4);
    sparks(s, e.x, e.y, 2, c, 4, e.n, 0.8);
    s.particles.add({
      tex: 'px',
      x: e.x - Math.cos(e.n) * 14,
      y: e.y,
      vx: -Math.cos(e.n) * 1.4 + (R() - 0.5),
      vy: -2.4 - R(),
      g: 0.22,
      life: 40,
      tint: 0xffd27a,
      s0: 1.1,
      s1: 1,
      add: false,
      bounce: 0.4,
      depth: 27,
      spin: 0.4,
    });
    if (big > 1) s.shake(1.4);
  },
  foefire(s, e) {
    glow(s, e.x, e.y, 18, BULLET_COLOR[e.s as BulletKind] ?? 0xff4a5e, 6);
  },
  cannonfire(s, e) {
    glow(s, e.x, e.y, 44, 0xffb03a, 9);
    smoke(s, e.x, e.y, 5, 18);
    s.shake(3);
  },
  flameburst(s, e) {
    s.light(e.x, e.y, 130, 0xff7a1f, 4);
  },
  hit(s, e) {
    const c = BULLET_COLOR[e.s as BulletKind] ?? 0xffffff;
    sparks(s, e.x, e.y, 4, c, 3.4);
    s.particles.add({
      tex: 'star',
      x: e.x,
      y: e.y,
      life: 5,
      tint: 0xffffff,
      s0: 0.35,
      s1: 0.1,
      rot: R() * 3,
    });
  },
  spark(s, e) {
    sparks(s, e.x, e.y, 4, BULLET_COLOR[e.s as BulletKind] ?? 0xffffff, 2.8);
    s.light(e.x, e.y, 40, BULLET_COLOR[e.s as BulletKind] ?? 0xffffff, 4);
  },
  bosshit(s, e) {
    sparks(s, e.x, e.y, 3, 0xffffff, 4);
    s.particles.add({ tex: 'star', x: e.x, y: e.y, life: 4, tint: 0xffe8c0, s0: 0.4, s1: 0.1, rot: R() * 3 });
  },
  clang(s, e) {
    sparks(s, e.x, e.y, 5, 0xc8d8ff, 4);
  },
  chip(s, e) {
    debris(s, e.x, e.y, 2, s.theme.top, 2);
  },
  sparks(s, e) {
    sparks(s, e.x, e.y, 5, 0xffd27a, 5, UP, 2);
  },
  kill(s, e, w) {
    boom(s, e.x, e.y, 20 + e.n * 0.7, s.theme.accent);
    s.shake(2.4);
    s.freeze(e.n > 34 ? 4 : 2);
    if (w.combo > 2) s.popup(e.x, e.y - 18, `x${w.combo}`, '#ffe08a');
  },
  explode(s, e) {
    boom(s, e.x, e.y, e.n);
    s.shake(2 + e.n / 16);
  },
  break(s, e) {
    debris(s, e.x, e.y, 9, s.theme.top, 4.5);
    smoke(s, e.x, e.y, 3, 14, s.theme.ground);
  },
  crate(s, e) {
    debris(s, e.x, e.y, 10, 0x8fa3c4);
    glow(s, e.x, e.y, 26, 0x9ad4ff);
  },
  shockwave(s, e) {
    ring(s, e.x, e.y - 14, e.n, 0xffb03a, 22);
    ring(s, e.x, e.y - 14, e.n * 0.7, 0xffffff, 16);
    glow(s, e.x, e.y - 14, e.n * 0.7, 0xffa52e, 12);
    debris(s, e.x, e.y, 16, s.theme.top, 6);
    s.wave(e.x, e.y - 14, 1.4);
    s.shake(8);
    s.freeze(4);
    for (let i = -6; i <= 6; i++)
      s.particles.add({
        tex: 'puff',
        x: e.x + i * 9,
        y: e.y - 3,
        vx: i * 0.5,
        vy: -0.5,
        drag: 0.93,
        life: 26,
        tint: 0xc8b8a0,
        s0: 0.6,
        s1: 1,
        a0: 0.5,
        add: false,
        depth: 46,
      });
  },
  slamstart(s, e) {
    ring(s, e.x, e.y - 20, 34, 0xffa52e, 10);
  },
  stomp(s, e) {
    ring(s, e.x, e.y, 40, 0xffa52e, 12);
    s.shake(4);
    s.freeze(3);
  },
  shield(s, e) {
    ring(s, e.x, e.y - 20, 50, 0x35d6ff);
    glow(s, e.x, e.y - 20, 50, 0x35d6ff, 10);
  },
  shieldoff(s, e) {
    ring(s, e.x, e.y, 40, 0x35d6ff, 12);
  },
  absorb(s, e) {
    sparks(s, e.x, e.y, 5, 0x9af4ff, 3);
    glow(s, e.x, e.y, 20, 0x35d6ff, 6);
  },
  perfect(s, e) {
    s.slow(26);
    s.flash(0x35d6ff, 0.35);
    s.wave(e.x, e.y, 1.2);
    ring(s, e.x, e.y, 90, 0xffffff, 18);
    s.popup(e.x, e.y - 34, '¡PERFECTO!', '#9af4ff');
  },
  counter(s, e) {
    ring(s, e.x, e.y, 80, 0x9af4ff, 16);
    s.shake(4);
    s.wave(e.x, e.y, 0.8);
  },
  dash(s, e) {
    ring(s, e.x, e.y - 18, 34, 0xff3fa4, 12);
    sparks(s, e.x, e.y - 18, 10, 0xff6ac0, 5, e.n > 0 ? Math.PI : 0, 1);
    s.chroma(0.5);
  },
  rewind(s, e) {
    s.glitch(0.7);
    s.flash(0x9dff4a, 0.3);
    ring(s, e.x, e.y - 20, 80, 0x9dff4a);
  },
  arrive(s, e) {
    ring(s, e.x, e.y - 20, 50, 0x9dff4a, 14);
    s.wave(e.x, e.y - 20, 1);
  },
  jump(s, e) {
    smoke(s, e.x, e.y, 2, 9, 0xa8a0b0);
  },
  airjump(s, e) {
    ring(s, e.x, e.y, 24, 0xff6ac0, 12);
  },
  land(s, e) {
    for (const q of [-1, 1])
      s.particles.add({
        tex: 'puff',
        x: e.x + q * 6,
        y: e.y - 3,
        vx: q * 1.1,
        vy: -0.3,
        drag: 0.9,
        life: 18,
        tint: 0xb8b0c0,
        s0: 0.35,
        s1: 0.7,
        a0: 0.5,
        add: false,
        depth: 27,
      });
    if (e.n > 7) s.shake(1.5);
  },
  jumpheavy(s, e) {
    smoke(s, e.x, e.y, 8, 40);
    s.shake(4);
  },
  hurt(s, e) {
    s.flash(0xff2a3a, 0.2);
    s.chroma(1.1);
    s.shake(7);
    s.freeze(6);
    sparks(s, e.x, e.y, 12, 0xff5a5a, 5);
  },
  armorhit(s, e) {
    ring(s, e.x, e.y, 46, 0x6a9aff);
    sparks(s, e.x, e.y, 10, 0x9ab8ff, 5);
    s.shake(4);
    s.freeze(3);
  },
  die(s, e, w) {
    boom(s, e.x, e.y, 60, HEROES[w.players[e.n]?.member.hero ?? 'axel'].color);
    s.slow(50);
    s.shake(12);
    s.chroma(2.4);
    s.wave(e.x, e.y, 1.6);
  },
  respawn(s, e, w) {
    const c = HEROES[w.players[e.n]?.member.hero ?? 'axel'].color;
    s.particles.add({ tex: 'column', x: e.x, y: e.y - 100, life: 34, tint: c, s0: 1, s1: 0.4 });
    ring(s, e.x, e.y - 20, 60, c);
  },
  fell(s, e) {
    ring(s, e.x, e.y - 20, 40, 0xffffff, 14);
  },
  item(s, e) {
    const c = ITEM_COLOR[e.s as ItemKind];
    sparks(s, e.x, e.y, e.s === 'chip' ? 3 : 10, c, 3);
    if (e.s === 'chip') return;
    ring(s, e.x, e.y, 44, c, 16);
    glow(s, e.x, e.y, 40, c, 12);
    if (e.s === 'shard') {
      s.slow(20);
      s.wave(e.x, e.y, 1);
      s.flash(0xc08aff, 0.25);
    }
  },
  checkpoint(s, e) {
    s.particles.add({ tex: 'column', x: e.x, y: e.y - 110, life: 46, tint: 0x7affb0, s0: 1.2, s1: 0.5 });
    ring(s, e.x, e.y - 45, 60, 0x7affb0);
  },
  spawn(s, e) {
    ring(s, e.x, e.y, 34, s.theme.skin.light, 14);
    sparks(s, e.x, e.y, 6, s.theme.skin.light, 3);
  },
  blink(s, e) {
    ring(s, e.x, e.y, 34, 0xb06bff, 14);
    sparks(s, e.x, e.y, 8, 0xb06bff, 3);
  },
  slam(s, e) {
    smoke(s, e.x, e.y, 6, 34, 0x8a8290);
    debris(s, e.x, e.y, 6, s.theme.top);
    s.shake(4);
  },
  stepheavy(s, e) {
    s.shake(2.2);
    smoke(s, e.x, e.y, 2, 24, 0x8a8290);
  },
  shake(s, e) {
    s.shake(e.n);
  },
  bite(s, e) {
    sparks(s, e.x, e.y, 8, 0xffffff, 4);
    s.shake(4);
  },
  burst(s, e) {
    debris(s, e.x, e.y, 18, s.theme.top, 7);
    smoke(s, e.x, e.y, 9, 40, s.theme.ground);
    s.shake(6);
  },
  dig(s, e) {
    debris(s, e.x, e.y, 3, s.theme.top, 2.6);
  },
  dirt(s, e) {
    debris(s, e.x, e.y, 12, s.theme.top, 5);
    smoke(s, e.x, e.y, 5, 24, s.theme.ground);
  },
  splat(s, e) {
    s.particles.burst(
      14 + e.n * 8,
      5,
      {
        tex: 'bit',
        x: e.x,
        y: e.y,
        g: 0.25,
        life: 46,
        tint: 0x9aff4a,
        s0: 1.3,
        s1: 0.4,
        add: false,
        bounce: 0.1,
      },
      UP,
      3,
    );
  },
  shatter(s, e) {
    sparks(s, e.x, e.y, 10, 0xbdf3ff, 5);
    debris(s, e.x, e.y, 9, 0x9ad4ee, 4);
  },
  fizzle(s, e) {
    sparks(s, e.x, e.y, 3, 0xffffff, 2);
  },
  crumble(s, e) {
    debris(s, e.x, e.y, 10, 0x8a6238, 2);
  },
  creak(s, e) {
    debris(s, e.x, e.y + 6, 3, 0xb09a70, 1.4);
  },
  jet(s, e) {
    glow(s, e.x, e.y - 20, 50, 0xff7a2a, 10);
  },
  pad(s, e) {
    ring(s, e.x, e.y - 6, 40, s.theme.accent, 14);
  },
  lamp(s, e) {
    glow(s, e.x, e.y, 90, 0x7af0ff, 20);
    ring(s, e.x, e.y, 110, 0x7af0ff, 26);
  },
  chrono(s, e) {
    ring(s, e.x, e.y, 135, 0xffe08a, 26);
    s.slow(12);
    s.wave(e.x, e.y, 0.8);
  },
  switch(s, e) {
    glow(s, e.x, e.y, 40, 0x7affb0, 14);
    sparks(s, e.x, e.y, 8, 0x7affb0);
  },
  door(s) {
    s.shake(3);
  },
  portal(s, e) {
    ring(s, e.x, e.y, 60, 0xc05aff);
    s.flash(0xb06bff, 0.4);
    s.glitch(0.5);
  },
  flip(s, e) {
    ring(s, e.x, e.y, 50, 0xff4fc0, 16);
    s.chroma(1);
  },
  lavastart(s) {
    s.shake(9);
    s.flash(0xff5a10, 0.25);
  },
  ambush(s) {
    s.shake(4);
  },
  beam(s) {
    s.shake(3);
  },
  roar(s, e) {
    s.shake(9);
    s.wave(e.x, e.y - 60, 1.4);
    s.chroma(1.2);
  },
  bossdying(s, e) {
    s.slow(70);
    s.flash(0xffffff, 0.8);
    s.wave(e.x, e.y, 2);
    s.shake(14);
  },
  phase(s, e) {
    s.slow(80);
    s.flash(0xb06bff, 0.8);
    s.wave(e.x, e.y, 2.4);
    s.glitch(1);
    s.shake(16);
  },
  bossdead(s, e) {
    for (let i = 0; i < 6; i++) boom(s, e.x + (R() - 0.5) * 120, e.y + (R() - 0.5) * 90, 50 + R() * 40);
    s.flash(0xffffff, 1);
    s.slow(60);
    s.shake(20);
    s.wave(e.x, e.y, 3);
    sparks(s, e.x, e.y, 50, 0xffe08a, 11);
  },
  launch(s, e) {
    smoke(s, e.x, e.y, 3, 14);
  },
  spit(s, e) {
    glow(s, e.x, e.y, 18, 0xb6ff4a, 5);
  },
};
