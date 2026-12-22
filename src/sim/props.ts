import type { PropKind, PropSpec } from './level';
import { bodyRect, type Deck } from './physics';
import type { Rect } from './types';
import { overlap } from './util';
import type { World } from './world';

const HP: Partial<Record<PropKind, number>> = {
  barrel: 12,
  crate: 22,
  lamp: 1,
  chrono: 1,
  switch: 1,
  pod: 90,
  icicle: 10,
};
const LAMP_STEPS = 900,
  CHRONO_STEPS = 420;
/** Fracción del ciclo en la que un holograma sostiene. */
const PHASE_ON = 0.72;

/** Elementos del escenario con comportamiento: la mecánica de cada dimensión vive aquí. */
export class Prop {
  readonly kind: PropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  readonly x0: number;
  readonly y0: number;
  t = 0;
  timer = 0;
  hp: number;
  on = false;
  gone = false;
  vx = 0;
  vy = 0;

  constructor(readonly spec: PropSpec) {
    this.kind = spec.kind;
    this.x = this.x0 = spec.x;
    this.y = this.y0 = spec.y;
    this.w = spec.w;
    this.h = spec.h;
    this.t = spec.offset;
    this.hp = HP[spec.kind] ?? 0;
    if (['barrel', 'crate'].includes(spec.kind)) {
      this.w = 22;
      this.h = 24;
    }
    if (['lamp', 'chrono', 'switch'].includes(spec.kind)) {
      this.w = 24;
      this.h = 40;
    }
    if (spec.kind === 'pod') {
      this.w = 34;
      this.h = 44;
    }
  }

  get rect(): Rect {
    return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
  }
  get shootable(): boolean {
    if (this.gone || this.hp <= 0) return false;
    if (this.kind === 'lamp' || this.kind === 'chrono') return this.timer < 60;
    return this.kind === 'switch' ? !this.on : HP[this.kind] !== undefined;
  }
  private get phaseIn(): number {
    return (this.t % this.spec.period) / this.spec.period;
  }

  /** Superficie sobre la que se puede estar de pie. */
  deck(): Deck | null {
    if (this.gone || !['mover', 'crumble', 'phase'].includes(this.kind)) return null;
    const solid =
      this.kind === 'phase'
        ? this.phaseIn < PHASE_ON
        : this.kind === 'crumble'
          ? this.timer <= 0 || this.on
          : true;
    return { x: this.x - this.w / 2, y: this.y, w: this.w, vx: this.vx, vy: this.vy, solid };
  }
  /** Muro sólido, mientras la puerta siga cerrada. */
  wallRect(): Rect | null {
    return this.kind === 'door' && this.vy < this.h - 4
      ? { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h - this.vy }
      : null;
  }

  /** Aviso (0..1) de que una plataforma de fase está a punto de desaparecer. */
  get fading(): number {
    return this.kind === 'phase'
      ? this.phaseIn < PHASE_ON
        ? Math.max(0, (this.phaseIn - PHASE_ON + 0.2) / 0.2)
        : 1
      : 0;
  }
  /** Largo actual del pistón o la llama. */
  get reach(): number {
    const k = this.phaseIn,
      full = this.spec.h;
    if (this.kind === 'crusher')
      return k < 0.45
        ? 14
        : k < 0.58
          ? 14 + Math.sin(this.t * 1.7) * 2
          : k < 0.62
            ? 14 + (full - 14) * ((k - 0.58) / 0.04)
            : k < 0.75
              ? full
              : full - (full - 14) * ((k - 0.75) / 0.25);
    if (this.kind === 'jet') return k < 0.5 ? 0 : k < 0.6 ? 6 : full;
    if (this.kind === 'pool') return full * (0.5 - 0.5 * Math.cos(k * Math.PI * 2));
    return full;
  }

  hit(w: World, dmg: number): void {
    if (this.kind === 'lamp') {
      this.timer = LAMP_STEPS;
      w.emit('lamp', this.x, this.y - 26);
      return;
    }
    if (this.kind === 'chrono') {
      this.timer = CHRONO_STEPS;
      w.emit('chrono', this.x, this.y - 20);
      return;
    }
    if (this.kind === 'switch') {
      this.on = true;
      w.emit('switch', this.x, this.y - 20);
      return;
    }
    this.hp -= dmg;
    w.emit('chip', this.x, this.y - this.h / 2);
    if (this.hp > 0) return;
    this.gone = true;
    if (this.kind === 'barrel') {
      w.explode(this.x, this.y - 12, 74, 90);
      for (const p of w.alive) if (Math.hypot(p.x - this.x, p.y - 20 - this.y) < 52) w.hurt(p, 1, this.x);
    } else if (this.kind === 'icicle') w.emit('shatter', this.x, this.y - 10);
    else {
      w.emit(this.kind === 'pod' ? 'splat' : 'crate', this.x, this.y - this.h / 2);
      if (this.spec.loot) w.drop(this.spec.loot, this.x, this.y - 14);
      if (this.kind === 'pod') w.addScore(500);
    }
  }

  update(w: World): void {
    if (this.gone) return;
    this.t++;
    if (this.timer > 0) this.timer--;
    const near = w.onScreen(this.x, this.y, 260);
    if (!near && this.kind !== 'mover') return;
    switch (this.kind) {
      case 'mover': {
        const k = 0.5 - 0.5 * Math.cos((this.t / this.spec.period) * Math.PI * 2),
          nx = this.x0 + this.spec.dx * k,
          ny = this.y0 + this.spec.dy * k;
        this.vx = nx - this.x;
        this.vy = ny - this.y;
        this.x = nx;
        this.y = ny;
        break;
      }
      case 'crumble':
        this.crumble(w);
        break;
      case 'crusher': {
        if (Math.floor(this.phaseIn * this.spec.period) === Math.floor(0.62 * this.spec.period))
          w.emit('slam', this.x, this.y + this.reach);
        this.hurtIn(
          w,
          { x: this.x - this.w / 2, y: this.y, w: this.w, h: this.reach },
          this.phaseIn > 0.57 && this.phaseIn < 0.78,
        );
        break;
      }
      case 'jet': {
        if (Math.floor(this.phaseIn * this.spec.period) === Math.floor(0.6 * this.spec.period))
          w.emit('jet', this.x, this.y);
        this.hurtIn(
          w,
          { x: this.x - this.w / 2, y: this.y - this.reach, w: this.w, h: this.reach },
          this.phaseIn >= 0.6,
        );
        break;
      }
      case 'pool':
        this.hurtIn(
          w,
          { x: this.x - this.w / 2, y: this.y - this.reach + 5, w: this.w, h: this.reach },
          this.reach > 8,
        );
        break;
      case 'pad':
        for (const p of w.alive)
          if (p.vy >= 0 && overlap(bodyRect(p), { x: this.x - 16, y: this.y - 8, w: 32, h: 12 })) {
            p.launched = true;
            p.vy = -11 * (w.gravity < 1 ? 0.8 : 1);
            p.ground = false;
            p.ride = null;
            p.jumpsLeft = p.def.airJumps;
            this.timer = 14;
            w.emit('pad', this.x, this.y);
          }
        break;
      case 'door': {
        const open = w.props.some((q) => q.kind === 'switch' && q.on && q.spec.link === this.spec.link);
        if (open) {
          if (this.vy === 0) w.emit('door', this.x, this.y - this.h / 2);
          this.vy = Math.min(this.h, this.vy + 3);
        }
        break;
      }
      case 'icicle':
        this.icicle(w);
        break;
      case 'well':
        for (const p of w.alive)
          if (overlap(bodyRect(p), this.rect)) {
            p.vy = Math.max(-4.4, p.vy - 0.55);
            p.ground = false;
          }
        break;
      case 'flip':
        break;
      case 'portal':
        this.teleport(w);
        break;
      case 'rift':
        for (const p of w.alive)
          if (Math.abs(p.x - this.x) < 18 && Math.abs(p.y - this.y) < 40) w.done = 'rift';
        break;
      case 'pod':
        if (this.t % 170 === 0 && w.enemies.filter((e) => e.type === 'mite').length < 4) {
          w.spawn('mite', this.x, this.y - 20);
          w.emit('splat', this.x, this.y - 30);
        }
        break;
      default:
        break;
    }
    if (this.kind === 'flip') this.invert(w);
  }

  private hurtIn(w: World, r: Rect, active: boolean): void {
    if (active)
      for (const p of w.alive) if (overlap(bodyRect(p), r)) w.hurt(p, 1, this.x, this.kind === 'crusher');
  }

  private crumble(w: World): void {
    // timer > 0 && on: tiembla. timer > 0 && !on: ya cayó y espera para volver.
    const stepped = w.alive.some(
      (p) =>
        p.ground && p.ride && Math.abs(p.ride.y - this.y) < 1 && Math.abs(p.x - this.x) < this.w / 2 + 10,
    );
    if (this.timer === 0 && this.on) {
      this.on = false;
      this.timer = 170;
      w.emit('crumble', this.x, this.y, this.w);
    } else if (this.timer === 0 && stepped) {
      this.on = true;
      this.timer = 34;
      w.emit('creak', this.x, this.y);
    }
  }
  private icicle(w: World): void {
    if (!this.on) {
      if (w.alive.some((p) => Math.abs(p.x - this.x) < 46 && p.y > this.y)) {
        this.on = true;
        this.timer = 26;
        w.emit('creak', this.x, this.y);
      }
      return;
    }
    if (this.timer > 0) return;
    const slow = w.slowed(this.x, this.y);
    this.vy = Math.min(slow ? 1.2 : 7, this.vy + (slow ? 0.05 : 0.35));
    this.y += this.vy;
    for (const p of w.alive)
      if (overlap(bodyRect(p), this.rect)) {
        w.hurt(p, 1, this.x);
        this.gone = true;
      }
    if (w.map.solidAt(this.x, this.y)) this.gone = true;
    if (this.gone) w.emit('shatter', this.x, this.y - 8);
  }
  /** Zona de gravedad invertida: dentro se camina por el techo. */
  private invert(w: World): void {
    for (const p of w.alive) {
      const mid = p.y - (p.h / 2) * p.grav,
        inside = Math.abs(p.x - this.x) < this.w / 2 && mid < this.y && mid > this.y - this.h;
      if (inside && p.grav === 1) {
        p.y -= p.h;
        p.grav = -1;
        p.ground = false;
        p.vy *= 0.4;
        p.ride = null;
        w.emit('flip', p.x, p.y);
      } else if (
        !inside &&
        p.grav === -1 &&
        !w.props.some(
          (q) =>
            q !== this && q.kind === 'flip' && Math.abs(p.x - q.x) < q.w / 2 && mid < q.y && mid > q.y - q.h,
        )
      ) {
        p.y += p.h;
        p.grav = 1;
        p.ground = false;
        p.vy *= 0.4;
        w.emit('flip', p.x, p.y);
      }
    }
  }
  private teleport(w: World): void {
    const twin = w.props.find((q) => q !== this && q.kind === 'portal' && q.spec.link === this.spec.link);
    if (!twin) return;
    for (const p of w.alive)
      if (p.portalWait === 0 && Math.abs(p.x - this.x) < 14 && Math.abs(p.y - this.y) < 34) {
        w.emit('portal', p.x, p.y - 20);
        p.x = twin.x;
        p.y = twin.y;
        p.portalWait = 50;
        p.grav = 1;
        p.ride = null;
        p.safe.x = twin.x;
        p.safe.y = twin.y;
        for (const q of w.alive)
          if (q !== p) {
            q.x = twin.x;
            q.y = twin.y;
            q.portalWait = 50;
            q.grav = 1;
            q.ride = null;
            q.safe.x = twin.x;
            q.safe.y = twin.y;
          }
        w.cam.x = Math.max(0, Math.min(w.level.cols * 16 - 640, twin.x - 300));
        w.emit('portal', twin.x, twin.y - 20, 1);
      }
  }
}
