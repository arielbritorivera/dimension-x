import Phaser from 'phaser';
import { bossPart, bossPartNames } from '../art/bosses';
import { FOE_FRAMES, foeSheet } from '../art/foes';
import type { Forge } from '../art/forge';
import { AIMS, HERO_CELL, POSE_COUNT, heroSheet } from '../art/heroes';
import { beaconArt, bulletArt, itemArt, propArt, BULLET_COLOR, ITEM_COLOR } from '../art/objects';
import { breakTile, paintTerrain, parallaxLayer, skyLayer } from '../art/scenery';
import { THEMES } from '../art/themes';
import type { LevelDef } from '../content/campaign';
import { HERO_ORDER } from '../content/heroes';
import type { EnemyId, Level } from '../sim/level';
import type { BulletKind, ItemKind } from '../sim/types';

type Textures = Phaser.Textures.TextureManager;
const BOSS_PREFIX: Record<string, string> = {
  rex: 'rex',
  warden: 'warden',
  prisma: 'prisma',
  juggernaut: 'jug',
  leviathan: 'levi',
  colossus: 'cryo',
  forgemaster: 'forge',
  specimen: 'spec',
  halo: 'halo',
  architect: 'arch',
};

function put(t: Textures, key: string, canvas: HTMLCanvasElement): Phaser.Textures.CanvasTexture | null {
  if (t.exists(key)) t.remove(key);
  return t.addCanvas(key, canvas);
}
const forge = (t: Textures, key: string, f: Forge): void => {
  put(t, key, f.toCanvas());
};
function sheet(t: Textures, key: string, f: Forge, w: number, h: number): void {
  const tex = put(t, key, f.toCanvas());
  if (!tex) return;
  let i = 0;
  for (let y = 0; y + h <= f.h; y += h) for (let x = 0; x + w <= f.w; x += w) tex.add(i++, 0, x, y, w, h);
}
function paint(
  t: Textures,
  key: string,
  w: number,
  h: number,
  fn: (c: CanvasRenderingContext2D) => void,
): void {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) fn(g);
  put(t, key, c);
}

/** Texturas que sirven para todos los niveles. */
export function buildShared(t: Textures): void {
  paint(t, 'px', 2, 2, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 2, 2);
  });
  paint(t, 'bit', 5, 5, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 1, 5, 3);
    g.fillRect(1, 0, 3, 5);
  });
  paint(t, 'streak', 14, 2, (g) => {
    const q = g.createLinearGradient(0, 0, 14, 0);
    q.addColorStop(0, 'rgba(255,255,255,0)');
    q.addColorStop(1, '#fff');
    g.fillStyle = q;
    g.fillRect(0, 0, 14, 2);
  });
  paint(t, 'soft', 128, 128, (g) => {
    const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    q.addColorStop(0, 'rgba(255,255,255,1)');
    q.addColorStop(0.25, 'rgba(255,255,255,.55)');
    q.addColorStop(0.6, 'rgba(255,255,255,.14)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 128, 128);
  });
  paint(t, 'puff', 24, 24, (g) => {
    g.fillStyle = '#fff';
    for (const [x, y, r] of [
      [12, 13, 8],
      [7, 10, 5],
      [16, 9, 6],
      [12, 7, 5],
    ] as const)
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) if (i * i + j * j < r * r) g.fillRect(x + i, y + j, 1, 1);
  });
  paint(t, 'ring', 128, 128, (g) => {
    g.strokeStyle = '#fff';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(64, 64, 59, 0, 7);
    g.stroke();
    g.globalAlpha = 0.35;
    g.lineWidth = 12;
    g.beginPath();
    g.arc(64, 64, 52, 0, 7);
    g.stroke();
  });
  paint(t, 'star', 48, 48, (g) => {
    g.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) {
      g.save();
      g.translate(24, 24);
      g.rotate((i * Math.PI) / 4);
      g.beginPath();
      g.moveTo(-3, 0);
      g.lineTo(0, -(i % 2 ? 13 : 23));
      g.lineTo(3, 0);
      g.fill();
      g.restore();
    }
    g.beginPath();
    g.arc(24, 24, 7, 0, 7);
    g.fill();
  });
  paint(t, 'ray', 90, 360, (g) => {
    const q = g.createLinearGradient(0, 0, 0, 360);
    q.addColorStop(0, 'rgba(255,255,255,.55)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(30, 0);
    g.lineTo(56, 0);
    g.lineTo(90, 360);
    g.lineTo(0, 360);
    g.fill();
  });
  paint(t, 'column', 64, 256, (g) => {
    const q = g.createLinearGradient(0, 0, 64, 0);
    q.addColorStop(0, 'rgba(255,255,255,0)');
    q.addColorStop(0.5, 'rgba(255,255,255,.7)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 256);
  });
  for (const k of Object.keys(BULLET_COLOR) as BulletKind[]) forge(t, `b-${k}`, bulletArt(k));
  for (const k of Object.keys(ITEM_COLOR) as ItemKind[]) forge(t, `i-${k}`, itemArt(k));
}
export function buildHeroes(t: Textures): void {
  for (const id of HERO_ORDER)
    if (!t.exists(`h-${id}`)) sheet(t, `h-${id}`, heroSheet(id), HERO_CELL.w, HERO_CELL.h);
}
export const heroFrame = (aim: number, pose: number): number =>
  Math.min(AIMS.length - 1, aim) * POSE_COUNT + pose;

/** Pasos de carga de un nivel: se reparten en varios cuadros para poder animar la barra. */
export function levelSteps(t: Textures, def: LevelDef, level: Level): (() => void)[] {
  const theme = THEMES[def.theme],
    foes = new Set<EnemyId>(level.enemies.map((e) => e.type));
  for (const a of level.ambushes) for (const w of a.waves) for (const e of w) foes.add(e.type);
  if (level.props.some((p) => p.kind === 'pod') || foes.has('splitter')) foes.add('mite');
  const extra: Partial<Record<string, EnemyId[]>> = {
    rex: ['raptor'],
    warden: ['drone'],
    juggernaut: ['drone'],
    specimen: ['mite', 'splitter'],
    halo: ['seeker'],
    architect: ['mirror'],
  };
  for (const e of extra[def.boss ?? ''] ?? []) foes.add(e);
  const steps: (() => void)[] = [
    () => {
      put(t, 'sky', skyLayer(def.theme).toCanvas());
    },
  ];
  for (const d of [0, 1, 2] as const)
    steps.push(() => {
      put(t, `far${d}`, parallaxLayer(def.theme, d).toCanvas());
    });
  steps.push(() => {
    for (const k of [...t.getTextureKeys()]) if (k.startsWith('ground-')) t.remove(k);
    for (const q of paintTerrain(level, def.theme)) put(t, `ground-${q.x}`, q.canvas.toCanvas());
  });
  steps.push(() => {
    put(t, 'break', breakTile(def.theme).toCanvas());
    forge(t, 'beacon-off', beaconArt(false, theme.accent));
    forge(t, 'beacon-on', beaconArt(true, theme.accent));
    for (const p of level.props) {
      const k = propKey(p.kind, p.w, p.h);
      if (t.exists(k)) t.remove(k);
      const f = propArt(p.kind, theme, p.w, p.h);
      if (f) forge(t, k, f);
    }
  });
  for (const type of foes)
    steps.push(() => {
      const s = foeSheet(type, theme.skin);
      sheet(t, `e-${type}`, s.forge, s.w, s.h);
    });
  if (def.boss) {
    const names = bossPartNames(BOSS_PREFIX[def.boss] ?? '');
    steps.push(() => {
      for (const n of names) forge(t, n, bossPart(n, theme.accent));
    });
  }
  return steps;
}
export const propKey = (kind: string, w: number, h: number): string =>
  `p-${kind}-${['mover', 'crumble', 'phase', 'crusher'].includes(kind) ? w : ['door', 'icicle'].includes(kind) ? h : ''}`;
export { FOE_FRAMES };
