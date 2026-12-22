import { bust, heroPortrait } from '../art/heroes';
import { itemArt } from '../art/objects';
import type { AudioEngine } from '../audio/engine';
import { ACHIEVEMENTS, type Result } from '../app/progress';
import type { SaveData, SaveFile } from '../app/save';
import { CAMPAIGN, LAST_LEVEL, SECRET_LEVEL, type LevelDef } from '../content/campaign';
import { HEROES, HERO_ORDER } from '../content/heroes';
import { WEAPONS } from '../content/weapons';
import type { Difficulty, HeroId, WeaponId } from '../sim/types';
import { art, clock, h, num } from './dom';

export const DIFFICULTY = ['RECLUTA', 'VETERANO', 'PESADILLA'] as const;
const item = (text: string, go: () => void, note = '', disabled = false): HTMLButtonElement =>
  h(
    'button.item',
    { type: 'button', 'data-nav': '1', onclick: go, disabled },
    h('span', {}, text),
    note && h('small', {}, note),
  );
const screen = (
  cls: string,
  title: string,
  back: (() => void) | null,
  ...kids: (Node | string | null | false)[]
): HTMLElement =>
  h(
    'section',
    { className: `screen ${cls}` },
    title && h('h2', {}, title),
    ...kids,
    back &&
      h('button.item.back', { type: 'button', 'data-nav': '1', 'data-back': '1', onclick: back }, 'VOLVER'),
  );

export const titleScreen = (go: () => void): HTMLElement =>
  h(
    'section.screen.title',
    { onclick: go },
    h('div.logo', {}, h('span', {}, 'DIMENSION'), h('strong', { 'data-t': 'X' }, 'X')),
    h('p.tag', {}, 'BEYOND THE LIMITS OF REALITY'),
    h('button.press', { type: 'button', 'data-nav': '1' }, 'PULSA PARA EMPEZAR'),
    h('p.credit', {}, 'Dirección creativa: Ariellito · Gentleman Game Jam'),
  );

export function mainMenu(
  d: SaveData,
  on: {
    resume(): void;
    solo(): void;
    duo(): void;
    levels(): void;
    ranking(): void;
    awards(): void;
    options(): void;
    help(): void;
  },
): HTMLElement {
  const r = d.run;
  return screen(
    'menu',
    '',
    null,
    h('div.logo.small', {}, h('span', {}, 'DIMENSION'), h('strong', { 'data-t': 'X' }, 'X')),
    h(
      'nav.list',
      { 'aria-label': 'Menú principal' },
      r &&
        item(
          'CONTINUAR',
          on.resume,
          `Dimensión ${String(r.level).padStart(2, '0')} · ${r.members.map((m) => HEROES[m.hero].name).join(' + ')}`,
        ),
      item('NUEVA PARTIDA', on.solo, '1 jugador'),
      item('COOPERATIVO', on.duo, '2 jugadores'),
      item('DIMENSIONES', on.levels, `${Math.min(d.unlocked, LAST_LEVEL)} de ${LAST_LEVEL}`),
      h('div.pair', {}, item('LOGROS', on.awards), item('RANKING', on.ranking)),
      h('div.pair', {}, item('CONTROLES', on.help), item('OPCIONES', on.options)),
    ),
  );
}

export function heroSelect(
  player: number,
  players: number,
  d: SaveData,
  taken: HeroId | null,
  difficulty: Difficulty,
  device: string,
  on: { pick(id: HeroId): void; level(): Difficulty; back(): void },
): HTMLElement {
  const stat = (label: string, v: number): HTMLElement =>
    h('div.stat', {}, h('span', {}, label), h('i', { style: `--v:${v}` }));
  const cards = HERO_ORDER.filter((id) => id !== 'echo' || d.echo).map((id) => {
    const q = HEROES[id],
      c = `#${q.color.toString(16).padStart(6, '0')}`;
    return h(
      'button.card',
      {
        type: 'button',
        'data-nav': '1',
        style: `--c:${c}`,
        onclick: () => on.pick(id),
        'aria-label': `${q.name}, ${q.role}. ${q.ability}`,
      },
      h('div.art', {}, art(heroPortrait(id, 3))),
      h('b', {}, q.name),
      h('em', {}, q.role),
      stat('VIDA', q.hp / 7),
      stat('VELOCIDAD', (q.speed - 1.4) / 1.7),
      stat('POTENCIA', q.power / 2.2),
      h('p', {}, q.ability),
      h('p.dim', {}, q.passive),
      taken === id && h('span.tag2', {}, 'J1'),
    );
  });
  const diff = h(
      'button.item.diff',
      {
        type: 'button',
        'data-nav': '1',
        onclick: () => {
          label.textContent = DIFFICULTY[on.level()] ?? '';
        },
      },
      h('small', {}, 'DIFICULTAD'),
    ),
    label = h('span', {}, DIFFICULTY[difficulty]);
  diff.append(label);
  return screen(
    'select',
    players > 1 ? `JUGADOR ${player + 1} · ELIGE HÉROE` : 'ELIGE A TU HÉROE',
    on.back,
    h('div.cards', {}, ...cards),
    h('div.foot', {}, player === 0 && diff, h('span.dim', {}, device)),
  );
}

export function levelSelect(d: SaveData, on: { play(l: LevelDef): void; back(): void }): HTMLElement {
  return screen(
    'levels',
    'DIMENSIONES',
    on.back,
    h(
      'div.grid',
      {},
      ...CAMPAIGN.filter((l) => l.id !== SECRET_LEVEL || d.achievements.includes('rift')).map((l) => {
        const open = l.id <= d.unlocked || l.id === SECRET_LEVEL;
        return h(
          'button',
          {
            type: 'button',
            className: `lvl t-${l.theme}`,
            'data-nav': '1',
            disabled: !open,
            onclick: () => on.play(l),
          },
          h('small', {}, l.id === SECRET_LEVEL ? '00' : String(l.id).padStart(2, '0')),
          h('b', {}, open ? l.name : 'BLOQUEADA'),
          h('span', {}, open ? `${'◆'.repeat(d.shards[l.id] ?? 0) || '·'}` : ''),
          d.ranks[l.id] ? h('em', {}, d.ranks[l.id] ?? '') : null,
        );
      }),
    ),
  );
}
export const awardsScreen = (d: SaveData, back: () => void): HTMLElement =>
  screen(
    'awards',
    `LOGROS ${d.achievements.length}/${ACHIEVEMENTS.length}`,
    back,
    h(
      'div.grid',
      {},
      ...ACHIEVEMENTS.map((a) => {
        const got = d.achievements.includes(a.id);
        return h(
          got ? 'div.award.got' : 'div.award',
          {},
          h('b', {}, got || !a.secret ? a.name : '???'),
          h('span', {}, got || !a.secret ? a.info : 'Logro secreto'),
        );
      }),
    ),
  );
export function rankingScreen(d: SaveData, mark: number, back: () => void): HTMLElement {
  return screen(
    'ranking',
    'RANKING LOCAL',
    back,
    d.ranking.length
      ? h(
          'table',
          {},
          h(
            'thead',
            {},
            h(
              'tr',
              {},
              ...['#', 'Nombre', 'Puntos', 'Héroe', 'Llegó a'].map((t) => h('th', { scope: 'col' }, t)),
            ),
          ),
          h(
            'tbody',
            {},
            ...d.ranking.map((r, i) =>
              h(
                i === mark ? 'tr.me' : 'tr',
                {},
                h('td', {}, String(i + 1)),
                h('td', {}, r.name),
                h('td', {}, num(r.score)),
                h('td', {}, r.heroes.map((q) => HEROES[q].name).join(' + ')),
                h('td', {}, r.won ? '★ FINAL' : `Dim. ${r.level}`),
              ),
            ),
          ),
        )
      : h('p.empty', {}, 'Todavía no hay marcas. La primera puede ser tuya.'),
  );
}
export function optionsScreen(
  save: SaveFile,
  audio: AudioEngine,
  apply: () => void,
  back: () => void,
): HTMLElement {
  const s = save.data.settings,
    changed = (): void => {
      save.write();
      apply();
    };
  const slider = (text: string, key: 'music' | 'sfx'): HTMLElement => {
    const out = h('output', {}, String(s[key])),
      input = h('input', {
        type: 'range',
        min: '0',
        max: '10',
        step: '1',
        value: String(s[key]),
        'data-nav': '1',
        'aria-label': text,
      });
    input.oninput = () => {
      s[key] = Number(input.value);
      out.textContent = input.value;
      changed();
    };
    return h('label.row', {}, h('span', {}, text), input, out);
  };
  const toggle = (text: string, key: 'auto' | 'shake' | 'scan', note: string): HTMLElement => {
    const b = h(
      'button.row',
      { type: 'button', 'data-nav': '1', role: 'switch', 'aria-checked': String(s[key]) },
      h('span', {}, text, h('small', {}, note)),
      h('b.sw'),
    );
    b.onclick = () => {
      s[key] = !s[key];
      b.setAttribute('aria-checked', String(s[key]));
      changed();
    };
    return b;
  };
  const state = h('span.dim', {}, `Audio: ${audio.state}`),
    full = document.fullscreenEnabled
      ? h(
          'button.row',
          {
            type: 'button',
            'data-nav': '1',
            onclick: () => {
              void (
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              ).catch(() => {});
            },
          },
          h('span', {}, 'Pantalla completa'),
        )
      : null;
  setTimeout(() => {
    state.textContent = `Audio: ${audio.state}`;
  }, 400);
  return screen(
    'options',
    'OPCIONES',
    back,
    h(
      'div.rows',
      {},
      slider('Música', 'music'),
      slider('Efectos', 'sfx'),
      toggle('Disparo automático', 'auto', 'Solo con controles táctiles'),
      toggle('Sacudidas y destellos', 'shake', 'Desactívalo si te molestan'),
      toggle('Pantalla de arcade', 'scan', 'Líneas de monitor antiguo'),
      full,
    ),
    state,
  );
}
export function helpScreen(back: () => void): HTMLElement {
  const row = (a: string, k: string, p: string, d1: string, d2: string): HTMLElement =>
    h('tr', {}, h('th', { scope: 'row' }, a), ...[k, p, d1, d2].map((t) => h('td', {}, t)));
  return screen(
    'help',
    'CONTROLES',
    back,
    h(
      'table',
      {},
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          ...['', '1 jugador', 'Mando', 'Coop J1', 'Coop J2'].map((t) => h('th', { scope: 'col' }, t)),
        ),
      ),
      h(
        'tbody',
        {},
        row('Mover y apuntar', 'Flechas o WASD', 'Stick / cruceta', 'WASD', 'Flechas'),
        row('Disparar', 'J o X', 'X / RT', 'F', 'K'),
        row('Saltar', 'Espacio, K o Z', 'A', 'G', 'L'),
        row('Habilidad', 'L o C', 'B / RB', 'H', 'Ñ'),
        row('Cambiar arma', 'I, V o Q', 'Y', 'T', 'O'),
        row('Fijar y apuntar', 'Shift', 'LB / LT', 'R', 'I'),
        row('Pausa', 'Esc o P', 'Start', 'Esc', 'Esc'),
      ),
    ),
    h(
      'div.arms',
      {},
      ...(Object.keys(WEAPONS) as WeaponId[]).map((w) =>
        h('div', {}, art(itemArt(w)), h('b', {}, WEAPONS[w].name), h('small', {}, WEAPONS[w].info)),
      ),
    ),
    h(
      'p.dim',
      {},
      'En pantalla táctil: pulgar izquierdo para moverte y botones a la derecha. En cooperativo con un solo mando, el mando es del jugador 2.',
    ),
  );
}
export const pauseScreen = (on: {
  resume(): void;
  retry(): void;
  options(): void;
  quit(): void;
}): HTMLElement =>
  screen(
    'pause',
    'PAUSA',
    null,
    h(
      'nav.list',
      {},
      item('SEGUIR JUGANDO', on.resume),
      item('REINTENTAR', on.retry, 'Desde el último punto de control'),
      item('OPCIONES', on.options),
      item('SALIR AL MENÚ', on.quit, 'Tu avance queda guardado'),
    ),
  );
export const loadingScreen = (l: LevelDef): { root: HTMLElement; bar(k: number): void } => {
  const i = h('i');
  return {
    root: h(
      'section',
      { className: `screen loading t-${l.theme}` },
      h('small', {}, l.id === SECRET_LEVEL ? 'DIMENSIÓN 0?' : `DIMENSIÓN ${String(l.id).padStart(2, '0')}`),
      h('h1', {}, l.name),
      h('p', {}, l.place),
      h('div.track', {}, i),
      h('p.mech', {}, l.mechanic),
    ),
    bar: (k) => {
      i.style.transform = `scaleX(${k})`;
    },
  };
};
export function resultScreen(
  l: LevelDef,
  r: Result,
  score: number,
  next: () => void,
  again: () => void,
  menu: () => void,
): HTMLElement {
  return screen(
    'result',
    l.id === SECRET_LEVEL ? 'BORRADOR RECUPERADO' : 'FRAGMENTO RECUPERADO',
    null,
    h(
      'div.rankbox',
      {},
      h('div', { className: `rank r-${r.rank}` }, r.rank),
      h(
        'dl',
        {},
        ...[
          ['Tiempo', clock(r.seconds)],
          ['Esquirlas', `${r.shards} de ${r.shardsMax}`],
          ...r.bonus.map((b) => [b.label, `+${num(b.value)}`]),
          ['TOTAL', num(score)],
        ].map(([a, b]) => h('div', {}, h('dt', {}, a ?? ''), h('dd', {}, b ?? ''))),
      ),
    ),
    l.outro ? h('p.outro', {}, l.outro) : null,
    h(
      'nav.list.flat',
      {},
      item(l.id >= LAST_LEVEL && l.id !== SECRET_LEVEL ? 'FINAL' : 'SIGUIENTE DIMENSIÓN', next),
      item('REPETIR', again),
      item('MENÚ', menu),
    ),
  );
}
export const gameOver = (score: number, on: { retry(): void; quit(): void }): HTMLElement =>
  screen(
    'over',
    'SEÑAL PERDIDA',
    null,
    h('p', {}, 'La realidad no se rinde tan fácil.'),
    h('p.big', {}, num(score)),
    h(
      'nav.list',
      {},
      item('CONTINUAR', on.retry, 'Desde el control, con 3 vidas. La puntuación vuelve a cero.'),
      item('SALIR AL MENÚ', on.quit),
    ),
  );
export function nameEntry(score: number, name: string, done: (name: string) => void): HTMLElement {
  const input = h('input', {
    type: 'text',
    maxLength: 10,
    value: name || 'JUGADOR',
    'data-nav': '1',
    autocomplete: 'off',
    spellcheck: false,
    enterKeyHint: 'done',
    id: 'pname',
  });
  const form = h(
    'form',
    {},
    h('label', { htmlFor: 'pname' }, 'Tu nombre'),
    input,
    h('button.item', { type: 'submit', 'data-nav': '1' }, 'GUARDAR MARCA'),
  );
  form.onsubmit = (e) => {
    e.preventDefault();
    done(input.value.trim().toUpperCase().slice(0, 10) || 'JUGADOR');
  };
  return screen('name', '¡ENTRAS EN EL RANKING!', null, h('p.big', {}, num(score)), form);
}
export const credits = (score: number, done: () => void): HTMLElement =>
  h(
    'section.screen.credits',
    { onclick: done },
    h('h2', {}, 'REALIDAD RESTAURADA'),
    h('div.faces', {}, ...(['axel', 'nova', 'titan'] as HeroId[]).map((q) => art(bust(q)))),
    h('p.big', {}, num(score)),
    h(
      'dl',
      {},
      ...[
        ['Dirección creativa', 'Ariellito'],
        ['Producción', 'Ariellito y su padre'],
        ['Código, arte y música', 'Generados con ayuda de IA (Claude Code)'],
        ['Evento', 'Gentleman Game Jam'],
      ].map(([a, b]) => h('div', {}, h('dt', {}, a ?? ''), h('dd', {}, b ?? ''))),
    ),
    h('p.dim', {}, 'Gracias por jugar. Dicen que hay un código antiguo que abre otra puerta…'),
    h('button.item', { type: 'button', 'data-nav': '1' }, 'CONTINUAR'),
  );
