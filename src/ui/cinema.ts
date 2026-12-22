import { bossPart } from '../art/bosses';
import { HERO_CELL, POSES, bust, heroSheet, type Speaker } from '../art/heroes';
import { parallaxLayer, skyLayer } from '../art/scenery';
import { itemArt } from '../art/objects';
import { THEMES } from '../art/themes';
import type { ThemeId } from '../content/campaign';
import { perform, type Reply } from '../content/story';
import { createBoss, type BossId } from '../sim/bosses';
import type { HeroId } from '../sim/types';
import { art, h } from './dom';

interface Actor {
  kind: 'hero' | 'boss' | 'core';
  id: string;
  x: number;
  y: number;
  scale: number;
  pose?: number;
  flip?: boolean;
}
export interface Slide {
  theme: ThemeId;
  text: string;
  who?: string;
  pan?: number;
  tint?: string;
  shake?: boolean;
  actors: Actor[];
}
export const SPEAKERS: Record<string, Speaker> = {
  AXEL: 'axel',
  NOVA: 'nova',
  TITAN: 'titan',
  ECHO: 'echo',
  'DRA. VEGA': 'vega',
  'THE ARCHITECT': 'architect',
  '¿¿¿???': 'unknown',
};
const hero = (id: HeroId, x: number, scale = 3, pose: number = POSES.idle, y = 300): Actor => ({
  kind: 'hero',
  id,
  x,
  y,
  scale,
  pose,
});
const core = (x: number, y: number, scale: number): Actor => ({ kind: 'core', id: '', x, y, scale });

const boss = (id: BossId, x: number, y: number, scale: number): Actor => ({ kind: 'boss', id, x, y, scale });

export const PROLOGUE: Slide[] = [
  {
    theme: 'lab',
    text: 'Año 2186. En el laboratorio Helix, un experimento abre la primera ventana hacia otras dimensiones.',
    actors: [core(320, 150, 1)],
  },
  {
    theme: 'void',
    text: 'La ventana no era una ventana. Era una grieta.',
    shake: true,
    tint: 'rgba(255,40,160,.18)',
    actors: [core(320, 160, 2.2)],
  },
  {
    theme: 'jungle',
    text: 'El núcleo de la realidad estalla en diez fragmentos. Los mundos empiezan a mezclarse.',
    pan: 60,
    actors: [boss('rex', 345, 296, 1.5)],
  },
  {
    theme: 'neon',
    text: 'Tres sobrevivientes. AXEL, que protege. NOVA, que atraviesa. TITAN, que resiste.',
    actors: [hero('axel', 180), hero('nova', 320), hero('titan', 465)],
  },
  {
    theme: 'void',
    who: 'THE ARCHITECT',
    text: 'No fue un accidente. Yo solo quiero una realidad sin errores. Y ustedes… son un error.',
    tint: 'rgba(70,10,110,.25)',
    actors: [boss('architect', 290, 160, 1.7)],
  },
];
const LAST_WORDS: Reply = {
  axel: 'La realidad es frágil. Por eso vale la pena sostenerla.',
  nova: 'Sigue siendo un desastre de mundo. No le cambien nada.',
  titan: 'Conclusión: la realidad es imperfecta. Recomendación: conservarla así.',
  echo: 'Así que esto es lo que venía después. Nunca había llegado tan lejos.',
};
/** El final lo protagonizan quienes jugaron; los demás héroes los acompañan. */
export function ending(heroes: readonly HeroId[]): Slide[] {
  const lead = heroes[0] ?? 'axel',
    [left, right] = [...new Set<HeroId>([...heroes, 'axel', 'nova', 'titan'])].filter((id) => id !== lead);
  const team = (run: boolean): Actor[] =>
    [left, lead, right].flatMap((id, i) =>
      id ? [hero(id, 210 + i * 122, 3, run ? POSES.run + 2 + i * 3 : POSES.idle)] : [],
    );
  return [
    {
      theme: 'void',
      text: 'La máscara se rompe. Detrás no hay un monstruo: hay un hombre que no soportó haberse equivocado.',
      shake: true,
      actors: [core(320, 150, 2)],
    },
    {
      theme: 'lab',
      who: 'DRA. VEGA',
      text: 'Elías… un mundo sin errores tampoco tiene segundas oportunidades. Ven a casa.',
      actors: [hero(lead, 440, 2.4)],
    },
    {
      theme: 'orbit',
      text: 'Los diez fragmentos vuelven a su sitio. Una a una, las dimensiones recuerdan quiénes son.',
      pan: 50,
      actors: [core(320, 150, 1.6)],
    },
    ...perform([LAST_WORDS], heroes).map(([who, text]): Slide => ({
      theme: 'desert',
      who,
      text,
      actors: team(false),
    })),
    {
      theme: 'jungle',
      text: 'La brújula, por fin, deja de girar. Apunta hacia adelante.',
      pan: 80,
      actors: team(true),
    },
  ];
}
export const SECRET: Slide[] = [
  {
    theme: 'glitch',
    who: '¿¿¿???',
    text: '↑ ↑ ↓ ↓ ← → ← → … Hacía mucho que nadie llamaba a esta puerta.',
    shake: true,
    actors: [core(320, 150, 1.4)],
  },
  {
    theme: 'glitch',
    who: 'ECHO',
    text: 'Soy lo que quedó de alguien que ganó esta partida demasiadas veces. Déjame volver a intentarlo. Una más.',
    actors: [hero('echo', 320, 4)],
  },
];

/** Pinta una viñeta con las mismas piezas del juego. */
function paint(s: Slide): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 760;
  c.height = 360;
  const g = c.getContext('2d');
  if (!g) return c;
  g.imageSmoothingEnabled = false;
  g.drawImage(skyLayer(s.theme).toCanvas(), 0, 0, 760, 360);
  g.drawImage(parallaxLayer(s.theme, 0).toCanvas(), 0, 0);
  g.drawImage(parallaxLayer(s.theme, 1).toCanvas(), -60, 10);
  for (const a of s.actors) {
    g.save();
    g.translate(a.x + 60, a.y);
    g.scale(a.flip ? -a.scale : a.scale, a.scale);
    if (a.kind === 'hero') {
      const f = heroSheet(a.id as HeroId).toCanvas(),
        p = a.pose ?? 0;
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.beginPath();
      g.ellipse(0, 1, 16, 3, 0, 0, 7);
      g.fill();
      g.drawImage(
        f,
        p * HERO_CELL.w,
        2 * HERO_CELL.h,
        HERO_CELL.w,
        HERO_CELL.h,
        -HERO_CELL.ox,
        -HERO_CELL.oy,
        HERO_CELL.w,
        HERO_CELL.h,
      );
    } else if (a.kind === 'boss') {
      // El mismo cuerpo que en el combate, pieza a pieza: así nunca sale incompleto.
      for (const p of createBoss(a.id as BossId, 0, 0, 1, 1).portrait()) {
        const f = bossPart(p.tex, THEMES[s.theme].accent).toCanvas();
        g.save();
        g.globalAlpha = p.alpha;
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.scale(p.sx, p.sy);
        g.drawImage(f, -f.width / 2, -f.height / 2);
        g.restore();
      }
    } else {
      const f = itemArt('shard').toCanvas(),
        q = g.createRadialGradient(0, 0, 2, 0, 0, 70);
      q.addColorStop(0, 'rgba(255,255,255,.95)');
      q.addColorStop(0.2, 'rgba(200,140,255,.6)');
      q.addColorStop(1, 'rgba(140,60,255,0)');
      g.fillStyle = q;
      g.fillRect(-70, -70, 140, 140);
      for (let i = 0; i < 10; i++) {
        const r = (i / 10) * 6.283;
        g.save();
        g.rotate(r);
        g.translate(38, 0);
        g.scale(0.6, 0.6);
        g.drawImage(f, -f.width / 2, -f.height / 2);
        g.restore();
      }
    }
    g.restore();
  }
  if (s.tint) {
    g.fillStyle = s.tint;
    g.fillRect(0, 0, 760, 360);
  }
  return c;
}

/** Texto que aparece letra a letra; `finish` lo completa de golpe. */
class Typer {
  private timer = 0;
  private i = 0;
  private text = '';
  constructor(
    private readonly el: HTMLElement,
    private readonly tick: () => void,
  ) {}
  start(text: string): void {
    clearInterval(this.timer);
    this.text = text;
    this.i = 0;
    this.el.textContent = '';
    this.el.setAttribute('aria-label', text);
    this.timer = window.setInterval(() => {
      this.i++;
      this.el.textContent = text.slice(0, this.i);
      if (this.i % 3 === 0) this.tick();
      if (this.i >= text.length) clearInterval(this.timer);
    }, 24);
  }
  get busy(): boolean {
    return this.i < this.text.length;
  }
  finish(): void {
    clearInterval(this.timer);
    this.i = this.text.length;
    this.el.textContent = this.text;
  }
}

export interface Scene {
  root: HTMLElement;
  next(): void;
  skip(): void;
}
export function cinematic(slides: Slide[], tick: () => void, done: () => void): Scene {
  const pic = h('div.pic'),
    line = h('p'),
    who = h('b.who'),
    root = h('div.cinema', {}, pic, h('div.caption', {}, who, line)),
    type = new Typer(line, tick);
  let i = -1,
    over = false;
  const end = (): void => {
    if (over) return;
    over = true;
    type.finish();
    done();
  };
  const next = (): void => {
    if (type.busy) {
      type.finish();
      return;
    }
    const s = slides[++i];
    if (!s) {
      end();
      return;
    }
    const c = paint(s);
    c.style.setProperty('--pan', `${s.pan ?? 26}px`);
    if (s.shake) c.classList.add('quake');
    pic.replaceChildren(c);
    who.textContent = s.who ?? '';
    type.start(s.text);
  };
  root.append(
    h(
      'button.skip',
      {
        type: 'button',
        onclick: (e: Event) => {
          e.stopPropagation();
          end();
        },
      },
      'SALTAR',
    ),
  );
  root.addEventListener('click', next);
  next();
  return { root, next, skip: end };
}
/** Transmisión de radio sobre el nivel. */
export function radio(lines: [string, string][], tick: () => void, done: () => void): Scene {
  const face = h('div.face'),
    line = h('p'),
    who = h('b.who'),
    root = h(
      'div.radio',
      {},
      h('div.box', {}, face, h('div', {}, who, line), h('span.more', { 'aria-hidden': 'true' }, '▾')),
    ),
    type = new Typer(line, tick);
  let i = -1,
    over = false;
  const end = (): void => {
    if (over) return;
    over = true;
    type.finish();
    done();
  };
  const next = (): void => {
    if (type.busy) {
      type.finish();
      return;
    }
    const l = lines[++i];
    if (!l) {
      end();
      return;
    }
    face.replaceChildren(art(bust(SPEAKERS[l[0]] ?? 'vega')));
    who.textContent = l[0];
    root.dataset['who'] = SPEAKERS[l[0]] ?? '';
    type.start(l[1]);
  };
  root.append(
    h(
      'button.skip',
      {
        type: 'button',
        onclick: (e: Event) => {
          e.stopPropagation();
          end();
        },
      },
      'SALTAR',
    ),
  );
  root.addEventListener('click', next);
  next();
  return { root, next, skip: end };
}
