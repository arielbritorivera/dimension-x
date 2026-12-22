import type { HeroId } from '../sim/types';
import { HEROES } from './heroes';

/** Lo que dice cada héroe en el mismo momento. Solo se oye a quien está jugando. */
export type Reply = Record<HeroId, string>;
/** Una frase fija `[quién, qué]` o el turno de los jugadores. */
export type Line = [speaker: string, text: string] | Reply;
export type Script = Line[];

/**
 * Adapta un texto a quienes juegan:
 * - `{heroes}` se cambia por sus nombres: «NOVA» o «NOVA y TITAN».
 * - `{ven|vengan}` elige la primera opción con un jugador y la segunda con dos.
 */
export function address(text: string, heroes: readonly HeroId[]): string {
  return text
    .replaceAll('{heroes}', [...new Set(heroes)].map((id) => HEROES[id].name).join(' y '))
    .replace(/\{([^|{}]*)\|([^|{}]*)\}/g, (_, one: string, two: string) => (heroes.length > 1 ? two : one));
}

/** Convierte un guion en las frases que se muestran, con la voz de quienes juegan. */
export function perform(script: Script, heroes: readonly HeroId[]): [string, string][] {
  return script.flatMap((line): [string, string][] =>
    Array.isArray(line)
      ? [[line[0], address(line[1], heroes)]]
      : [...new Set(heroes)].map((id) => [HEROES[id].name, line[id]]),
  );
}
