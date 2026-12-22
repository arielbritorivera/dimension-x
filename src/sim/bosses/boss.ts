import type { Player } from '../player';
import { VIEW_W, type Rect } from '../types';
import type { ShotSpec, World } from '../world';

/** Pieza visible del jefe. `hit` la hace golpeable y `weak` marca los puntos débiles. */
export interface Part {
  tex: string;
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  alpha: number;
  glow: number;
  hit?: { w: number; h: number; ox?: number; oy?: number };
  weak?: boolean;
  harm?: boolean;
}
export interface HitBox extends Rect {
  weak: boolean;
  harm: boolean;
}
export const INTRO_STEPS = 170;

/**
 * Base de todos los jefes. Cada uno define `attacks` (su repertorio), `think`
 * (qué hace en cada estado) y `pose` (dónde va cada pieza del dibujo).
 */
export abstract class Boss {
  abstract readonly name: string;
  x: number;
  y: number;
  hp: number;
  readonly maxHp: number;
  t = 0;
  st = 0;
  state = 'intro';
  phase = 1;
  dir: 1 | -1 = -1;
  flash = 0;
  dying = 0;
  clang = 0;
  dead = false;
  parts: Part[] = [];
  protected last = '';

  constructor(
    readonly cx: number,
    readonly floor: number,
    hp: number,
    protected readonly rate: number,
  ) {
    this.x = cx;
    this.y = floor;
    this.hp = this.maxHp = hp;
  }

  get active(): boolean {
    return this.t > INTRO_STEPS && this.dying === 0 && !this.dead;
  }
  get left(): number {
    return this.cx - VIEW_W / 2;
  }
  protected get rage(): number {
    return 1 - this.hp / this.maxHp;
  }

  step(w: World): void {
    this.t++;
    this.st++;
    this.flash = Math.max(0, this.flash - 1);
    this.clang = Math.max(0, this.clang - 1);
    if (this.dead) return;
    if (this.dying > 0) {
      this.dying--;
      if (this.dying % 9 === 0)
        w.emit('explode', this.x + w.rng.range(-70, 70), this.y - w.rng.range(10, 130), 36);
      if (this.dying === 0) {
        this.dead = true;
        this.parts = [];
        w.emit('bossdead', this.x, this.y - 60);
        w.bossDefeated();
        return;
      }
    } else if (this.t === INTRO_STEPS) this.go('idle');
    else if (this.t > INTRO_STEPS) this.think(w, w.nearest(this.x, this.y - 60));
    else this.entrance(w);
    this.parts = this.pose(w);
  }
  go(state: string): void {
    this.state = state;
    this.st = 0;
  }
  /** Elige un ataque sin repetir el anterior. */
  protected next(w: World, attacks: readonly string[]): void {
    const options = attacks.filter((a) => a !== this.last);
    this.last = w.rng.pick(options.length ? options : attacks);
    this.go(this.last);
  }
  /** Pausa entre ataques: se acorta con la dificultad y con el daño recibido. */
  protected rest(n: number): boolean {
    return this.st > n * this.rate * (1 - this.rage * 0.35);
  }

  damage(w: World, dmg: number, x: number, y: number, weak: boolean): void {
    if (!this.active) return;
    if (!weak) {
      if (this.clang === 0) {
        w.emit('clang', x, y);
        this.clang = 6;
      }
    } else {
      this.flash = 3;
      w.emit('bosshit', x, y);
    }
    this.hp -= dmg;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dying = 170;
      w.bullets = w.bullets.filter((b) => b.team === 'hero');
      w.beams = [];
      for (const e of w.enemies) e.gone = true;
      w.emit('bossdying', this.x, this.y - 60);
    }
  }

  hitboxes(): HitBox[] {
    return this.parts.flatMap((p) => {
      if (!p.hit || p.alpha < 0.5) return [];
      const x = p.x + (p.hit.ox ?? 0) * Math.sign(p.sx || 1),
        y = p.y + (p.hit.oy ?? 0);
      return [
        {
          x: x - p.hit.w / 2,
          y: y - p.hit.h / 2,
          w: p.hit.w,
          h: p.hit.h,
          weak: p.weak ?? false,
          harm: p.harm ?? true,
        },
      ];
    });
  }
  protected entrance(_w: World): void {}
  protected abstract think(w: World, p: Player): void;
  protected abstract pose(w: World): Part[];
  /** Cuerpo completo y quieto para las escenas de la historia, con los pies en (0, 0). */
  portrait(): Part[] {
    return [];
  }

  // --- Patrones de ataque reutilizables ---
  protected shot(w: World, x: number, y: number, a: number, speed: number, o: Partial<ShotSpec> = {}): void {
    w.shoot({ kind: 'orb', team: 'foe', x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 6, ...o });
  }
  protected fan(
    w: World,
    x: number,
    y: number,
    a: number,
    n: number,
    gap: number,
    speed: number,
    o: Partial<ShotSpec> = {},
  ): void {
    for (let i = 0; i < n; i++) this.shot(w, x, y, a + (i - (n - 1) / 2) * gap, speed, o);
    w.emit('foefire', x, y, a, 'orb');
  }
  protected ring(
    w: World,
    x: number,
    y: number,
    n: number,
    speed: number,
    start = 0,
    o: Partial<ShotSpec> = {},
  ): void {
    for (let i = 0; i < n; i++) this.shot(w, x, y, start + (i / n) * Math.PI * 2, speed, o);
    w.emit('foefire', x, y, 0, 'ring');
  }
  /** Ondas que corren por el suelo: hay que saltarlas. */
  protected waves(w: World, x: number, speed: number): void {
    for (const s of [-1, 1])
      w.shoot({
        kind: 'wave',
        team: 'foe',
        x: x + s * 14,
        y: this.floor - 9,
        vx: s * speed,
        vy: 0,
        r: 9,
        life: 200,
      });
    w.emit('slam', x, this.floor);
  }
  protected angle(p: Player, x: number, y: number): number {
    return Math.atan2(p.y - p.h / 2 - y, p.x - x);
  }
  protected face(p: Player): void {
    this.dir = p.x > this.x ? 1 : -1;
  }
}

export const part = (tex: string, x: number, y: number, o: Partial<Part> = {}): Part => ({
  tex,
  x,
  y,
  rot: 0,
  sx: 1,
  sy: 1,
  alpha: 1,
  glow: 0,
  ...o,
});
