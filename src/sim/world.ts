import type { LevelDef } from '../content/campaign';
import { HEROES } from '../content/heroes';
import type { Boss } from './bosses/boss';
import { createBoss } from './bosses';
import { Enemy } from './enemies';
import type { EnemyId, EnemySpec, Level } from './level';
import { TileMap, bodyRect, type Deck } from './physics';
import { Player, type Member } from './player';
import { Prop } from './props';
import {
  T,
  TILE,
  VIEW_H,
  VIEW_W,
  type Beam,
  type Bullet,
  type BulletKind,
  type Buttons,
  type Difficulty,
  type GameEvent,
  type Item,
  type ItemKind,
  type Point,
  type Rect,
  type WeaponId,
} from './types';
import { Rng, circleHits, clamp, lerp, overlap } from './util';

const WEAPON_IDS: readonly string[] = ['pulse', 'spread', 'laser', 'flame', 'rocket'];
/** Ajustes por dificultad: Recluta, Veterano y Pesadilla. */
const TUNING = [
  { bulletSpeed: 0.78, enemyHp: 0.8, extraHp: 2, rate: 1.3 },
  { bulletSpeed: 1, enemyHp: 1, extraHp: 0, rate: 1 },
  { bulletSpeed: 1.22, enemyHp: 1.25, extraHp: -1, rate: 0.78 },
] as const;

/** Pasos que dos jugadores pueden pasar separados antes de reagruparse (casi 2 segundos). */
const REGROUP_STEPS = 110;

export interface ShotSpec {
  kind: BulletKind;
  team: 'hero' | 'foe';
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner?: number;
  r?: number;
  dmg?: number;
  life?: number;
  pierce?: boolean;
  g?: number;
  homing?: number;
  splash?: number;
  ghost?: boolean;
}
export interface Stats {
  kills: number;
  hurt: number;
  shards: number;
  score: number;
  bestCombo: number;
}

export class World {
  readonly level: Level;
  readonly map: TileMap;
  readonly rng: Rng;
  readonly players: Player[];
  readonly gravity: number;
  enemies: Enemy[] = [];
  bullets: Bullet[] = [];
  beams: Beam[] = [];
  items: Item[] = [];
  props: Prop[];
  decks: Deck[] = [];
  doors: Rect[] = [];
  boss: Boss | null = null;
  events: GameEvent[] = [];
  readonly cam = { x: 0, y: 0 };
  t = 0;
  checkpoint = 0;
  wind = 0;
  lavaY = Infinity;
  combo = 0;
  comboTimer = 0;
  score = 0;
  readonly stats: Stats = { kills: 0, hurt: 0, shards: 0, score: 0, bestCombo: 0 };
  /** 'clear' = jefe vencido, 'exit' = salida sin jefe, 'rift' = grieta secreta, 'over' = sin vidas. */
  done: '' | 'clear' | 'exit' | 'rift' | 'over' = '';
  mode: 'run' | 'ambush' | 'boss' = 'run';
  private waveQueue: EnemySpec[][] = [];
  private pendingAmbush: number[];
  private readonly tileHp = new Map<number, number>();
  private nextId = 1;
  private endTimer = 0;
  private apart = 0;

  constructor(
    readonly def: LevelDef,
    members: Member[],
    readonly difficulty: Difficulty = 1,
    seed = 1,
    checkpoint = 0,
  ) {
    this.level = def.build();
    this.map = new TileMap(this.level);
    this.rng = new Rng(seed);
    this.gravity = def.gravity ?? 1;
    this.players = members.map((m, i) => new Player(i, m, this.maxHpFor(m)));
    this.props = this.level.props.map((s) => new Prop(s));
    this.enemies = this.level.enemies.map((s) => new Enemy(s, this.tuning.enemyHp));
    this.items = this.level.items.map((i) => ({
      id: this.id(),
      kind: i.kind,
      x: i.x,
      y: i.y,
      vy: 0,
      t: 0,
      still: true,
    }));
    this.pendingAmbush = this.level.ambushes.map((_, i) => i);
    this.checkpoint = clamp(checkpoint, 0, this.level.checkpoints.length - 1);
    const at = this.level.checkpoints[this.checkpoint] ?? this.level.start;
    for (const p of this.players) {
      p.place(at.x - p.index * 22, at.y);
      if (p.member.lives <= 0) p.state = 'out';
    }
    this.pendingAmbush = this.pendingAmbush.filter((i) => (this.level.ambushes[i]?.x ?? 0) > at.x);
    this.snapCamera();
    this.refreshDecks();
  }

  get tuning(): (typeof TUNING)[number] {
    return TUNING[this.difficulty];
  }
  private maxHpFor(m: Member): number {
    return Math.max(2, HEROES[m.hero].hp + this.tuning.extraHp);
  }
  id(): number {
    return this.nextId++;
  }
  emit(type: string, x: number, y: number, n = 0, s = ''): void {
    this.events.push({ type, x, y, n, s });
  }

  get alive(): Player[] {
    return this.players.filter((p) => p.state === 'play');
  }
  /** Jugador vivo más cercano; los enemigos siempre apuntan a alguien. */
  nearest(x: number, y: number): Player {
    let best = this.players[0] as Player,
      bd = Infinity;
    for (const p of this.alive) {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }
  get view(): Rect {
    return { x: this.cam.x, y: this.cam.y, w: VIEW_W, h: VIEW_H };
  }
  onScreen(x: number, y: number, margin = 0): boolean {
    return (
      x > this.cam.x - margin &&
      x < this.cam.x + VIEW_W + margin &&
      y > this.cam.y - margin &&
      y < this.cam.y + VIEW_H + margin
    );
  }
  /** Dentro de una esfera de tiempo congelado todo lo hostil va a un tercio de velocidad. */
  slowed(x: number, y: number): boolean {
    return this.props.some(
      (p) => p.kind === 'chrono' && p.timer > 0 && Math.hypot(p.x - x, p.y - 20 - y) < 135,
    );
  }

  // --- Paso de simulación: 60 por segundo ---
  update(inputs: readonly Buttons[]): void {
    this.t++;
    if (this.comboTimer > 0 && --this.comboTimer === 0) this.combo = 0;
    this.updateWind();
    for (const p of this.props) p.update(this);
    this.refreshDecks();
    for (const p of this.players) {
      const b = inputs[p.index];
      if (b) p.update(this, b);
      this.checkPlayer(p);
    }
    this.updateLava();
    for (const e of this.enemies) if (!this.slowed(e.x, e.y) || this.t % 3 === 0) e.update(this);
    this.enemies = this.enemies.filter((e) => !e.gone);
    this.boss?.step(this);
    this.updateBullets();
    this.updateBeams();
    this.updateItems();
    this.updateProgress();
    this.updateCamera();
    if (this.endTimer > 0 && --this.endTimer === 0) this.done = 'clear';
  }

  private refreshDecks(): void {
    this.decks = [];
    this.doors = [];
    for (const p of this.props) {
      const d = p.deck();
      if (d) this.decks.push(d);
      const w = p.wallRect();
      if (w) this.doors.push(w);
    }
  }

  private updateWind(): void {
    const w = this.def.wind;
    if (!w || this.boss) {
      this.wind = 0;
      return;
    }
    const k = (this.t % w.period) / w.period;
    const gust = k > 0.55 ? Math.sin(((k - 0.55) / 0.45) * Math.PI) : 0;
    this.wind = -w.power * gust;
    if (Math.floor(k * w.period) === Math.floor(0.45 * w.period))
      this.emit('gustwarn', this.cam.x, this.cam.y);
  }

  private updateLava(): void {
    const l = this.level.lava;
    if (!l) return;
    const lead = this.alive.filter((p) => p.x > l.from && p.x < l.to + 400);
    if (this.lavaY === Infinity) {
      if (lead.length) {
        this.lavaY = l.bottom;
        this.emit('lavastart', l.from, l.bottom);
      }
      return;
    }
    if (this.alive.length > 0 && this.alive.every((p) => p.x > l.to + 40)) return;
    // La lava acelera si el jugador se aleja: siempre se siente cerca, nunca es injusta.
    const top = Math.min(...this.alive.map((p) => p.y), Infinity);
    const gap = this.lavaY - top;
    this.lavaY = Math.max(l.top, this.lavaY - clamp(gap / 300, 0.22, 1.7));
    for (const p of this.alive)
      if (p.x > l.from - 60 && p.x < l.to + 30 && p.y > this.lavaY + 4) {
        this.hurt(p, 1, p.x);
        const deep = p.y - this.lavaY;
        p.vy = -9.5;
        p.y = this.lavaY;
        // El rezagado puede quedar muy por debajo: subirlo a ciegas lo metería en una pared.
        const mate = this.alive.find((q) => q !== p);
        if (deep > 40 && mate) this.joinMate(p, mate);
        else if (this.map.blocked(bodyRect(p), this.doors)) p.y += deep;
        this.lavaY += 46;
      }
  }

  private checkPlayer(p: Player): void {
    if (p.state !== 'play') return;
    const r = bodyRect(p),
      feet: Rect = { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: r.h - 1 };
    if (this.map.touches(feet, T.HAZARD)) {
      const was = p.inv;
      this.hurt(p, 1, p.x);
      if (was === 0) p.vy = -7 * p.grav;
      else if (p.ground) p.vy = -5 * p.grav;
    }
    if (p.y > this.cam.y + VIEW_H + 60 || p.y > this.level.rows * TILE + 50 || p.y < this.cam.y - 260)
      this.fell(p);
    for (const e of this.enemies) {
      if (!e.harmful || !overlap(r, e.rect)) continue;
      if (p.def.id === 'titan' && p.vy > 3 && p.y < e.y - e.h * 0.4) {
        this.damageEnemy(e, 60, p.x, p.index);
        p.vy = -5.5;
        this.emit('stomp', p.x, p.y);
        continue;
      }
      this.hurt(p, 1, e.x);
    }
    if (this.boss?.active)
      for (const h of this.boss.hitboxes())
        if (h.harm && overlap(r, h)) {
          this.hurt(p, 1, h.x + h.w / 2);
          break;
        }
  }
  private fell(p: Player): void {
    p.x = p.safe.x;
    p.y = p.safe.y;
    p.vx = 0;
    p.vy = 0;
    p.grav = 1;
    p.inv = 0;
    p.ride = null;
    p.slam = false;
    this.hurt(p, 1, p.x, true);
    p.vy = 0;
    if (this.mode === 'run') {
      this.cam.x = clamp(Math.min(this.cam.x, p.x - 240), 0, this.camMaxX);
      this.cam.y = this.camTargetY(p.y);
    }
    this.emit('fell', p.x, p.y);
  }
  /** Suelo firme alrededor: un buen lugar para volver tras una caída. */
  isSafe(x: number, y: number): boolean {
    for (const dx of [-14, 0, 14]) if (!this.map.solidAt(x + dx, y + 4)) return false;
    return !this.map.touches({ x: x - 30, y: y - 20, w: 60, h: 30 }, T.HAZARD) && y < this.lavaY - 30;
  }

  // --- Daño ---
  hurt(p: Player, n: number, fromX: number, unblockable = false): void {
    if (p.state !== 'play' || p.inv > 0 || this.done || this.endTimer > 0) return;
    if (!unblockable && p.blockWithShield(this, p.x, p.y - p.h / 2)) {
      p.inv = 12;
      return;
    }
    if (p.armor > 0) {
      p.armor--;
      p.hurtBy(fromX);
      this.emit('armorhit', p.x, p.y - p.h / 2, p.armor);
      return;
    }
    p.hp -= n;
    this.stats.hurt++;
    this.combo = 0;
    p.hurtBy(fromX);
    this.emit('hurt', p.x, p.y - p.h / 2, p.index);
    if (p.hp > 0) return;
    p.state = 'dead';
    p.timer = 110;
    p.member.lives--;
    p.grav = 1;
    const slot = p.weapon;
    if (slot.level > 1) slot.level--;
    this.emit('die', p.x, p.y - p.h / 2, p.index);
  }

  respawn(p: Player): void {
    if (p.member.lives <= 0) {
      p.state = 'out';
      this.checkOver();
      return;
    }
    const mate = this.alive[0],
      cp = this.level.checkpoints[this.checkpoint] ?? this.level.start;
    if (mate) this.joinMate(p, mate);
    else if (this.mode === 'run') {
      p.place(cp.x, cp.y);
      this.snapCamera(p);
    } else p.place(clamp(p.safe.x, this.cam.x + 40, this.cam.x + 600), p.safe.y);
    p.state = 'play';
    p.hp = p.maxHp;
    p.energy = 100;
    p.inv = 150;
    p.h = p.def.h;
    p.crouch = false;
    if (this.lavaY !== Infinity && this.level.lava && this.mode === 'run' && !mate)
      this.lavaY = Math.max(this.lavaY, p.y + 220);
    this.emit('respawn', p.x, p.y, p.index);
  }
  /** Cooperativo: quien se quedó sin vidas puede tomar una de su compañero. */
  borrowLife(p: Player): void {
    const mate = this.players.find((q) => q !== p && q.member.lives > 1 && q.state === 'play');
    if (!mate) return;
    mate.member.lives--;
    p.member.lives = 1;
    this.respawn(p);
    this.emit('borrow', p.x, p.y);
  }
  private checkOver(): void {
    if (this.players.every((p) => p.state === 'out')) {
      this.done = 'over';
      this.emit('over', 0, 0);
    }
  }

  damageEnemy(e: Enemy, dmg: number, fromX: number, owner: number): void {
    if (e.gone || !e.vulnerable) return;
    e.hp -= dmg;
    e.flash = 4;
    e.lastHit = fromX;
    if (e.hp <= 0) this.killEnemy(e, owner);
  }
  private killEnemy(e: Enemy, owner: number): void {
    e.gone = true;
    e.onDeath(this);
    this.stats.kills++;
    this.combo++;
    this.comboTimer = 170;
    this.stats.bestCombo = Math.max(this.stats.bestCombo, this.combo);
    this.addScore(e.def.score * Math.min(8, 1 + Math.floor(this.combo / 4)));
    const p = this.players[owner];
    if (p) p.energy = Math.min(100, p.energy + 5);
    this.emit('kill', e.x, e.y - e.h / 2, e.w, e.type);
    if (this.rng.chance(0.1)) this.drop(this.rng.chance(0.6) ? 'energy' : 'heal', e.x, e.y - e.h / 2);
  }
  addScore(n: number): void {
    this.score += n;
    this.stats.score += n;
  }

  /** Daño en círculo a todo lo que sea enemigo o se pueda romper. */
  strikeArea(x: number, y: number, r: number, dmg: number, by: Player | null): void {
    const owner = by?.index ?? 0;
    for (const e of this.enemies) if (circleHits(x, y, r, e.rect)) this.damageEnemy(e, dmg, x, owner);
    for (const p of this.props) if (p.shootable && circleHits(x, y, r, p.rect)) p.hit(this, dmg);
    if (this.boss?.active) {
      const h = this.boss.hitboxes().find((b) => circleHits(x, y, r, b));
      if (h) this.boss.damage(this, dmg * (h.weak ? 0.6 : 0.3), x, y, h.weak);
    }
  }
  explode(x: number, y: number, r: number, dmg: number, owner = 0): void {
    this.strikeArea(x, y, r, dmg, this.players[owner] ?? null);
    this.breakTiles(x, y, r);
    this.emit('explode', x, y, r);
  }
  shockwave(p: Player, r: number, dmg: number): void {
    const y = p.y - 14;
    this.strikeArea(p.x, y, r, dmg, p);
    this.breakTiles(p.x, p.y, 44);
    for (const b of this.bullets)
      if (b.team === 'foe' && Math.hypot(b.x - p.x, b.y - y) < r + 20) {
        b.life = 0;
        this.emit('fizzle', b.x, b.y);
      }
    this.emit('shockwave', p.x, p.y, r);
  }
  breakTiles(x: number, y: number, r: number): void {
    for (let c = Math.floor((x - r) / TILE); c <= Math.floor((x + r) / TILE); c++)
      for (let q = Math.floor((y - r) / TILE); q <= Math.floor((y + r) / TILE); q++)
        if (this.map.at(c, q) === T.BREAK) this.breakTile(c, q);
  }
  private breakTile(c: number, r: number): void {
    this.map.set(c, r, T.EMPTY);
    this.emit('break', c * TILE + 8, r * TILE + 8, r * this.level.cols + c);
  }
  private hitTile(x: number, y: number, dmg: number): boolean {
    const c = Math.floor(x / TILE),
      r = Math.floor(y / TILE);
    if (this.map.at(c, r) !== T.BREAK) return false;
    const k = r * this.level.cols + c,
      hp = (this.tileHp.get(k) ?? 30) - dmg;
    this.tileHp.set(k, hp);
    if (hp <= 0) this.breakTile(c, r);
    else this.emit('chip', x, y);
    return true;
  }

  // --- Proyectiles ---
  shoot(s: ShotSpec): Bullet {
    const k = s.team === 'foe' ? this.tuning.bulletSpeed : 1;
    const b: Bullet = {
      id: this.id(),
      kind: s.kind,
      team: s.team,
      owner: s.owner ?? 0,
      x: s.x,
      y: s.y,
      vx: s.vx * k,
      vy: s.vy * (s.g ? 1 : k),
      r: s.r ?? 5,
      dmg: s.dmg ?? 1,
      life: s.life ?? 260,
      age: 0,
      pierce: s.pierce ?? false,
      g: s.g ?? 0,
      homing: s.homing ?? 0,
      splash: s.splash ?? 0,
      hit: new Set(),
      ghost: s.ghost ?? false,
    };
    this.bullets.push(b);
    return b;
  }
  beam(x: number, y: number, ang: number, o: Partial<Beam> = {}): Beam {
    const b: Beam = {
      id: this.id(),
      x,
      y,
      ang,
      len: 900,
      width: 10,
      warn: 45,
      live: 24,
      t: 0,
      spin: 0,
      tint: 0xff3355,
      ...o,
    };
    this.beams.push(b);
    return b;
  }

  private updateBullets(): void {
    for (const b of this.bullets) {
      const k = b.team === 'foe' && this.slowed(b.x, b.y) ? 0.3 : 1;
      if (b.homing) this.steer(b);
      b.vy += b.g * k;
      b.age++;
      b.life--;
      if (b.kind === 'flame') {
        b.vx *= 0.955;
        b.vy = b.vy * 0.955 - 0.03;
      }
      if (b.kind === 'rocket' && b.age < 40) {
        b.vx *= 1.025;
        b.vy *= 1.025;
      }
      const steps = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) / 8));
      for (let i = 0; i < steps && b.life > 0; i++) {
        b.x += (b.vx / steps) * k;
        b.y += (b.vy / steps) * k;
        this.collideBullet(b);
      }
      if (!this.onScreen(b.x, b.y, b.team === 'hero' ? 24 : 140)) b.life = 0;
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }
  private steer(b: Bullet): void {
    let tx = 0,
      ty = 0,
      bd = 300;
    if (b.team === 'foe') {
      const p = this.nearest(b.x, b.y);
      tx = p.x;
      ty = p.y - 20;
      bd = 0;
      if (b.age > 170) return;
    } else {
      for (const e of this.enemies)
        if (e.vulnerable && e.awake) {
          const d = Math.hypot(e.x - b.x, e.y - e.h / 2 - b.y);
          if (d < bd) {
            bd = d;
            tx = e.x;
            ty = e.y - e.h / 2;
          }
        }
      if (this.boss?.active)
        for (const h of this.boss.hitboxes())
          if (h.weak) {
            const x = h.x + h.w / 2,
              y = h.y + h.h / 2,
              d = Math.hypot(x - b.x, y - b.y) * 0.6;
            if (d < bd) {
              bd = d;
              tx = x;
              ty = y;
            }
          }
    }
    if (bd >= 300) return;
    const sp = Math.hypot(b.vx, b.vy),
      a = Math.atan2(b.vy, b.vx),
      diff = Math.atan2(ty - b.y, tx - b.x) - a;
    const turn = clamp(Math.atan2(Math.sin(diff), Math.cos(diff)), -b.homing, b.homing);
    b.vx = Math.cos(a + turn) * sp;
    b.vy = Math.sin(a + turn) * sp;
  }
  private collideBullet(b: Bullet): void {
    if (b.kind === 'wave') {
      if (!this.map.solidAt(b.x, b.y + 6) || this.map.solidAt(b.x, b.y - 6)) b.life = 0;
    } else if (
      !b.ghost &&
      (this.map.solidAt(b.x, b.y) || this.doors.some((d) => circleHits(b.x, b.y, 1, d)))
    ) {
      if (b.team === 'hero' && this.hitTile(b.x, b.y, b.dmg) && b.pierce) return;
      this.burst(b);
      return;
    }
    if (b.team === 'hero') this.heroBullet(b);
    else this.foeBullet(b);
  }
  private burst(b: Bullet): void {
    b.life = 0;
    if (b.splash) {
      if (b.team === 'hero') this.explode(b.x, b.y, b.splash, b.dmg, b.owner);
      else {
        this.emit('explode', b.x, b.y, b.splash);
        for (const p of this.alive) if (circleHits(b.x, b.y, b.splash, bodyRect(p))) this.hurt(p, 1, b.x);
      }
    } else this.emit('spark', b.x, b.y, 0, b.kind);
  }
  private heroBullet(b: Bullet): void {
    for (const p of this.props)
      if (p.shootable && !b.hit.has(p) && circleHits(b.x, b.y, b.r, p.rect)) {
        b.hit.add(p);
        p.hit(this, b.dmg);
        if (!b.pierce) {
          this.burst(b);
          return;
        }
      }
    for (const e of this.enemies) {
      if (!e.vulnerable || b.hit.has(e) || !circleHits(b.x, b.y, b.r, e.rect)) continue;
      b.hit.add(e);
      if (e.blocks(b)) {
        this.emit('clang', b.x, b.y);
        b.life = 0;
        return;
      }
      this.damageEnemy(e, b.dmg, b.x - b.vx, b.owner);
      this.emit('hit', b.x, b.y, 0, b.kind);
      if (!b.pierce) {
        this.burst(b);
        return;
      }
    }
    if (!this.boss?.active || b.hit.has(this.boss)) return;
    // Primero los puntos débiles: si una bala toca blindaje y núcleo, cuenta el núcleo.
    const boxes = this.boss.hitboxes().filter((h) => circleHits(b.x, b.y, b.r, h)),
      h = boxes.find((x) => x.weak) ?? boxes[0];
    if (!h) return;
    b.hit.add(this.boss);
    if (b.kind === 'flame') b.life = Math.min(b.life, 5);
    this.boss.damage(this, b.dmg * (h.weak ? 1 : 0.35), b.x, b.y, h.weak);
    if (!b.pierce) this.burst(b);
  }
  private foeBullet(b: Bullet): void {
    for (const p of this.alive) {
      if (p.shieldTouches(b.x, b.y, b.r)) {
        p.blockWithShield(this, b.x, b.y);
        b.life = 0;
        return;
      }
      const r = bodyRect(p),
        core: Rect = { x: r.x + 2, y: r.y + 4, w: r.w - 4, h: r.h - 6 };
      if (p.inv > 0 || !circleHits(b.x, b.y, b.r * 0.75, core)) continue;
      this.hurt(p, 1, b.x - b.vx * 4);
      this.burst(b);
      return;
    }
  }
  private updateBeams(): void {
    for (const b of this.beams) {
      b.t++;
      b.ang += b.spin;
      if (b.t === b.warn) this.emit('beam', b.x, b.y, b.ang);
      if (b.t <= b.warn) continue;
      for (const p of this.alive) {
        const dx = p.x - b.x,
          dy = p.y - p.h / 2 - b.y,
          along = dx * Math.cos(b.ang) + dy * Math.sin(b.ang),
          off = Math.abs(-dx * Math.sin(b.ang) + dy * Math.cos(b.ang));
        const reach = b.width / 2 + (Math.abs(Math.sin(b.ang)) * p.w + Math.abs(Math.cos(b.ang)) * p.h) * 0.4;
        if (along > 0 && along < b.len && off < reach) this.hurt(p, 1, p.x - dy);
      }
    }
    this.beams = this.beams.filter((b) => b.t < b.warn + b.live);
  }

  // --- Objetos ---
  drop(kind: ItemKind, x: number, y: number): void {
    this.items.push({ id: this.id(), kind, x, y, vy: -3.2, t: 0, still: false });
  }
  private updateItems(): void {
    for (const i of this.items) {
      i.t++;
      if (!i.still) {
        i.vy = Math.min(4, i.vy + 0.18);
        if (i.vy > 0 && this.floorAt(i.x, i.y + 8)) i.vy = 0;
        else i.y += i.vy;
      }
      for (const p of this.alive)
        if (Math.abs(p.x - i.x) < 20 && i.y > p.y - p.h - 10 && i.y < p.y + 12) {
          this.collect(p, i);
          break;
        }
    }
    this.items = this.items.filter((i) => i.t >= 0 && !(i.t > 900 && !i.still));
  }
  floorAt(x: number, y: number): boolean {
    const t = this.map.atPx(x, y);
    return TileMap.solid(t) || t === T.ONEWAY;
  }
  private collect(p: Player, i: Item): void {
    i.t = -1e9;
    if (WEAPON_IDS.includes(i.kind)) this.takeWeapon(p, i.kind as WeaponId);
    switch (i.kind) {
      case 'speed':
        p.haste = 900;
        break;
      case 'armor':
        p.armor = 3;
        break;
      case 'life':
        p.member.lives = Math.min(9, p.member.lives + 1);
        break;
      case 'heal':
        p.hp = Math.min(p.maxHp, p.hp + 2);
        break;
      case 'energy':
        p.energy = Math.min(100, p.energy + 40);
        break;
      case 'shard':
        this.stats.shards++;
        this.addScore(2500);
        break;
      case 'chip':
        p.energy = Math.min(100, p.energy + 3);
        this.addScore(50);
        break;
    }
    this.emit('item', i.x, i.y, p.index, i.kind);
  }
  private takeWeapon(p: Player, id: WeaponId): void {
    const m = p.member,
      own = m.weapons.findIndex((w) => w.id === id),
      slot = m.weapons[own];
    if (slot) {
      slot.level = Math.min(3, slot.level + 1);
      m.slot = own;
    } else if (m.weapons.length < 2) {
      m.weapons.push({ id, level: 1 });
      m.slot = 1;
    } else m.weapons[m.slot] = { id, level: 1 };
  }

  // --- Progreso: puntos de control, emboscadas y jefe ---
  private updateProgress(): void {
    const lead = this.alive.reduce<Player | null>((a, p) => (!a || p.x > a.x ? p : a), null);
    if (!lead) return;
    const next = this.level.checkpoints.findLastIndex(
      (c, i) => i > this.checkpoint && lead.x > c.x && Math.abs(lead.y - c.y) < 200,
    );
    if (next > this.checkpoint) {
      this.checkpoint = next;
      for (const p of this.alive) p.hp = Math.min(p.maxHp, p.hp + 1);
      const c = this.level.checkpoints[next] as Point;
      this.emit('checkpoint', c.x, c.y, next);
    }

    const i = this.pendingAmbush.find((k) => {
      const a = this.level.ambushes[k];
      return a && lead.x > a.x && Math.abs(lead.y - a.y) < 160;
    });
    if (this.mode === 'run' && i !== undefined) {
      this.mode = 'ambush';
      this.pendingAmbush = this.pendingAmbush.filter((k) => k !== i);
      this.waveQueue = [...(this.level.ambushes[i]?.waves ?? [])];
      this.emit('ambush', lead.x, lead.y);
    }
    if (this.mode === 'ambush' && !this.enemies.some((e) => e.ambush)) {
      const wave = this.waveQueue.shift();
      if (wave) for (const s of wave) this.spawn(s.type, s.x, s.y, true);
      else {
        this.mode = 'run';
        this.emit('ambushend', lead.x, lead.y);
      }
    }
    const a = this.level.arena;
    if (
      a &&
      this.mode === 'run' &&
      !this.boss &&
      lead.x > a.x + 70 &&
      this.alive.every((p) => p.x > a.x - 90)
    ) {
      this.mode = 'boss';
      this.enemies = this.enemies.filter((e) => e.x > a.x);
      for (const p of this.alive)
        if (p.x < a.x + 30) {
          p.x = a.x + 30;
          p.y = a.y;
          p.vy = 0;
        }
      this.boss = createBoss(
        this.def.boss,
        a.x + VIEW_W / 2,
        a.y,
        this.tuning.enemyHp * (this.players.length > 1 ? 1.45 : 1),
        this.tuning.rate,
      );
      this.emit('boss', this.boss.x, this.boss.y, 0, this.boss.name);
    }
    if (!a && lead.x > this.level.end.x - 10) this.done = 'exit';
  }
  spawn(type: EnemyId, x: number, y: number, ambush = false): Enemy {
    const e = new Enemy({ type, x, y, flip: false }, this.tuning.enemyHp);
    e.ambush = ambush;
    e.awake = true;
    // Nunca aparecer dentro de una pared: se busca hueco hacia arriba.
    if (ambush) for (let i = 0; i < 14 && this.map.blocked(e.rect, []); i++) e.y -= TILE;
    e.y0 = e.y;
    this.enemies.push(e);
    this.emit('spawn', x, y - e.h / 2, e.w);
    return e;
  }
  bossDefeated(): void {
    this.endTimer = 260;
    this.bullets = this.bullets.filter((b) => b.team === 'hero');
    this.beams = [];
    for (const e of this.enemies) {
      e.gone = true;
      this.emit('kill', e.x, e.y - e.h / 2, e.w, e.type);
    }
    this.enemies = [];
    this.addScore(10000);
  }

  // --- Cámara ---
  private get camMaxX(): number {
    return this.level.cols * TILE - VIEW_W;
  }
  private camTargetY(y: number): number {
    return clamp(y - 235, 0, Math.max(0, this.level.rows * TILE - VIEW_H));
  }
  snapCamera(p: Player | undefined = this.players[0]): void {
    if (!p) return;
    this.cam.x = clamp(p.x - 240, 0, this.camMaxX);
    this.cam.y = this.camTargetY(p.y);
  }
  /** Coloca a un jugador donde está su compañero, buscando un hueco en el que quepa. */
  private joinMate(p: Player, mate: Player): void {
    for (const dx of [0, -8, 8, -16, 16]) {
      p.place(mate.safe.x + dx, mate.safe.y);
      if (!this.map.blocked(bodyRect(p), this.doors)) return;
    }
    p.place(mate.x, mate.y);
  }
  /** Avance por el recorrido: índice del punto de paso más cercano. */
  private progressOf(p: Player): number {
    const d = (i: number): number =>
      Math.hypot((this.level.path[i]?.x ?? 0) - p.x, (this.level.path[i]?.y ?? 0) - p.y);
    return this.level.path.reduce((best, _, i) => (d(i) < d(best) ? i : best), 0);
  }
  /** Cooperativo: si la distancia ya no cabe en pantalla, el rezagado reaparece junto a su compañero. */
  private regroup(): void {
    const [a, b] = this.alive;
    if (!a || !b) {
      this.apart = 0;
      return;
    }
    const lost = this.mode !== 'run' && this.onScreen(a.x, a.y, 20) !== this.onScreen(b.x, b.y, 20);
    const far = lost || Math.abs(a.y - b.y) > 300 || Math.abs(a.x - b.x) > 590;
    this.apart = far ? this.apart + 1 : 0;
    if (this.apart < REGROUP_STEPS) return;
    const [lead, late] = this.progressOf(a) >= this.progressOf(b) ? [a, b] : [b, a];
    this.joinMate(late, lead);
    late.inv = Math.max(late.inv, 90);
    this.apart = 0;
    this.emit('respawn', late.x, late.y, late.index);
  }
  private updateCamera(): void {
    this.regroup();
    const ps = this.alive;
    if (!ps.length) return;
    if (this.mode === 'boss' && this.level.arena) {
      this.cam.x = lerp(this.cam.x, this.level.arena.x, 0.08);
      this.cam.y = lerp(this.cam.y, this.camTargetY(this.level.arena.y - 60), 0.08);
      return;
    }
    const mx = ps.reduce((s, p) => s + p.x + p.dir * 50, 0) / ps.length,
      my = ps.reduce((s, p) => s + p.y, 0) / ps.length;
    if (this.mode === 'run') {
      let x = lerp(this.cam.x, mx - VIEW_W / 2 + 20, 0.075);
      // En cooperativo la cámara no puede dejar a nadie fuera de pantalla.
      if (ps.length > 1)
        x = Math.min(
          Math.max(x, Math.max(...ps.map((p) => p.x)) - 620),
          Math.min(...ps.map((p) => p.x)) - 20,
        );
      this.cam.x = clamp(x, 0, this.camMaxX);
    }
    this.cam.y = lerp(
      this.cam.y,
      this.camTargetY(my),
      ps.some((p) => p.y > this.cam.y + 320 || p.y < this.cam.y + 60) ? 0.16 : 0.07,
    );
  }
}
