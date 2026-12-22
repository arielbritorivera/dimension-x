import Phaser from 'phaser';
import { foeOrigin } from '../art/foes';
import { AIMS, HERO_CELL, POSES, RUN_FRAMES } from '../art/heroes';
import { BULLET_COLOR, ITEM_COLOR } from '../art/objects';
import { mix } from '../art/forge';
import { THEMES, type Theme } from '../art/themes';
import { PART_TINT } from '../art/bosses';
import type { LevelDef } from '../content/campaign';
import { T, TILE, VIEW_H, VIEW_W, type Buttons, type GameEvent } from '../sim/types';
import { clamp } from '../sim/util';
import type { Player } from '../sim/player';
import type { World } from '../sim/world';
import type { Enemy } from '../sim/enemies';
import { EFFECTS, type Stage } from './effects';
import { FinalShader } from './final-shader';
import { Particles } from './particles';
import { heroFrame, levelSteps, propKey } from './textures';

export interface SceneHost {
  inputs(): Buttons[];
  onEvent(e: GameEvent, w: World): void;
  onTick(w: World): void;
  onDone(w: World): void;
  quality(): { shake: boolean; scan: boolean };
}
interface Lamp {
  x: number;
  y: number;
  r: number;
  color: number;
  life: number;
  age: number;
}
type Img = Phaser.GameObjects.Image;
const { ADD, MULTIPLY } = Phaser.BlendModes,
  STEP = 1000 / 60;

/** Dibuja la simulación. Nunca la modifica: solo la hace avanzar y la mira. */
export class GameScene extends Phaser.Scene implements Stage {
  theme: Theme = THEMES.neon;
  particles!: Particles;
  world: World | null = null;
  paused = false;
  private host!: SceneHost;
  private def: LevelDef | null = null;
  private shader!: FinalShader;
  private rt!: Phaser.GameObjects.RenderTexture;
  private lamp!: Img;
  private under!: Phaser.GameObjects.Graphics;
  private over!: Phaser.GameObjects.Graphics;
  private flashRect!: Phaser.GameObjects.Rectangle;
  private sky: Img | null = null;
  private layers: Phaser.GameObjects.TileSprite[] = [];
  private rays: Img[] = [];
  private scenery: Phaser.GameObjects.GameObject[] = [];
  private readonly sprites = new Map<object, Img>();
  private readonly halos = new Map<object, Img>();
  private bossImgs: Img[] = [];
  private bossFlash: Img[] = [];
  private readonly breaks = new Map<number, Img>();
  private beacons: Img[] = [];
  private ghosts: { img: Img; life: number }[] = [];
  private lamps: Lamp[] = [];
  private readonly frameLights: Lamp[] = [];
  private acc = 0;
  private frozen = 0;
  private slowed = 0;
  private shakePower = 0;
  private time2 = 0;
  private loading: (() => void)[] = [];
  private loadTotal = 0;
  private onReady: (() => void) | null = null;
  private onProgress: ((k: number) => void) | null = null;
  private runners: Img[] = [];

  constructor() {
    super('game');
  }
  init(data: { host: SceneHost }): void {
    this.host = data.host;
  }
  create(): void {
    this.particles = new Particles(this, 620, (x, y) => this.world?.map.solidAt(x, y) ?? false);
    this.under = this.add.graphics().setDepth(44);
    this.over = this.add.graphics().setDepth(61).setBlendMode(ADD);
    this.rt = this.add
      .renderTexture(0, 0, VIEW_W, VIEW_H)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(50)
      .setBlendMode(MULTIPLY);
    this.lamp = this.make.image({ key: 'soft', add: false }).setBlendMode(ADD);
    this.flashRect = this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, 0xffffff)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(90)
      .setAlpha(0)
      .setBlendMode(ADD);
    this.cameras.main.setPostPipeline(FinalShader);
    this.shader = this.cameras.main.getPostPipeline(FinalShader) as FinalShader;
    this.cameras.main.roundPixels = true;
    this.events.emit('ready');
  }

  // --- Efectos globales (interfaz Stage) ---
  shake(power: number): void {
    if (this.host.quality().shake) this.shakePower = Math.min(16, Math.max(this.shakePower, power));
  }
  freeze(steps: number): void {
    this.frozen = Math.max(this.frozen, steps);
  }
  slow(steps: number): void {
    this.slowed = Math.max(this.slowed, steps);
  }
  flash(color: number, alpha: number): void {
    this.flashRect.setFillStyle(color).setAlpha(this.host.quality().shake ? alpha : alpha * 0.25);
  }
  wave(x: number, y: number, power: number): void {
    const c = this.cameras.main;
    this.shader.wave = { x: (x - c.scrollX) / VIEW_W, y: 1 - (y - c.scrollY) / VIEW_H, r: 0, power };
  }
  chroma(power: number): void {
    this.shader.chroma = Math.max(this.shader.chroma, power);
  }
  glitch(power: number): void {
    if (this.host.quality().shake) this.shader.glitch = Math.max(this.shader.glitch, power);
  }
  light(x: number, y: number, r: number, color: number, life: number): void {
    this.lamps.push({ x, y, r, color, life, age: 0 });
  }
  popup(x: number, y: number, text: string, color: string): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'Orbitron',
        fontSize: '11px',
        color,
        stroke: '#05030d',
        strokeThickness: 3,
        resolution: 2,
      })
      .setOrigin(0.5)
      .setDepth(80);
    this.tweens.add({
      targets: t,
      y: y - 26,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  // --- Carga ---
  private wipe(): void {
    for (const m of [this.sprites, this.halos]) {
      for (const s of m.values()) s.destroy();
      m.clear();
    }
    for (const s of [
      ...this.bossImgs,
      ...this.bossFlash,
      ...this.breaks.values(),
      ...this.beacons,
      ...this.ghosts.map((g) => g.img),
      ...this.scenery,
      ...this.layers,
      ...this.rays,
      ...this.runners,
    ])
      s.destroy();
    this.bossImgs = [];
    this.bossFlash = [];
    this.breaks.clear();
    this.beacons = [];
    this.ghosts = [];
    this.scenery = [];
    this.layers = [];
    this.rays = [];
    this.runners = [];
    this.lamps = [];
    this.sky?.destroy();
    this.sky = null;
    this.particles.clear();
    this.under.clear();
    this.over.clear();
    this.world = null;
  }
  loadLevel(def: LevelDef, world: World, progress: (k: number) => void, ready: () => void): void {
    this.wipe();
    this.def = def;
    this.theme = THEMES[def.theme];
    this.loading = levelSteps(this.textures, def, world.level);
    this.loadTotal = this.loading.length;
    this.onProgress = progress;
    this.onReady = () => {
      this.build(world);
      this.world = world;
      this.paused = false;
      this.acc = 0;
      ready();
    };
  }
  private backdrop(): void {
    this.sky = this.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0).setDepth(0);
    for (const d of [0, 1, 2])
      this.layers.push(
        this.add
          .tileSprite(0, 0, VIEW_W, VIEW_H, `far${d}`)
          .setOrigin(0)
          .setScrollFactor(0)
          .setDepth(1 + d),
      );
    for (let i = 0; i < 4; i++)
      this.rays.push(
        this.add
          .image(60 + i * 180, -10, 'ray')
          .setOrigin(0.5, 0)
          .setScrollFactor(0)
          .setDepth(4)
          .setBlendMode(ADD)
          .setTint(this.theme.rays)
          .setAlpha(0.12),
      );
    this.shader.tint = [1, 1, 1];
    this.shader.bloom = this.theme === THEMES.frozen ? 0.5 : 1;
  }
  private build(w: World): void {
    this.backdrop();
    for (const k of this.textures.getTextureKeys())
      if (k.startsWith('ground-'))
        this.scenery.push(
          this.add
            .image(Number(k.slice(7)), 0, k)
            .setOrigin(0)
            .setDepth(10),
        );
    for (let r = 0; r < w.level.rows; r++)
      for (let c = 0; c < w.level.cols; c++)
        if (w.map.at(c, r) === T.BREAK)
          this.breaks.set(
            r * w.level.cols + c,
            this.add
              .image(c * TILE, r * TILE, 'break')
              .setOrigin(0)
              .setDepth(11),
          );
    this.beacons = w.level.checkpoints.map((p) =>
      this.add
        .image(p.x, p.y + 1, 'beacon-off')
        .setOrigin(0.5, 1)
        .setDepth(13),
    );
  }
  /** Fondo animado del menú: los tres héroes corren por la ciudad. */
  title(def: LevelDef, world: World, ready: () => void): void {
    this.loadLevel(
      def,
      world,
      () => {},
      () => {
        this.wipe();
        this.theme = THEMES[def.theme];
        this.backdrop();
        this.runners = (['nova', 'axel', 'titan'] as const).map((h, i) =>
          this.add
            .image(400 + i * 74, 318, `h-${h}`, 0)
            .setOrigin(HERO_CELL.ox / HERO_CELL.w, HERO_CELL.oy / HERO_CELL.h)
            .setScale(2)
            .setDepth(25)
            .setScrollFactor(0),
        );
        ready();
      },
    );
  }

  // --- Bucle ---
  override update(_t: number, delta: number): void {
    if (this.loading.length) {
      const until = performance.now() + 14;
      do this.loading.shift()?.();
      while (this.loading.length && performance.now() < until);
      this.onProgress?.(1 - this.loading.length / this.loadTotal);
      if (!this.loading.length) {
        const go = this.onReady;
        this.onReady = null;
        go?.();
      }
      return;
    }
    const w = this.world;
    this.acc = Math.min(this.acc + delta, STEP * 4);
    let steps = 0;
    while (this.acc >= STEP * 0.98) {
      this.acc -= STEP;
      steps++;
      this.time2++;
      if (this.paused) continue;
      if (this.frozen > 0) {
        this.frozen--;
        continue;
      }
      if (this.slowed > 0) {
        this.slowed--;
        if (this.time2 % 3) {
          this.particles.step();
          continue;
        }
      }
      this.particles.step();
      if (!w || w.done) continue;
      w.update(this.host.inputs());
      for (const e of w.events) {
        EFFECTS[e.type]?.(this, e, w);
        if (e.type === 'break') {
          this.breaks.get(e.n)?.destroy();
          this.breaks.delete(e.n);
        }
        if (e.type === 'ghost') this.ghost(w.players.find((p) => p.dash > 0));
        this.host.onEvent(e, w);
      }
      w.events.length = 0;
      this.weather(w);
      this.host.onTick(w);
      if (w.done) this.host.onDone(w);
    }
    if (!this.sky) return;
    this.decay(steps);
    if (w) this.draw(w);
    else this.drawTitle();
  }
  private decay(n: number): void {
    const s = this.shader;
    for (let i = 0; i < n; i++) {
      this.shakePower *= 0.88;
      s.chroma *= 0.9;
      s.glitch = Math.max(0, s.glitch - 0.03);
      s.wave.r += 0.028;
      s.wave.power *= 0.95;
      this.flashRect.alpha *= 0.86;
      for (const l of this.lamps) l.age++;
      for (const g of this.ghosts) g.life--;
    }
    s.scan = this.host.quality().scan ? 1 : 0;
    this.lamps = this.lamps.filter((l) => l.age < l.life);
    this.ghosts = this.ghosts.filter((g) => {
      g.img.setAlpha(Math.max(0, g.life / 26));
      if (g.life <= 0) g.img.destroy();
      return g.life > 0;
    });
  }
  private drawTitle(): void {
    const t = this.time2;
    this.layers.forEach((l, i) => {
      l.tilePositionX = t * [0.25, 0.7, 1.6][i]!;
    });
    this.rays.forEach((r, i) => {
      r.x = 60 + i * 180 + Math.sin(t * 0.004 + i) * 40;
    });
    this.under
      .clear()
      .setScrollFactor(0)
      .fillStyle(0x07060f)
      .fillRect(0, 317, VIEW_W, 44)
      .fillStyle(0x35e0ff)
      .fillRect(0, 317, VIEW_W, 1);
    for (let i = 0; i < 12; i++)
      this.under.fillStyle(0x1c2040).fillRect(((((i * 64 - t * 5) % 768) + 768) % 768) - 64, 326, 40, 3);
    this.runners.forEach((r, i) =>
      r.setFrame(heroFrame(2, POSES.run + (Math.floor(t * [0.36, 0.32, 0.27][i]! + i * 3) % RUN_FRAMES))),
    );
    if (t % 2 === 0)
      this.particles.add({
        tex: 'streak',
        x: Math.random() * 760,
        y: -10,
        vx: -3,
        vy: 11,
        life: 34,
        tint: 0x8aa0ff,
        s0: 0.8,
        s1: 0.8,
        a0: 0.4,
        rot: 1.83,
      });
    this.cameras.main.setScroll(0, 0);
    this.renderLights(0, 0, 0xb0b0d8);
  }

  private ghost(p: Player | undefined): void {
    if (!p) return;
    const src = this.sprites.get(p);
    if (!src || this.time2 % 2) return;
    const g = this.add
      .image(src.x, src.y, src.texture.key, src.frame.name)
      .setOrigin(src.originX, src.originY)
      .setFlip(src.flipX, src.flipY)
      .setTintFill(p.def.color)
      .setDepth(24)
      .setBlendMode(ADD);
    this.ghosts.push({ img: g, life: 16 });
  }
  private img(o: object, key: string, depth: number, map = this.sprites): Img {
    let s = map.get(o);
    if (!s) {
      s = this.add.image(0, 0, key).setDepth(depth);
      map.set(o, s);
    }
    return s;
  }
  private lit(x: number, y: number, r: number, color: number): void {
    this.frameLights.push({ x, y, r, color, life: 1, age: 0 });
  }

  private draw(w: World): void {
    const t = this.time2,
      cam = this.cameras.main,
      a = Math.random() * 6.28,
      sx = Math.round(w.cam.x + Math.cos(a) * this.shakePower * 0.6),
      sy = Math.round(w.cam.y + Math.sin(a) * this.shakePower * 0.6);
    cam.setScroll(sx, sy);
    this.under.setScrollFactor(1).clear();
    this.over.clear();
    this.layers.forEach((l, i) => {
      l.tilePositionX = Math.round(sx * [0.1, 0.26, 0.5][i]!);
    });
    this.rays.forEach((r, i) => {
      r.x = ((((60 + i * 180 - sx * 0.35) % 720) + 720) % 720) - 40;
      r.setAlpha(0.09 + Math.sin(t * 0.012 + i * 2) * 0.05);
    });
    const seen = new Set<object>();
    this.drawProps(w, t, seen);
    this.drawItems(w, t, seen);
    this.drawFoes(w, t, seen);
    this.drawBoss(w);
    for (const p of w.players) this.drawPlayer(w, p, t, seen);
    this.drawBullets(w, t, seen);
    this.drawBeams(w, t);
    this.drawLiquids(w, t);
    for (const m of [this.sprites, this.halos])
      for (const [o, s] of m)
        if (!seen.has(o)) {
          s.destroy();
          m.delete(o);
        }
    this.beacons.forEach((b, i) => {
      const on = i <= w.checkpoint;
      if (on && b.texture.key !== 'beacon-on') b.setTexture('beacon-on');
      b.setVisible(i > 0);
      if (i > 0 && w.onScreen(b.x, b.y, 80))
        this.lit(b.x, b.y - 46, on ? 80 : 46, on ? 0x7affb0 : this.theme.accent);
    });
    this.renderLights(sx, sy, this.def?.dark ? 0x343c66 : mix(this.theme.ambient, 0xffffff, 0.42));
  }

  private drawPlayer(w: World, p: Player, t: number, seen: Set<object>): void {
    if (p.state !== 'play') return;
    seen.add(p);
    const s = this.img(p, `h-${p.def.id}`, 25),
      tilt = Math.atan2(Math.sin(p.aim), Math.abs(Math.cos(p.aim))),
      row = clamp(Math.round((tilt * p.grav + Math.PI / 2) / (Math.PI / 4)), 0, AIMS.length - 1);
    const pose =
      p.dash > 0
        ? POSES.dash
        : p.slam
          ? POSES.crouch
          : !p.ground
            ? p.vy * p.grav < 0.5
              ? POSES.rise
              : POSES.fall
            : p.crouch
              ? POSES.crouch
              : Math.abs(p.vx) > 0.35
                ? POSES.run + (Math.floor(p.runPhase * 5.6) % RUN_FRAMES)
                : Math.floor(t / 13) % 4;
    s.setFrame(heroFrame(row, pose))
      .setOrigin(
        HERO_CELL.ox / HERO_CELL.w,
        p.grav === 1 ? HERO_CELL.oy / HERO_CELL.h : 1 - HERO_CELL.oy / HERO_CELL.h,
      )
      .setFlip(p.dir < 0, p.grav < 0)
      .setPosition(
        Math.round(p.x - Math.cos(p.aim) * (p.recoil > 2 ? 1 : 0)),
        Math.round(p.y + p.stepLift * p.grav),
      );
    // Si hay que voltear, el origen también se refleja para que los pies no se muevan.
    if (p.dir < 0) s.setOrigin(1 - HERO_CELL.ox / HERO_CELL.w, s.originY);
    // Parpadea sin volverse invisible: siempre hay que poder ver al héroe.
    s.setAlpha(p.inv > 0 && p.dash === 0 && t % 8 < 4 ? 0.72 : 1);
    const c = p.def.color,
      my = p.y - (p.h / 2) * p.grav;
    this.lit(p.x, my, this.def?.dark ? 215 : 170, mixWhite(c));
    if (p.muzzle > 0) {
      const g = p.gun(24);
      this.lit(g.x, g.y, 90, 0xffe0b0);
    }
    if (p.haste > 0 && Math.abs(p.vx) > 1 && t % 5 === 0)
      this.particles.add({
        tex: 'streak',
        x: p.x - p.dir * 12,
        y: my + (Math.random() - 0.5) * 30,
        vx: -p.dir * 2,
        life: 14,
        tint: 0x5affc8,
        s0: 1.4,
        s1: 0.3,
        rot: 0,
      });
    if (p.armor > 0)
      for (let i = 0; i < p.armor; i++) {
        const q = t * 0.06 + (i / p.armor) * 6.28;
        this.over.fillStyle(0x6a9aff, 0.9).fillCircle(p.x + Math.cos(q) * 24, my + Math.sin(q) * 9, 2.4);
      }
    if (p.shield > 0) {
      const r = 33 + Math.sin(t * 0.3),
        k = p.shield < 30 && t % 6 < 3 ? 0.35 : 1;
      this.over
        .fillStyle(0x35d6ff, 0.13 * k)
        .fillCircle(p.x, my, r)
        .lineStyle(2, 0x9af4ff, 0.9 * k)
        .strokeCircle(p.x, my, r);
      for (let i = 0; i < 6; i++) {
        const q = t * 0.04 + (i / 6) * 6.28;
        this.over
          .lineStyle(1, 0x35d6ff, 0.6 * k)
          .lineBetween(
            p.x + Math.cos(q) * r,
            my + Math.sin(q) * r,
            p.x + Math.cos(q + 1.05) * r * 0.62,
            my + Math.sin(q + 1.05) * r * 0.62,
          );
      }
      this.lit(p.x, my, 120, 0x35d6ff);
    }
    if (p.slam)
      this.particles.add({
        tex: 'streak',
        x: p.x + (Math.random() - 0.5) * 26,
        y: p.y - 40,
        vy: -3,
        life: 12,
        tint: 0xffa52e,
        s0: 1.6,
        s1: 0.4,
        rot: 1.57,
      });
    if (w.players.length > 1)
      this.over
        .fillStyle(p.index ? 0xffb03a : 0x6fe8ff, 0.9)
        .fillTriangle(p.x - 4, p.y - p.h - 14, p.x + 4, p.y - p.h - 14, p.x, p.y - p.h - 9);
    if (p.def.id === 'echo' && t % 9 === 0)
      this.particles.add({
        tex: 'px',
        x: p.x + (Math.random() - 0.5) * 20,
        y: my + (Math.random() - 0.5) * 36,
        vy: -0.6,
        life: 20,
        tint: 0x9dff4a,
        s0: 2,
        s1: 1,
      });
  }

  /** Un enemigo encima de un héroe recién golpeado se atenúa para no taparlo. */
  private coversHero(w: World, e: Enemy): boolean {
    return w.alive.some(
      (p) =>
        p.inv > 0 &&
        Math.abs(p.x - e.x) < (p.w + e.w) / 2 + 12 &&
        Math.abs(p.y - p.h / 2 - (e.y - e.h / 2)) < (p.h + e.h) / 2 + 6,
    );
  }

  private drawFoes(w: World, t: number, seen: Set<object>): void {
    for (const e of w.enemies) {
      if (!w.onScreen(e.x, e.y, 90)) continue;
      if (e.state === 'hidden') continue;
      seen.add(e);
      const s = this.img(e, `e-${e.type}`, 20),
        o = foeOrigin(e.type),
        attack = e.tell > 0 || ['shoot', 'leap', 'dive', 'charge', 'ready'].includes(e.state),
        left = e.dir < 0;
      const moving =
        Math.abs(e.vx) > 0.15 ||
        e.def.fly ||
        ['spitter', 'splitter', 'burrower', 'hopper', 'mite'].includes(e.type);
      s.setFrame(attack ? 6 + (Math.floor(t / 5) % 2) : moving ? Math.floor(t / 5 + e.x0) % 6 : 0)
        .setFlip(left, e.flip)
        .setOrigin(left ? 1 - o.x : o.x, e.flip ? 1 - o.y : o.y)
        .setPosition(Math.round(e.x), Math.round(e.flip ? e.y - e.h : e.y))
        .setAlpha(e.alpha * (this.coversHero(w, e) ? 0.45 : 1));
      if (e.type === 'talon')
        s.setRotation(e.state === 'dive' ? Math.atan2(e.vy, Math.abs(e.vx)) * e.dir * 0.6 : 0);
      if (e.flash > 0) s.setTintFill(0xffffff);
      else if (e.tell > 0 && t % 8 < 4) s.setTint(0xffb0a0);
      else if (e.state === 'daze') s.setTint(0x9090c0);
      else s.clearTint();
      const light = this.theme.skin.light,
        my = e.y - e.h * 0.62;
      this.lit(e.x, my, 78 + e.w, mix(light, 0xffffff, 0.65));
      if (e.type === 'turret' || e.type === 'drone' || e.type === 'jetter')
        this.over
          .lineStyle(3, light, 0.8)
          .lineBetween(
            e.x + Math.cos(e.aim) * 8,
            my + Math.sin(e.aim) * 8,
            e.x + Math.cos(e.aim) * 17,
            my + Math.sin(e.aim) * 17,
          );
      if (e.type === 'sniper' && e.t % 170 < 145 && e.t % 170 > 40)
        this.over
          .lineStyle(1, 0xff3a4a, e.tell > 0 ? 0.95 : 0.35)
          .lineBetween(e.x, my, e.x + Math.cos(e.aim) * 640, my + Math.sin(e.aim) * 640);
      if (e.tell > 0) {
        this.over.fillStyle(0xffffff, 0.9).fillCircle(e.x + e.dir * 12, my, 1 + (e.tell % 6) * 0.5);
        this.lit(e.x, my, 100, 0xff6a5a);
      }
      if (e.type === 'jetter' && t % 3 === 0)
        this.particles.add({
          tex: 'soft',
          x: e.x - e.dir * 6,
          y: e.y - 16,
          vy: 2.4,
          life: 12,
          tint: 0xffa52e,
          s0: 0.16,
          s1: 0.04,
        });
    }
  }

  private drawBoss(w: World): void {
    const b = w.boss,
      parts = b?.parts ?? [],
      tint = PART_TINT[this.def?.boss ?? ''] ?? 0xffffff;
    for (let i = 0; i < Math.max(parts.length, this.bossImgs.length); i++) {
      const p = parts[i];
      let s = this.bossImgs[i],
        f = this.bossFlash[i];
      if (!p) {
        s?.setVisible(false);
        f?.setVisible(false);
        continue;
      }
      if (!s || !f) {
        s = this.add.image(0, 0, p.tex).setDepth(22);
        f = this.add.image(0, 0, p.tex).setDepth(23).setBlendMode(ADD);
        this.bossImgs[i] = s;
        this.bossFlash[i] = f;
      }
      for (const q of [s, f])
        q.setTexture(p.tex)
          .setPosition(Math.round(p.x), Math.round(p.y))
          .setRotation(p.rot)
          .setScale(p.sx, p.sy)
          .setVisible(true)
          .setDepth((q === f ? 22.5 : 22) + i * 0.01);
      const dying = (b?.dying ?? 0) > 0 && this.time2 % 6 < 3;
      s.setAlpha(p.alpha);
      f.setAlpha(((b?.flash ?? 0) > 0 && p.weak ? 0.6 : dying ? 0.8 : 0) * p.alpha);
      if (p.glow) {
        this.lit(p.x, p.y, 70 + p.glow * 45, tint);
        if (p.weak) {
          const h = this.img(p.tex as unknown as object, 'soft', 60, this.bossGlow);
          h.setPosition(p.x, p.y)
            .setTint(tint)
            .setBlendMode(ADD)
            .setScale(0.5 + p.glow * 0.18 + Math.sin(this.time2 * 0.12) * 0.05)
            .setAlpha(0.3 * p.alpha)
            .setVisible(true);
        }
      }
      this.lit(p.x, p.y, 130, 0x9aa2bc);
    }
    if (!parts.length) for (const h of this.bossGlow.values()) h.setVisible(false);
  }
  private readonly bossGlow = new Map<object, Img>();

  private drawBullets(w: World, t: number, seen: Set<object>): void {
    for (const b of w.bullets) {
      seen.add(b);
      const c = BULLET_COLOR[b.kind],
        s = this.img(b, `b-${b.kind}`, 58),
        h = this.img(b, 'soft', 57, this.halos),
        spin = ['orb', 'arc', 'spore', 'bomb'].includes(b.kind);
      s.setPosition(b.x, b.y)
        .setRotation(b.kind === 'wave' ? 0 : spin ? t * 0.1 : Math.atan2(b.vy, b.vx))
        .setFlipX(b.kind === 'wave' && b.vx < 0);
      if (b.kind === 'flame')
        s.setScale(0.5 + b.age * 0.075)
          .setAlpha(Math.min(1, b.life / 9))
          .setBlendMode(ADD)
          .setTint(b.age < 6 ? 0xffffff : 0xffb070);
      if (b.kind === 'fire') s.setScale(0.9 + Math.sin(t * 0.5 + b.id) * 0.15);
      if (b.kind === 'orb') s.setScale(1 + Math.sin(t * 0.35 + b.id) * 0.12);
      h.setPosition(b.x, b.y)
        .setTint(c)
        .setBlendMode(ADD)
        .setAlpha(0.5)
        .setScale((b.r + 9) / 40);
      if (t % 2 === b.id % 2) this.lit(b.x, b.y, 58 + b.r * 3, c);
      else this.lit(b.x, b.y, 58, c);
      if ((b.kind === 'rocket' || b.kind === 'missile') && t % 2 === 0)
        this.particles.add({
          tex: 'puff',
          x: b.x - b.vx * 1.6,
          y: b.y - b.vy * 1.6,
          life: 22,
          tint: 0x8a8494,
          s0: 0.25,
          s1: 0.7,
          a0: 0.55,
          add: false,
          depth: 45,
        });
      if (['counter', 'laser', 'cannon'].includes(b.kind))
        this.particles.add({ tex: 'px', x: b.x, y: b.y, life: 10, tint: c, s0: 2, s1: 0.5 });
    }
  }
  private drawBeams(w: World, t: number): void {
    const g = this.over;
    for (const b of w.beams) {
      const x2 = b.x + Math.cos(b.ang) * b.len,
        y2 = b.y + Math.sin(b.ang) * b.len;
      if (b.t <= b.warn) {
        const k = b.t / b.warn;
        g.lineStyle(1 + k * 2, b.tint, 0.3 + (t % 6 < 3 ? 0.35 : 0) + k * 0.2).lineBetween(b.x, b.y, x2, y2);
        if (b.width > 20) g.lineStyle(b.width * k, b.tint, 0.1).lineBetween(b.x, b.y, x2, y2);
        continue;
      }
      const k = Math.min(1, (b.t - b.warn) / 4) * Math.min(1, (b.warn + b.live - b.t) / 6),
        ww = b.width * k * (1 + Math.sin(t * 0.9) * 0.12);
      g.lineStyle(ww * 2.4, b.tint, 0.22)
        .lineBetween(b.x, b.y, x2, y2)
        .lineStyle(ww * 1.2, b.tint, 0.8)
        .lineBetween(b.x, b.y, x2, y2)
        .lineStyle(ww * 0.5, 0xffffff, 1)
        .lineBetween(b.x, b.y, x2, y2);
      for (let i = 0; i < 9; i++)
        this.lit(b.x + Math.cos(b.ang) * i * 55, b.y + Math.sin(b.ang) * i * 55, 120, b.tint);
    }
  }
  private drawItems(w: World, t: number, seen: Set<object>): void {
    for (const i of w.items) {
      if (!w.onScreen(i.x, i.y, 40)) continue;
      seen.add(i);
      const c = ITEM_COLOR[i.kind],
        y = Math.round(i.y - 4 + Math.sin(t * 0.07 + i.x) * 2.5),
        s = this.img(i, `i-${i.kind}`, 19).setPosition(Math.round(i.x), y);
      s.setScale(i.kind === 'chip' ? Math.abs(Math.cos(t * 0.05 + i.x)) * 0.8 + 0.2 : 1, 1);
      this.img(i, 'soft', 56, this.halos)
        .setPosition(i.x, y)
        .setTint(c)
        .setBlendMode(ADD)
        .setScale(i.kind === 'chip' ? 0.2 : 0.55)
        .setAlpha(0.42 + Math.sin(t * 0.1) * 0.1);
      this.lit(i.x, y, i.kind === 'chip' ? 34 : 90, c);
      if (!i.still && i.t > 760) s.setAlpha(t % 8 < 4 ? 0.3 : 1);
    }
  }

  private drawProps(w: World, t: number, seen: Set<object>): void {
    const g = this.over,
      acc = this.theme.accent;
    for (const p of w.props) {
      if (p.gone || p.kind === 'sign' || !w.onScreen(p.x, p.y, Math.max(p.w, p.h) + 60)) continue;
      const left = p.x - p.w / 2;
      if (p.kind === 'flip') {
        g.fillStyle(0xff4fc0, 0.05).fillRect(left, p.y - p.h, p.w, p.h);
        for (let i = 0; i < p.w / 24; i++) {
          const y = p.h - ((t * 1.4 + i * 53) % p.h);
          g.fillStyle(0xff8ad8, 0.5).fillTriangle(
            left + i * 24 + 8,
            p.y - p.h + y,
            left + i * 24 + 16,
            p.y - p.h + y,
            left + i * 24 + 12,
            p.y - p.h + y - 7,
          );
        }
        g.lineStyle(1, 0xff4fc0, 0.6)
          .lineBetween(left, p.y - p.h, left, p.y)
          .lineBetween(left + p.w, p.y - p.h, left + p.w, p.y);
        this.lit(p.x, p.y - p.h / 2, 260, 0xa03a80);
        continue;
      }
      if (p.kind === 'well') {
        g.fillStyle(0x6ac8ff, 0.08).fillRect(left, p.y - p.h, p.w, p.h);
        for (let i = 0; i < 12; i++) {
          const y = (t * 2.6 + i * 41) % p.h;
          g.lineStyle(1.5, 0x9ae0ff, 0.6 * (1 - y / p.h)).lineBetween(
            left + ((i * 29) % p.w),
            p.y - y,
            left + ((i * 29) % p.w),
            p.y - y - 14,
          );
        }
        this.lit(p.x, p.y - p.h / 2, 200, 0x4a90d0);
        continue;
      }
      if (p.kind === 'portal' || p.kind === 'rift') {
        const c = p.kind === 'rift' ? 0x9dff4a : 0xc05aff;
        for (let i = 0; i < 4; i++)
          g.lineStyle(2, i % 2 ? 0xffffff : c, 0.85 - i * 0.18).strokeEllipse(
            p.x,
            p.y - 26,
            (22 - i * 5) * (1 + Math.sin(t * 0.1 + i) * 0.12),
            52 - i * 11,
          );
        g.fillStyle(c, 0.25).fillEllipse(p.x, p.y - 26, 20, 48);
        if (t % 4 === 0)
          this.particles.add({
            tex: 'px',
            x: p.x + (Math.random() - 0.5) * 50,
            y: p.y - 26 + (Math.random() - 0.5) * 70,
            life: 24,
            tint: c,
            s0: 2,
            s1: 0.4,
          });
        this.lit(p.x, p.y - 26, 150, c);
        continue;
      }
      if (p.kind === 'pool') continue;
      seen.add(p);
      const s = this.img(p, propKey(p.kind, p.spec.w, p.spec.h), 14)
        .setOrigin(0.5, 1)
        .setAlpha(1)
        .setPosition(Math.round(p.x), Math.round(p.y + 2));
      switch (p.kind) {
        case 'mover':
          s.setOrigin(0.5, 0).setY(Math.round(p.y - 2));
          this.lit(p.x, p.y + 8, 80, acc);
          break;
        case 'crumble':
          s.setOrigin(0.5, 0)
            .setY(p.y - 2)
            .setX(p.on ? p.x + (t % 4 < 2 ? 1 : -1) : p.x)
            .setAlpha(p.timer > 0 && !p.on ? 0.12 : 1);
          break;
        case 'phase': {
          const f = p.fading;
          s.setOrigin(0.5, 0)
            .setY(p.y - 2)
            .setAlpha(f >= 1 ? 0.13 : f > 0 ? (t % 6 < 3 ? 0.35 : 0.9) : 0.95)
            .setDepth(56);
          if (f < 1) this.lit(p.x, p.y, 110, acc);
          break;
        }
        case 'crusher':
          s.setOrigin(0.5, 1).setY(p.y + p.reach + 2);
          this.under
            .fillStyle(0x2a2d38)
            .fillRect(p.x - 7, p.y, 14, Math.max(0, p.reach - 50))
            .fillStyle(0x6a7080)
            .fillRect(p.x - 5, p.y, 3, Math.max(0, p.reach - 50));
          this.lit(p.x, p.y + p.reach - 34, 60, 0xff4a3a);
          break;
        case 'jet':
          if (p.reach > 0) {
            const n = p.reach > 10 ? 3 : 1;
            for (let i = 0; i < n; i++)
              this.particles.add({
                tex: 'soft',
                x: p.x + (Math.random() - 0.5) * 12,
                y: p.y - 8,
                vx: (Math.random() - 0.5) * 0.5,
                vy: p.reach > 10 ? -p.h / 17 - Math.random() * 1.5 : -1,
                life: p.reach > 10 ? 18 : 8,
                tint: Math.random() < 0.4 ? 0xffe08a : 0xff6a1f,
                s0: p.reach > 10 ? 0.34 : 0.14,
                s1: 0.08,
                a0: 0.9,
              });
            this.lit(p.x, p.y - p.reach / 2, 60 + p.reach, 0xff7a2a);
          }
          break;
        case 'door':
          s.setCrop(0, p.vy, s.width, s.height);
          s.setY(p.y + 2 - p.vy);
          if (p.vy >= p.h - 4) s.setVisible(false);
          this.lit(p.x, p.y - 40, 90, acc);
          break;
        case 'switch':
          if (p.on) s.setTint(0x7affb0);
          this.lit(p.x, p.y - 26, 90, p.on ? 0x7affb0 : 0xff4a4a);
          break;
        case 'lamp': {
          const k = p.timer > 0 ? Math.min(1, p.timer / 120) : 0;
          s.setTint(k > 0 ? 0xffffff : 0x8088b0);
          this.lit(p.x, p.y - 24, 70 + k * 330, 0x9af0ff);
          if (k > 0) this.lit(p.x, p.y - 24, 200 * k, 0xffffff);
          break;
        }
        case 'chrono':
          this.lit(p.x, p.y - 24, 90, 0xffe08a);
          if (p.timer > 0) {
            const r = 135 * Math.min(1, p.timer / 20, (420 - p.timer) / 10 + 0.1);
            g.fillStyle(0xffe08a, 0.07)
              .fillCircle(p.x, p.y - 20, r)
              .lineStyle(1.5, 0xffe08a, 0.7)
              .strokeCircle(p.x, p.y - 20, r);
            for (let i = 0; i < 12; i++) {
              const q = t * 0.006 + (i / 12) * 6.28;
              g.lineStyle(1, 0xffe08a, 0.6).lineBetween(
                p.x + Math.cos(q) * (r - 9),
                p.y - 20 + Math.sin(q) * (r - 9),
                p.x + Math.cos(q) * r,
                p.y - 20 + Math.sin(q) * r,
              );
            }
            this.lit(p.x, p.y - 20, 260, 0xffe08a);
          }
          break;
        case 'icicle':
          s.setX(p.on && p.timer > 0 ? p.x + (t % 4 < 2 ? 1 : -1) : p.x);
          break;
        case 'barrel':
          this.lit(p.x, p.y - 14, 40, 0xff6a4a);
          break;
        case 'pod':
          s.setScale(1 + Math.sin(t * 0.06) * 0.04, 1 - Math.sin(t * 0.06) * 0.04);
          this.lit(p.x, p.y - 20, 100, 0x9aff4a);
          break;
        case 'pad':
          this.lit(p.x, p.y - 6, 70, acc);
          break;
        default:
          break;
      }
    }
  }
  private drawLiquids(w: World, t: number): void {
    const fill = (x: number, y: number, ww: number, h: number, c: number, top: number): void => {
      this.under.fillStyle(c, 0.88);
      for (let i = 0; i < ww; i += 4) {
        const q = Math.sin((x + i) * 0.05 + t * 0.07) * 2 + Math.sin((x + i) * 0.11 - t * 0.05) * 1.4;
        this.under.fillRect(x + i, y + q, 4, h - q);
      }
      this.under.fillStyle(top, 1);
      for (let i = 0; i < ww; i += 4) {
        const q = Math.sin((x + i) * 0.05 + t * 0.07) * 2 + Math.sin((x + i) * 0.11 - t * 0.05) * 1.4;
        this.under.fillRect(x + i, y + q, 4, 3);
      }
      for (let i = 20; i < ww; i += 70) this.lit(x + i, y, 130, top);
      if (t % 7 === 0)
        this.particles.add({
          tex: 'px',
          x: x + Math.random() * ww,
          y,
          vy: -1 - Math.random(),
          life: 30,
          tint: top,
          s0: 2,
          s1: 0.6,
        });
    };
    for (const p of w.props)
      if (p.kind === 'pool' && p.reach > 2 && w.onScreen(p.x, p.y, p.w))
        fill(p.x - p.w / 2, p.y - p.reach, p.w, p.reach, 0x4a9a1a, 0xc8ff5a);
    const l = w.level.lava;
    if (l && w.lavaY < w.cam.y + VIEW_H + 20) {
      const x0 = Math.max(l.from - 60, w.cam.x),
        x1 = Math.min(l.to + 26, w.cam.x + VIEW_W);
      if (x1 > x0) fill(x0, w.lavaY, x1 - x0, w.cam.y + VIEW_H + 20 - w.lavaY, 0xd8400a, 0xffd25a);
    }
  }

  /** Partículas de ambiente según la dimensión. */
  private weather(w: World): void {
    const R = Math.random,
      x = w.cam.x + R() * (VIEW_W + 160) - 40,
      y = w.cam.y + R() * VIEW_H,
      top = w.cam.y - 8,
      P = this.particles,
      n = this.time2;
    switch (this.theme.weather) {
      case 'spores':
        if (n % 6 === 0)
          P.add({
            tex: 'px',
            x,
            y,
            vx: -0.2,
            vy: -0.25 - R() * 0.3,
            life: 120,
            tint: 0xffe08a,
            s0: 1.4,
            s1: 0.6,
            a0: 0.8,
          });
        break;
      case 'rain':
        for (let i = 0; i < 2; i++)
          P.add({
            tex: 'streak',
            x: x + R() * 200,
            y: top,
            vx: -2.4,
            vy: 10.5,
            life: 38,
            tint: 0x8ab0ff,
            s0: 0.9,
            s1: 0.9,
            a0: 0.34,
            rot: 1.8,
          });
        break;
      case 'dust':
        if (n % 9 === 0)
          P.add({
            tex: 'px',
            x,
            y,
            vx: (R() - 0.5) * 0.3,
            vy: -0.1,
            life: 140,
            tint: 0x9af0ff,
            s0: 1,
            s1: 0.5,
            a0: 0.6,
          });
        break;
      case 'sparks':
        if (n % 26 === 0)
          P.burst(
            5,
            2.6,
            { tex: 'streak', x, y: top + R() * 120, g: 0.12, life: 34, tint: 0xffc05a, s0: 0.7, s1: 0.2 },
            1.57,
            2,
          );
        break;
      case 'sand': {
        const k = Math.abs(w.wind);
        if (n % (k > 0.2 ? 1 : 4) === 0)
          P.add({
            tex: 'streak',
            x: x + 80,
            y,
            vx: -3 - k * 8,
            vy: 0.3,
            life: 60,
            tint: 0xffd8a0,
            s0: 1 + k,
            s1: 0.8,
            a0: 0.3 + k * 0.3,
            rot: 0,
          });
        break;
      }
      case 'snow':
        if (n % 3 === 0)
          P.add({
            tex: 'px',
            x: x + 60,
            y: top,
            vx: -0.8 - R(),
            vy: 1.2 + R(),
            life: 260,
            tint: 0xffffff,
            s0: 1 + R() * 0.5,
            s1: 1,
            a0: 0.8,
          });
        break;
      case 'embers':
        if (n % 4 === 0)
          P.add({
            tex: 'px',
            x,
            y: w.cam.y + VIEW_H,
            vx: (R() - 0.5) * 0.9,
            vy: -1.4 - R() * 1.6,
            life: 130,
            tint: R() < 0.5 ? 0xff7a2a : 0xffc05a,
            s0: 1.6,
            s1: 0.4,
          });
        break;
      case 'bubbles':
        if (n % 10 === 0)
          P.add({ tex: 'px', x, y, vy: -0.6, life: 80, tint: 0xa6ff4a, s0: 1.4, s1: 0.4, a0: 0.6 });
        break;
      case 'stars':
        if (n % 14 === 0)
          P.add({ tex: 'px', x, y, vx: -0.3, life: 120, tint: 0xc8d8ff, s0: 1, s1: 0.4, a0: 0.7 });
        break;
      case 'glyphs':
        if (n % 7 === 0)
          P.add({
            tex: R() < 0.5 ? 'px' : 'streak',
            x,
            y,
            vy: -0.8,
            life: 70,
            tint: R() < 0.6 ? this.theme.accent : this.theme.top,
            s0: 1.4,
            s1: 0.3,
            a0: 0.7,
            rot: 1.57,
          });
        break;
    }
  }

  /** Mapa de luz: se pinta la penumbra y se le suman focos; después multiplica toda la escena. */
  private renderLights(sx: number, sy: number, ambient: number): void {
    const rt = this.rt;
    rt.fill(ambient, 1);
    rt.beginDraw();
    let n = 0;
    for (const l of [...this.lamps, ...this.frameLights]) {
      const x = l.x - sx,
        y = l.y - sy;
      if (x < -l.r || y < -l.r || x > VIEW_W + l.r || y > VIEW_H + l.r || n++ > 110) continue;
      this.lamp
        .setTint(l.color)
        .setScale((l.r * (1 - (l.age / l.life) * 0.5)) / 64)
        .setAlpha(0.62 * (1 - l.age / l.life));
      rt.batchDraw(this.lamp, x, y);
    }
    rt.endDraw();
    this.frameLights.length = 0;
  }
  debugStats(): { lights: number; sprites: number } {
    return { lights: this.lamps.length, sprites: this.sprites.size };
  }
}
/** Aclara el color del héroe para que su luz no tiña demasiado el escenario. */
const mixWhite = (c: number): number => {
  const f = (v: number): number => Math.round(v + (255 - v) * 0.72);
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
