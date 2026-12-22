import Phaser from 'phaser';

export interface ParticleSpec {
  tex: string;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  g?: number;
  drag?: number;
  life?: number;
  tint?: number;
  s0?: number;
  s1?: number;
  a0?: number;
  rot?: number;
  spin?: number;
  add?: boolean;
  depth?: number;
  bounce?: number;
}
interface Particle {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  life: number;
  age: number;
  s0: number;
  s1: number;
  a0: number;
  spin: number;
  bounce: number;
}

/** Reserva fija de imágenes: crear y destruir objetos en plena acción causaría tirones. */
export class Particles {
  private readonly live: Particle[] = [];
  private readonly free: Phaser.GameObjects.Image[] = [];
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly max: number,
    private readonly solid: (x: number, y: number) => boolean,
  ) {}

  add(s: ParticleSpec): void {
    if (this.live.length >= this.max) return;
    const img = this.free.pop() ?? this.scene.add.image(0, 0, s.tex);
    img
      .setTexture(s.tex)
      .setPosition(s.x, s.y)
      .setVisible(true)
      .setTint(s.tint ?? 0xffffff)
      .setRotation(s.rot ?? 0)
      .setDepth(s.depth ?? 62)
      .setBlendMode(s.add === false ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD)
      .setScale(s.s0 ?? 1)
      .setAlpha(s.a0 ?? 1);
    this.live.push({
      img,
      vx: s.vx ?? 0,
      vy: s.vy ?? 0,
      g: s.g ?? 0,
      drag: s.drag ?? 1,
      life: s.life ?? 30,
      age: 0,
      s0: s.s0 ?? 1,
      s1: s.s1 ?? 0,
      a0: s.a0 ?? 1,
      spin: s.spin ?? 0,
      bounce: s.bounce ?? 0,
    });
  }
  /** Ráfaga radial. */
  burst(n: number, speed: number, s: ParticleSpec, from = 0, spread = Math.PI * 2): void {
    for (let i = 0; i < n; i++) {
      const a = from + (Math.random() - 0.5) * spread,
        v = speed * (0.35 + Math.random() * 0.8);
      this.add({
        ...s,
        vx: (s.vx ?? 0) + Math.cos(a) * v,
        vy: (s.vy ?? 0) + Math.sin(a) * v,
        rot: s.rot ?? a,
        life: (s.life ?? 30) * (0.6 + Math.random() * 0.6),
      });
    }
  }
  step(): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i] as Particle,
        k = ++p.age / p.life;
      if (k >= 1) {
        p.img.setVisible(false);
        this.free.push(p.img);
        this.live[i] = this.live[this.live.length - 1] as Particle;
        this.live.pop();
        continue;
      }
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.g;
      p.img.x += p.vx;
      p.img.y += p.vy;
      p.img.rotation += p.spin;
      if (p.bounce && p.vy > 0 && this.solid(p.img.x, p.img.y)) {
        p.vy *= -p.bounce;
        p.vx *= 0.6;
        p.spin *= 0.5;
        p.img.y -= 2;
      }
      p.img.setScale(p.s0 + (p.s1 - p.s0) * k).setAlpha(p.a0 * (k < 0.5 ? 1 : (1 - k) * 2));
    }
  }
  clear(): void {
    for (const p of this.live) {
      p.img.setVisible(false);
      this.free.push(p.img);
    }
    this.live.length = 0;
  }
}
