import type { Forge } from '../art/forge';

type Child = Node | string | null | false;
/** Crea un elemento: h('button.big', { onclick }, 'Texto'). */
export function h<K extends keyof HTMLElementTagNameMap>(
  spec: K | `${K}.${string}`,
  props: Record<string, unknown> = {},
  ...kids: Child[]
): HTMLElementTagNameMap[K] {
  const [tag, ...cls] = spec.split('.'),
    e = document.createElement(tag as K);
  e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') e.setAttribute('style', String(v));
    else if (k.startsWith('data-') || k.startsWith('aria-') || k === 'role') e.setAttribute(k, String(v));
    else (e as unknown as Record<string, unknown>)[k] = v;
  }
  for (const c of kids) if (c) e.append(c);
  return e;
}
export function art(f: Forge, label = ''): HTMLCanvasElement {
  const c = f.toCanvas();
  c.className = 'px';
  if (label) {
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', label);
  } else c.setAttribute('aria-hidden', 'true');
  return c;
}
export const num = (n: number): string => Math.round(n).toLocaleString('es');
export const clock = (s: number): string =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Mueve el foco hacia el botón más cercano en esa dirección, midiendo posiciones reales. */
export function moveFocus(root: HTMLElement, dir: 'up' | 'down' | 'left' | 'right'): boolean {
  const all = [...root.querySelectorAll<HTMLElement>('[data-nav]:not(:disabled)')].filter(
      (e) => e.offsetParent !== null,
    ),
    cur = document.activeElement as HTMLElement | null;
  if (!cur || !all.includes(cur)) {
    all[0]?.focus();
    return all.length > 0;
  }
  const a = cur.getBoundingClientRect(),
    horiz = dir === 'left' || dir === 'right';
  let best: HTMLElement | null = null,
    score = Infinity;
  for (const e of all) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect(),
      gap =
        dir === 'right'
          ? b.left - a.right
          : dir === 'left'
            ? a.left - b.right
            : dir === 'down'
              ? b.top - a.bottom
              : a.top - b.bottom;
    if (gap < -4) continue;
    const off = horiz
        ? Math.max(0, b.top - a.bottom, a.top - b.bottom)
        : Math.max(0, b.left - a.right, a.left - b.right),
      centre = horiz
        ? Math.abs(b.top + b.height / 2 - a.top - a.height / 2)
        : Math.abs(b.left + b.width / 2 - a.left - a.width / 2);
    const s = Math.max(0, gap) + off * 4 + centre * 0.3;
    if (s < score) {
      score = s;
      best = e;
    }
  }
  if (!best && !horiz) best = (dir === 'down' ? all[0] : all[all.length - 1]) ?? null;
  best?.focus();
  best?.scrollIntoView({ block: 'nearest' });
  return !!best;
}
