import { AMBIENCE, SONGS, type Song } from './songs';

export interface Voice {
  type: OscillatorType;
  from: number;
  to?: number;
  at?: number;
  len: number;
  vol: number;
  cut?: number;
  detune?: number;
}
export interface Hiss {
  from: number;
  to: number;
  at?: number;
  len: number;
  vol: number;
  kind?: BiquadFilterType;
  q?: number;
}
const hz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

/** Sintetizador completo del juego: no se descarga ni un solo archivo de audio. */
export class AudioEngine {
  private ac: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private duck!: GainNode;
  private echo!: GainNode;
  private sfx!: GainNode;
  private amb!: GainNode;
  private noiseBuf!: AudioBuffer;
  private kick!: AudioBuffer;
  private snare!: AudioBuffer;
  private hat!: AudioBuffer;
  private tom!: AudioBuffer;
  private songName = '';
  private song: Song | null = null;
  private ambName = '';
  private ambNodes: AudioScheduledSourceNode[] = [];
  private step = 0;
  private nextT = 0;
  private silent: HTMLAudioElement | null = null;
  private vol = { music: 0.7, sfx: 0.8 };
  /** 0 = exploración, 1 = combate: añade capas sin cortar la canción. */
  intensity = 1;

  get state(): 'espera' | 'activo' | 'bloqueado' {
    return !this.ac ? 'espera' : this.ac.state === 'running' ? 'activo' : 'bloqueado';
  }

  /**
   * iPhone: Web Audio obedece al interruptor de silencio salvo que se declare
   * una sesión de reproducción. En versiones antiguas se logra con un WAV mudo en bucle.
   */
  private claimPlayback(): void {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) {
      try {
        nav.audioSession.type = 'playback';
        return;
      } catch {
        /* se usa el plan B */
      }
    }
    if (!/iP(hone|ad|od)/.test(navigator.userAgent) && navigator.maxTouchPoints < 2) return;
    if (!this.silent) {
      const n = 4000,
        v = new DataView(new ArrayBuffer(44 + n)),
        str = (o: number, t: string): void => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      str(0, 'RIFF');
      v.setUint32(4, 36 + n, true);
      str(8, 'WAVEfmt ');
      v.setUint32(16, 16, true);
      v.setUint16(20, 1, true);
      v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true);
      v.setUint32(28, 8000, true);
      v.setUint16(32, 1, true);
      v.setUint16(34, 8, true);
      str(36, 'data');
      v.setUint32(40, n, true);
      for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
      this.silent = new Audio(URL.createObjectURL(new Blob([v], { type: 'audio/wav' })));
      this.silent.loop = true;
    }
    if (this.silent.paused) this.silent.play().catch(() => {});
  }

  /** Debe llamarse en cada gesto: el navegador puede suspender el audio en cualquier momento. */
  unlock(): void {
    if (this.ac?.state === 'running') return;
    this.claimPlayback();
    if (this.ac) {
      this.ac.resume().catch(() => {});
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const ac = (this.ac = new AudioContext()),
      gain = (v: number, to: AudioNode): GainNode => {
        const g = ac.createGain();
        g.gain.value = v;
        g.connect(to);
        return g;
      };
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.ratio.value = 5;
    comp.release.value = 0.2;
    comp.connect(ac.destination);
    this.master = gain(1, comp);
    this.music = gain(0, this.master);
    this.sfx = gain(0, this.master);
    this.amb = gain(0, this.master);
    this.duck = gain(1, this.music);
    const delay = ac.createDelay(1),
      fb = gain(0.34, delay),
      tone = ac.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2600;
    delay.delayTime.value = 0.32;
    delay.connect(tone);
    tone.connect(fb);
    const wet = gain(0.42, this.music);
    tone.connect(wet);
    this.echo = gain(1, delay);
    const make = (len: number, fn: (t: number, i: number) => number): AudioBuffer => {
      const n = Math.floor(ac.sampleRate * len),
        b = ac.createBuffer(1, n, ac.sampleRate),
        d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = fn(i / ac.sampleRate, i);
      return b;
    };
    const R = (): number => Math.random() * 2 - 1;
    let low = 0,
      prev = 0;
    this.noiseBuf = make(1.5, R);
    this.kick = make(
      0.32,
      (t) =>
        Math.tanh(Math.sin(2 * Math.PI * (46 * t + 5.4 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 9) * 2.2) +
        R() * Math.exp(-t * 400) * 0.4,
    );
    // Caja con cola cortada de golpe: el sonido clásico de los ochenta.
    this.snare = make(0.26, (t) => {
      low += (R() - low) * 0.55;
      return (
        (low * (t < 0.17 ? 0.75 : 0.75 * Math.exp(-(t - 0.17) * 60)) * Math.exp(-t * 5) +
          Math.sin(2 * Math.PI * (188 - t * 200) * t) * Math.exp(-t * 24) * 0.8) *
        1.1
      );
    });
    this.hat = make(0.07, (t) => {
      const r = R(),
        h = r - prev;
      prev = r;
      return h * Math.exp(-t * 70) * 0.6;
    });
    this.tom = make(
      0.3,
      (t) =>
        Math.sin(2 * Math.PI * (92 * t + 2.6 * (1 - Math.exp(-t * 20)))) * Math.exp(-t * 11) * 1.1 +
        R() * Math.exp(-t * 90) * 0.2,
    );
    ac.resume().catch(() => {});
    this.applyVolume();
    setInterval(() => this.schedule(), 40);
    const s = this.songName,
      a = this.ambName;
    this.songName = '';
    this.ambName = '';
    if (s) this.play(s);
    this.ambience(a);
  }
  suspend(on: boolean): void {
    if (this.ac) (on ? this.ac.suspend() : this.ac.resume()).catch(() => {});
    if (on) this.silent?.pause();
  }
  setVolume(music: number, sfx: number): void {
    this.vol = { music, sfx };
    this.applyVolume();
  }
  private applyVolume(): void {
    const t = this.ac?.currentTime;
    if (t === undefined) return;
    this.music.gain.setTargetAtTime(this.vol.music * 0.62, t, 0.03);
    this.sfx.gain.setTargetAtTime(this.vol.sfx * 0.85, t, 0.03);
    this.amb.gain.setTargetAtTime(this.vol.sfx, t, 0.1);
  }

  play(name: string): void {
    if (name === this.songName) return;
    this.songName = name;
    this.song = SONGS[name] ?? null;
    this.step = 0;
    if (this.ac) this.nextT = this.ac.currentTime + 0.1;
  }
  ambience(name: string): void {
    if (name === this.ambName) return;
    this.ambName = name;
    const ac = this.ac;
    if (!ac) return;
    for (const n of this.ambNodes) n.stop();
    this.ambNodes = [];
    const a = AMBIENCE[name];
    if (!a) return;
    const [f, q, v, rate] = a,
      s = ac.createBufferSource(),
      bp = ac.createBiquadFilter(),
      g = ac.createGain(),
      lfo = ac.createOscillator(),
      dep = ac.createGain();
    s.buffer = this.noiseBuf;
    s.loop = true;
    bp.type = 'bandpass';
    bp.frequency.value = f;
    bp.Q.value = q;
    g.gain.value = v;
    lfo.frequency.value = rate;
    dep.gain.value = v * 0.6;
    lfo.connect(dep);
    dep.connect(g.gain);
    s.connect(bp);
    bp.connect(g);
    g.connect(this.amb);
    s.start();
    lfo.start();
    this.ambNodes = [s, lfo];
  }

  // --- Efectos ---
  tone(v: Voice): void {
    const ac = this.ac;
    if (!ac || ac.state !== 'running') return;
    this.osc(
      ac,
      this.sfx,
      v.type,
      v.from,
      v.to ?? v.from,
      ac.currentTime + (v.at ?? 0),
      v.len,
      v.vol,
      v.cut,
      v.detune,
    );
  }
  hiss(h: Hiss): void {
    const ac = this.ac;
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime + (h.at ?? 0),
      s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = this.noiseBuf;
    f.type = h.kind ?? 'lowpass';
    f.Q.value = h.q ?? 0.7;
    f.frequency.setValueAtTime(h.from, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, h.to), t + h.len);
    g.gain.setValueAtTime(h.vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + h.len);
    s.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    s.start(t, Math.random() * 0.6);
    s.stop(t + h.len);
  }
  private osc(
    ac: AudioContext,
    to: AudioNode,
    type: OscillatorType,
    f0: number,
    f1: number,
    t: number,
    len: number,
    vol: number,
    cut?: number,
    detune = 0,
  ): void {
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.detune.value = detune;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.006, len / 4));
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    if (cut) {
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 3;
      f.frequency.setValueAtTime(cut, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(90, cut * 0.25), t + len);
      o.connect(f);
      f.connect(g);
    } else o.connect(g);
    g.connect(to);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  private drum(ac: AudioContext, b: AudioBuffer, t: number, vol: number): void {
    const s = ac.createBufferSource(),
      g = ac.createGain();
    s.buffer = b;
    g.gain.value = vol;
    s.connect(g);
    g.connect(this.music);
    s.start(t);
  }

  // --- Secuenciador ---
  private schedule(): void {
    const ac = this.ac,
      s = this.song;
    if (!ac || !s || ac.state !== 'running') return;
    if (this.nextT < ac.currentTime - 0.3) this.nextT = ac.currentTime + 0.05;
    const dt = 60 / s.bpm / 4;
    while (this.nextT < ac.currentTime + 0.18) {
      this.playStep(ac, s, this.nextT + (this.step % 2 ? dt * (s.swing ?? 0) : 0), dt);
      this.step++;
      this.nextT += dt;
    }
  }
  private playStep(ac: AudioContext, s: Song, t: number, dt: number): void {
    const bars = s.lead.length,
      bar = Math.floor(this.step / 16) % bars,
      i = this.step % 16,
      pass = Math.floor(this.step / 16 / bars) % 4,
      chord = s.chords[bar % s.chords.length] ?? 0,
      calm = this.intensity < 0.5;
    const n = (deg: number, oct: number): number =>
      hz(s.root + (s.scale[((deg % 7) + 7) % 7] ?? 0) + 12 * (Math.floor(deg / 7) + oct));
    const line = s.lead[bar] ?? '',
      c = line[i] ?? '.';
    if (c !== '.' && c !== '-' && pass !== 2) {
      let len = 1;
      while (i + len < 16 && line[i + len] === '-') len++;
      const d = parseInt(c, 36),
        l = len * dt * 1.05,
        f = n(d, 1),
        v = calm ? 0.07 : 0.1;
      const lead = (type: OscillatorType, freq: number, vol: number, cut: number, det = 0): void => {
        this.osc(ac, this.duck, type, freq, freq, t, l, vol, cut, det);
        this.osc(ac, this.echo, type, freq, freq, t, l * 0.6, vol * 0.4, cut * 0.7, det);
      };
      if (s.voice === 'saw') {
        lead('sawtooth', f, v, 4200, 7);
        this.osc(ac, this.duck, 'sawtooth', f, f, t, l, v, 3600, -8);
      } else if (s.voice === 'square') lead('square', f, v * 0.85, 3600);
      else if (s.voice === 'glass') {
        lead('sine', f * 2, v * 1.1, 9000);
        this.osc(ac, this.duck, 'triangle', f, f, t, l, v * 1.4);
      } else {
        lead('sawtooth', f / 2, v * 1.3, 2400, 5);
        this.osc(ac, this.duck, 'square', f / 2, f / 2, t, l, v * 0.8, 1500, -9);
      }
      if (pass === 3) this.osc(ac, this.duck, 'triangle', n(d + 2, 1), n(d + 2, 1), t, l, v);
    }
    const a = parseInt(s.arp[i % s.arp.length] ?? '0', 36),
      av = pass === 2 ? 0.07 : 0.03;
    if (i % 2 === 0 || pass > 0)
      this.osc(
        ac,
        i % 4 === 2 ? this.echo : this.duck,
        'square',
        n(chord + a, 2),
        n(chord + a, 2),
        t,
        dt * 1.2,
        av,
        2600 + Math.sin(this.step * 0.05) * 1400,
      );
    if (i === 0)
      for (const k of [0, 2, 4])
        for (const det of [-9, 8])
          this.osc(
            ac,
            this.duck,
            'sawtooth',
            n(chord + k, 1),
            n(chord + k, 1),
            t,
            dt * 16.5,
            0.026 * s.pad,
            1500,
            det,
          );
    const b = s.bass[i] ?? '.';
    if (b !== '.') {
      const f = b === 'q' ? n(chord + 4, -1) : n(chord, b === 'O' ? 0 : -1);
      this.osc(ac, this.duck, 'sawtooth', f, f, t, dt * 1.5, 0.2, 900);
      this.osc(ac, this.duck, 'square', f, f, t, dt * 1.3, 0.09, 600, 6);
    }
    const pat = s.drums[bar % 4 === 3 ? s.drums.length - 1 : 0] ?? '',
      d = pat[i];
    if (calm && d !== 'k' && d !== 'x') return;
    if (d === 'k' || d === 'x') {
      this.drum(ac, this.kick, t, 0.62);
      this.duck.gain.cancelScheduledValues(t);
      this.duck.gain.setValueAtTime(0.45, t);
      this.duck.gain.linearRampToValueAtTime(1, t + dt * 3);
    }
    if (d === 's') this.drum(ac, this.snare, t, 0.5);
    if (d === 't') this.drum(ac, this.tom, t, 0.55);
    if (d === 'h' || d === 'x' || (pass % 2 === 1 && i % 4 === 2)) this.drum(ac, this.hat, t, 0.3);
  }
}
