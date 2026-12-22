import { T, TILE, type ItemKind, type Point } from './types';

export type EnemyId =
  | 'trooper'
  | 'raptor'
  | 'talon'
  | 'drone'
  | 'turret'
  | 'bulwark'
  | 'sniper'
  | 'crawler'
  | 'burrower'
  | 'phantom'
  | 'bomber'
  | 'hopper'
  | 'spitter'
  | 'splitter'
  | 'mite'
  | 'seeker'
  | 'jetter'
  | 'brute'
  | 'mirror';

export type PropKind =
  | 'mover'
  | 'crumble'
  | 'phase'
  | 'crusher'
  | 'jet'
  | 'pad'
  | 'door'
  | 'switch'
  | 'barrel'
  | 'crate'
  | 'lamp'
  | 'chrono'
  | 'icicle'
  | 'well'
  | 'flip'
  | 'portal'
  | 'pod'
  | 'pool'
  | 'sign'
  | 'rift';

export interface PropSpec {
  kind: PropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Datos según el tipo: recorrido, periodo, desfase, pareja, texto o botín. */
  dx: number;
  dy: number;
  period: number;
  offset: number;
  link: number;
  text: string;
  loot: ItemKind | '';
}
export interface EnemySpec {
  type: EnemyId;
  x: number;
  y: number;
  flip: boolean;
}
export interface Ambush {
  x: number;
  y: number;
  waves: EnemySpec[][];
}

export interface Level {
  cols: number;
  rows: number;
  tiles: Uint8Array;
  start: Point;
  end: Point;
  path: Point[];
  enemies: EnemySpec[];
  items: { kind: ItemKind; x: number; y: number }[];
  props: PropSpec[];
  checkpoints: Point[];
  ambushes: Ambush[];
  arena: { x: number; y: number } | null;
  /** Lava que sube: se activa al llegar a `from` y se detiene en `top`. */
  lava: { from: number; to: number; bottom: number; top: number } | null;
}

/**
 * Constructor de niveles. Funciona como una impresora: un cursor avanza de
 * izquierda a derecha y cada instrucción añade el siguiente tramo del mapa.
 * Las distancias están en casillas de 16 px. Los `dx` cuentan desde el cursor
 * y los `up` son casillas por encima del suelo.
 */
export class LevelBuilder {
  readonly tiles: Uint8Array;
  private col = 0;
  private roofGap = 0;
  private skin: number = T.SOLID;
  readonly path: Point[] = [];
  readonly enemies: EnemySpec[] = [];
  readonly items: Level['items'] = [];
  readonly props: PropSpec[] = [];
  readonly checkpoints: Point[] = [];
  readonly ambushes: Ambush[] = [];
  private arenaAt: Level['arena'] = null;
  private lavaSpec: Level['lava'] = null;
  private startAt: Point | null = null;

  constructor(
    readonly cols: number,
    readonly rows: number,
    private floor: number,
  ) {
    this.tiles = new Uint8Array(cols * rows);
  }

  private set(c: number, r: number, t: number): void {
    if (c >= 0 && c < this.cols && r >= 0 && r < this.rows) this.tiles[r * this.cols + c] = t;
  }
  private px(dx: number): number {
    return (this.col + dx) * TILE + TILE / 2;
  }
  private py(up: number): number {
    return (this.floor - up) * TILE;
  }

  // --- Terreno ---
  /** Techo sólido a `gap` casillas del suelo (0 = cielo abierto). */
  roof(gap: number): this {
    this.roofGap = gap;
    return this;
  }
  /** Material del suelo que se imprima a partir de aquí. */
  surface(t: number): this {
    this.skin = t;
    return this;
  }

  flat(n: number): this {
    this.mark();
    for (let i = 0; i < n; i++) this.column(this.floor, this.skin);
    this.mark(-1);
    return this;
  }
  /** Sube el nivel del suelo (negativo = baja). */
  rise(n: number): this {
    this.floor -= n;
    return this;
  }
  /** Vacío; con `hazard`, un foso con lava, ácido o púas en el fondo. */
  gap(n: number, hazard = 0): this {
    for (let i = 0; i < n; i++) {
      this.column(this.rows + 1, T.SOLID);
      if (hazard)
        for (let r = this.floor + hazard; r < this.rows; r++)
          this.set(this.col - 1, r, r === this.floor + hazard ? T.HAZARD : T.SOLID);
    }
    return this;
  }
  /** Franja de suelo peligroso al ras. */
  spikes(n: number): this {
    for (let i = 0; i < n; i++) {
      this.column(this.floor + 1, T.SOLID);
      this.set(this.col - 1, this.floor, T.HAZARD);
    }
    return this;
  }
  private column(floor: number, skin: number): void {
    for (let r = floor; r < this.rows; r++) this.set(this.col, r, r === floor ? skin : T.SOLID);
    if (this.roofGap) for (let r = 0; r < this.floor - this.roofGap; r++) this.set(this.col, r, T.SOLID);
    this.col++;
  }
  /** Rellena un rectángulo de casillas relativo al cursor y al suelo. */
  block(dx: number, up: number, w: number, h: number, t: number = T.SOLID): this {
    for (let c = 0; c < w; c++)
      for (let r = 0; r < h; r++) this.set(this.col + dx + c, this.floor - up - r - 1, t);
    return this;
  }
  /** Plataforma que se atraviesa desde abajo. */
  plat(dx: number, up: number, w: number): this {
    for (let c = 0; c < w; c++) this.set(this.col + dx + c, this.floor - up, T.ONEWAY);
    return this;
  }
  /** Punto de paso: guía al robot que prueba el nivel. */
  way(dx: number, up = 0): this {
    this.path.push({ x: this.px(dx), y: this.py(up) });
    return this;
  }
  private mark(dx = 1): void {
    this.way(dx);
  }

  /** Pozo vertical de `w` casillas de ancho. `dir` 1 = subir, -1 = bajar. Alterna plataformas a izquierda y derecha. */
  shaft(w: number, height: number, dir: 1 | -1, every = 4): this {
    const from = this.floor,
      to = this.floor - height * dir;
    const low = Math.max(from, to),
      high = Math.min(from, to);
    const left = this.col;
    for (let c = 0; c < w; c++)
      for (let r = 0; r < this.rows; r++) this.set(left + c, r, r >= low || r < high - 8 ? T.SOLID : T.EMPTY);
    const steps = Math.floor(height / every);
    for (let i = 1; i <= steps; i++) {
      const row = dir === 1 ? from - i * every : from + i * every,
        side = i % 2 === 0,
        len = Math.ceil(w * 0.55);
      if (dir === -1 && row >= low) break;
      const c0 = side ? left : left + w - len;
      const last = dir === 1 && i === steps;
      for (let c = 0; c < len; c++) this.set(c0 + c, row, T.ONEWAY);
      if (last) for (let c = 0; c < w; c++) if (c >= w - 4) this.set(left + c, row, T.ONEWAY);
      this.path.push({ x: (c0 + len / 2) * TILE, y: row * TILE });
    }
    this.floor = to;
    this.col += w;
    // Muros laterales: la entrada y la salida quedan abiertas.
    for (let r = high - 8; r < low; r++) {
      for (let k = 0; k < 3; k++) {
        if (dir === 1 ? r < from - 8 : r > from) this.set(left - 1 - k, r, T.SOLID);
        if (dir === 1 ? r > to : r < to - 8) this.set(this.col + k, r, T.SOLID);
      }
    }
    return this;
  }

  // --- Contenido ---
  start(dx = 3): this {
    this.startAt = { x: this.px(dx), y: this.py(0) };
    this.checkpoints.push(this.startAt);
    return this;
  }
  check(dx = 0): this {
    this.checkpoints.push({ x: this.px(dx), y: this.py(0) });
    return this;
  }
  foe(type: EnemyId, dx: number, up = 0, flip = false): this {
    this.enemies.push({ type, x: this.px(dx), y: this.py(up), flip });
    return this;
  }
  item(kind: ItemKind, dx: number, up = 1): this {
    this.items.push({ kind, x: this.px(dx), y: this.py(up) });
    return this;
  }
  /** Fila de chips de energía que marca el camino. */
  chips(dx: number, n: number, up = 1, arch = 0): this {
    for (let i = 0; i < n; i++)
      this.item('chip', dx + i * 1.5, up + Math.sin((i / Math.max(1, n - 1)) * Math.PI) * arch);
    return this;
  }
  prop(kind: PropKind, dx: number, up: number, o: Partial<PropSpec> = {}): this {
    this.props.push({
      kind,
      x: this.px(dx),
      y: this.py(up),
      w: 48,
      h: 16,
      dx: 0,
      dy: 0,
      period: 120,
      offset: 0,
      link: 0,
      text: '',
      loot: '',
      ...o,
    });
    return this;
  }
  ambush(dx: number, ...waves: [EnemyId, number, number][][]): this {
    const x = this.px(dx),
      y = this.py(0);
    this.ambushes.push({
      x,
      y,
      waves: waves.map((wave) =>
        wave.map(([type, ox, up]) => ({ type, x: x + ox * TILE, y: y - up * TILE, flip: false })),
      ),
    });
    return this;
  }
  /** La lava empieza `below` casillas bajo el suelo actual y sube hasta `rise` casillas más arriba. */
  lava(from: number, to: number, below: number, rise: number): this {
    this.lavaSpec = { from: this.px(from), to: this.px(to), bottom: this.py(-below), top: this.py(rise) };
    return this;
  }
  /** Sala de jefe: 40 casillas exactas, una pantalla. */
  arena(platforms: [number, number, number][] = [], roof = 0): this {
    this.roofGap = 0;
    this.flat(3);
    this.check(-2);
    this.arenaAt = { x: this.col * TILE, y: this.floor * TILE };
    const left = this.col;
    for (const [dx, up, w] of platforms) this.plat(dx, up, w);
    this.roofGap = roof;
    for (let i = 0; i < 40; i++) this.column(this.floor, this.skin);
    this.path.push({ x: (left + 20) * TILE, y: this.floor * TILE });
    return this;
  }
  here(): number {
    return this.col;
  }

  build(): Level {
    const cols = this.col;
    const tiles = new Uint8Array(cols * this.rows);
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < cols; c++) tiles[r * cols + c] = this.tiles[r * this.cols + c] ?? 0;
    const end = { x: (cols - 3) * TILE, y: this.floor * TILE };
    return {
      cols,
      rows: this.rows,
      tiles,
      start: this.startAt ?? { x: 48, y: this.py(0) },
      end,
      path: this.path,
      enemies: this.enemies,
      items: this.items,
      props: this.props,
      checkpoints: this.checkpoints,
      ambushes: this.ambushes,
      arena: this.arenaAt,
      lava: this.lavaSpec,
    };
  }
}
