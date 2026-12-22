import { HEROES, type HeroDef } from '../content/heroes';
import { WEAPONS } from '../content/weapons';
import { bodyRect, moveBody, type Deck } from './physics';
import { T, noButtons, type Body, type Buttons, type HeroId, type Point, type WeaponId } from './types';
import { approach, circleHits, clamp } from './util';
import type { World } from './world';

export interface WeaponSlot {
  id: WeaponId;
  level: number;
}
/** Lo que un jugador conserva entre niveles. */
export interface Member {
  hero: HeroId;
  lives: number;
  weapons: WeaponSlot[];
  slot: number;
}
export const newMember = (hero: HeroId): Member => ({
  hero,
  lives: 3,
  weapons: [{ id: 'pulse', level: 1 }],
  slot: 0,
});

const DASH_STEPS = 13,
  SHIELD_STEPS = 130,
  PERFECT_STEPS = 12,
  REWIND_STEPS = 120;
const COYOTE = 6,
  JUMP_BUFFER = 7,
  HURT_INVULNERABLE = 95;

export class Player implements Body {
  readonly def: HeroDef;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  w: number;
  h: number;
  ground = false;
  wall = 0;
  grav: 1 | -1 = 1;
  hp: number;
  energy = 100;
  dir: 1 | -1 = 1;
  aim = 0;
  crouch = false;
  locked = false;
  state: 'play' | 'dead' | 'out' = 'play';
  timer = 0;
  inv = 60;
  cooldown = 0;
  recoil = 0;
  muzzle = 0;
  armor = 0;
  haste = 0;
  dash = 0;
  shield = 0;
  absorbed = 0;
  perfect = false;
  slam = false;
  jumpsLeft = 0;
  coyote = 0;
  jumpBuffer = 0;
  stepLift = 0;
  ride: Deck | null = null;
  portalWait = 0;
  /** Impulsado por un trampolín: soltar el botón no corta la subida. */
  launched = false;
  runPhase = 0;
  readonly safe: Point = { x: 0, y: 0 };
  readonly history: { x: number; y: number; hp: number }[] = [];
  private prev: Buttons = noButtons();

  constructor(
    readonly index: number,
    readonly member: Member,
    readonly maxHp: number,
  ) {
    this.def = HEROES[member.hero];
    this.w = this.def.w;
    this.h = this.def.h;
    this.hp = maxHp;
  }

  get weapon(): WeaponSlot {
    return this.member.weapons[this.member.slot] ?? { id: 'pulse', level: 1 };
  }
  /** Altura del arma sobre los pies. El dibujo usa el mismo dato. */
  get shoulder(): number {
    return this.h * 0.66;
  }
  gun(reach = 20): Point {
    return {
      x: this.x + Math.cos(this.aim) * reach,
      y: this.y - this.shoulder * this.grav + Math.sin(this.aim) * reach,
    };
  }

  place(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.grav = 1;
    this.dash = 0;
    this.slam = false;
    this.shield = 0;
    this.safe.x = x;
    this.safe.y = y;
    this.history.length = 0;
  }

  update(w: World, b: Buttons): void {
    const pressed = (k: keyof Buttons): boolean => b[k] && !this.prev[k];
    if (this.state === 'play') this.play(w, b, pressed);
    else if (this.state === 'dead') {
      if (--this.timer <= 0) w.respawn(this);
    } else if (pressed('fire')) w.borrowLife(this);
    this.prev = { ...b };
  }

  private play(w: World, b: Buttons, pressed: (k: keyof Buttons) => boolean): void {
    const d = this.def;
    this.inv = Math.max(0, this.inv - 1);
    this.haste = Math.max(0, this.haste - 1);
    this.recoil = Math.max(0, this.recoil - 1);
    this.muzzle = Math.max(0, this.muzzle - 1);
    this.portalWait = Math.max(0, this.portalWait - 1);
    this.stepLift = approach(this.stepLift, 0, 2.5);
    this.energy = Math.min(100, this.energy + 0.24);
    this.history.push({ x: this.x, y: this.y, hp: this.hp });
    if (this.history.length > REWIND_STEPS) this.history.shift();

    // 1. Movimiento horizontal
    const move = (b.right ? 1 : 0) - (b.left ? 1 : 0);
    const under = this.groundTile(w);
    this.locked = b.lock && this.ground;
    const wantsCrouch = this.ground && b.down && move === 0 && !this.locked;
    if (wantsCrouch !== this.crouch) this.setCrouch(w, wantsCrouch);
    if (move !== 0 && this.dash === 0) this.dir = move > 0 ? 1 : -1;
    const top = d.speed * (this.haste > 0 ? 1.35 : 1) * (under === T.SAND ? 0.6 : 1);
    const target = this.crouch || this.locked ? 0 : move * top;
    const grip = under === T.ICE ? 0.09 : this.ground ? (move !== 0 ? d.accel : 0.5) : d.accel * 0.8;
    this.vx = approach(this.vx, target, grip);
    this.aimWith(b, move);

    // 2. Salto: "coyote time" y búfer para que siempre responda
    this.coyote = this.ground ? COYOTE : Math.max(0, this.coyote - 1);
    if (this.ground) this.jumpsLeft = d.airJumps;
    this.jumpBuffer = pressed('jump') ? JUMP_BUFFER : Math.max(0, this.jumpBuffer - 1);
    let drop = false;
    if (this.jumpBuffer > 0 && this.dash === 0 && !this.slam) {
      if (b.down && this.ground && (under === T.ONEWAY || this.ride)) {
        drop = true;
        this.jumpBuffer = 0;
        this.y += 2;
        w.emit('drop', this.x, this.y);
      } else if (this.coyote > 0) this.jump(w, 1);
      else if (this.jumpsLeft > 0) {
        this.jumpsLeft--;
        this.jump(w, 0.92);
        w.emit('airjump', this.x, this.y);
      }
    }
    if (this.vy * this.grav >= 0) this.launched = false;
    if (!b.jump && !this.launched && this.vy * this.grav < -2.6) this.vy *= 0.8;

    // 3. Habilidad y armas
    if (pressed('special')) this.special(w);
    this.updateSpecial(w);
    if (pressed('swap') && this.member.weapons.length > 1) {
      this.member.slot = 1 - this.member.slot;
      w.emit('swap', this.x, this.y);
    }
    if (this.cooldown > 0) this.cooldown--;
    if (b.fire && this.cooldown <= 0 && this.dash === 0 && !this.slam) this.fire(w);

    // 4. Física
    const wind = w.wind * (this.ground ? 0.55 : 1) * (d.id === 'titan' ? 0.35 : 1);
    if (this.dash > 0) {
      this.vx = this.dir * 8.2;
      this.vy = 0;
    }
    if (this.slam) {
      this.vx *= 0.8;
      this.vy = 11 * this.grav;
    }
    const wasGround = this.ground,
      fallSpeed = this.vy * this.grav,
      y0 = this.y,
      own = this.vx;
    this.vx +=
      wind +
      (this.ground ? (under === T.BELT_R ? 1.3 : under === T.BELT_L ? -1.3 : 0) + (this.ride?.vx ?? 0) : 0);
    if (this.ride && this.ground) {
      const before = this.y;
      this.y = this.ride.y;
      if (w.map.blocked(bodyRect(this), w.doors)) {
        this.y = before;
        this.ride = null;
      }
    }
    const moved = this.vx;
    this.ride = moveBody(w.map, this, {
      gravity: this.dash > 0 ? 0 : w.gravity * (b.jump && fallSpeed < 0 ? 0.92 : 1.08),
      stepUp: true,
      dropThrough: drop,
      decks: w.decks,
      doors: w.doors,
    });
    if (this.vx === moved) this.vx = own;
    if (this.ground && wasGround && y0 - this.y > 10) this.stepLift = 16;
    if (this.ground && !wasGround) {
      this.land(w, fallSpeed);
    }
    this.runPhase += Math.abs(own) * 0.034;
    this.stayOnScreen(w);
    if (this.ground && !this.ride && w.t % 10 === 0 && w.isSafe(this.x, this.y)) {
      this.safe.x = this.x;
      this.safe.y = this.y;
    }
  }

  /** El borde de la pantalla detiene, pero nunca empuja dentro de una pared. */
  private stayOnScreen(w: World): void {
    const x = clamp(this.x, w.cam.x + 10, w.cam.x + 630);
    if (x === this.x || Math.abs(x - this.x) > 8) return;
    const before = this.x;
    this.x = x;
    if (w.map.blocked(bodyRect(this), w.doors)) this.x = before;
  }

  private groundTile(w: World): number {
    if (!this.ground || this.ride) return T.EMPTY;
    const y = this.y + 4 * this.grav;
    return (
      w.map.atPx(this.x, y) ||
      w.map.atPx(this.x - this.w / 2 + 1, y) ||
      w.map.atPx(this.x + this.w / 2 - 1, y)
    );
  }

  private setCrouch(w: World, on: boolean): void {
    this.h = on ? this.def.crouchH : this.def.h;
    this.crouch = on;
    if (!on && w.map.blocked(bodyRect(this), w.doors)) {
      this.h = this.def.crouchH;
      this.crouch = true;
    }
  }

  private aimWith(b: Buttons, move: number): void {
    const vertical = (b.down && !this.crouch ? 1 : 0) - (b.up ? 1 : 0);
    if (vertical !== 0) this.aim = Math.atan2(vertical, move);
    else this.aim = this.dir === 1 ? 0 : Math.PI;
  }

  private jump(w: World, k: number): void {
    this.setCrouch(w, false);
    this.vy = -this.def.jump * k * this.grav * (w.gravity < 1 ? 0.86 : 1);
    this.ground = false;
    this.ride = null;
    this.coyote = 0;
    this.jumpBuffer = 0;
    w.emit('jump', this.x, this.y);
  }

  private land(w: World, speed: number): void {
    if (this.slam) {
      this.slam = false;
      w.shockwave(this, 150, 90);
      return;
    }
    if (speed > 3) w.emit('land', this.x, this.y, speed);
    if (this.def.id === 'titan' && speed > 4) w.emit('shake', this.x, this.y, 2);
  }

  // --- Habilidades: una por héroe ---
  private special(w: World): void {
    if (this.def.id === 'axel' && this.shield > 0) {
      this.releaseShield(w);
      return;
    }
    if (this.dash > 0 || this.slam) return;
    if (this.energy < this.def.specialCost) {
      w.emit('deny', this.x, this.y);
      return;
    }
    this.energy -= this.def.specialCost;
    switch (this.def.id) {
      case 'axel':
        this.shield = SHIELD_STEPS;
        this.absorbed = 0;
        this.perfect = false;
        w.emit('shield', this.x, this.y);
        break;
      case 'nova':
        this.dash = DASH_STEPS;
        this.inv = Math.max(this.inv, DASH_STEPS + 8);
        w.emit('dash', this.x, this.y, this.dir);
        break;
      case 'titan':
        if (this.ground) w.shockwave(this, 125, 60);
        else {
          this.slam = true;
          this.inv = Math.max(this.inv, 30);
          w.emit('slamstart', this.x, this.y);
        }
        break;
      case 'echo':
        this.rewind(w);
        break;
    }
  }

  private updateSpecial(w: World): void {
    if (this.dash > 0) {
      this.dash--;
      w.emit('ghost', this.x, this.y);
      w.strikeArea(this.x, this.y - this.h / 2, 26, 16, this);
      if (this.dash === 0) this.vx = this.dir * this.def.speed;
    }
    if (this.shield > 0) {
      this.shield--;
      if (this.shield === 0) this.releaseShield(w);
    }
  }

  /** El escudo devuelve lo absorbido como disparos teledirigidos. */
  private releaseShield(w: World): void {
    const n = Math.min(14, this.absorbed * (this.perfect ? 2 : 1));
    this.shield = 0;
    this.absorbed = 0;
    for (let i = 0; i < n; i++) {
      const a = this.aim + (i - (n - 1) / 2) * 0.22;
      w.shoot({
        kind: 'counter',
        team: 'hero',
        owner: this.index,
        x: this.x,
        y: this.y - this.h / 2,
        vx: Math.cos(a) * 7,
        vy: Math.sin(a) * 7,
        r: 5,
        dmg: 22,
        life: 90,
        homing: 0.16,
      });
    }
    w.emit(n > 0 ? 'counter' : 'shieldoff', this.x, this.y - this.h / 2, n);
  }

  /** Devuelve true si el escudo detuvo el ataque. */
  blockWithShield(w: World, x: number, y: number): boolean {
    if (this.shield <= 0) return false;
    if (SHIELD_STEPS - this.shield < PERFECT_STEPS && !this.perfect) {
      this.perfect = true;
      w.emit('perfect', this.x, this.y - this.h / 2);
    }
    this.absorbed++;
    w.emit('absorb', x, y);
    return true;
  }
  shieldTouches(x: number, y: number, r: number): boolean {
    return this.shield > 0 && circleHits(x, y, r + 30, { x: this.x, y: this.y - this.h / 2, w: 0, h: 0 });
  }

  private rewind(w: World): void {
    const past = this.history[0];
    if (!past) return;
    w.emit('rewind', this.x, this.y);
    w.explode(this.x, this.y - this.h / 2, 80, 90, this.index);
    this.x = past.x;
    this.y = past.y;
    this.hp = Math.max(this.hp, past.hp);
    this.vx = 0;
    this.vy = 0;
    this.inv = Math.max(this.inv, 45);
    this.ride = null;
    this.history.length = 0;
    w.emit('arrive', this.x, this.y);
  }

  // --- Armas ---
  private fire(w: World): void {
    const { id, level } = this.weapon,
      d = this.def,
      a = this.aim,
      p = this.gun();
    this.cooldown = Math.max(2, Math.round(WEAPONS[id].delay * (id === 'flame' ? 1 : d.cadence)));
    this.recoil = 5;
    this.muzzle = 3;
    const pow = d.power * (id === 'flame' ? (d.id === 'titan' ? 1.3 : 1) / d.power : 1);
    const add = (ang: number, speed: number, o: Partial<Parameters<World['shoot']>[0]>): void => {
      w.shoot({
        kind: 'pulse',
        team: 'hero',
        owner: this.index,
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        r: 4,
        dmg: 10 * pow,
        life: 70,
        ...o,
      });
    };
    switch (id) {
      case 'pulse': {
        const kind = d.id === 'nova' ? 'smg' : d.id === 'titan' ? 'cannon' : 'pulse';
        const dmg = (8 + level * 2.5) * pow,
          side = Math.PI / 2;
        if (level === 3 && kind !== 'cannon')
          for (const s of [-1, 1])
            add(a, 10.5, {
              kind,
              dmg: dmg * 0.65,
              x: p.x + Math.cos(a + side) * 4 * s,
              y: p.y + Math.sin(a + side) * 4 * s,
            });
        else
          add(a + (kind === 'smg' ? w.rng.range(-0.045, 0.045) : 0), kind === 'cannon' ? 8.6 : 10.5, {
            kind,
            dmg,
            r: kind === 'cannon' ? 7 : 4,
            splash: kind === 'cannon' && level === 3 ? 28 : 0,
          });
        break;
      }
      case 'spread': {
        const n = 1 + level * 2;
        for (let i = 0; i < n; i++)
          add(a + (i - (n - 1) / 2) * 0.15, 8.8, { kind: 'spread', dmg: 8.5 * pow, life: 46 });
        break;
      }
      case 'laser':
        add(a, 17, { kind: 'laser', dmg: (18 + level * 8) * pow, pierce: true, r: 4 + level, life: 45 });
        break;
      case 'flame':
        add(a + w.rng.range(-0.13, 0.13), 5.6 + level * 0.5, {
          kind: 'flame',
          dmg: (4.6 + level * 1.4) * pow,
          pierce: true,
          r: 9 + level,
          life: 20 + level * 3,
        });
        break;
      case 'rocket':
        add(a, 5, {
          kind: 'rocket',
          dmg: (34 + level * 10) * pow,
          r: 6,
          splash: 38 + level * 8,
          homing: 0.03 + level * 0.02,
          life: 110,
        });
        break;
    }
    if (id === 'rocket' || (d.id === 'titan' && id === 'pulse')) this.vx -= Math.cos(a) * 0.5;
    w.emit(
      'fire',
      p.x,
      p.y,
      a,
      id === 'pulse' && d.id === 'titan' ? 'cannon' : id === 'pulse' && d.id === 'nova' ? 'smg' : id,
    );
  }

  hurtBy(fromX: number): void {
    this.inv = HURT_INVULNERABLE;
    if (this.def.id !== 'titan') {
      this.vx = this.x < fromX ? -3.2 : 3.2;
      if (this.ground) this.vy = -3 * this.grav;
    }
  }
}
