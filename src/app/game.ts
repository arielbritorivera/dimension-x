import { AudioEngine } from '../audio/engine';
import { playSfx, uiSound } from '../audio/sfx';
import { HINTS, LAST_LEVEL, SECRET_LEVEL, levelDef, type LevelDef } from '../content/campaign';
import { newMember, type Member } from '../sim/player';
import type { Buttons, Difficulty, GameEvent, HeroId } from '../sim/types';
import { World } from '../sim/world';
import { perform } from '../content/story';
import { PROLOGUE, SECRET, cinematic, ending, radio, type Scene } from '../ui/cinema';
import { h, moveFocus } from '../ui/dom';
import { Hud } from '../ui/hud';
import * as S from '../ui/screens';
import { TouchPad } from '../ui/touch';
import type { GameScene, SceneHost } from '../view/game-scene';
import { THEMES } from '../art/themes';
import { Input, SecretCode, type MenuAction } from './input';
import { ACHIEVEMENTS, betterRank, grade, levelAchievements, totalShards } from './progress';
import type { Run, SaveFile } from './save';

/** Dirige todo lo que ocurre fuera de la simulación: menús, historia, progreso y sonido. */
export class Game implements SceneHost {
  readonly audio = new AudioEngine();
  readonly input = new Input(window);
  readonly hud = new Hud();
  readonly pad: TouchPad;
  scene!: GameScene;
  world: World | null = null;
  run: Run | null = null;
  phase: 'menu' | 'story' | 'play' | 'pause' = 'menu';
  private readonly layer = h('div.layer');
  private backAction: (() => void) | null = null;
  private story: Scene | null = null;
  private readonly code = new SecretCode();
  private readonly learned = new Set<string>();
  private single = false;
  private readonly allShards = totalShards();
  private touchMode = matchMedia('(pointer: coarse)').matches;
  private atMenu = false;

  constructor(
    readonly save: SaveFile,
    readonly stage: HTMLElement,
    readonly shell: HTMLElement,
  ) {
    this.pad = new TouchPad(this.input, () => this.pause());
    stage.append(this.hud.root, this.layer);
    shell.append(this.pad.root);
    this.applySettings();
    this.input.onMenu = (a) => this.menu(a);
    this.input.onRaw = (c) => this.secret(c);
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const)
      window.addEventListener(e, () => this.audio.unlock(), { passive: true });
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType !== 'mouse' && !this.touchMode) {
          this.touchMode = true;
          if (this.phase === 'play') this.pad.show(true);
        }
      },
      { passive: true },
    );
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      this.audio.suspend(document.hidden);
    });
    window.addEventListener('gamepaddisconnected', () => this.pause());
    let sx = 0,
      sy = 0;
    shell.addEventListener('pointerdown', (e) => {
      sx = e.clientX;
      sy = e.clientY;
    });
    shell.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' || !this.atMenu) return;
      const dx = e.clientX - sx,
        dy = e.clientY - sy;
      this.secret(
        Math.hypot(dx, dy) < 24
          ? 'tap'
          : Math.abs(dx) > Math.abs(dy)
            ? dx > 0
              ? 'right'
              : 'left'
            : dy > 0
              ? 'down'
              : 'up',
      );
    });
    const poll = (): void => {
      this.input.pollPads();
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
    this.layer.addEventListener('focusin', () => uiSound(this.audio, 'move'));
    this.layer.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button'))
        uiSound(this.audio, (e.target as HTMLElement).closest('[data-back]') ? 'back' : 'ok');
    });
  }
  private applySettings(): void {
    const s = this.save.data.settings;
    this.audio.setVolume(s.music / 10, s.sfx / 10);
  }

  // --- Interfaz SceneHost ---
  quality(): { shake: boolean; scan: boolean } {
    return this.save.data.settings;
  }
  inputs(): Buttons[] {
    const w = this.world;
    if (!w) return [];
    const list = w.players.map((_, i) => this.input.read(i));
    const p = w.players[0],
      b = list[0];
    if (
      p &&
      b &&
      this.touchMode &&
      this.save.data.settings.auto &&
      p.state === 'play' &&
      (w.boss?.active || w.enemies.some((e) => w.onScreen(e.x, e.y, -10) && (e.x - p.x) * p.dir > -30))
    )
      b.fire = true;
    return list;
  }
  onEvent(e: GameEvent, w: World): void {
    playSfx(this.audio, e);
    if (e.type === 'boss') {
      this.hud.announce('warn', e.s, '¡ALERTA!', 160);
      this.audio.play(w.def.id === LAST_LEVEL ? 'final' : 'boss');
    } else if (e.type === 'ambush') this.hud.announce('warn', 'EMBOSCADA', 'ZONA SELLADA', 90);
    else if (e.type === 'ambushend') {
      this.hud.advance();
    } else if (e.type === 'bossdead') this.audio.play('');
    else if (e.type === 'checkpoint') {
      this.hud.announce('good', 'PUNTO DE CONTROL', 'Avance guardado', 90);
      this.store(w);
    } else if (e.type === 'lavastart') this.hud.announce('warn', '¡SUBE!', 'LA LAVA CRECE', 110);
    else if (e.type === 'phase') this.hud.announce('warn', `FASE ${e.n}`, 'THE ARCHITECT', 90);
    else if (e.type === 'hurt' || e.type === 'die')
      this.input.rumble(e.type === 'die' ? 1 : 0.6, e.type === 'die' ? 500 : 180);
    else if (e.type === 'gustwarn') this.hud.announce('warn', 'RÁFAGA', 'AGÁCHATE', 50);
    if (e.type === 'perfect') this.award('perfect');
    if (e.type === 'stomp') this.award('quake');
    if (e.type === 'kill' && w.players.some((p) => p.dash > 0 && Math.abs(p.x - e.x) < 46))
      this.award('phase');
    if (w.combo >= 20) this.award('combo');
    if (e.type === 'item' && w.players.some((p) => p.member.weapons.some((q) => q.level >= 3)))
      this.award('arsenal');
    const did: Record<string, string> = {
      jump: 'jump',
      airjump: 'jump',
      fire: 'fire',
      shield: 'special',
      dash: 'special',
      shockwave: 'special',
      slamstart: 'special',
      rewind: 'special',
    };
    const k = did[e.type];
    if (k) this.learned.add(k);
  }
  onTick(w: World): void {
    this.hud.update(w, this.run?.score ?? 0);
    const p = w.players[0];
    if (!p) return;
    if (Math.abs(p.vx) > 1.2) this.learned.add('move');
    if (Math.abs(Math.sin(p.aim)) > 0.5) this.learned.add('aim');
    for (const q of w.props)
      if (q.kind === 'sign' && w.alive.some((a) => Math.abs(a.x - q.x) < 74 && Math.abs(a.y - q.y) < 120)) {
        const id = q.spec.text ?? '',
          label = this.input.labels(this.touchMode);
        const text = (HINTS[id] ?? '').replace(/\[(\w+)\]/g, (_, k: string) => label[k] ?? k);
        if (text)
          this.hud.setHint(
            text,
            ['move', 'jump', 'fire', 'aim', 'special'].includes(id) && this.learned.has(id),
          );
      }
    if (w.boss) return;
    this.audio.intensity =
      w.mode === 'ambush' || w.enemies.some((e) => w.onScreen(e.x, e.y, 0))
        ? 1
        : Math.max(0, this.audio.intensity - 0.002);
  }
  onDone(w: World): void {
    const run = this.run;
    if (!run) return;
    if (w.done === 'over') {
      run.checkpoint = w.checkpoint;
      this.over(run.score + w.score);
      return;
    }
    if (w.done === 'rift') {
      this.award('rift');
      const rift = w.props.find((p) => p.kind === 'rift')?.x ?? 0,
        after = w.level.checkpoints.findIndex((c) => c.x > rift);
      this.settle(w);
      run.back = { level: w.def.id, checkpoint: Math.max(after, w.checkpoint) };
      this.enter(SECRET_LEVEL, 0, true);
      return;
    }
    this.cleared(w);
  }

  // --- Pantallas ---
  private show(root: HTMLElement | null, back: (() => void) | null = null, focus = true): void {
    this.layer.replaceChildren(...(root ? [root] : []));
    this.backAction = back;
    if (root && focus)
      root.querySelector<HTMLElement>('[data-nav]:not(:disabled)')?.focus({ preventScroll: true });
  }
  private menu(a: MenuAction): void {
    if (this.phase === 'play') {
      if (a === 'pause' || (a === 'back' && this.input.device === 'keyboard')) this.pause();
      return;
    }
    if (this.phase === 'story') {
      if (a === 'ok') this.story?.next();
      else if (a === 'back' || a === 'pause') this.story?.skip();
      return;
    }
    const f = document.activeElement;
    if ((a === 'left' || a === 'right') && f instanceof HTMLInputElement && f.type === 'range') {
      if (this.input.device === 'gamepad') {
        f.value = String(Number(f.value) + (a === 'right' ? 1 : -1));
        f.dispatchEvent(new Event('input'));
      }
      return;
    }
    if (a === 'ok') {
      if (f instanceof HTMLInputElement && f.type === 'text') f.form?.requestSubmit();
      else if (f instanceof HTMLButtonElement) f.click();
      else moveFocus(this.layer, 'down');
    } else if (a === 'back' || a === 'pause') {
      if (this.backAction) {
        uiSound(this.audio, 'back');
        this.backAction();
      }
    } else moveFocus(this.layer, a);
  }
  title(): void {
    this.scene.title(levelDef(2), new World(levelDef(2), [newMember('axel')]), () => {
      this.phase = 'menu';
      this.atMenu = true;
      this.audio.play('title');
      this.audio.ambience('neon');
      this.audio.intensity = 1;
      this.show(S.titleScreen(() => this.main()));
      document.body.dataset['ready'] = 'title';
    });
  }
  main(): void {
    this.phase = 'menu';
    this.atMenu = true;
    const s = this.save.data,
      back = (): void => this.main();
    this.show(
      S.mainMenu(s, {
        resume: () => {
          if (s.run) {
            this.single = false;
            this.run = structuredClone(s.run);
            this.enter(this.run.level, this.run.checkpoint, false);
          }
        },
        solo: () => this.pick(1),
        duo: () => this.pick(2),
        levels: () => this.show(S.levelSelect(s, { play: (l) => this.pick(1, l), back }), back),
        ranking: () => this.show(S.rankingScreen(s, -1, back), back),
        awards: () => this.show(S.awardsScreen(s, back), back),
        options: () => this.options(back),
        help: () => this.show(S.helpScreen(back), back),
      }),
    );
  }
  private options(back: () => void): void {
    this.show(
      S.optionsScreen(this.save, this.audio, () => this.applySettings(), back),
      back,
    );
  }
  private difficulty: Difficulty = 1;
  private pick(players: number, level: LevelDef | null = null, chosen: HeroId[] = []): void {
    this.phase = 'menu';
    this.story = null;
    this.atMenu = false;
    this.input.players = players;
    const back = (): void => (chosen.length ? this.pick(players, level) : this.main()),
      i = chosen.length;
    this.show(
      S.heroSelect(
        i,
        players,
        this.save.data,
        chosen[0] ?? null,
        this.difficulty,
        `Control: ${this.touchMode && i === 0 && !this.input.pads.length ? 'pantalla táctil' : this.input.deviceOf(i)}`,
        {
          pick: (id) => {
            const all = [...chosen, id];
            if (all.length < players) this.pick(players, level, all);
            else this.start(all, level);
          },
          level: () => {
            this.difficulty = ((this.difficulty + 1) % 3) as Difficulty;
            return this.difficulty;
          },
          back,
        },
      ),
      back,
    );
  }
  start(heroes: HeroId[], level: LevelDef | null): void {
    this.single = !!level;
    this.run = {
      members: heroes.map(newMember),
      level: level?.id ?? 1,
      checkpoint: 0,
      score: 0,
      difficulty: this.difficulty,
      time: 0,
      hurt: 0,
      continues: 0,
      back: null,
    };
    const go = (): void => this.enter(this.run?.level ?? 1, 0, true);
    if (level) go();
    else
      this.play(
        cinematic(PROLOGUE, () => uiSound(this.audio, 'type'), go),
        'void',
      );
  }
  private play(s: Scene, song: string): void {
    this.phase = 'story';
    this.atMenu = false;
    this.story = s;
    if (song) this.audio.play(song);
    this.show(s.root, null, false);
  }

  /** Carga una dimensión y la deja lista para jugar. */
  enter(level: number, checkpoint: number, story: boolean): void {
    const run = this.run;
    if (!run) return;
    const def = levelDef(level);
    run.level = level;
    run.checkpoint = checkpoint;
    this.atMenu = false;
    this.phase = 'story';
    this.story = null;
    this.input.players = run.members.length;
    this.hud.root.hidden = true;
    this.pad.show(false);
    const load = S.loadingScreen(def);
    this.show(load.root);
    this.audio.play('');
    const world = new World(def, run.members, run.difficulty, (Date.now() % 1e6) + level, checkpoint);
    this.scene.loadLevel(
      def,
      world,
      (k) => load.bar(k),
      () => {
        this.world = world;
        this.scene.paused = true;
        this.hud.build(world);
        this.hud.update(world, run.score);
        this.audio.play(THEMES[def.theme].song);
        this.audio.ambience(def.theme);
        document.body.dataset['ready'] = `level-${level}`;
        const begin = (): void => {
          this.story = null;
          this.phase = 'play';
          this.show(null);
          (document.activeElement as HTMLElement | null)?.blur();
          this.input.release();
          this.scene.paused = false;
          this.hud.root.hidden = false;
          this.pad.show(this.touchMode);
          this.hud.announce('level', def.name, def.mechanic, 140);
        };
        if (story)
          this.play(
            radio(
              perform(
                def.intro,
                run.members.map((m) => m.hero),
              ),
              () => uiSound(this.audio, 'type'),
              begin,
            ),
            '',
          );
        else begin();
      },
    );
  }
  pause(): void {
    if (this.phase !== 'play' || !this.world || this.world.done) return;
    this.phase = 'pause';
    this.scene.paused = true;
    this.pad.show(false);
    const resume = (): void => {
        this.phase = 'play';
        this.show(null);
        this.input.release();
        this.scene.paused = false;
        this.pad.show(this.touchMode);
      },
      again = (): void => {
        this.phase = 'play';
        this.pause();
      };
    this.show(
      S.pauseScreen({
        resume,
        retry: () => {
          const w = this.world;
          if (w && this.run) this.enter(this.run.level, w.checkpoint, false);
        },
        options: () => this.options(again),
        quit: () => {
          if (this.world) this.store(this.world);
          this.quit();
        },
      }),
      resume,
    );
  }
  private quit(): void {
    this.world = null;
    this.run = null;
    this.hud.root.hidden = true;
    this.pad.show(false);
    this.audio.ambience('');
    this.title();
  }
  /** Guarda lo necesario para continuar más tarde. Los niveles sueltos no pisan la campaña. */
  private store(w: World): void {
    const r = this.run;
    if (!r || this.single) return;
    r.checkpoint = w.checkpoint;
    const members: Member[] = structuredClone(r.members);
    for (const m of members) m.lives = Math.max(1, m.lives);
    this.save.data.run = { ...r, members, checkpoint: w.checkpoint };
    this.save.write();
  }
  private settle(w: World): void {
    const r = this.run,
      d = this.save.data;
    if (!r) return;
    r.score += w.score;
    r.time += w.t / 60;
    r.hurt += w.stats.hurt;
    d.shards[w.def.id] = Math.max(d.shards[w.def.id] ?? 0, w.stats.shards);
  }

  private cleared(w: World): void {
    const r = this.run,
      d = this.save.data,
      def = w.def;
    if (!r) return;
    const res = grade(w);
    this.settle(w);
    r.score += res.total;
    d.ranks[def.id] = betterRank(d.ranks[def.id], res.rank);
    if (def.id < LAST_LEVEL) d.unlocked = Math.max(d.unlocked, def.id + 1);
    for (const a of levelAchievements(d, w, res, this.allShards)) this.award(a);
    for (const m of r.members) m.lives = Math.max(1, m.lives);
    const next =
      def.id === SECRET_LEVEL ? r.back : def.id < LAST_LEVEL ? { level: def.id + 1, checkpoint: 0 } : null;
    if (!this.single)
      d.run = next ? { ...r, members: structuredClone(r.members), ...next, back: null } : null;
    this.save.write();
    this.phase = 'menu';
    this.pad.show(false);
    this.hud.root.classList.add('quiet');
    this.audio.play('victory');
    this.audio.intensity = 1;
    const go = (): void => {
      this.hud.root.classList.remove('quiet');
      if (this.single && !next) {
        this.finish(r, def.id);
        return;
      }
      if (next) {
        if (def.id === SECRET_LEVEL) r.back = null;
        this.enter(next.level, next.checkpoint, def.id !== SECRET_LEVEL);
      } else this.finish(r, def.id);
    };
    this.show(
      S.resultScreen(
        def,
        res,
        r.score,
        go,
        () => {
          this.hud.root.classList.remove('quiet');
          r.score = 0;
          this.enter(def.id, 0, false);
        },
        () => {
          this.hud.root.classList.remove('quiet');
          this.quit();
        },
      ),
    );
  }
  private finish(r: Run, level: number): void {
    this.hud.root.hidden = true;
    if (level !== LAST_LEVEL) {
      this.quit();
      return;
    }
    this.play(
      cinematic(
        ending(r.members.map((m) => m.hero)),
        () => uiSound(this.audio, 'type'),
        () => {
          this.phase = 'menu';
          this.audio.play('title');
          this.show(S.credits(r.score, () => this.record(r.score, r, true, () => this.quit())));
        },
      ),
      'victory',
    );
  }
  private record(score: number, r: Run, won: boolean, done: () => void): void {
    if (!this.save.qualifies(score)) {
      done();
      return;
    }
    this.phase = 'menu';
    this.show(
      S.nameEntry(score, this.save.data.name, (name) => {
        this.save.data.name = name;
        const i = this.save.rank({
          name,
          score,
          heroes: r.members.map((m) => m.hero),
          level: r.level,
          difficulty: r.difficulty,
          won,
        });
        this.show(S.rankingScreen(this.save.data, i, done), done);
      }),
    );
  }
  private over(score: number): void {
    const r = this.run;
    if (!r) return;
    this.phase = 'menu';
    this.pad.show(false);
    this.audio.play('gameover');
    this.audio.intensity = 1;
    const reset = (): void => {
      r.score = 0;
      r.continues++;
      r.members = r.members.map((m) => ({ ...newMember(m.hero), weapons: m.weapons }));
    };
    this.record(score, r, false, () =>
      this.show(
        S.gameOver(score, {
          retry: () => {
            reset();
            this.enter(r.level, r.checkpoint, false);
          },
          quit: () => {
            reset();
            if (!this.single) {
              this.save.data.run = structuredClone(r);
              this.save.write();
            }
            this.quit();
          },
        }),
      ),
    );
  }
  private award(id: string): void {
    const d = this.save.data;
    if (d.achievements.includes(id)) return;
    const a = ACHIEVEMENTS.find((q) => q.id === id);
    if (!a) return;
    d.achievements.push(id);
    this.save.write();
    this.hud.achievement(a.name, a.info);
  }

  /** El código clásico no regala vidas: despierta a un cuarto héroe. */
  private secret(raw: string): void {
    if (!this.atMenu || !this.code.feed(raw)) return;
    uiSound(this.audio, 'secret');
    this.scene.glitch(1);
    this.scene.flash(0x9dff4a, 0.8);
    this.save.data.echo = true;
    this.award('echo');
    this.save.write();
    this.play(
      cinematic(
        SECRET,
        () => uiSound(this.audio, 'type'),
        () => {
          this.audio.play('title');
          this.pick(1);
        },
      ),
      'glitch',
    );
  }
}
