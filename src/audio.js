/* Tiny procedural Web Audio SFX kit — no audio files needed. */
const STORAGE_KEY = 'warnet-sfx-enabled';

class SoundKit {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.music = true;
    try {
      this.enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
      this.music = localStorage.getItem('warnet-music') !== 'off';
    } catch { /* use defaults for private browsing */ }
    this.lastAt = new Map();
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.2 : 0;
      this.master.connect(this.ctx.destination);
    } catch (error) {
      console.warn('Audio tidak tersedia.', error);
    }
  }

  // Eight bars of electric piano, soft bass and a syncopated melody at 74 BPM.
  startMusic() {
    this.init();
    if (!this.master || this.musicTimer) return;
    const ctx = this.ctx;
    const bus = this.musicBus = ctx.createGain();
    bus.gain.value = this.music ? 1 : 0;
    bus.connect(this.master);
    const chords = [[41,57,60,64,67],[40,55,59,62,67],[38,53,57,60,64],[43,53,57,60,62],
      [36,52,55,59,62],[45,55,59,60,64],[38,53,57,60,65],[43,53,57,59,64]];
    const melody = [76,0,72,74,0,76,0,79, 0,0,74,0,71,0,0,0,
      69,0,72,0,76,0,74,72, 0,0,69,71,0,67,0,0];
    const beat = 60 / 74;
    let tick = 0, next = ctx.currentTime + .06;
    function note(midi, at, length, volume) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(volume, at + .04);
      gain.gain.exponentialRampToValueAtTime(.0001, at + length);
      osc.connect(gain).connect(bus);
      osc.start(at);
      osc.stop(at + length);
    }
    this.musicTimer = setInterval(() => {
      if (!this.enabled || !this.music || document.hidden || ctx.state !== 'running') {
        next = ctx.currentTime + .06;
        return;
      }
      next = Math.max(next, ctx.currentTime + .01);
      while (next < ctx.currentTime + .3) {
        const chord = chords[Math.floor(tick / 8) % chords.length];
        if (tick % 8 === 0) {
          note(chord[0], next, 3.5, .28);
          chord.slice(1).forEach((key, i) => note(key, next + i*.048, 4, .105));
        }
        if (tick % 8 === 5) note(chord[0]+7, next, 1.3, .15);
        const key = melody[tick % melody.length];
        if (key) note(key, next, 1.55, .125);
        next += beat * (tick++ % 2 ? .46 : .54);
      }
    }, 100);
  }

  setMusic(value) {
    this.music = value;
    try { localStorage.setItem('warnet-music', value ? 'on' : 'off'); } catch { /* session only */ }
    this.musicBus?.gain.setTargetAtTime(value ? 1 : 0, this.ctx.currentTime, .08);
  }

  setEnabled(value) {
    this.enabled = value;
    try { localStorage.setItem(STORAGE_KEY, value ? 'on' : 'off'); } catch { /* ignore */ }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(value ? 0.2 : 0, this.ctx.currentTime, 0.03);
    }
    if (value) this.play('click');
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  ready() {
    if (!this.enabled) return false;
    this.init();
    return Boolean(this.ctx && this.master);
  }

  tone(freq, duration, type = 'sine', gain = 0.4, slide = 0, delay = 0) {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + duration);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp).connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  noise(duration, filterType = 'bandpass', frequency = 1400, gain = 0.25, delay = 0) {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, now);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter).connect(amp).connect(this.master);
    src.start(now);
  }

  play(name) {
    try {
      if (name === 'bell') {
        this.tone(880, 0.35, 'sine', 0.25);
        this.tone(1320, 0.5, 'sine', 0.12, -80, 0.07);
      } else if (name === 'keyboard') {
        if (!this.ready()) return;
        const now = performance.now();
        if (now - (this.lastAt.get('keyboard') || 0) < 700) return;
        this.lastAt.set('keyboard', now);
        this.noise(0.025, 'bandpass', 2300, 0.11);
        this.noise(0.018, 'highpass', 3200, 0.07, 0.085);
        this.tone(2400, 0.02, 'square', 0.018, 0, 0.12);
      } else if (name === 'ratchet') {
        for (let i = 0; i < 5; i += 1) this.noise(0.025, 'bandpass', 1100 + i * 120, 0.12, i * 0.052);
      } else if (name === 'cable') {
        this.noise(0.035, 'highpass', 2600, 0.3);
        this.tone(140, 0.07, 'square', 0.08, -55, 0.012);
      } else if (name === 'post') {
        this.tone(1046, 0.22, 'square', 0.16);
        this.tone(1318, 0.3, 'square', 0.13, 0, 0.24);
      } else if (name === 'spark') {
        this.noise(0.18, 'bandpass', 2400, 0.3);
        this.tone(65, 0.25, 'sawtooth', 0.16, -35);
        this.noise(0.07, 'highpass', 4500, 0.17, 0.1);
      } else if (name === 'breaker') {
        this.noise(0.09, 'highpass', 3800, 0.42);
        this.tone(90, 0.3, 'square', 0.2, -55);
        this.noise(0.05, 'bandpass', 1200, 0.24, 0.05);
      } else if (name === 'air') {
        this.noise(0.45, 'highpass', 3100, 0.16);
        this.noise(0.3, 'bandpass', 4800, 0.08, 0.1);
      } else if (name === 'cash') {
        this.tone(1046, 0.12, 'triangle', 0.16);
        this.tone(1568, 0.18, 'triangle', 0.13, 0, 0.1);
      } else if (name === 'order') {
        this.tone(660, 0.12, 'triangle', 0.14);
        this.tone(880, 0.16, 'triangle', 0.12, 0, 0.12);
      } else if (name === 'error') {
        this.tone(220, 0.18, 'square', 0.1, -70);
      } else {
        this.tone(700, 0.07, 'triangle', 0.09, 90);
      }
    } catch (error) {
      console.warn('SFX ipis.', error);
    }
  }
}

export const audio = new SoundKit();
