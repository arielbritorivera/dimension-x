import { bust } from '../art/heroes';
import { itemArt } from '../art/objects';
import { WEAPONS } from '../content/weapons';
import type { Player } from '../sim/player';
import type { World } from '../sim/world';
import { art, h, num } from './dom';

interface Panel {
  root: HTMLElement;
  hp: HTMLElement;
  energy: HTMLElement;
  lives: HTMLElement;
  weapons: HTMLElement;
  note: HTMLElement;
  key: string;
}
/** Marcador. Solo toca la página cuando cambia un dato: así no gasta tiempo de cuadro. */
export class Hud {
  readonly root = h('div.hud', { hidden: true });
  private panels: Panel[] = [];
  private readonly score = h('b.score', {}, '0');
  private readonly combo = h('div.combo');
  private readonly shards = h('span.shards');
  private readonly bossName = h('span');
  private readonly bossFill = h('i');
  private readonly boss = h(
    'div.bossbar',
    { hidden: true },
    this.bossName,
    h('div.track', {}, this.bossFill),
  );
  private readonly hint = h('div.hint', { hidden: true, role: 'status' });
  private readonly banner = h('div.banner', { hidden: true });
  private readonly go = h('div.go', { hidden: true }, 'AVANZA ▸');
  private readonly toast = h('div.toast', { hidden: true, role: 'status' });
  private hintText = '';
  private hintLeft = 0;
  private toastLeft = 0;
  private bannerLeft = 0;
  private goLeft = 0;
  private lastCombo = 0;
  private queue: string[][] = [];

  build(w: World): void {
    this.panels = w.players.map((p, i) => {
      const hp = h('div.hp'),
        energy = h('i'),
        lives = h('span.lives'),
        weapons = h('div.weapons'),
        note = h('div.note');
      return {
        root: h(
          i ? 'div.panel.right' : 'div.panel',
          { style: `--c:#${p.def.color.toString(16).padStart(6, '0')}` },
          h('div.face', {}, art(bust(p.def.id))),
          h(
            'div.data',
            {},
            h('div.line', {}, h('b', {}, p.def.name), lives),
            hp,
            h('div.energy', {}, energy),
            weapons,
          ),
          note,
        ),
        hp,
        energy,
        lives,
        weapons,
        note,
        key: '',
      };
    });
    this.root.replaceChildren(
      ...this.panels.map((p) => p.root),
      h('div.centre', {}, h('span.label', {}, 'PUNTOS'), this.score, this.shards, this.combo),
      this.boss,
      this.hint,
      this.banner,
      this.go,
      this.toast,
    );
    this.boss.hidden = true;
    this.hint.hidden = true;
    this.banner.hidden = true;
    this.hintText = '';
    this.bannerLeft = 0;
    this.go.hidden = true;
  }
  private panel(q: Panel, p: Player): void {
    const m = p.member,
      key = `${p.hp}|${p.armor}|${m.lives}|${m.slot}|${m.weapons.map((w) => w.id + w.level).join()}|${p.state}`;
    const e = Math.round(p.energy);
    q.energy.style.width = `${e}%`;
    q.energy.classList.toggle('ready', p.energy >= p.def.specialCost);
    if (key === q.key) return;
    if (q.key && Number(q.key.split('|')[0]) > p.hp) {
      q.root.classList.remove('hit');
      void q.root.offsetWidth;
      q.root.classList.add('hit');
    }
    q.key = key;
    q.hp.replaceChildren(
      ...Array.from({ length: p.maxHp }, (_, i) => h(i < p.hp ? 'i.on' : 'i')),
      ...Array.from({ length: p.armor }, () => h('i.armor')),
    );
    q.hp.classList.toggle('low', p.hp <= 1);
    q.lives.textContent = `♥ ${m.lives}`;
    q.weapons.replaceChildren(
      ...m.weapons.map((w, i) =>
        h(
          i === m.slot ? 'span.on' : 'span',
          { title: WEAPONS[w.id].name },
          art(itemArt(w.id)),
          h('small', {}, '▮'.repeat(w.level)),
        ),
      ),
    );
    q.note.textContent = p.state === 'out' ? 'FUEGO: pedir una vida' : '';
  }
  update(w: World, base: number): void {
    w.players.forEach((p, i) => {
      const q = this.panels[i];
      if (q) this.panel(q, p);
    });
    const s = num(base + w.score);
    if (this.score.textContent !== s) this.score.textContent = s;
    if (w.combo !== this.lastCombo) {
      this.lastCombo = w.combo;
      this.combo.textContent = w.combo > 2 ? `COMBO ×${w.combo}` : '';
      if (w.combo > 2) {
        this.combo.classList.remove('pop');
        void this.combo.offsetWidth;
        this.combo.classList.add('pop');
      }
    }
    const sh = '◆'.repeat(w.stats.shards);
    if (this.shards.textContent !== sh) this.shards.textContent = sh;
    const b = w.boss;
    this.boss.hidden = !b || b.dead;
    if (b) {
      this.bossName.textContent = b.name;
      this.bossFill.style.width = `${Math.max(0, Math.min(1, b.t < 150 ? b.t / 150 : b.hp / b.maxHp) * 100)}%`;
    }
    if (this.toastLeft > 0 && --this.toastLeft === 0) this.toast.hidden = true;
    if (!this.toastLeft && this.queue.length) this.show(this.queue.shift() ?? []);
    if (this.bannerLeft > 0 && --this.bannerLeft === 0) this.banner.hidden = true;
    if (this.goLeft > 0 && --this.goLeft === 0) this.go.hidden = true;
    if (this.hintLeft > 0 && --this.hintLeft === 0) {
      this.hint.hidden = true;
      this.hintText = '';
    }
  }
  setHint(text: string, done = false): void {
    this.hintLeft = done ? 50 : 20;
    if (text + String(done) === this.hintText) return;
    this.hintText = text + String(done);
    this.hint.hidden = false;
    this.hint.classList.toggle('done', done);
    this.hint.textContent = (done ? '✓ ' : '') + text;
  }
  announce(kind: 'warn' | 'level' | 'good', title: string, sub: string, steps = 150): void {
    this.banner.className = `banner ${kind}`;
    this.banner.replaceChildren(h('small', {}, sub), h('strong', {}, title));
    this.banner.hidden = false;
    this.bannerLeft = steps;
  }
  advance(): void {
    this.go.hidden = false;
    this.goLeft = 160;
  }
  achievement(name: string, info: string): void {
    this.queue.push([name, info]);
  }
  private show([name = '', info = '']: string[]): void {
    this.toast.replaceChildren(h('small', {}, 'LOGRO DESBLOQUEADO'), h('b', {}, name), h('span', {}, info));
    this.toast.hidden = false;
    this.toastLeft = 200;
  }
}
