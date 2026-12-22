import type { WeaponId } from '../sim/types';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  info: string;
  delay: number;
  color: number;
}

/** `delay` = pasos entre disparos (60 pasos = 1 segundo) antes de aplicar la cadencia del héroe. */
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pulse: { id: 'pulse', name: 'PULSO', info: 'Convencional. Precisa y fiable.', delay: 8, color: 0x8ff0ff },
  spread: { id: 'spread', name: 'MÚLTIPLE', info: 'Abanico de disparos.', delay: 13, color: 0xffd24a },
  laser: { id: 'laser', name: 'LÁSER', info: 'Atraviesa enemigos.', delay: 17, color: 0xff4fd8 },
  flame: { id: 'flame', name: 'LANZALLAMAS', info: 'Corto alcance, daño brutal.', delay: 3, color: 0xff7a2e },
  rocket: { id: 'rocket', name: 'LANZACOHETES', info: 'Explota y rompe muros.', delay: 32, color: 0xff5a4a },
};
