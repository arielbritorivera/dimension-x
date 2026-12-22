import { noButtons, type Buttons } from '../sim/types';

export type MenuAction = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'pause';
export type Device = 'keyboard' | 'gamepad' | 'touch';
type Map = Record<keyof Buttons, string[]>;
/** event.code describe la posición física de la tecla: funciona igual en teclados español e inglés. */
export const SOLO: Map = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['Space', 'KeyK', 'KeyZ'],
  fire: ['KeyJ', 'KeyX'],
  special: ['KeyL', 'KeyC'],
  swap: ['KeyI', 'KeyV', 'KeyQ'],
  lock: ['ShiftLeft', 'ShiftRight'],
};
export const DUO: [Map, Map] = [
  {
    left: ['KeyA'],
    right: ['KeyD'],
    up: ['KeyW'],
    down: ['KeyS'],
    fire: ['KeyF'],
    jump: ['KeyG', 'Space'],
    special: ['KeyH'],
    swap: ['KeyT'],
    lock: ['KeyR', 'ShiftLeft'],
  },
  {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    fire: ['KeyK', 'Numpad1'],
    jump: ['KeyL', 'Numpad2'],
    special: ['Semicolon', 'Numpad3'],
    swap: ['KeyO', 'Numpad5'],
    lock: ['KeyI', 'Numpad4'],
  },
];
const MENU: Record<string, MenuAction> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Enter: 'ok',
  Space: 'ok',
  NumpadEnter: 'ok',
  KeyJ: 'ok',
  Escape: 'back',
  Backspace: 'back',
  KeyP: 'pause',
};
/** Nombre de cada acción según el mando que se está usando; aparece en el tutorial. */
export const LABELS: Record<Device, Record<string, string>> = {
  keyboard: { move: '← →', jump: 'ESPACIO', fire: 'J', special: 'L', swap: 'I', lock: 'SHIFT' },
  gamepad: { move: 'STICK', jump: 'A', fire: 'X', special: 'B', swap: 'Y', lock: 'LB' },
  touch: {
    move: 'el pulgar izquierdo',
    jump: 'SALTO',
    fire: 'FUEGO',
    special: 'PODER',
    swap: 'ARMA',
    lock: 'FIJAR',
  },
};

export class Input {
  readonly touch: Buttons = noButtons();
  players = 1;
  device: Device = 'keyboard';
  /** Mientras hay un menú abierto las teclas son del menú; en juego, del héroe. */
  onMenu: (a: MenuAction, device: Device) => void = () => {};
  onRaw: (code: string) => void = () => {};
  private readonly held = new Set<string>();
  private padHeld = new Map<string, number>();

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      const typing = e.target instanceof HTMLInputElement && e.target.type === 'text';
      if (typing && !['Enter', 'Escape', 'ArrowDown', 'ArrowUp'].includes(e.code)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.device = 'keyboard';
      if (!e.repeat) {
        this.held.add(e.code);
        this.onRaw(e.code);
      }
      const a = MENU[e.code];
      if (a && (!e.repeat || ['up', 'down', 'left', 'right'].includes(a))) {
        if (a === 'ok') e.preventDefault();
        this.onMenu(a, 'keyboard');
      }
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    target.addEventListener('blur', () => this.held.clear());
  }
  get pads(): Gamepad[] {
    return (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p?.connected);
  }
  /** Quién usa qué. Con un solo mando en cooperativo, el mando es del jugador 2. */
  deviceOf(player: number): string {
    const n = this.pads.length;
    if (this.players === 1) return n ? 'Teclado o mando' : 'Teclado';
    if (n >= 2) return `Mando ${player + 1}`;
    if (n === 1) return player ? 'Mando' : 'Teclado';
    return player ? 'Flechas · K L Ñ O' : 'WASD · F G H T';
  }

  /** Teclas que debe nombrar el tutorial en este momento. */
  labels(touch: boolean): Record<string, string> {
    if (this.device === 'gamepad') return LABELS.gamepad;
    if (touch) return LABELS.touch;
    return this.players === 2 && !this.pads.length
      ? { move: 'A D / ← →', jump: 'G / L', fire: 'F / K', special: 'H / Ñ', swap: 'T / O', lock: 'R / I' }
      : LABELS.keyboard;
  }
  read(player: number): Buttons {
    const b = noButtons(),
      pads = this.pads,
      map =
        this.players === 1 || (pads.length === 1 && player === 0)
          ? SOLO
          : pads.length >= 1
            ? null
            : DUO[player];
    const keys = Object.keys(b) as (keyof Buttons)[];
    if (map) for (const k of keys) b[k] = map[k].some((c) => this.held.has(c));
    const list =
      this.players === 1 ? pads : pads.length >= 2 ? [pads[player]] : player === 1 ? [pads[0]] : [];
    for (const p of list) if (p) this.mix(b, p);
    if (player === 0) for (const k of keys) b[k] ||= this.touch[k];
    return b;
  }
  private mix(b: Buttons, p: Gamepad): void {
    const on = (i: number): boolean => p.buttons[i]?.pressed ?? false,
      x = p.axes[0] ?? 0,
      y = p.axes[1] ?? 0,
      d = 0.38;
    b.left ||= x < -d || on(14);
    b.right ||= x > d || on(15);
    b.up ||= y < -0.45 || on(12);
    b.down ||= y > 0.5 || on(13);
    b.jump ||= on(0);
    b.fire ||= on(2) || on(7);
    b.special ||= on(1) || on(5);
    b.swap ||= on(3);
    b.lock ||= on(4) || on(6);
    if (p.buttons.some((q) => q.pressed) || Math.hypot(x, y) > 0.6) this.device = 'gamepad';
  }
  /** Los mandos no avisan con eventos: hay que preguntarles en cada cuadro. */
  pollPads(): void {
    for (const p of this.pads) {
      const x = p.axes[0] ?? 0,
        y = p.axes[1] ?? 0,
        on = (i: number): boolean => p.buttons[i]?.pressed ?? false;
      const now: [MenuAction, boolean][] = [
        ['up', on(12) || y < -0.6],
        ['down', on(13) || y > 0.6],
        ['left', on(14) || x < -0.6],
        ['right', on(15) || x > 0.6],
        ['ok', on(0)],
        ['back', on(1)],
        ['pause', on(9)],
      ];
      for (const [a, pressed] of now) {
        const key = `${p.index}${a}`,
          n = pressed ? (this.padHeld.get(key) ?? 0) + 1 : 0;
        this.padHeld.set(key, n);
        if (n === 1 || (n > 24 && n % 7 === 0 && ['up', 'down', 'left', 'right'].includes(a))) {
          this.device = 'gamepad';
          if (n === 1) this.onRaw(`pad-${a}`);
          this.onMenu(a, 'gamepad');
        }
      }
    }
  }
  rumble(power: number, ms: number): void {
    for (const p of this.pads)
      p.vibrationActuator
        ?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: power, weakMagnitude: power * 0.6 })
        .catch(() => {});
  }
  release(): void {
    this.held.clear();
    Object.assign(this.touch, noButtons());
  }
}

const CODE = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'b', 'a'];
/** Detector del código secreto: acepta teclado, mando o deslizamientos del dedo. */
export class SecretCode {
  private at = 0;
  static name(raw: string): string {
    const m: Record<string, string> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      KeyB: 'b',
      KeyA: 'a',
      'pad-up': 'up',
      'pad-down': 'down',
      'pad-left': 'left',
      'pad-right': 'right',
      'pad-back': 'b',
      'pad-ok': 'a',
    };
    return m[raw] ?? raw;
  }
  feed(raw: string): boolean {
    const k = SecretCode.name(raw);
    if (k === CODE[this.at] || (raw === 'tap' && this.at >= 8)) this.at++;
    else this.at = k === 'up' ? (this.at === 2 ? 2 : 1) : 0;
    if (this.at < CODE.length) return false;
    this.at = 0;
    return true;
  }
  get armed(): boolean {
    return this.at >= 8;
  }
}
