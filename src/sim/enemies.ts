import type { EnemyId, EnemySpec } from './level';
import { bodyRect, moveBody } from './physics';
import type { Player } from './player';
import { T, TILE, type Body, type Bullet, type Rect } from './types';
import { approach, clamp } from './util';
import type { World } from './world';

export interface EnemyDef {
  hp: number;
  w: number;
  h: number;
  score: number;
  fly?: boolean;
}
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  trooper: { hp: 32, w: 18, h: 38, score: 150 },
  raptor: { hp: 26, w: 34, h: 26, score: 120 },
  talon: { hp: 24, w: 34, h: 18, score: 140, fly: true },
  drone: { hp: 28, w: 24, h: 20, score: 140, fly: true },
  turret: { hp: 55, w: 26, h: 24, score: 200, fly: true },
  bulwark: { hp: 80, w: 24, h: 40, score: 300 },
  sniper: { hp: 34, w: 18, h: 38, score: 250 },
  crawler: { hp: 20, w: 26, h: 15, score: 90 },
  burrower: { hp: 60, w: 28, h: 34, score: 260 },
  phantom: { hp: 46, w: 20, h: 38, score: 280, fly: true },
  bomber: { hp: 44, w: 40, h: 20, score: 220, fly: true },
  hopper: { hp: 40, w: 26, h: 24, score: 180 },
  spitter: { hp: 50, w: 26, h: 36, score: 200 },
  splitter: { hp: 60, w: 34, h: 28, score: 180 },
  mite: { hp: 12, w: 16, h: 12, score: 50 },
  seeker: { hp: 22, w: 20, h: 20, score: 130, fly: true },
  jetter: { hp: 48, w: 20, h: 36, score: 240, fly: true },
  brute: { hp: 170, w: 38, h: 50, score: 500 },
  mirror: { hp: 70, w: 18, h: 40, score: 400, fly: true },
};

export class Enemy implements Body {
  readonly type: EnemyId;
  readonly def: EnemyDef;
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  w: number;
  h: number;
  ground = false;
  wall = 0;
  grav: 1 | -1 = 1;
  hp: number;
  dir: 1 | -1 = -1;
  t = 0;
  st = 0;
  state = '';
  aim = Math.PI;
  flash = 0;
  lastHit = 0;
  gone = false;
  awake = false;
  ambush = false;
  alpha = 1;
  tell = 0;
  readonly flip: boolean;
  x0: number;
  y0: number;

  constructor(s: EnemySpec, hpScale: number) {
    this.type = s.type;
    this.def = ENEMIES[s.type];
    this.x = this.x0 = s.x;
    this.y = this.y0 = s.y;
    this.flip = s.flip;
    this.w = this.def.w;
    this.h = this.def.h;
    this.hp = this.def.hp * hpScale;
    if (s.type === 'burrower') this.state = 'hidden';
    if (s.type === 'turret' && s.flip) this.y = this.y0 = s.y + this.h;
  }
  get rect(): Rect {
    return bodyRect(this);
  }
  get hidden(): boolean {
    return this.state === 'hidden' || this.alpha < 0.4;
  }
  get vulnerable(): boolean {
    return this.awake && !this.gone && !this.hidden;
  }
  get harmful(): boolean {
    return this.vulnerable && this.type !== 'turret';
  }
  go(state: string): void {
    this.state = state;
    this.st = 0;
  }

  /** El blindado detiene los disparos frontales mientras cubre. */
  blocks(b: Bullet): boolean {
    return (
      this.type === 'bulwark' &&
      this.state !== 'shoot' &&
      b.vx * this.dir < 0 &&
      !['laser', 'rocket', 'counter', 'flame'].includes(b.kind)
    );
  }

  update(w: World): void {
    if (!this.awake) {
      if (w.onScreen(this.x, this.y - this.h / 2, 46)) this.awake = true;
      else return;
    }
    if (!this.ambush && (this.x < w.cam.x - 380 || Math.abs(this.y - w.cam.y - 180) > 700)) {
      this.gone = true;
      return;
    }
    this.t++;
    this.st++;
    this.flash = Math.max(0, this.flash - 1);
    this.tell = Math.max(0, this.tell - 1);
    const p = w.nearest(this.x, this.y);
    BRAINS[this.type](this, w, p);
    if (this.ambush) {
      const m = Math.max(-14, 40 - this.t);
      this.x = clamp(this.x, w.cam.x - m, w.cam.x + 640 + m);
    }
    const burnt = !this.def.fly && this.type !== 'burrower' && w.map.touches(this.rect, T.HAZARD);
    if (burnt || this.y > w.level.rows * TILE + 60 || this.y > w.lavaY + 30) {
      this.gone = true;
      w.emit('fizzle', this.x, this.y - 10);
    }
  }

  onDeath(w: World): void {
    if (this.type === 'splitter')
      for (const s of [-1, 1]) {
        const m = w.spawn('mite', this.x + s * 10, this.y - 6, this.ambush);
        m.vx = s * 2.5;
        m.vy = -4;
      }
    if (this.type === 'crawler')
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 0.7;
        w.shoot({
          kind: 'shard',
          team: 'foe',
          x: this.x,
          y: this.y - 14,
          vx: Math.cos(a) * 2.6,
          vy: Math.sin(a) * 3.6,
          g: 0.1,
          life: 90,
        });
      }
    if (this.type === 'brute') w.drop('heal', this.x, this.y - 20);
  }

  // --- Piezas de comportamiento que comparten los cerebros ---
  face(p: Player): void {
    this.dir = p.x > this.x ? 1 : -1;
  }
  walk(w: World, speed: number, edges = true): void {
    this.vx = approach(this.vx, this.dir * speed, 0.2);
    if (edges && this.ground && !w.floorAt(this.x + this.dir * (this.w / 2 + 6), this.y + 4)) {
      this.dir = this.dir === 1 ? -1 : 1;
      this.vx = 0;
    }
    this.fall(w);
    if (this.wall) this.dir = this.dir === 1 ? -1 : 1;
  }
  fall(w: World): void {
    moveBody(w.map, this, {
      gravity: w.gravity,
      stepUp: true,
      dropThrough: false,
      decks: [],
      doors: w.doors,
    });
  }
  stop(w: World): void {
    this.vx = approach(this.vx, 0, 0.25);
    this.fall(w);
  }
  hover(tx: number, ty: number, k: number, max: number): void {
    this.vx = clamp(this.vx + clamp((tx - this.x) * 0.004, -k, k), -max, max);
    this.vy = clamp(this.vy + clamp((ty - this.y) * 0.004, -k, k), -max, max);
    this.x += this.vx;
    this.y += this.vy;
  }
  angleTo(p: Player): number {
    return Math.atan2(p.y - p.h * 0.5 - (this.y - this.h * 0.6), p.x - this.x);
  }
  shoot(w: World, a: number, speed: number, o: Partial<Parameters<World['shoot']>[0]> = {}): void {
    w.shoot({
      kind: 'orb',
      team: 'foe',
      x: this.x + Math.cos(a) * 16,
      y: this.y - this.h * 0.62 + Math.sin(a) * 12,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      ...o,
    });
    w.emit(
      'foefire',
      this.x + Math.cos(a) * 18,
      this.y - this.h * 0.62 + Math.sin(a) * 12,
      a,
      o.kind ?? 'orb',
    );
  }
}

type Brain = (e: Enemy, w: World, p: Player) => void;

/** Un cerebro por enemigo. Todos avisan (`tell`) antes de atacar: se puede aprender a leerlos. */
const BRAINS: Record<EnemyId, Brain> = {
  trooper(e, w, p) {
    if (e.state === 'shoot') {
      e.stop(w);
      e.face(p);
      if (e.st === 1) {
        e.tell = 26;
        e.aim = e.dir === 1 ? 0 : Math.PI;
      }
      if (e.st >= 26 && e.st <= 46 && (e.st - 26) % 10 === 0) e.shoot(w, e.aim, 3.3);
      if (e.st > 80) e.go('');
    } else {
      if (Math.abs(p.x - e.x) < 300 && e.st < 5) e.face(p);
      e.walk(w, 0.9);
      if (e.st > 70 && Math.abs(p.x - e.x) < 330 && Math.abs(p.y - e.y) < 70) e.go('shoot');
    }
  },
  raptor(e, w, p) {
    if (e.state === 'leap') {
      e.fall(w);
      if (e.ground) e.go('');
      return;
    }
    // Tras un golpe se aparta: el jugador necesita un respiro para reaccionar.
    const retreat = p.inv > 25 && Math.abs(p.x - e.x) < 130;
    if (retreat) e.dir = p.x > e.x ? -1 : 1;
    else if (e.ground && e.st % 14 === 0) e.face(p);
    e.walk(w, 2.7, false);
    if (retreat && e.wall) return;
    if (!retreat && e.ground && e.st > 30 && Math.abs(p.x - e.x) < 120) {
      e.vy = -5.4;
      e.vx = e.dir * 3.7;
      e.ground = false;
      e.go('leap');
      w.emit('screech', e.x, e.y);
    } else if (e.ground && (e.wall || !w.floorAt(e.x + e.dir * 24, e.y + 4))) {
      e.vy = -6.4;
      e.go('leap');
    }
  },
  talon(e, _w, p) {
    if (e.state === 'dive') {
      e.x += e.vx;
      e.y += e.vy;
      e.vy -= 0.085;
      if (e.st > 90) e.go('');
      return;
    }
    e.face(p);
    e.hover(p.x - e.dir * 150, p.y - 150 + Math.sin(e.t * 0.06) * 16, 0.12, 2.4);
    if (e.st > 95 && Math.abs(p.x - e.x) < 220) {
      e.tell = 20;
      if (e.st > 115) {
        e.vx = clamp((p.x - e.x) / 45, -4, 4);
        e.vy = 4.1;
        e.go('dive');
      }
    }
  },
  drone(e, w, p) {
    e.face(p);
    e.aim = e.angleTo(p);
    e.hover(p.x - e.dir * 175, p.y - 105 + Math.sin(e.t * 0.05 + e.x0) * 24, 0.08, 1.9);
    if (e.t % 120 === 90) e.tell = 28;
    if (e.t % 120 === 118) e.shoot(w, e.aim, 2.9);
  },
  turret(e, w, p) {
    const a = e.angleTo(p),
      d = Math.atan2(Math.sin(a - e.aim), Math.cos(a - e.aim));
    if (e.tell === 0) e.aim += clamp(d, -0.045, 0.045);
    const k = e.t % 130;
    if (k === 80) e.tell = 24;
    if (k === 104 || k === 114 || k === 124) e.shoot(w, e.aim, 3.4);
  },
  bulwark(e, w, p) {
    if (e.state === 'shoot') {
      e.stop(w);
      if (e.st === 1) e.tell = 24;
      if (e.st === 25) for (const s of [-0.22, 0, 0.22]) e.shoot(w, (e.dir === 1 ? 0 : Math.PI) + s, 3);
      if (e.st > 60) e.go('');
    } else {
      if (e.st % 40 === 0) e.face(p);
      e.walk(w, 0.7);
      if (e.st > 110 && Math.abs(p.x - e.x) < 300) {
        e.face(p);
        e.go('shoot');
      }
    }
  },
  sniper(e, w, p) {
    e.stop(w);
    e.face(p);
    const k = e.t % 170;
    if (k < 100) e.aim = e.angleTo(p);
    else if (k === 100) {
      e.tell = 45;
      w.emit('lock', e.x, e.y - 24);
    }
    if (k === 145) e.shoot(w, e.aim, 9, { kind: 'dart', r: 4 });
  },
  crawler(e, w, p) {
    if (e.t === 1) e.face(p);
    e.walk(w, 1.7);
  },
  burrower(e, w, p) {
    if (e.state === 'hidden') {
      if (e.st > 50 && Math.abs(p.x - e.x) < 230) {
        e.x = clamp(p.x + p.dir * 90, e.x0 - 130, e.x0 + 130);
        if (!w.isSafe(e.x, e.y)) e.x = e.x0;
        w.emit('dig', e.x, e.y);
        e.go('warn');
      }
      return;
    }
    if (e.state === 'warn') {
      e.alpha = 0;
      if (e.st > 34) {
        e.alpha = 1;
        e.go('up');
        w.emit('dirt', e.x, e.y);
      }
      return;
    }
    e.face(p);
    if (e.st === 22) e.tell = 18;
    if (e.st === 40)
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.36;
        w.shoot({
          kind: 'arc',
          team: 'foe',
          x: e.x,
          y: e.y - 34,
          vx: Math.cos(a) * 3.2,
          vy: Math.sin(a) * 4.6,
          g: 0.12,
        });
      }
    if (e.st > 110) {
      w.emit('dirt', e.x, e.y);
      e.go('hidden');
    }
  },
  phantom(e, w, p) {
    if (e.state === 'out') {
      e.alpha = approach(e.alpha, 0, 0.05);
      if (e.st > 45) {
        e.x = clamp(p.x + (w.rng.chance(0.5) ? -1 : 1) * w.rng.range(100, 170), w.cam.x + 30, w.cam.x + 610);
        e.y = p.y - w.rng.range(30, 110);
        e.go('');
      }
      return;
    }
    e.alpha = approach(e.alpha, 1, 0.05);
    e.face(p);
    e.y += Math.sin(e.t * 0.08) * 0.4;
    if (e.st === 35) e.tell = 22;
    if (e.st === 58) for (let i = 0; i < 6; i++) e.shoot(w, (i / 6) * Math.PI * 2 + e.t, 2.1);
    if (e.st > 105) {
      e.go('out');
      w.emit('blink', e.x, e.y - 20);
    }
  },
  bomber(e, w, p) {
    if (e.t === 1) e.face(p);
    e.x += e.dir * 1.7;
    e.y = e.y0 + Math.sin(e.t * 0.04) * 10;
    if (e.t % 46 === 30 && w.onScreen(e.x, e.y))
      w.shoot({
        kind: 'bomb',
        team: 'foe',
        x: e.x,
        y: e.y + 6,
        vx: e.dir * 0.8,
        vy: 0.5,
        g: 0.1,
        splash: 30,
        r: 6,
      });
    if (Math.abs(e.x - p.x) > 340) e.dir = p.x > e.x ? 1 : -1;
  },
  hopper(e, w, p) {
    if (e.ground) {
      e.vx = approach(e.vx, 0, 0.5);
      if (e.st === 26) e.tell = 14;
      if (e.st > 40) {
        e.face(p);
        e.vy = -7.4;
        e.vx = e.dir * 2.2;
        e.ground = false;
        e.go('air');
      }
    }
    const was = e.ground;
    e.fall(w);
    if (!was && e.ground && e.state === 'air') {
      e.go('');
      w.emit('land', e.x, e.y, 6);
      for (const s of [-1, 1])
        w.shoot({
          kind: 'wave',
          team: 'foe',
          x: e.x + s * 10,
          y: e.y - 7,
          vx: s * 2.4,
          vy: 0,
          r: 7,
          life: 45,
        });
    }
  },
  spitter(e, w, p) {
    e.stop(w);
    e.face(p);
    if (e.t % 125 === 95) e.tell = 28;
    if (e.t % 125 === 0) {
      const dx = p.x - e.x,
        t = 62;
      w.shoot({
        kind: 'arc',
        team: 'foe',
        x: e.x,
        y: e.y - 34,
        vx: clamp(dx / t, -4.5, 4.5),
        vy: (p.y - 20 - (e.y - 34)) / t - 0.06 * t,
        g: 0.12,
        r: 6,
      });
      w.emit('spit', e.x, e.y - 34);
    }
  },
  splitter(e, w, p) {
    if (e.st % 90 === 0) e.face(p);
    e.walk(w, 0.8 + Math.max(0, Math.sin(e.t * 0.12)) * 0.9, false);
  },
  mite(e, w, p) {
    if (e.ground && e.t % 30 === 0) {
      e.face(p);
      e.vy = -3.6;
      e.vx = e.dir * 2;
    }
    if (e.ground) e.vx = approach(e.vx, 0, 0.1);
    e.fall(w);
  },
  seeker(e, _w, p) {
    const a = e.angleTo(p);
    e.vx = clamp(e.vx + Math.cos(a) * 0.075, -2.9, 2.9);
    e.vy = clamp(e.vy + Math.sin(a) * 0.075, -2.9, 2.9);
    e.x += e.vx;
    e.y += e.vy;
    e.aim = a;
  },
  jetter(e, w, p) {
    e.face(p);
    e.aim = e.angleTo(p);
    const side = Math.sin(e.t * 0.012 + e.x0) > 0 ? 1 : -1;
    e.hover(p.x + side * 190, p.y - 70 + Math.sin(e.t * 0.04) * 50, 0.09, 2.2);
    const k = e.t % 150;
    if (k === 100) e.tell = 24;
    if (k >= 124 && k <= 148 && k % 8 === 4) e.shoot(w, e.aim, 3.5);
  },
  brute(e, w, p) {
    if (e.state === 'charge') {
      e.vx = approach(e.vx, e.dir * 4.4, 0.25);
      e.fall(w);
      if (e.st % 9 === 0) w.emit('stepheavy', e.x, e.y);
      if (e.wall || e.st > 85 || (e.ground && !w.floorAt(e.x + e.dir * 26, e.y + 4))) {
        if (e.wall) w.emit('slam', e.x + e.dir * 18, e.y);
        e.go('daze');
      }
    } else if (e.state === 'daze') {
      e.stop(w);
      if (e.st > 70) e.go('');
    } else if (e.state === 'ready') {
      e.stop(w);
      if (e.st > 38) e.go('charge');
    } else {
      if (e.st % 30 === 0) e.face(p);
      e.walk(w, 0.8);
      if (e.st > 60 && Math.abs(p.x - e.x) < 300) {
        e.face(p);
        e.tell = 38;
        e.go('ready');
        w.emit('roar', e.x, e.y);
      }
    }
  },
  /** Un eco de ti: copia tu altura al otro lado de la pantalla y dispara cuando tú lo haces. */
  mirror(e, w, p) {
    const tx = clamp(2 * (w.cam.x + 320) - p.x, w.cam.x + 30, w.cam.x + 610);
    e.x = approach(e.x, tx, 3);
    e.y = approach(e.y, p.y, 4);
    e.face(p);
    e.aim = Math.PI - p.aim;
    e.st = Math.min(e.st, 60);
    if (p.muzzle > 0 && e.t % 22 < 2) e.shoot(w, e.aim, 3.6, { kind: 'dart' });
  },
};
