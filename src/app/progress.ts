import { LAST_LEVEL, SECRET_LEVEL, levelDef } from '../content/campaign';
import type { World } from '../sim/world';
import type { SaveData } from './save';

export interface Achievement {
  id: string;
  name: string;
  info: string;
  secret?: boolean;
}
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', name: 'PRIMER FRAGMENTO', info: 'Supera la primera dimensión.' },
  { id: 'half', name: 'PUNTO MEDIO', info: 'Reúne cinco fragmentos del núcleo.' },
  { id: 'saved', name: 'REALIDAD RESTAURADA', info: 'Derrota a The Architect.' },
  { id: 'clean', name: 'INTOCABLE', info: 'Termina una dimensión sin recibir daño.' },
  { id: 'combo', name: 'RITMO PERFECTO', info: 'Encadena un combo de 20.' },
  { id: 'perfect', name: 'REFLEJOS CUÁNTICOS', info: 'Logra una defensa perfecta con AXEL.' },
  { id: 'phase', name: 'FANTASMA', info: 'Corta a un enemigo con el dash de NOVA.' },
  { id: 'quake', name: 'TERREMOTO', info: 'Aplasta a un enemigo cayendo con TITAN.' },
  { id: 'arsenal', name: 'ARSENAL COMPLETO', info: 'Lleva una arma a su nivel máximo.' },
  { id: 'shards', name: 'COLECCIONISTA', info: 'Encuentra 15 esquirlas ocultas.' },
  { id: 'allshards', name: 'NÚCLEO ENTERO', info: 'Encuentra todas las esquirlas.' },
  { id: 'duo', name: 'DOS SON EQUIPO', info: 'Supera una dimensión en cooperativo.' },
  { id: 'rankS', name: 'CLASE S', info: 'Consigue un rango S.' },
  { id: 'nightmare', name: 'SIN DESPERTAR', info: 'Termina la campaña en Pesadilla.' },
  { id: 'rift', name: 'EL BORRADOR', info: 'Encuentra la Dimensión 0.', secret: true },
  { id: 'echo', name: 'YA ESTUVE AQUÍ', info: 'Libera a ECHO.', secret: true },
];
export const totalShards = (): number => {
  let n = 0;
  for (let i = 1; i <= SECRET_LEVEL; i++)
    n += levelDef(i)
      .build()
      .items.filter((q) => q.kind === 'shard').length;
  return n;
};

export interface Result {
  rank: string;
  bonus: { label: string; value: number }[];
  total: number;
  seconds: number;
  shards: number;
  shardsMax: number;
}
/** Nota de la dimensión: premia no recibir daño, encadenar combos y explorar. */
export function grade(w: World): Result {
  const seconds = Math.round(w.t / 60),
    max = w.level.items.filter((i) => i.kind === 'shard').length,
    s = w.stats,
    fair = s.hurt / w.players.length;
  const points =
    (fair === 0 ? 4 : fair <= 2 ? 3 : fair <= 5 ? 2 : fair <= 9 ? 1 : 0) +
    (s.bestCombo >= 15 ? 2 : s.bestCombo >= 7 ? 1 : 0) +
    (s.shards >= max ? 1 : 0) +
    (seconds <= 210 ? 1 : 0);
  const bonus = [
    { label: 'Sin daño', value: Math.max(0, 6000 - Math.round(fair) * 800) },
    { label: 'Rapidez', value: Math.max(0, (360 - seconds) * 20) },
    { label: 'Mejor combo', value: s.bestCombo * 150 },
  ];
  return {
    rank: points >= 7 ? 'S' : points >= 5 ? 'A' : points >= 3 ? 'B' : points >= 2 ? 'C' : 'D',
    bonus,
    total: bonus.reduce((a, b) => a + b.value, 0),
    seconds,
    shards: s.shards,
    shardsMax: max,
  };
}
const ORDER = 'DCBAS';
export const betterRank = (a: string | undefined, b: string): string =>
  !a || ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a;

/** Logros que se ganan al terminar una dimensión. Devuelve solo los que acaban de cumplirse. */
export function levelAchievements(d: SaveData, w: World, r: Result, allShards: number): string[] {
  const got: string[] = [],
    id = w.def.id,
    found = Object.values(d.shards).reduce((a, b) => a + b, 0);
  if (id === 1) got.push('first');
  if (id === 5) got.push('half');
  if (id === LAST_LEVEL) {
    got.push('saved');
    if (w.difficulty === 2) got.push('nightmare');
  }
  if (w.stats.hurt === 0) got.push('clean');
  if (r.rank === 'S') got.push('rankS');
  if (w.players.length > 1) got.push('duo');
  if (found >= 15) got.push('shards');
  if (found >= allShards) got.push('allshards');
  return got.filter((g) => !d.achievements.includes(g));
}
