import type { Difficulty, HeroId } from '../sim/types';
import type { Member } from '../sim/player';

export interface Settings {
  music: number;
  sfx: number;
  auto: boolean;
  shake: boolean;
  scan: boolean;
}
/** Partida en curso: basta para retomarla en el último punto de control. */
export interface Run {
  members: Member[];
  level: number;
  checkpoint: number;
  score: number;
  difficulty: Difficulty;
  time: number;
  hurt: number;
  continues: number;
  back: { level: number; checkpoint: number } | null;
}
export interface RankEntry {
  name: string;
  score: number;
  heroes: HeroId[];
  level: number;
  difficulty: Difficulty;
  won: boolean;
}
export interface SaveData {
  settings: Settings;
  unlocked: number;
  ranks: Record<number, string>;
  shards: Record<number, number>;
  achievements: string[];
  ranking: RankEntry[];
  echo: boolean;
  run: Run | null;
  name: string;
  heroesWon: HeroId[];
  prologue: boolean;
}

const KEY = 'dimension-x-v1';
export const freshSave = (): SaveData => ({
  settings: { music: 7, sfx: 8, auto: true, shake: true, scan: false },
  unlocked: 1,
  ranks: {},
  shards: {},
  achievements: [],
  ranking: [],
  echo: false,
  run: null,
  name: '',
  heroesWon: [],
  prologue: false,
});

/** Interfaz mínima de almacenamiento: en las pruebas se usa un mapa en memoria. */
export interface Store {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}
export class SaveFile {
  data: SaveData;
  constructor(private readonly store: Store | null) {
    this.data = this.read();
  }
  private read(): SaveData {
    const base = freshSave();
    try {
      const raw = JSON.parse(this.store?.getItem(KEY) ?? 'null') as Partial<SaveData> | null;
      if (!raw || typeof raw !== 'object') return base;
      return { ...base, ...raw, settings: { ...base.settings, ...raw.settings } };
    } catch {
      return base;
    }
  }
  /** Si el navegador bloquea el guardado (modo privado), el juego sigue funcionando sin él. */
  write(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* sin guardado */
    }
  }
  reset(): void {
    const s = this.data.settings;
    this.data = { ...freshSave(), settings: s };
    this.write();
  }
  rank(e: RankEntry): number {
    const l = this.data.ranking;
    l.push(e);
    l.sort((a, b) => b.score - a.score);
    l.length = Math.min(l.length, 10);
    this.write();
    return l.indexOf(e);
  }
  qualifies(score: number): boolean {
    const l = this.data.ranking;
    return score > 0 && (l.length < 10 || score > (l[l.length - 1]?.score ?? 0));
  }
}
export const browserStore = (): Store | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};
