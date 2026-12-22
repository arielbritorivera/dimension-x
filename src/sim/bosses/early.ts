// Jefes de las dimensiones 1 a 5.
import type { Player } from '../player';
import { clamp, lerp, approach } from '../util';
import type { World } from '../world';
import { Boss, INTRO_STEPS, part, type Part } from './boss';

/** 1. Tiranosaurio con implantes: enseña a leer avisos y a saltar ondas. */
export class TyrantRex extends Boss {
  readonly name = 'TYRANT MK-I';
  private step0 = 0;
  private lunge = 0;
  private jaw = 0;
  private lift = 0;
  private aim = 0;
  protected override entrance(): void {
    this.x = lerp(this.cx + 470, this.cx + 190, clamp(this.t / 120, 0, 1));
    this.step0 = this.t * 0.1;
    this.jaw = this.t > 118 && this.t < 165 ? 1 : 0;
  }
  protected think(w: World, p: Player): void {
    if (this.t === INTRO_STEPS + 1) w.emit('roar', this.x, this.y);
    this.lunge = approach(this.lunge, 0, 3);
    this.jaw = approach(this.jaw, 0, 0.06);
    this.lift = approach(this.lift, 0, 4);
    switch (this.state) {
      case 'idle':
        if (this.st % 30 === 1) this.face(p);
        if (Math.abs(p.x - this.x) > 120) {
          this.x += this.dir * 1.1;
          this.step0 += 0.09;
        }
        if (this.st % 34 === 0) w.emit('stepheavy', this.x, this.y);
        if (this.rest(75)) {
          this.face(p);
          this.next(
            w,
            Math.abs(p.x - this.x) < 190
              ? ['bite', 'stomp', 'breath']
              : ['stomp', 'breath', 'rush', ...(this.rage > 0.4 ? ['pack'] : [])],
          );
        }
        break;
      case 'bite':
        this.jaw = this.st < 40 ? 1 : 0;
        if (this.st < 36) this.lunge = -14;
        if (this.st === 40) w.emit('bite', this.x, this.y - 80);
        if (this.st >= 40 && this.st < 58) {
          this.lunge = 62;
          this.x += this.dir * 2;
        }
        if (this.st > 85) this.go('idle');
        break;
      case 'stomp': {
        const n = this.rage > 0.5 ? 3 : 2,
          k = this.st % 52;
        if (k < 30) this.lift = Math.min(34, this.lift + 6);
        if (k === 36) {
          this.waves(w, this.x + this.dir * 24, 3.1 + this.rage);
        }
        if (this.st >= n * 52) this.go('idle');
        break;
      }
      case 'breath':
        this.jaw = 1;
        if (this.st === 1) {
          this.aim = this.angle(p, this.x + this.dir * 80, this.y - 108);
          w.emit('charge', this.x, this.y - 100);
        }
        if (this.st > 38 && this.st < 100 && this.st % 4 === 0) {
          this.aim += clamp(
            Math.sin(this.angle(p, this.x + this.dir * 80, this.y - 108) - this.aim),
            -0.035,
            0.035,
          );
          this.shot(w, this.x + this.dir * 88, this.y - 104, this.aim + w.rng.range(-0.08, 0.08), 4.3, {
            kind: 'fire',
            r: 8,
            life: 95,
          });
          w.emit('flameburst', this.x + this.dir * 88, this.y - 104, this.aim);
        }
        if (this.st > 125) this.go('idle');
        break;
      case 'rush':
        if (this.st < 36) {
          this.lunge = -18;
          this.jaw = 1;
        } else {
          this.x += this.dir * 4.6;
          this.step0 += 0.3;
          if (this.st % 10 === 0) w.emit('stepheavy', this.x, this.y);
        }
        if (this.st > 112 || (this.st > 40 && (this.x < this.left + 80 || this.x > this.left + 560)))
          this.go('idle');
        break;
      case 'pack':
        this.jaw = 1;
        if (this.st === 20) {
          w.emit('roar', this.x, this.y);
          w.spawn('raptor', this.left + 10, this.floor);
          w.spawn('raptor', this.left + 630, this.floor);
        }
        if (this.st > 70) this.go('idle');
        break;
    }
    this.x = clamp(this.x, this.left + 70, this.left + 570);
  }
  override portrait(): Part[] {
    this.x = this.y = 0;
    this.dir = 1;
    this.jaw = 1;
    this.step0 = -0.35; // A medio paso: se distinguen las dos patas.
    return this.pose();
  }
  protected pose(): Part[] {
    const { x, y, dir: d } = this,
      s = Math.sin(this.step0 * Math.PI),
      bob = Math.sin(this.t * 0.05) * 1.5 + Math.abs(s) * 2,
      hx = x + d * (62 + this.lunge),
      hy = y - 118 + bob + (this.lunge > 20 ? 26 : 0);
    return [
      part('rex-tail', x - d * 74, y - 82 + bob, { sx: d, rot: Math.sin(this.t * 0.04) * 0.08 * d }),
      part('rex-leg', x - d * 6 + s * 16 * d, y - 34 - Math.max(0, -s) * 9, { sx: d, rot: s * 0.22 * d }),
      part('rex-body', x, y - 82 + bob, { sx: d, hit: { w: 104, h: 58 }, rot: -this.lift * 0.003 * d }),
      part('rex-leg', x + d * 14 - s * 16 * d, y - 34 - Math.max(0, s) * 9 - this.lift, {
        sx: d,
        rot: -s * 0.22 * d,
        hit: { w: 28, h: 60 },
      }),
      part('rex-jaw', hx + d * 8, hy + 19 + this.jaw * 9, { sx: d, rot: this.jaw * 0.32 * d }),
      part('rex-head', hx, hy, {
        sx: d,
        rot: -this.jaw * 0.12 * d,
        hit: { w: 72, h: 44, ox: 8 },
        weak: true,
        glow: 1,
      }),
    ];
  }
}

/** 2. Cañonera policial: domina el aire, obliga a disparar hacia arriba. */
export class Warden extends Boss {
  readonly name = 'WARDEN-9';
  private vx = 0;
  private aim = Math.PI / 2;
  private tx = 0;
  private ty = 0;
  protected override entrance(): void {
    this.y = lerp(this.floor - 460, this.floor - 205, clamp(this.t / 110, 0, 1));
    this.tx = this.cx;
  }
  protected think(w: World, p: Player): void {
    const gx = this.x,
      gy = this.y + 26;
    this.aim = lerp(this.aim, this.angle(p, gx, gy), 0.08);
    this.ty = this.floor - 205;
    switch (this.state) {
      case 'idle':
        this.tx = clamp(p.x + Math.sin(this.t * 0.02) * 160, this.left + 90, this.left + 550);
        if (this.rest(70))
          this.next(w, ['burst', 'missiles', 'sweep', 'bombs', ...(this.rage > 0.5 ? ['drones'] : [])]);
        break;
      case 'burst':
        if (this.st > 24 && this.st < 100 && this.st % 9 === 0) {
          this.shot(w, gx, gy, this.aim, 3.7, { kind: 'dart' });
          w.emit('foefire', gx, gy, this.aim, 'dart');
        }
        if (this.st > 115) this.go('idle');
        break;
      case 'missiles':
        if (this.st % 18 === 0 && this.st < 74) {
          const s = (this.st / 18) % 2 ? 1 : -1;
          this.shot(w, this.x + s * 62, this.y, -Math.PI / 2 + s * 0.9, 2.5, {
            kind: 'missile',
            homing: 0.032,
            splash: 26,
            life: 230,
          });
          w.emit('launch', this.x + s * 62, this.y);
        }
        if (this.st > 120) this.go('idle');
        break;
      case 'sweep': {
        const side = this.dir;
        this.tx = this.cx - side * 250;
        this.ty = this.floor - 232;
        if (this.st === 56)
          w.beam(this.x, this.y + 30, Math.PI / 2, {
            warn: 34,
            live: 118,
            width: 20,
            tint: 0xff3f6a,
            len: 260,
          });
        if (this.st > 90) this.tx = this.x + side * 60;
        for (const b of w.beams)
          if (this.st > 56) {
            b.x = this.x;
            b.y = this.y + 30;
          }
        if (this.st > 208) {
          this.dir = this.dir === 1 ? -1 : 1;
          this.go('idle');
        }
        break;
      }
      case 'bombs':
        this.tx = this.cx + Math.sin(this.st * 0.045) * 260;
        if (this.st % 24 === 12)
          w.shoot({
            kind: 'bomb',
            team: 'foe',
            x: this.x,
            y: this.y + 34,
            vx: 0,
            vy: 1,
            g: 0.1,
            r: 7,
            splash: 34,
          });
        if (this.st > 140) this.go('idle');
        break;
      case 'drones':
        if (this.st === 20) {
          w.spawn('drone', this.x - 60, this.y);
          w.spawn('drone', this.x + 60, this.y);
        }
        if (this.st > 60) this.go('idle');
        break;
    }
    const slow = this.state === 'sweep' && this.st > 90 ? 2.9 : 4.2;
    this.vx = clamp(this.vx + clamp((this.tx - this.x) * 0.006, -0.16, 0.16), -slow, slow) * 0.97;
    this.x = clamp(this.x + this.vx, this.left + 60, this.left + 580);
    this.y = lerp(this.y, this.ty + Math.sin(this.t * 0.05) * 6, 0.05);
  }
  protected pose(): Part[] {
    const tilt = this.vx * 0.05,
      { x, y } = this;
    return [
      part('warden-gun', x, y + 26, { rot: this.aim }),
      part('warden-pod', x - 66, y + 2 - tilt * 60, { rot: tilt * 2 + 0.05, glow: 2 }),
      part('warden-pod', x + 66, y + 2 + tilt * 60, { rot: tilt * 2 - 0.05, sx: -1, glow: 2 }),
      part('warden-body', x, y, { rot: tilt, hit: { w: 112, h: 40 } }),
      part('warden-core', x, y + 12, { rot: tilt, hit: { w: 44, h: 34 }, weak: true, glow: 1 }),
    ];
  }
}

/** 3. Cristal vivo: seis esquirlas giran y tapan el núcleo; hay que disparar por los huecos. */
export class Prisma extends Boss {
  readonly name = 'PRISMA';
  private orbit = 78;
  private spin = 0;
  private tx = 0;
  private ty = 0;
  protected override entrance(): void {
    this.y = this.floor - 150;
    this.orbit = lerp(330, 78, clamp(this.t / 140, 0, 1));
    this.spin += 0.03;
    this.tx = this.cx;
    this.ty = this.floor - 150;
  }
  protected think(w: World, p: Player): void {
    this.spin += 0.014 + this.rage * 0.012;
    const { x, y } = this;
    this.x = lerp(this.x, this.tx, 0.035);
    this.y = lerp(this.y, this.ty + Math.sin(this.t * 0.04) * 8, 0.035);
    switch (this.state) {
      case 'idle':
        this.orbit = lerp(this.orbit, 78, 0.08);
        if (this.st === 1) {
          this.tx = this.cx + w.rng.range(-190, 190);
          this.ty = this.floor - w.rng.range(105, 185);
        }
        if (this.rest(62)) this.next(w, ['rings', 'beams', 'volley', 'nova']);
        break;
      case 'rings':
        if (this.st % 32 === 16 && this.st < 130) this.ring(w, x, y, 12, 2.4, this.st * 0.05);
        if (this.st > 150) this.go('idle');
        break;
      case 'beams': {
        this.tx = this.cx;
        this.ty = this.floor - 165;
        const n = this.rage > 0.5 ? 4 : 3;
        if (this.st === 34) {
          const a = w.rng.range(0, 6),
            s = w.rng.chance(0.5) ? 1 : -1;
          for (let i = 0; i < n; i++)
            w.beam(x, y, a + (i / n) * Math.PI * 2, {
              warn: 50,
              live: 150,
              spin: 0.0085 * s,
              width: 12,
              tint: 0x5af0ff,
              len: 460,
            });
        }
        for (const b of w.beams) {
          b.x = this.x;
          b.y = this.y;
        }
        if (this.st > 244) this.go('idle');
        break;
      }
      case 'volley': {
        const k = this.st - 24,
          i = Math.floor(k / 13);
        if (k >= 0 && k % 13 === 0 && i < 8) {
          const a = this.spin + ((i % 6) / 6) * Math.PI * 2,
            sx = x + Math.cos(a) * this.orbit,
            sy = y + Math.sin(a) * this.orbit;
          this.shot(w, sx, sy, this.angle(p, sx, sy), 4.4, { kind: 'shard' });
          w.emit('foefire', sx, sy, 0, 'shard');
        }
        if (this.st > 150) this.go('idle');
        break;
      }
      case 'nova':
        this.orbit = this.st < 50 ? lerp(this.orbit, 34, 0.1) : lerp(this.orbit, 150, 0.12);
        if (this.st === 50) {
          this.ring(w, x, y, 20, 2.9);
          w.emit('shatter', x, y);
        }
        if (this.st > 120) this.go('idle');
        break;
    }
  }
  protected pose(): Part[] {
    const out = [
      part('prisma-core', this.x, this.y, {
        rot: Math.sin(this.t * 0.03) * 0.15,
        hit: { w: 46, h: 58 },
        weak: true,
        glow: 2,
        sx: 1 + Math.sin(this.t * 0.1) * 0.03,
      }),
    ];
    for (let i = 0; i < 6; i++) {
      const a = this.spin + (i / 6) * Math.PI * 2;
      out.push(
        part('prisma-shard', this.x + Math.cos(a) * this.orbit, this.y + Math.sin(a) * this.orbit, {
          rot: a + Math.PI / 2,
          hit: { w: 22, h: 22 },
          glow: 1,
        }),
      );
    }
    return out;
  }
}

/** 4. Fortaleza sobre orugas: embiste toda la sala; las pasarelas son el refugio. */
export class Juggernaut extends Boss {
  readonly name = 'JUGGERNAUT';
  private vx = 0;
  private aim = Math.PI;
  private tread = 0;
  private kick = 0;
  private hatch = 0;
  protected override entrance(): void {
    this.x = lerp(this.cx + 480, this.cx + 200, clamp(this.t / 130, 0, 1));
    this.tread = -this.t * 0.4;
  }
  protected think(w: World, p: Player): void {
    const gx = this.x + this.dir * 6,
      gy = this.y - 92,
      a = this.angle(p, gx, gy);
    this.aim += clamp(Math.atan2(Math.sin(a - this.aim), Math.cos(a - this.aim)), -0.05, 0.05);
    this.kick = approach(this.kick, 0, 1);
    this.hatch = approach(this.hatch, 0, 0.03);
    switch (this.state) {
      case 'idle':
        this.vx = approach(this.vx, clamp((p.x - this.x) * 0.01, -0.8, 0.8), 0.05);
        if (this.rest(72))
          this.next(w, ['shells', 'charge', 'flak', 'mines', ...(this.rage > 0.35 ? ['deploy'] : [])]);
        break;
      case 'shells':
        this.vx = approach(this.vx, 0, 0.1);
        if (this.st % 34 === 30 && this.st < 110) {
          this.kick = 12;
          const dx = p.x - gx;
          w.shoot({
            kind: 'bomb',
            team: 'foe',
            x: gx + Math.cos(this.aim) * 50,
            y: gy - 10,
            vx: dx / 58,
            vy: -3.3,
            g: 0.13,
            r: 8,
            splash: 40,
          });
          w.emit('cannonfire', gx + Math.cos(this.aim) * 56, gy + Math.sin(this.aim) * 56, this.aim);
        }
        if (this.st > 135) this.go('idle');
        break;
      case 'charge': {
        if (this.st === 1) {
          this.dir = this.x > this.cx ? -1 : 1;
          w.emit('alarm', this.x, this.y);
        }
        if (this.st < 52) this.vx = approach(this.vx, -this.dir * 0.7, 0.1);
        else {
          this.vx = approach(this.vx, this.dir * 6.2, 0.18);
          if (this.st % 8 === 0) w.emit('stepheavy', this.x, this.y);
        }
        if (this.st > 60 && (this.dir === 1 ? this.x > this.left + 545 : this.x < this.left + 95)) {
          this.vx = -this.dir * 1.5;
          w.emit('slam', this.x + this.dir * 80, this.y);
          this.ring(w, this.x, this.y - 70, 8, 2.4, Math.PI / 8);
          this.go('idle');
        }
        break;
      }
      case 'flak':
        this.vx = approach(this.vx, 0, 0.1);
        if (this.st === 34 || this.st === 60 || this.st === 86) {
          this.kick = 8;
          this.fan(w, gx + Math.cos(this.aim) * 50, gy + Math.sin(this.aim) * 50, this.aim, 5, 0.17, 3.5);
        }
        if (this.st > 115) this.go('idle');
        break;
      case 'mines':
        this.hatch = 1;
        if (this.st % 20 === 10 && this.st < 70)
          w.shoot({
            kind: 'bomb',
            team: 'foe',
            x: this.x,
            y: this.y - 100,
            vx: w.rng.range(-3.4, 3.4),
            vy: -5,
            g: 0.12,
            r: 6,
            splash: 28,
          });
        if (this.st > 95) this.go('idle');
        break;
      case 'deploy':
        this.hatch = 1;
        if (this.st === 30 && w.enemies.length < 3) {
          w.spawn('drone', this.x, this.y - 110);
          w.spawn('drone', this.x + 30, this.y - 130);
        }
        if (this.st > 80) this.go('idle');
        break;
    }
    this.x = clamp(this.x + this.vx, this.left + 90, this.left + 550);
    this.tread += this.vx;
  }
  protected pose(): Part[] {
    const { x, y } = this,
      shake = Math.sin(this.t * 0.8) * 0.6;
    return [
      part(
        'jug-barrel',
        x + Math.cos(this.aim) * (28 - this.kick),
        y - 92 + Math.sin(this.aim) * (28 - this.kick),
        { rot: this.aim },
      ),
      part(`jug-tread${Math.floor(((this.tread % 16) + 16) / 4) % 4}`, x, y - 18, { hit: { w: 164, h: 34 } }),
      part('jug-hull', x, y - 54 + shake, { hit: { w: 140, h: 40 } }),
      part('jug-turret', x, y - 92 + shake, {
        sx: Math.cos(this.aim) > 0 ? 1 : -1,
        hit: { w: 62, h: 36 },
        weak: true,
        glow: 1,
      }),
      part('jug-hatch', x, y - 112 + shake - this.hatch * 8, { rot: this.hatch * 0.5 }),
    ];
  }
}

/** 5. Gusano de arena: se entierra, salta en arco y su cuerpo sigue el camino de la cabeza. */
export class Leviathan extends Boss {
  readonly name = 'LEVIATHAN';
  private trail: { x: number; y: number }[] = [];
  private from = 0;
  private to = 0;
  private high = 0;
  private rot = 0;
  private jaw = 0;
  protected override entrance(w: World): void {
    this.y = this.floor + 90;
    if (this.t % 24 === 0) w.emit('dig', this.cx + Math.sin(this.t) * 200, this.floor, 2);
    this.track();
  }
  private track(): void {
    this.trail.unshift({ x: this.x, y: this.y });
    this.trail.length = Math.min(this.trail.length, 130);
  }
  protected think(w: World, p: Player): void {
    const px = this.x,
      py = this.y;
    this.jaw = approach(this.jaw, 0, 0.05);
    switch (this.state) {
      case 'idle':
        this.y = this.floor + 90;
        if (this.st === 1) {
          const s = w.rng.chance(0.5) ? 1 : -1;
          this.from = clamp(p.x - s * w.rng.range(150, 260), this.left + 50, this.left + 590);
          this.to = clamp(p.x + s * w.rng.range(90, 210), this.left + 50, this.left + 590);
          this.x = this.from;
          this.trail = [];
        }
        if (this.st % 8 === 0) w.emit('dig', this.from, this.floor, 2);
        if (this.rest(58)) this.next(w, ['arc', 'arc2', 'tower']);
        break;
      case 'arc':
      case 'arc2': {
        const n = this.state === 'arc' ? 105 : 84,
          k = this.st / n;
        if (this.st === 1) {
          this.high = w.rng.range(170, 235);
          w.emit('burst', this.from, this.floor);
        }
        this.x = lerp(this.from, this.to, k);
        this.y =
          this.floor +
          60 -
          Math.sin(Math.min(k, 1) * Math.PI) * this.high * 1.35 +
          (k > 1 ? (this.st - n) * 4 : 0);
        this.jaw = 0.6;
        if (this.st === Math.floor(n * 0.5))
          this.fan(w, this.x, this.y, this.angle(p, this.x, this.y), this.rage > 0.5 ? 7 : 5, 0.24, 2.9);
        if (this.st === Math.floor(n * 0.86)) {
          w.emit('burst', this.to, this.floor);
          this.waves(w, this.to, 2.8);
        }
        if (this.st > n + 62) this.go('idle');
        break;
      }
      case 'tower': {
        if (this.st === 1) w.emit('burst', this.from, this.floor);
        const up = this.st < 30 ? this.st / 30 : this.st > 190 ? Math.max(0, 1 - (this.st - 190) / 34) : 1;
        this.y = this.floor + 90 - up * 235;
        this.x = this.from + Math.sin(this.st * 0.06) * 16;
        this.jaw = 1;
        if (this.st > 45 && this.st < 185 && this.st % (this.rage > 0.5 ? 13 : 17) === 0) {
          const a = this.angle(p, this.x, this.y);
          this.shot(w, this.x, this.y, a + w.rng.range(-0.3, 0.3), 3.4, { kind: 'fire', r: 7 });
          w.emit('spit', this.x, this.y);
        }
        if (this.st === 110) this.ring(w, this.x, this.y, 14, 2.2);
        if (this.st > 230) this.go('idle');
        break;
      }
    }
    const a = Math.atan2(this.y - py, this.x - px);
    if (Math.hypot(this.y - py, this.x - px) > 0.8 && this.state !== 'tower') this.rot = a;
    if (this.state === 'tower') this.rot = this.angle(p, this.x, this.y);
    this.track();
  }
  protected pose(): Part[] {
    const out: Part[] = [],
      tower = this.state === 'tower';
    for (let i = 9; i >= 1; i--) {
      const h = tower
          ? { x: this.from + Math.sin(this.st * 0.06 - i * 0.3) * 16, y: this.y + i * 24 }
          : this.trail[i * 7],
        n = tower ? { x: this.x, y: this.y + (i - 1) * 24 } : this.trail[i * 7 - 6];
      if (h && n)
        out.push(
          part('levi-seg', h.x, h.y, {
            rot: Math.atan2(n.y - h.y, n.x - h.x),
            sx: 1 - i * 0.045,
            sy: 1 - i * 0.055,
            hit: { w: 34, h: 34 },
          }),
        );
    }
    const flip = Math.cos(this.rot) < 0 ? -1 : 1;
    out.push(
      part('levi-jaw', this.x + Math.cos(this.rot) * 14, this.y + Math.sin(this.rot) * 14, {
        rot: this.rot + this.jaw * 0.4,
        sy: 1,
      }),
      part('levi-jaw', this.x + Math.cos(this.rot) * 14, this.y + Math.sin(this.rot) * 14, {
        rot: this.rot - this.jaw * 0.4,
        sy: -1,
      }),
    );
    out.push(
      part('levi-head', this.x, this.y, {
        rot: this.rot,
        sy: flip,
        hit: { w: 52, h: 48 },
        weak: true,
        glow: 1,
      }),
    );
    return out;
  }
}
