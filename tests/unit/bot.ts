import { levelDef } from '../../src/content/campaign';
import { bodyRect } from '../../src/sim/physics';
import { newMember, type Player } from '../../src/sim/player';
import { T, TILE, noButtons, type Buttons, type HeroId } from '../../src/sim/types';
import { World } from '../../src/sim/world';

/**
 * Robot de pruebas: juega un nivel completo con los mismos botones que una
 * persona. No esquiva bien, así que se le repone la vida; lo que demuestra es
 * que el recorrido se puede cruzar y que el jefe se puede vencer.
 */
export class Bot {
  private target = 0;
  private far = 0;
  private stuck = 0;
  private held = false;
  private wander = 0;
  private wanderDir = 1;
  private cut = 999;
  constructor(
    private readonly w: World,
    private readonly p: Player,
  ) {}

  think(): Buttons {
    const { w, p } = this,
      b = noButtons();
    b.fire = w.t % 90 > 4;
    if (p.state !== 'play') return b;
    if (w.mode === 'boss') {
      this.fight(b);
      return b;
    }
    const path = w.level.path;
    for (let i = Math.min(path.length - 1, this.target + 3); i >= this.target; i--) {
      const q = path[i];
      if (
        q &&
        Math.abs(q.x - p.x) < 26 &&
        Math.abs(q.y - p.y) < (p.grav === -1 ? 260 : 24) &&
        i < path.length - 1
      ) {
        this.target = i + 1;
        this.stuck = 0;
        break;
      }
    }
    const goal = path[this.target] ?? w.level.end,
      dx = goal.x - p.x,
      dy = goal.y - p.y;
    // Si cayó a una zona anterior, vuelve a orientarse por el punto más cercano.
    if (this.stuck > 0 && this.stuck % 500 === 0)
      this.target = path.reduce(
        (best, q, i) =>
          Math.hypot(q.x - p.x, (q.y - p.y) * 2) <
          Math.hypot((path[best]?.x ?? 0) - p.x, ((path[best]?.y ?? 0) - p.y) * 2)
            ? i
            : best,
        0,
      );
    this.stuck++;
    if (this.target > this.far) {
      this.far = this.target;
      this.stuck = 0;
    }
    if (this.stuck > 260 && this.wander <= 0 && w.rng.chance(0.015)) {
      this.wander = w.rng.int(15, 60);
      this.wanderDir = w.rng.chance(0.5) ? 1 : -1;
    }
    // Si lleva demasiado atascado, se despeja la pantalla: aquí se juzga la geometría, no la puntería.
    if (this.stuck > 1800 && w.mode === 'run') w.enemies = w.enemies.filter((e) => !e.awake);
    let dir = Math.abs(dx) < 8 ? 0 : Math.sign(dx);
    if (this.wander-- > 0) dir = this.wanderDir;
    if (w.mode === 'ambush') {
      const e = w.enemies
        .filter((q) => q.ambush && !q.hidden)
        .sort((q, r) => Math.abs(q.x - p.x) - Math.abs(r.x - p.x))[0];
      if (e) {
        this.aimAt(b, e.x, e.y - e.h / 2, 120);
        dir = (b.right ? 1 : 0) - (b.left ? 1 : 0);
        b.special = w.t % 200 === 0;
      }
      if (this.wander > 0) dir = this.wanderDir;
    }
    const feet = p.y + 4 * p.grav,
      ahead = p.x + dir * (p.w / 2 + 3),
      r = bodyRect(p);
    const riding = p.ride && (p.ride.vx !== 0 || p.ride.vy !== 0);
    const edge =
      p.ground &&
      dir !== 0 &&
      !p.ride &&
      !w.floorAt(ahead, feet) &&
      (dy < 40 || !this.landing(ahead, feet, goal.y));
    // Holograma apagado o a punto de apagarse: esperar en el borde, como haría una persona.
    const off =
      edge &&
      w.props.some(
        (q) => q.kind === 'phase' && (q.x - p.x) * dir > 0 && Math.abs(q.x - p.x) < 90 && q.fading > 0,
      );
    if (off) {
      dir = 0;
      p.vx *= 0.5;
    }
    const spike = [1, 2].some(
      (k) => w.map.atPx(p.x + dir * k * TILE, r.y + r.h / 2 + (r.h / 2 - 6) * p.grav) === T.HAZARD,
    );
    const above = dy < -20 && Math.abs(dx) < 110;
    if (p.ground) {
      this.held = false;
      if (
        (edge && !off) ||
        p.wall ||
        spike ||
        (above && w.rng.chance(0.12)) ||
        w.rng.chance(riding ? 0.03 : 0.012)
      ) {
        this.held = true;
        this.cut = this.stuck > 500 ? w.rng.int(5, 60) : 999;
      }
    }
    if (riding && p.ground && !this.held && Math.abs(dx) > 30) {
      const c = (p.ride?.x ?? 0) + (p.ride?.w ?? 0) / 2;
      dir = Math.abs(c - p.x) > 6 ? Math.sign(c - p.x) : 0;
    }
    b.jump = this.held && this.cut-- > 0;
    // Bajar por un pozo: soltarse de la plataforma.
    if (dy > 40 && p.ground && w.t % 20 < 3 && this.stuck > 40) {
      b.down = true;
      b.jump = true;
      dir = 0;
    }
    b.right = dir > 0;
    b.left = dir < 0;
    if (!b.up && w.mode === 'run')
      b.up = w.t % 120 < 25 && w.enemies.some((e) => e.awake && p.y - e.y > 60 && Math.abs(e.x - p.x) < 160);
    return b;
  }

  /** ¿Hay suelo debajo antes de llegar a la altura de la meta? */
  private landing(x: number, y: number, to: number): boolean {
    for (let q = y; q <= to + 6; q += 8) if (this.w.floorAt(x, q)) return true;
    return false;
  }

  /** Se coloca para que el blanco quede de frente, encima o en diagonal exacta. */
  private aimAt(b: Buttons, x: number, y: number, range: number): void {
    const { p } = this,
      dx = x - p.x,
      dy = p.y - p.shoulder - y,
      diag = Math.abs(dy);
    if (dy > 26) {
      b.up = true;
      const off = Math.abs(dx) - diag;
      if (Math.abs(dx) > 24 && Math.abs(off) > 16) {
        const go = Math.abs(dx) < diag / 2 ? Math.sign(dx) : Math.sign(dx) * Math.sign(off);
        b.right = go > 0;
        b.left = go < 0;
      } else if (Math.abs(dx) > 24) {
        b.right = dx > 0;
        b.left = dx < 0;
      }
    } else if (Math.abs(dx) > range || Math.sign(dx) !== p.dir) {
      b.right = dx > 0;
      b.left = dx < 0;
    }
  }

  private fight(b: Buttons): void {
    const { w, p } = this,
      boss = w.boss;
    if (!boss) return;
    const h = boss
      .hitboxes()
      .filter((q) => q.weak)
      .sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))[0];
    if (!h) return;
    b.special = w.t % 150 === 0;
    this.aimAt(b, h.x + h.w / 2, h.y + h.h / 2, 170);
    if (p.ground && w.t % 70 === 0) this.cut = 26;
    b.jump = this.cut-- > 0;
  }
}

export interface Result {
  world: World;
  player: Player;
  seconds: number;
  target: string;
}
export function playLevel(id: number, hero: HeroId, seed = 1, minutes = 12): Result {
  const m = newMember(hero);
  m.weapons.push({ id: 'spread', level: 2 });
  m.slot = 1;
  const w = new World(levelDef(id), [m], 1, seed),
    p = w.players[0] as Player,
    bot = new Bot(w, p);
  const limit = 60 * 60 * minutes;
  while (!w.done && w.t < limit) {
    p.hp = p.maxHp;
    m.lives = 3;
    w.update([bot.think()]);
    w.events.length = 0;
  }
  const at = `col ${Math.floor(p.x / TILE)}/${w.level.cols} fila ${Math.floor(p.y / TILE)} modo ${w.mode} jefe ${Math.round(w.boss?.hp ?? -1)} ${w.boss?.state ?? ''} meta ${(bot as unknown as { target: number }).target}/${w.level.path.length} ${JSON.stringify(w.level.path[(bot as unknown as { target: number }).target])}`;
  return { world: w, player: p, seconds: Math.round(w.t / 60), target: at };
}
