import type { Input } from '../app/input';
import type { Buttons } from '../sim/types';
import { h } from './dom';

const REACH = 46;
/**
 * Controles táctiles. La palanca nace donde cae el pulgar izquierdo y lo sigue;
 * a la derecha gana el botón más cercano al dedo, así no hace falta mirar.
 */
export class TouchPad {
  readonly root = h('div.touch', { hidden: true });
  private readonly base = h('div.stick', { 'aria-hidden': 'true' });
  private readonly knob = h('i');
  private id = -1;
  private ox = 0;
  private oy = 0;
  private readonly fingers = new Map<number, HTMLElement>();
  private readonly buttons: HTMLElement[];
  constructor(
    private readonly input: Input,
    onPause: () => void,
  ) {
    const mk = (act: keyof Buttons, text: string): HTMLElement =>
      h('div', { className: `tb ${act}`, 'data-act': act, role: 'button', 'aria-label': text }, text);
    this.buttons = [
      mk('jump', 'SALTO'),
      mk('fire', 'FUEGO'),
      mk('special', 'PODER'),
      mk('swap', 'ARMA'),
      mk('lock', 'FIJAR'),
    ];
    const left = h('div.zone.left'),
      right = h('div.zone.right', {}, ...this.buttons),
      pause = h('button.tpause', { type: 'button', 'aria-label': 'Pausa', onclick: onPause }, 'II');
    this.base.append(this.knob);
    left.append(this.base);
    this.root.append(left, right, pause);
    left.addEventListener('pointerdown', (e) => {
      if (this.id >= 0) return;
      e.preventDefault();
      left.setPointerCapture(e.pointerId);
      this.id = e.pointerId;
      this.ox = e.clientX;
      this.oy = e.clientY;
      this.base.classList.add('on');
      this.steer(e.clientX, e.clientY);
    });
    left.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.id) this.steer(e.clientX, e.clientY);
    });
    for (const n of ['pointerup', 'pointercancel'] as const)
      left.addEventListener(n, (e) => {
        if (e.pointerId === this.id) this.letGo();
      });
    right.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      right.setPointerCapture(e.pointerId);
      this.press(e);
    });
    right.addEventListener('pointermove', (e) => {
      if (this.fingers.has(e.pointerId)) this.press(e);
    });
    for (const n of ['pointerup', 'pointercancel'] as const)
      right.addEventListener(n, (e) => {
        this.fingers.delete(e.pointerId);
        this.refresh();
      });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  show(on: boolean): void {
    this.root.hidden = !on;
    if (!on) {
      this.letGo();
      this.fingers.clear();
      this.refresh();
    }
  }
  private steer(x: number, y: number): void {
    let dx = x - this.ox,
      dy = y - this.oy;
    const d = Math.hypot(dx, dy),
      a = Math.atan2(dy, dx);
    if (d > REACH) {
      this.ox = x - Math.cos(a) * REACH;
      this.oy = y - Math.sin(a) * REACH;
      dx = Math.cos(a) * REACH;
      dy = Math.sin(a) * REACH;
    }
    const near = (t: number, w: number): boolean =>
        d > 13 && Math.abs(Math.atan2(Math.sin(a - t), Math.cos(a - t))) < w,
      t = this.input.touch;
    t.right = near(0, 1.12);
    t.left = near(Math.PI, 1.12);
    t.up = near(-Math.PI / 2, 1.02);
    t.down = near(Math.PI / 2, 0.86);
    this.input.device = 'touch';
    const r = this.root.getBoundingClientRect();
    this.base.style.transform = `translate(${this.ox - r.left}px, ${this.oy - r.top}px) translate(-50%, -50%)`;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  private letGo(): void {
    this.id = -1;
    this.base.classList.remove('on');
    this.base.style.transform = '';
    this.knob.style.transform = '';
    const t = this.input.touch;
    t.left = t.right = t.up = t.down = false;
  }
  private press(e: PointerEvent): void {
    let best = this.buttons[0],
      bd = Infinity;
    for (const b of this.buttons) {
      const r = b.getBoundingClientRect(),
        d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2;
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    if (best) this.fingers.set(e.pointerId, best);
    this.refresh();
    this.input.device = 'touch';
  }
  private refresh(): void {
    const on = new Set(this.fingers.values());
    for (const b of this.buttons) {
      b.classList.toggle('on', on.has(b));
      this.input.touch[b.dataset['act'] as keyof Buttons] = on.has(b);
    }
  }
}
