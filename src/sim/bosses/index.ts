import { Architect } from './architect';
import type { Boss } from './boss';
import { Juggernaut, Leviathan, Prisma, TyrantRex, Warden } from './early';
import { Colossus, Forgemaster, Halo, Specimen } from './late';

/** Clase y resistencia de cada jefe. */
export const BOSSES = {
  rex: { make: TyrantRex, hp: 1700 },
  warden: { make: Warden, hp: 1800 },
  prisma: { make: Prisma, hp: 2000 },
  juggernaut: { make: Juggernaut, hp: 2400 },
  leviathan: { make: Leviathan, hp: 2100 },
  colossus: { make: Colossus, hp: 2600 },
  forgemaster: { make: Forgemaster, hp: 2900 },
  specimen: { make: Specimen, hp: 3000 },
  halo: { make: Halo, hp: 3000 },
  architect: { make: Architect, hp: 5200 },
} as const;
export type BossId = keyof typeof BOSSES;

export function createBoss(
  id: BossId | null,
  cx: number,
  floor: number,
  hpScale: number,
  rate: number,
): Boss {
  const b = BOSSES[id ?? 'rex'];
  return new b.make(cx, floor, b.hp * hpScale, rate);
}
