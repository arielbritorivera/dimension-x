import type { Player } from '../player';
import { approach, clamp, lerp } from '../util';
import type { World } from '../world';
import { Boss, part, type Part } from './boss';

/**
 * 10. The Architect, en tres fases:
 *  1. EL HOMBRE: se teletransporta y dispara geometría.
 *  2. EL ROSTRO: un titán con manos que cita los ataques de otras dimensiones.
 *  3. EL NÚCLEO: la máscara cae y la propia sala se convierte en el arma.
 */
export class Architect extends Boss {
  readonly name = 'THE ARCHITECT';
  private alpha = 1;
  private spin = 0;
  private aim = 0;
  private cast = 0;
  private split = 0;
  private hands = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  private tx = 0;
  private ty = 0;
  protected override entrance(): void {
    this.alpha = clamp((this.t - 60) / 60, 0, 1);
    this.y = this.floor - 90;
    this.tx = this.cx;
    this.ty = this.y;
    this.spin += 0.02;
  }

  /** Al agotar cada tercio de energía cambia de forma en lugar de caer. */
  override damage(w: World, dmg: number, x: number, y: number, weak: boolean): void {
    if (this.state === 'shift') return;
    super.damage(w, dmg, x, y, weak);
    const limit = this.maxHp * (this.phase === 1 ? 0.68 : 0.36);
    if (this.phase < 3 && this.hp <= limit && this.dying === 0) {
      this.hp = limit;
      this.phase++;
      this.go('shift');
      this.last = '';
      w.beams = [];
      w.bullets = w.bullets.filter((b) => b.team === 'hero');
      w.emit('phase', this.x, this.y, this.phase);
    }
  }
  protected think(w: World, p: Player): void {
    this.spin += 0.012 * this.phase;
    this.cast = approach(this.cast, 0, 0.04);
    if (this.state === 'shift') {
      this.split = this.st / 150;
      this.x = lerp(this.x, this.cx, 0.05);
      this.y = lerp(this.y, this.floor - (this.phase === 2 ? 190 : 160), 0.05);
      this.tx = this.x;
      this.ty = this.y;
      this.alpha = 1;
      if (this.st % 12 === 0)
        w.emit('explode', this.x + w.rng.range(-60, 60), this.y + w.rng.range(-60, 60), 24);
      if (this.st === 1)
        for (const h of this.hands) {
          h.x = this.cx;
          h.y = this.y;
        }
      if (this.st > 150) {
        this.go('idle');
        if (this.phase === 2) w.drop('heal', this.cx, this.floor - 120);
        else w.drop('armor', this.cx, this.floor - 120);
      }
      return;
    }
    if (this.phase === 1) this.human(w, p);
    else if (this.phase === 2) this.visage(w, p);
    else this.core(w, p);
  }

  private human(w: World, p: Player): void {
    this.face(p);
    const hx = this.x + this.dir * 20,
      hy = this.y - 6;
    this.aim = this.angle(p, hx, hy);
    this.x = lerp(this.x, this.tx, 0.06);
    this.y = lerp(this.y, this.ty + Math.sin(this.t * 0.05) * 6, 0.06);
    switch (this.state) {
      case 'idle':
        this.alpha = approach(this.alpha, 1, 0.08);
        if (this.rest(40)) this.next(w, ['cubes', 'lances', 'blink', 'echoes']);
        break;
      case 'blink':
        this.alpha = this.st < 18 ? 1 - this.st / 18 : approach(this.alpha, 1, 0.07);
        if (this.st === 1) w.emit('blink', this.x, this.y);
        if (this.st === 20) {
          this.x = this.tx = clamp(
            p.x + (p.x > this.cx ? -1 : 1) * w.rng.range(130, 220),
            this.left + 60,
            this.left + 580,
          );
          this.y = this.ty = this.floor - w.rng.range(60, 160);
          w.emit('blink', this.x, this.y);
        }
        if (this.st === 44) this.ring(w, this.x, this.y, 14, 2.7, this.t);
        if (this.st > 74) this.go('idle');
        break;
      case 'cubes':
        this.cast = 1;
        if (this.st % 20 === 16 && this.st < 90)
          this.fan(w, hx, hy, this.aim, 3, 0.26, 3.6, { kind: 'shard' });
        if (this.st > 105) this.go('idle');
        break;
      case 'lances':
        this.cast = 1;
        if (this.st % 26 === 8 && this.st < 90) {
          const y = clamp(p.y - 20 + w.rng.range(-18, 18), this.floor - 190, this.floor - 14),
            s = w.rng.chance(0.5);
          w.beam(s ? this.left : this.left + 640, y, s ? 0 : Math.PI, {
            warn: 46,
            live: 16,
            width: 14,
            tint: 0xb06bff,
          });
        }
        if (this.st > 140) this.go('idle');
        break;
      case 'echoes':
        if (this.st === 20 && w.enemies.length < 2) w.spawn('mirror', this.left + 60, this.floor);
        if (this.st === 40) this.waves(w, this.x, 3.2);
        if (this.st > 80) this.go('idle');
        break;
    }
  }

  private visage(w: World, p: Player): void {
    this.tx = this.cx + Math.sin(this.t * 0.012) * 70;
    this.x = lerp(this.x, this.tx, 0.04);
    this.y = lerp(this.y, this.floor - 190 + Math.sin(this.t * 0.03) * 6, 0.05);
    const [a, b] = this.hands as [{ x: number; y: number }, { x: number; y: number }],
      near = p.x < this.x ? a : b;
    const rest = (k: number): void => {
      a.x = lerp(a.x, this.x - 165, k);
      b.x = lerp(b.x, this.x + 165, k);
      const y = this.floor - 150 + Math.sin(this.t * 0.05) * 10;
      a.y = lerp(a.y, y, k);
      b.y = lerp(b.y, y, k);
    };
    switch (this.state) {
      case 'idle':
        rest(0.09);
        if (this.rest(44)) this.next(w, ['clap', 'press', 'rain', 'gaze', 'fingers']);
        break;
      case 'clap':
        if (this.st < 42) {
          a.x = lerp(a.x, this.left + 34, 0.13);
          b.x = lerp(b.x, this.left + 606, 0.13);
          a.y = b.y = lerp(a.y, this.floor - 34, 0.13);
        } else if (this.st < 86) {
          const gap = 74;
          a.x = Math.min(this.cx - gap, a.x + 9);
          b.x = Math.max(this.cx + gap, b.x - 9);
          if (a.x >= this.cx - gap && this.split !== 9) {
            this.split = 9;
            w.emit('slam', this.cx, this.floor);
            this.ring(w, this.cx, this.floor - 60, 12, 2.8, 0.2);
          }
        } else {
          this.split = 1;
          rest(0.08);
        }
        if (this.st > 118) this.go('idle');
        break;
      case 'press': {
        const k = this.st % 64,
          h = near;
        if (k < 36) {
          h.x = lerp(h.x, p.x, 0.14);
          h.y = lerp(h.y, this.floor - 200, 0.12);
        } else if (k < 44) h.y = Math.min(this.floor - 26, h.y + 26);
        if (k === 44) {
          this.waves(w, h.x, 3.4);
          w.emit('shake', h.x, this.floor, 7);
        }
        if (this.st > 190) this.go('idle');
        break;
      }
      case 'rain':
        rest(0.08);
        if (this.st % 10 === 0 && this.st > 20 && this.st < 140)
          w.shoot({
            kind: 'fire',
            team: 'foe',
            x: this.st % 30 === 0 ? p.x : w.rng.range(this.left + 20, this.left + 620),
            y: w.cam.y - 20,
            vx: 0,
            vy: 2.7,
            r: 8,
            ghost: true,
            life: 125,
          });
        if (this.st > 160) this.go('idle');
        break;
      case 'gaze':
        rest(0.08);
        if (this.st === 10)
          for (const s of [-1, 1])
            w.beam(this.x + s * 22, this.y - 6, Math.PI / 2 + s * 0.95, {
              warn: 48,
              live: 104,
              spin: -s * 0.0095,
              width: 13,
              tint: 0xff3fa4,
              len: 520,
            });
        w.beams.forEach((q, i) => {
          q.x = this.x + (i ? 22 : -22);
          q.y = this.y - 6;
        });
        if (this.st > 175) this.go('idle');
        break;
      case 'fingers':
        rest(0.08);
        if (this.st % 14 === 0 && this.st > 14 && this.st < 130) {
          const h = (this.st / 14) % 2 ? a : b;
          this.fan(w, h.x, h.y, this.angle(p, h.x, h.y), 3, 0.2, 3.3);
        }
        if (this.st > 150) this.go('idle');
        break;
    }
  }

  private core(w: World, p: Player): void {
    this.x = lerp(this.x, this.tx, 0.03);
    this.y = lerp(this.y, this.ty + Math.sin(this.t * 0.04) * 10, 0.03);
    const { x, y } = this;
    switch (this.state) {
      case 'idle':
        if (this.st === 1) {
          this.tx = this.cx + w.rng.range(-150, 150);
          this.ty = this.floor - w.rng.range(130, 185);
        }
        if (this.rest(38)) this.next(w, ['flower', 'cage', 'collapse', 'storm']);
        break;
      case 'flower':
        if (this.st > 16 && this.st < 170 && this.st % 9 === 0) {
          for (let i = 0; i < 3; i++)
            this.shot(w, x, y, Math.sin(this.st * 0.03) * 2.4 + (i / 3) * Math.PI * 2, 2.6, {
              kind: i % 2 ? 'orb' : 'shard',
            });
          w.emit('foefire', x, y, 0, 'orb');
        }
        if (this.st > 195) this.go('idle');
        break;
      case 'cage':
        if (this.st === 10) {
          this.tx = this.cx;
          this.ty = this.floor - 170;
        }
        if (this.st === 44) {
          const s = w.rng.chance(0.5) ? 1 : -1;
          for (let i = 0; i < 5; i++)
            w.beam(x, y, (i / 5) * Math.PI * 2 + 0.3, {
              warn: 50,
              live: 180,
              spin: 0.0085 * s,
              width: 12,
              tint: 0xb06bff,
              len: 520,
            });
        }
        for (const b of w.beams)
          if (b.spin !== 0) {
            b.x = this.x;
            b.y = this.y;
          }
        if (this.st > 285) this.go('idle');
        break;
      case 'collapse':
        if (this.st % 24 === 6 && this.st < 130) {
          const k = Math.floor(this.st / 24),
            gap = clamp(Math.floor((p.x - this.left) / 80) + w.rng.int(-1, 1), 0, 7);
          for (let i = k % 2; i < 8; i += 2)
            if (i !== gap)
              w.beam(this.left + 40 + i * 80, w.cam.y, Math.PI / 2, {
                warn: 52,
                live: 14,
                width: 34,
                tint: 0xff3fa4,
                len: 400,
              });
        }
        if (this.st > 190) this.go('idle');
        break;
      case 'storm':
        if (this.st % 34 === 20 && this.st < 130) this.ring(w, x, y, 18, 2.3 + this.st * 0.006, this.st);
        if (this.st % 40 === 30 && this.st < 130)
          this.shot(w, x, y, this.angle(p, x, y), 2.2, {
            kind: 'missile',
            homing: 0.03,
            splash: 28,
            life: 220,
          });
        if (this.st > 160) this.go('idle');
        break;
    }
  }

  override portrait(): Part[] {
    this.x = this.y = 0;
    this.phase = 2;
    this.hands.forEach((h, i) => {
      h.x = i ? 105 : -105;
      h.y = 34;
    });
    return this.pose();
  }
  protected pose(): Part[] {
    const { x, y } = this,
      shake = this.state === 'shift' ? Math.sin(this.t * 2) * 3 : 0;
    if (this.phase === 1) {
      const out = [
        part('arch-cape', x - this.dir * 4, y + 10 + Math.sin(this.t * 0.06) * 2, {
          sx: this.dir,
          alpha: this.alpha,
        }),
        part(this.cast > 0.2 ? 'arch-cast' : 'arch-body', x, y, {
          sx: this.dir,
          alpha: this.alpha,
          hit: { w: 30, h: 76 },
          weak: true,
          glow: 1,
        }),
      ];
      for (let i = 0; i < 5; i++) {
        const a = this.spin * 2 + (i / 5) * Math.PI * 2;
        out.push(
          part('arch-cube', x + Math.cos(a) * 58, y + Math.sin(a) * 22 - 6, {
            rot: a,
            alpha: this.alpha,
            sx: 0.8 + Math.sin(a) * 0.2,
            sy: 0.8 + Math.sin(a) * 0.2,
            glow: 1,
          }),
        );
      }
      return out;
    }
    if (this.phase === 2) {
      const out = [
        part('arch-crown', x, y - 4, { rot: this.spin * 0.4, glow: 1 }),
        part('arch-face', x + shake, y, {
          hit: { w: 76, h: 92 },
          weak: true,
          harm: false,
          glow: 2,
          sx: this.state === 'shift' ? Math.min(1, this.st / 60) : 1,
          sy: this.state === 'shift' ? Math.min(1, this.st / 60) : 1,
        }),
      ];
      if (this.state !== 'shift')
        this.hands.forEach((h, i) =>
          out.push(part('arch-hand', h.x, h.y, { sx: i ? -1 : 1, hit: { w: 44, h: 50 } })),
        );
      return out;
    }
    const open = this.state === 'shift' ? this.split : 1,
      out: Part[] = [];
    for (let i = 0; i < 3; i++)
      out.push(
        part('arch-orbit', x, y, {
          rot: this.spin * (i % 2 ? -1 : 1) + i,
          sx: 0.6 + i * 0.32,
          sy: (0.6 + i * 0.32) * (0.45 + 0.55 * Math.abs(Math.sin(this.t * 0.015 + i))),
          alpha: 0.9,
        }),
      );
    for (const s of [-1, 1])
      out.push(
        part(
          s < 0 ? 'arch-maskl' : 'arch-maskr',
          x + s * open * 58 + shake,
          y + Math.sin(this.t * 0.05 + s) * 5,
          { rot: s * open * 0.28, hit: { w: 30, h: 74 } },
        ),
      );
    out.push(
      part('arch-core', x, y, {
        rot: -this.spin,
        sx: 1 + Math.sin(this.t * 0.15) * 0.06,
        sy: 1 + Math.sin(this.t * 0.15) * 0.06,
        hit: { w: 48, h: 48 },
        weak: true,
        glow: 3,
      }),
    );
    return out;
  }
}
