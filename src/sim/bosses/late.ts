// Jefes de las dimensiones 6 a 9.
import type { Player } from '../player';
import { approach, clamp, lerp } from '../util';
import type { World } from '../world';
import { Boss, part, type Part } from './boss';

/** 6. Gigante de hielo: dos puños independientes y la cabeza como punto débil. */
export class Colossus extends Boss {
  readonly name = 'CRYO COLOSSUS';
  private fists = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  private use = 0;
  private rise = 1;
  private jaw = 0;
  protected override entrance(w: World): void {
    this.rise = 1 - clamp((this.t - 20) / 110, 0, 1);
    this.home(1);
    if (this.t % 20 === 0) w.emit('shake', this.x, this.y, 3);
  }
  private home(k: number): void {
    this.fists.forEach((f, i) => {
      const s = i ? 1 : -1;
      f.x = lerp(f.x || this.cx, this.x + s * 128, k);
      f.y = lerp(
        f.y || this.floor,
        this.floor - 104 + this.rise * 260 + Math.sin(this.t * 0.04 + i * 2) * 8,
        k,
      );
    });
  }
  protected think(w: World, p: Player): void {
    const f = this.fists[this.use] as { x: number; y: number };
    this.x = lerp(this.x, this.cx + clamp((p.x - this.cx) * 0.25, -60, 60), 0.02);
    this.jaw = approach(this.jaw, 0, 0.05);
    switch (this.state) {
      case 'idle':
        this.home(0.1);
        if (this.rest(56)) {
          this.use = p.x > this.x ? 1 : 0;
          this.next(w, ['smash', 'swipe', 'icefall', 'breath']);
        }
        break;
      case 'smash': {
        this.homeOther();
        const k = this.st % 74;
        if (k < 40) {
          f.x = lerp(f.x, p.x, 0.13);
          f.y = lerp(f.y, this.floor - 215, 0.12);
        } else if (k < 48) f.y = Math.min(this.floor - 24, f.y + 27);
        if (k === 48) {
          this.waves(w, f.x, 3);
          w.emit('shake', f.x, this.floor, 7);
        }
        if (k === 73) this.use = 1 - this.use;
        if (this.st >= (this.rage > 0.5 ? 222 : 148)) this.go('idle');
        break;
      }
      case 'swipe': {
        this.homeOther();
        const s = this.use ? 1 : -1;
        if (this.st < 46) {
          f.x = lerp(f.x, this.cx + s * 285, 0.12);
          f.y = lerp(f.y, this.floor - 24, 0.14);
        } else {
          f.x -= s * 6.4;
          f.y = this.floor - 24;
          if (this.st % 6 === 0) w.emit('sparks', f.x, this.floor);
        }
        if (this.st === 40) w.emit('charge', f.x, f.y);
        if (this.st > 134) this.go('idle');
        break;
      }
      case 'icefall':
        this.home(0.08);
        if (this.st < 30) this.jaw = 1;
        if (this.st > 30 && this.st < 150 && this.st % 12 === 0) {
          const x = this.st % 36 === 0 ? p.x : w.rng.range(this.left + 20, this.left + 620);
          w.beam(x, w.cam.y, Math.PI / 2, { warn: 30, live: 1, width: 4, tint: 0x9fe8ff, len: 300 });
          w.shoot({
            kind: 'shard',
            team: 'foe',
            x,
            y: w.cam.y - 90,
            vx: 0,
            vy: 1.6,
            g: 0.06,
            r: 7,
            ghost: true,
            life: 105,
          });
        }
        if (this.st > 185) this.go('idle');
        break;
      case 'breath':
        this.home(0.08);
        this.jaw = 1;
        if (this.st > 34 && this.st < 110 && this.st % 5 === 0) {
          const y = this.y - 142;
          this.shot(w, this.x, y, this.angle(p, this.x, y) + Math.sin(this.st * 0.16) * 0.4, 3.1, { r: 6 });
          w.emit('foefire', this.x, y, 0, 'orb');
        }
        if (this.st > 130) this.go('idle');
        break;
    }
  }
  private homeOther(): void {
    const o = this.fists[1 - this.use] as { x: number; y: number },
      s = this.use ? -1 : 1;
    o.x = lerp(o.x, this.x + s * 128, 0.1);
    o.y = lerp(o.y, this.floor - 104, 0.1);
  }
  protected pose(): Part[] {
    const y = this.y + this.rise * 260,
      { x } = this,
      out: Part[] = [part('cryo-torso', x, y - 72, { hit: { w: 96, h: 80 }, harm: false })];
    for (const [i, f] of this.fists.entries())
      for (let k = 1; k < 5; k++) {
        const s = i ? 1 : -1;
        out.push(
          part(
            'cryo-link',
            lerp(x + s * 66, f.x, k / 5),
            lerp(y - 112, f.y, k / 5) - Math.sin((k / 5) * Math.PI) * 14,
            { rot: this.t * 0.01 + k },
          ),
        );
      }
    out.push(
      part('cryo-head', x, y - 146 + Math.sin(this.t * 0.04) * 2, {
        hit: { w: 54, h: 46 },
        weak: true,
        harm: false,
        glow: 1,
      }),
      part('cryo-jaw', x, y - 124 + this.jaw * 7),
    );
    this.fists.forEach((f, i) =>
      out.push(part('cryo-fist', f.x, f.y, { sx: i ? 1 : -1, hit: { w: 50, h: 46 } })),
    );
    return out;
  }
}

/** 7. Maestro de la forja: martillazos, columnas de fuego y lluvia de metal fundido. */
export class Forgemaster extends Boss {
  readonly name = 'FORGEMASTER';
  private swing = -0.4;
  private leg = 0;
  private heat = 0;
  protected override entrance(w: World): void {
    this.x = lerp(this.cx + 460, this.cx + 170, clamp(this.t / 130, 0, 1));
    this.leg = this.t * 0.07;
    if (this.t % 22 === 0 && this.t < 130) w.emit('stepheavy', this.x, this.y);
  }
  protected think(w: World, p: Player): void {
    this.heat = approach(this.heat, 0.3, 0.02);
    switch (this.state) {
      case 'idle':
        this.swing = lerp(this.swing, -0.4, 0.1);
        if (this.st % 24 === 1) this.face(p);
        if (Math.abs(p.x - this.x) > 105) {
          this.x += this.dir * 1.15;
          this.leg += 0.06;
          if (this.st % 26 === 0) w.emit('stepheavy', this.x, this.y);
        }
        if (this.rest(66)) {
          this.face(p);
          this.next(
            w,
            Math.abs(p.x - this.x) < 160
              ? ['hammer', 'pillars', 'rain']
              : ['pillars', 'rain', 'leap', 'slag'],
          );
        }
        break;
      case 'hammer': {
        const k = this.st % 58;
        if (k === 1) this.face(p);
        if (k < 34) this.swing = lerp(this.swing, -2.5, 0.12);
        else if (k < 42) this.swing = Math.min(1.25, this.swing + 0.55);
        if (k === 41) {
          this.waves(w, this.x + this.dir * 92, 3.5);
          w.emit('shake', this.x, this.y, 7);
          this.fan(w, this.x + this.dir * 92, this.y - 14, -Math.PI / 2, 4, 0.34, 4.6, {
            kind: 'arc',
            g: 0.13,
          });
        }
        if (this.st >= (this.rage > 0.5 ? 174 : 116)) this.go('idle');
        break;
      }
      case 'pillars': {
        this.heat = 1;
        this.swing = lerp(this.swing, 0.9, 0.1);
        if (this.st === 14) w.emit('charge', this.x, this.y - 70);
        if (this.st % 22 === 0 && this.st <= 110) {
          const x = this.st % 44 === 0 ? p.x : w.rng.range(this.left + 30, this.left + 610);
          w.beam(x, this.floor, -Math.PI / 2, { warn: 48, live: 28, width: 30, len: 330, tint: 0xff7a1f });
        }
        if (this.st > 160) this.go('idle');
        break;
      }
      case 'rain':
        this.heat = 1;
        if (this.st > 26 && this.st % 9 === 0 && this.st < 110)
          w.shoot({
            kind: 'arc',
            team: 'foe',
            x: this.x - this.dir * 18,
            y: this.y - 118,
            vx: w.rng.range(-4, 4),
            vy: w.rng.range(-7, -5),
            g: 0.12,
            r: 6,
          });
        if (this.st > 140) this.go('idle');
        break;
      case 'slag':
        this.heat = 1;
        if (this.st === 30 || this.st === 56)
          this.fan(w, this.x + this.dir * 24, this.y - 70, this.angle(p, this.x, this.y - 70), 5, 0.2, 3.3, {
            kind: 'fire',
            r: 7,
          });
        if (this.st > 86) this.go('idle');
        break;
      case 'leap': {
        const n = 58;
        if (this.st === 1) this.face(p);
        if (this.st < 26) this.swing = lerp(this.swing, -2.4, 0.15);
        else if (this.st < 26 + n) {
          const k = (this.st - 26) / n;
          if (this.st === 26) this.leg = clamp((p.x - this.x) / n, -5, 5);
          this.x += this.leg;
          this.y = this.floor - Math.sin(k * Math.PI) * 120;
          if (k > 0.75) this.swing = Math.min(1.25, this.swing + 0.35);
        } else if (this.st === 26 + n) {
          this.y = this.floor;
          this.leg = 0;
          this.waves(w, this.x, 3.8);
          w.emit('shake', this.x, this.y, 8);
        }
        if (this.st > 130) this.go('idle');
        break;
      }
    }
    this.x = clamp(this.x, this.left + 60, this.left + 580);
  }
  protected pose(): Part[] {
    const { x, y, dir: d } = this,
      s = Math.sin(this.leg * Math.PI) * (this.state === 'leap' ? 0 : 1),
      bob = Math.abs(s) * 2,
      ax = x + d * 26,
      ay = y - 92 + bob,
      a = this.swing;
    const hx = ax + Math.cos(a) * 62 * d,
      hy = ay + Math.sin(a) * 62;
    return [
      part('forge-leg', x - d * 18 - s * 10, y - 24 - Math.max(0, s) * 7, { sx: d }),
      part('forge-leg', x + d * 16 + s * 10, y - 24 - Math.max(0, -s) * 7, { sx: d }),
      part('forge-body', x, y - 80 + bob, { sx: d, hit: { w: 84, h: 84 } }),
      part('forge-core', x + d * 12, y - 72 + bob, {
        sx: d,
        hit: { w: 44, h: 40, ox: 8 },
        weak: true,
        glow: 1 + this.heat * 2,
        alpha: 1,
      }),
      part('forge-head', x + d * 18, y - 128 + bob, { sx: d, hit: { w: 34, h: 28 }, weak: true, glow: 1 }),
      part('forge-hammer', hx, hy, {
        rot: d === 1 ? a : -a,
        sx: d,
        hit: { w: 46, h: 46 },
        harm: this.state !== 'idle',
      }),
      part('forge-shoulder', ax, ay, { sx: d }),
    ];
  }
}

/** 8. Mutante amorfo: ojos vulnerables, tentáculos que brotan bajo tus pies. */
export class Specimen extends Boss {
  readonly name = 'SPECIMEN ZERO';
  private squash = 0;
  private vx = 0;
  private tent: { x: number; t: number }[] = [];
  protected override entrance(w: World): void {
    this.y = this.floor - Math.max(0, 420 - this.t * 4.2);
    if (this.t === 100) {
      this.squash = 0.35;
      w.emit('splat', this.x, this.floor, 3);
      w.emit('shake', this.x, this.y, 8);
    }
    this.squash *= 0.93;
  }
  protected think(w: World, p: Player): void {
    this.squash *= 0.92;
    for (const k of this.tent) k.t++;
    this.tent = this.tent.filter((k) => k.t < 92);
    for (const k of this.tent) if (k.t === 40) w.emit('burst', k.x, this.floor);
    switch (this.state) {
      case 'idle':
        this.x += clamp((p.x - this.x) * 0.006, -0.7, 0.7);
        if (this.rest(60))
          this.next(w, ['tentacles', 'spores', 'hop', 'acid', ...(this.rage > 0.4 ? ['brood'] : [])]);
        break;
      case 'tentacles':
        if (this.st % 26 === 6 && this.st < (this.rage > 0.5 ? 140 : 90)) {
          const x = clamp(p.x + p.vx * 14, this.left + 20, this.left + 620);
          this.tent.push({ x, t: 0 });
          w.emit('dig', x, this.floor, 2);
        }
        if (this.st > 170) this.go('idle');
        break;
      case 'spores':
        if (this.st % 16 === 8 && this.st < 90)
          this.shot(w, this.x + w.rng.range(-30, 30), this.y - 100, -Math.PI / 2 + w.rng.range(-1, 1), 2, {
            kind: 'spore',
            homing: 0.02,
            r: 8,
            life: 300,
          });
        if (this.st > 125) this.go('idle');
        break;
      case 'hop': {
        const k = this.st % 84;
        if (k < 24) this.squash = 0.25;
        if (k === 24) {
          this.vx = clamp((p.x - this.x) / 46, -5, 5);
          w.emit('jumpheavy', this.x, this.y);
        }
        if (k > 24 && k <= 70) {
          this.x += this.vx;
          this.y = this.floor - Math.sin(((k - 24) / 46) * Math.PI) * 128;
          this.squash = -0.15;
        }
        if (k === 71) {
          this.y = this.floor;
          this.squash = 0.4;
          this.waves(w, this.x, 3);
          w.emit('shake', this.x, this.y, 8);
          w.emit('splat', this.x, this.floor, 2);
        }
        if (this.st > 170) this.go('idle');
        break;
      }
      case 'acid':
        if (this.st % 34 === 28 && this.st < 110)
          this.fan(
            w,
            this.x,
            this.y - 104,
            -Math.PI / 2 + clamp((p.x - this.x) * 0.002, -0.6, 0.6),
            6,
            0.24,
            5.2,
            { kind: 'arc', g: 0.13, r: 6 },
          );
        if (this.st > 130) this.go('idle');
        break;
      case 'brood':
        if (this.st === 24) {
          this.squash = 0.3;
          w.spawn('mite', this.x - 40, this.y - 60);
          w.spawn('mite', this.x + 40, this.y - 60);
          w.spawn('splitter', this.x, this.y - 70);
        }
        if (this.st > 70) this.go('idle');
        break;
    }
    this.x = clamp(this.x, this.left + 80, this.left + 560);
  }
  protected pose(): Part[] {
    const q = this.squash + Math.sin(this.t * 0.06) * 0.03,
      { x, y } = this,
      sx = 1 + q,
      sy = 1 - q,
      out: Part[] = [];
    for (const k of this.tent) {
      const h = k.t < 40 ? 0 : k.t < 48 ? (k.t - 40) / 8 : k.t > 78 ? 1 - (k.t - 78) / 14 : 1;
      if (h > 0)
        out.push(
          part('spec-tentacle', k.x, this.floor + 60 - h * 118, {
            rot: Math.sin(k.t * 0.2) * 0.07,
            hit: { w: 20, h: 108 },
            harm: h > 0.4,
          }),
        );
    }
    out.push(part('spec-body', x, y - 50 * sy, { sx, sy, hit: { w: 112, h: 72, oy: 8 }, glow: 1 }));
    const eyes: [number, number, number][] = [
      [-28, 66, 1],
      [6, 82, 1.35],
      [36, 58, 0.9],
    ];
    for (const [ex, ey, s] of eyes)
      out.push(
        part('spec-eye', x + ex * sx, y - ey * sy + Math.sin(this.t * 0.07 + ex) * 2, {
          sx: s,
          sy: s,
          rot: Math.sin(this.t * 0.02) * 0.2,
          hit: { w: 26 * s, h: 26 * s },
          weak: true,
          glow: 1,
        }),
      );
    return out;
  }
}

/** 9. Anillo orbital: cuatro torretas en rotación y pulsos de gravedad. */
export class Halo extends Boss {
  readonly name = 'HALO';
  private spin = 0;
  private tx = 0;
  private ty = 0;
  private power = 0;
  protected override entrance(): void {
    this.y = lerp(this.floor - 520, this.floor - 165, clamp(this.t / 130, 0, 1));
    this.spin += 0.02;
    this.tx = this.cx;
    this.ty = this.floor - 165;
  }
  protected think(w: World, p: Player): void {
    this.spin += 0.012 + this.rage * 0.014;
    this.power = approach(this.power, 0, 0.03);
    const { x, y } = this;
    this.x = lerp(this.x, this.tx, 0.03);
    this.y = lerp(this.y, this.ty + Math.sin(this.t * 0.03) * 10, 0.03);
    switch (this.state) {
      case 'idle':
        if (this.st === 1) {
          this.tx = this.cx + w.rng.range(-170, 170);
          this.ty = this.floor - w.rng.range(140, 200);
        }
        if (this.rest(56))
          this.next(w, ['spiral', 'pull', 'cross', 'turrets', ...(this.rage > 0.4 ? ['seekers'] : [])]);
        break;
      case 'spiral':
        if (this.st > 20 && this.st < 170 && this.st % 7 === 0) {
          for (const s of [0, Math.PI]) this.shot(w, x, y, this.st * 0.085 + s, 2.5);
          w.emit('foefire', x, y, 0, 'orb');
        }
        if (this.st > 200) this.go('idle');
        break;
      case 'pull':
        this.power = 1;
        if (this.st > 20 && this.st < 110)
          for (const q of w.alive) {
            q.x += clamp((x - q.x) * 0.006, -1.5, 1.5);
            if (!q.ground) q.vy -= 0.06;
          }
        if (this.st === 1) w.emit('charge', x, y);
        if (this.st === 112) this.ring(w, x, y, 22, 3.2);
        if (this.st > 150) this.go('idle');
        break;
      case 'cross':
        this.tx = this.cx;
        this.ty = this.floor - 178;
        if (this.st === 40) {
          const s = w.rng.chance(0.5) ? 1 : -1;
          for (let i = 0; i < 4; i++)
            w.beam(x, y, this.spin + (i * Math.PI) / 2, {
              warn: 48,
              live: 170,
              spin: 0.0095 * s,
              width: 14,
              tint: 0xffd24a,
              len: 480,
            });
        }
        for (const b of w.beams) {
          b.x = this.x;
          b.y = this.y;
        }
        if (this.st > 268) this.go('idle');
        break;
      case 'turrets':
        if (this.st > 16 && this.st % 15 === 0 && this.st < 130) {
          const a = this.spin + ((this.st / 15) % 4) * (Math.PI / 2),
            tx = x + Math.cos(a) * 74,
            ty = y + Math.sin(a) * 74;
          this.fan(w, tx, ty, this.angle(p, tx, ty), 2, 0.16, 3.6, { kind: 'dart' });
        }
        if (this.st > 150) this.go('idle');
        break;
      case 'seekers':
        if (this.st === 24) for (const s of [-1, 1]) w.spawn('seeker', x + s * 80, y);
        if (this.st > 70) this.go('idle');
        break;
    }
  }
  protected pose(): Part[] {
    const { x, y } = this,
      out = [
        part('halo-ring', x, y, { rot: this.spin }),
        part('halo-core', x, y, {
          rot: -this.spin * 0.6,
          sx: 1 + this.power * 0.12,
          sy: 1 + this.power * 0.12,
          hit: { w: 54, h: 54 },
          weak: true,
          glow: 2,
        }),
      ];
    for (let i = 0; i < 4; i++) {
      const a = this.spin + (i * Math.PI) / 2;
      out.push(
        part('halo-turret', x + Math.cos(a) * 74, y + Math.sin(a) * 74, {
          rot: a,
          hit: { w: 26, h: 26 },
          glow: 1,
        }),
      );
    }
    return out;
  }
}
