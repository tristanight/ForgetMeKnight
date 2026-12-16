import { STORAGE_MUTED } from './constants';

type OscType = OscillatorType;

const midiToHz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

/**
 * All sound is synthesised at runtime with WebAudio: no samples, no external
 * assets. A low-volume two-voice sequencer provides the chiptune gallop.
 */
export class AudioEngine {
  muted: boolean;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private nextStepTime = 0;
  private readonly tempo = 112;

  constructor() {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_MUTED);
    } catch {
      stored = null;
    }
    this.muted = stored === '1';
  }

  /** Must be called from a user gesture before any sound can play. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.34;
      this.musicBus.connect(this.master);

      const length = Math.floor(this.ctx.sampleRate * 0.6);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      window.localStorage.setItem(STORAGE_MUTED, muted ? '1' : '0');
    } catch {
      /* storage may be unavailable in private modes; sound still works */
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
    if (muted) this.stopMusic();
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) this.unlock();
    return this.muted;
  }

  private get now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscType = 'square',
    volume = 0.16,
    slideTo?: number,
    delay = 0,
    destination?: AudioNode,
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const start = this.now + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(destination ?? this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private noise(
    duration: number,
    volume = 0.12,
    filterType: BiquadFilterType = 'lowpass',
    frequency = 900,
    delay = 0,
  ): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted) return;
    const start = this.now + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  jump(): void {
    this.tone(360, 0.13, 'square', 0.14, 760);
    this.noise(0.05, 0.03, 'highpass', 1400);
  }

  land(): void {
    this.tone(150, 0.08, 'triangle', 0.12, 70);
    this.noise(0.06, 0.07, 'lowpass', 380);
  }

  hoof(): void {
    this.noise(0.035, 0.035, 'lowpass', 240);
  }

  trap(): void {
    this.noise(0.14, 0.24, 'highpass', 900);
    this.tone(1500, 0.09, 'square', 0.1, 240);
    this.tone(220, 0.28, 'sawtooth', 0.12, 60, 0.04);
  }

  crash(): void {
    this.noise(0.22, 0.2, 'lowpass', 700);
    this.tone(280, 0.35, 'sawtooth', 0.12, 55);
  }

  chime(): void {
    [880, 1108.73, 1318.51].forEach((freq, i) => this.tone(freq, 0.22, 'triangle', 0.09, undefined, i * 0.09));
  }

  newBest(): void {
    [659.25, 880, 1046.5, 1318.51].forEach((freq, i) =>
      this.tone(freq, 0.3, 'square', 0.08, undefined, i * 0.11),
    );
  }

  click(): void {
    this.tone(760, 0.035, 'square', 0.05, 520);
  }

  startMusic(): void {
    if (!this.ctx || this.musicTimer !== null || this.muted) return;
    this.step = 0;
    this.nextStepTime = this.ctx.currentTime + 0.08;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 30);
    this.scheduleMusic();
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusic(): void {
    if (!this.ctx || !this.musicBus) return;
    const stepDuration = 60 / this.tempo / 4;
    while (this.nextStepTime < this.ctx.currentTime + 0.18) {
      this.playStep(this.step, this.nextStepTime, stepDuration);
      this.step = (this.step + 1) % 64;
      this.nextStepTime += stepDuration;
    }
  }

  /** Four bars in A Dorian; sparse lead over a walking bass. */
  private playStep(step: number, time: number, stepDuration: number): void {
    if (!this.ctx || !this.musicBus) return;
    const bar = Math.floor(step / 16);
    const local = step % 16;
    const roots = [45, 41, 48, 43]; // A2 F2 C3 G2
    const root = roots[bar];

    if (local % 4 === 0) {
      const interval = [0, 7, 12, 7][(local / 4) % 4];
      this.noteAt(midiToHz(root + interval), time, stepDuration * 1.7, 'triangle', 0.16);
    }

    const melody: Array<Array<number | null>> = [
      [69, null, null, 72, null, null, 74, null, 76, null, null, 74, null, 72, null, null],
      [65, null, 69, null, null, 72, null, null, 69, null, 67, null, null, null, null, null],
      [72, null, null, 76, null, 79, null, null, 76, null, null, 74, null, null, 72, null],
      [74, null, 71, null, null, 67, null, null, 69, null, null, null, 72, null, null, null],
    ];
    const note = melody[bar][local];
    if (note !== null) {
      this.noteAt(midiToHz(note), time, stepDuration * 1.5, 'square', 0.055);
    }

    if (local === 0 || local === 8) {
      this.noiseAt(time, 0.03, 0.012, 5000);
    }
  }

  private noteAt(freq: number, time: number, duration: number, type: OscType, volume: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private noiseAt(time: number, duration: number, volume: number, frequency: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = frequency;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    source.start(time);
    source.stop(time + duration + 0.02);
  }
}
