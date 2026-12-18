export type MusicMode = 'MENU' | 'RACE';

// MIDI note helper -> frequency in Hz
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 4-bar chord roots (Dm - Bb - F - C) across an 8-bar A/B structure
const BASS_ROOTS = [38, 34, 41, 36]; // D2, Bb1, F2, C2

// Warm chord voicings (MIDI notes)
const CHORD_VOICINGS: number[][] = [
  [57, 60, 64, 65], // Dm7/9 flavor
  [58, 62, 65, 69], // Bbmaj7
  [57, 60, 65, 69], // Fmaj7
  [55, 60, 64, 67], // C
];

// Melodic lead hooks for Bars A (bars 0..3) and Bars B (bars 4..7) in D minor / F major
const RACE_LEAD_BARS: (number | null)[][] = [
  // Bar 0 (Dm)
  [74, null, 72, null, 69, null, 72, 74, null, 77, null, 76, 74, null, 72, null],
  // Bar 1 (Bb)
  [70, null, 69, null, 65, null, 69, 70, null, 74, null, 72, 70, null, 69, null],
  // Bar 2 (F)
  [69, null, 72, null, 74, null, 77, null, 76, null, 74, null, 72, null, 69, null],
  // Bar 3 (C)
  [72, null, 76, null, 79, null, 76, null, 74, null, 72, null, 67, null, 72, null],
  // Bar 4 (Dm - B variation)
  [77, null, 76, null, 74, null, 72, 74, null, 81, null, 79, 77, null, 74, null],
  // Bar 5 (Bb - B variation)
  [74, null, 72, null, 70, null, 69, 70, null, 77, null, 74, 72, null, 70, null],
  // Bar 6 (F - B variation)
  [72, null, 77, null, 81, null, 79, null, 77, null, 74, null, 72, null, 69, null],
  // Bar 7 (C turnaround)
  [76, null, 79, null, 84, null, 81, null, 79, null, 76, null, 74, null, 72, null],
];

const MENU_ARP_BARS: (number | null)[][] = [
  [69, null, 72, null, 74, null, 76, null, 74, null, 72, null, 69, null, null, null],
  [65, null, 69, null, 70, null, 74, null, 70, null, 69, null, 65, null, null, null],
  [69, null, 72, null, 77, null, 76, null, 72, null, 69, null, 65, null, null, null],
  [67, null, 72, null, 76, null, 74, null, 72, null, 67, null, null, null, null, null],
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private musicEnabled: boolean = true;
  private musicMode: MusicMode = 'MENU';
  private pausedDuck: boolean = false;
  private tabHidden: boolean = false;

  // Engine synth nodes
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  // Protected Music Master Bus (Compressor + Lowpass + Gain keeps volume balanced & distortion-free)
  private musicBus: GainNode | null = null;
  private musicCompressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Lookahead scheduler state
  private musicTimerId: number | null = null;
  private nextNoteTime: number = 0;
  private currentStep: number = 0; // 0..127 (8 bars * 16 steps)

  private readonly onVisibilityChange = () => {
    this.tabHidden = typeof document !== 'undefined' ? document.hidden : false;
    this.syncMusicPlayback();
  };

  constructor() {
    if (typeof document !== 'undefined') {
      this.tabHidden = document.hidden;
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(m ? 0 : 0.03, this.ctx.currentTime, 0.04);
    }
    if (m) {
      this.stopEngine();
    }
    this.syncMusicPlayback();
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled) {
      this.unlock();
    }
    this.syncMusicPlayback();
  }

  public setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    // Align cleanly on next bar boundary or reset smoothly on mode transition
    this.currentStep = 0;
    if (this.ctx && this.ctx.state === 'running') {
      this.nextNoteTime = this.ctx.currentTime + 0.06;
    }
    this.syncMusicPlayback();
  }

  public setPausedDuck(ducked: boolean): void {
    this.pausedDuck = ducked;
    this.updateMusicBusGain();
  }

  // Called on first user interaction so browser autoplay policy never blocks music
  public unlock(): void {
    const ctx = this.getOrCreateContext(true);
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          this.syncMusicPlayback();
        })
        .catch(() => {});
    } else {
      this.syncMusicPlayback();
    }
  }

  public destroy(): void {
    this.stopMusicScheduler();
    this.stopEngine();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.musicBus = null;
    this.musicCompressor = null;
    this.noiseBuffer = null;
  }

  private getOrCreateContext(allowWhenMuted: boolean = false): AudioContext | null {
    if (this.muted && !allowWhenMuted) return null;
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.musicBus = null;
      this.musicCompressor = null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureContext(): AudioContext | null {
    return this.getOrCreateContext(false);
  }

  private ensureMusicBus(): GainNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;

    if (!this.musicBus || !this.musicCompressor) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.008;
      comp.release.value = 0.2;

      const master = ctx.createGain();
      master.gain.value = this.getTargetMusicGain();

      master.connect(comp);
      comp.connect(ctx.destination);

      this.musicCompressor = comp;
      this.musicBus = master;
    }

    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 0.25);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    return this.musicBus;
  }

  private getTargetMusicGain(): number {
    if (this.muted || !this.musicEnabled || this.tabHidden) return 0;
    const base = this.musicMode === 'RACE' ? 0.24 : 0.16;
    return this.pausedDuck ? base * 0.45 : base;
  }

  private updateMusicBusGain(): void {
    if (!this.musicBus || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.getTargetMusicGain(), now, 0.08);
  }

  private syncMusicPlayback(): void {
    this.updateMusicBusGain();
    const shouldPlay = !this.muted && this.musicEnabled && !this.tabHidden;
    if (!shouldPlay) {
      this.stopMusicScheduler();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') {
      // Wait for user interaction unlock() to resume context
      return;
    }

    this.ensureMusicBus();
    if (this.musicTimerId === null) {
      this.nextNoteTime = ctx.currentTime + 0.05;
      this.musicTimerId = window.setInterval(() => {
        this.scheduleMusicLookahead();
      }, 65);
    }
  }

  private stopMusicScheduler(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private scheduleMusicLookahead(): void {
    if (this.muted || !this.musicEnabled || this.tabHidden) return;
    const ctx = this.ctx;
    const bus = this.ensureMusicBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const bpm = this.musicMode === 'RACE' ? 126 : 102;
    const stepDuration = 60 / bpm / 4; // 16th note in seconds
    const lookaheadSec = 0.18;

    // Prevent catch-up bursts if main thread stalled
    if (this.nextNoteTime < ctx.currentTime - 0.25) {
      this.nextNoteTime = ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < ctx.currentTime + lookaheadSec) {
      this.scheduleStep(ctx, bus, this.currentStep, this.nextNoteTime, stepDuration);
      this.nextNoteTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % 128; // 8 bars * 16 steps
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    bus: GainNode,
    step: number,
    time: number,
    stepDur: number
  ): void {
    const bar = Math.floor(step / 16); // 0..7
    const stepInBar = step % 16; // 0..15
    const chordIdx = bar % 4;
    const rootMidi = BASS_ROOTS[chordIdx];
    const chord = CHORD_VOICINGS[chordIdx];

    if (this.musicMode === 'MENU') {
      // Soft atmospheric pad on downbeat of every bar
      if (stepInBar === 0) {
        this.triggerPadChord(ctx, bus, chord, time, stepDur * 15.5, 0.075);
        this.triggerWarmBass(ctx, bus, midiToFreq(rootMidi), time, stepDur * 7, 0.17);
      } else if (stepInBar === 8) {
        this.triggerWarmBass(ctx, bus, midiToFreq(rootMidi + 7), time, stepDur * 5, 0.12);
      }

      // Gentle electric pluck arpeggio
      const arpNote = MENU_ARP_BARS[chordIdx][stepInBar];
      if (arpNote !== null) {
        this.triggerPluck(ctx, bus, midiToFreq(arpNote), time, stepDur * 2.4, 0.085, 1900);
      }

      // Light shaker pulse on offbeats
      if (stepInBar % 4 === 2) {
        this.triggerHiHat(ctx, bus, time, 0.032, 0.035);
      }
      return;
    }

    // --- RACE MODE (126 BPM driving arcade synthwave) ---

    // 1. Tight four-on-the-floor kick
    if (stepInBar % 4 === 0) {
      this.triggerKick(ctx, bus, time, 0.28);
    }

    // 2. Crisp snare on beats 2 and 4 (+ light ghost fill on bar 7 end)
    if (stepInBar === 4 || stepInBar === 12 || (bar === 7 && stepInBar === 14)) {
      this.triggerSnare(ctx, bus, time, stepInBar === 14 ? 0.08 : 0.15);
    }

    // 3. Crisp 16th/8th hi-hats (skip beat hits slightly quieter for groove)
    if (stepInBar % 2 === 0) {
      const openAccent = stepInBar % 4 === 2;
      this.triggerHiHat(ctx, bus, time, openAccent ? 0.065 : 0.028, openAccent ? 0.065 : 0.032);
    }

    // 4. Driving off-beat / rolling synthwave bass
    const bassHit = stepInBar % 2 === 0;
    if (bassHit) {
      const octaveJump = stepInBar % 4 === 2 ? 12 : 0;
      const bassFreq = midiToFreq(rootMidi + octaveJump);
      this.triggerWarmBass(ctx, bus, bassFreq, time, stepDur * 1.45, stepInBar % 4 === 0 ? 0.2 : 0.16);
    }

    // 5. Lush chord stabs on beat 1 & upbeat syncopation
    if (stepInBar === 0 || stepInBar === 10) {
      this.triggerPadChord(
        ctx,
        bus,
        chord,
        time,
        stepInBar === 0 ? stepDur * 8 : stepDur * 5,
        stepInBar === 0 ? 0.07 : 0.055
      );
    }

    // 6. Catchy uplifting lead melody across 8 bars
    const leadNote = RACE_LEAD_BARS[bar][stepInBar];
    if (leadNote !== null) {
      this.triggerLead(ctx, bus, midiToFreq(leadNote), time, stepDur * 1.9, 0.11);
    }
  }

  private triggerKick(ctx: AudioContext, bus: GainNode, time: number, vol: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.11);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private triggerSnare(ctx: AudioContext, bus: GainNode, time: number, vol: number): void {
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, time);
      filter.Q.value = 0.9;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      noise.start(time);
      noise.stop(time + 0.15);
    }

    // Subtle body snap
    const osc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, time);
    osc.frequency.exponentialRampToValueAtTime(95, time + 0.06);
    bodyGain.gain.setValueAtTime(vol * 0.55, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);

    osc.connect(bodyGain);
    bodyGain.connect(bus);
    osc.start(time);
    osc.stop(time + 0.08);
  }

  private triggerHiHat(
    ctx: AudioContext,
    bus: GainNode,
    time: number,
    dur: number,
    vol: number
  ): void {
    if (!this.noiseBuffer) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7200, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    noise.start(time);
    noise.stop(time + dur + 0.02);
  }

  private triggerWarmBass(
    ctx: AudioContext,
    bus: GainNode,
    freq: number,
    time: number,
    dur: number,
    vol: number
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(540, time);
    filter.frequency.exponentialRampToValueAtTime(210, time + dur);
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerPadChord(
    ctx: AudioContext,
    bus: GainNode,
    notes: number[],
    time: number,
    dur: number,
    vol: number
  ): void {
    const perNoteVol = vol / Math.max(1, notes.length);
    for (const midi of notes) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(midi), time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1300, time);

      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(perNoteVol, time + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    }
  }

  private triggerPluck(
    ctx: AudioContext,
    bus: GainNode,
    freq: number,
    time: number,
    dur: number,
    vol: number,
    cutoff: number
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(420, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerLead(
    ctx: AudioContext,
    bus: GainNode,
    freq: number,
    time: number,
    dur: number,
    vol: number
  ): void {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 1.003, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(850, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(bus);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  // --- Engine Hum ---

  public startEngine(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.engineOsc) return;

    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.value = 62;

      filter.type = 'lowpass';
      filter.frequency.value = 210;

      gain.gain.value = 0.022;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      this.engineOsc = osc;
      this.engineFilter = filter;
      this.engineGain = gain;
    } catch {
      // Ignore audio startup failures
    }
  }

  public updateEngine(speedRatio: number, isBoosting: boolean, active: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.engineFilter) {
      if (active && !this.muted) {
        this.startEngine();
      }
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const baseFreq = 58 + Math.min(1.4, speedRatio) * 115 + (isBoosting ? 48 : 0);
    const filterFreq = 190 + Math.min(1.4, speedRatio) * 320 + (isBoosting ? 240 : 0);
    const vol = 0.015 + Math.min(1, speedRatio) * 0.022 + (isBoosting ? 0.012 : 0);

    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.06);
  }

  public stopEngine(): void {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {
        // Ignore
      }
      this.engineOsc = null;
    }
    if (this.engineFilter) {
      this.engineFilter.disconnect();
      this.engineFilter = null;
    }
    if (this.engineGain) {
      this.engineGain.disconnect();
      this.engineGain = null;
    }
  }

  // --- One-Shot Sound Effects ---

  public playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume: number = 0.1
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playCountdown(isGo: boolean): void {
    if (isGo) {
      this.playTone(660, 880, 0.28, 'triangle', 0.13);
    } else {
      this.playTone(440, 420, 0.14, 'triangle', 0.1);
    }
  }

  public playFireballCast(): void {
    this.playTone(280, 560, 0.16, 'sawtooth', 0.08);
    this.playTone(180, 90, 0.22, 'triangle', 0.1);
  }

  public playFireballHit(): void {
    this.playTone(150, 42, 0.32, 'sawtooth', 0.16);
    this.playTone(95, 35, 0.36, 'square', 0.09);
  }

  public playBoost(): void {
    this.playTone(220, 620, 0.28, 'sawtooth', 0.09);
    this.playTone(340, 820, 0.22, 'sine', 0.08);
  }

  public playFrost(): void {
    this.playTone(980, 480, 0.2, 'sine', 0.09);
    this.playTone(1320, 660, 0.18, 'triangle', 0.07);
  }

  public playShield(): void {
    this.playTone(320, 640, 0.22, 'sine', 0.09);
  }

  public playEmp(): void {
    this.playTone(520, 120, 0.26, 'square', 0.08);
    this.playTone(760, 180, 0.22, 'sawtooth', 0.07);
  }

  public playOil(): void {
    this.playTone(190, 110, 0.16, 'sine', 0.08);
  }

  public playPlasma(): void {
    this.playTone(920, 260, 0.15, 'sawtooth', 0.08);
    this.playTone(1240, 340, 0.12, 'triangle', 0.06);
  }

  public playMineDrop(): void {
    this.playTone(260, 160, 0.14, 'square', 0.06);
    setTimeout(() => this.playTone(540, 620, 0.08, 'sine', 0.05), 75);
  }

  public playMineBlast(): void {
    this.playTone(140, 38, 0.34, 'sawtooth', 0.16);
    this.playTone(210, 55, 0.25, 'square', 0.09);
  }

  public playWarp(): void {
    this.playTone(320, 1080, 0.22, 'sine', 0.1);
    this.playTone(480, 1360, 0.18, 'triangle', 0.07);
  }

  public playOverdrive(): void {
    this.playTone(260, 740, 0.24, 'triangle', 0.1);
    setTimeout(() => this.playTone(520, 980, 0.2, 'sine', 0.08), 80);
  }

  public playLapComplete(): void {
    this.playTone(523.25, 659.25, 0.15, 'triangle', 0.11);
    setTimeout(() => this.playTone(659.25, 783.99, 0.2, 'triangle', 0.11), 90);
  }

  public playFinish(won: boolean): void {
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [440, 523.25, 659.25];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.02, 0.22, 'triangle', 0.11), idx * 105);
    });
  }

  public playCardPick(): void {
    this.playTone(440, 660, 0.12, 'triangle', 0.09);
  }

  public playAchievement(): void {
    this.playTone(587.33, 587.33, 0.1, 'triangle', 0.11);
    setTimeout(() => this.playTone(739.99, 739.99, 0.12, 'triangle', 0.11), 85);
    setTimeout(() => this.playTone(880, 1174.66, 0.24, 'triangle', 0.12), 170);
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(85, now + 0.95);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 1.1);
    }

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(76, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.75);
    subGain.gain.setValueAtTime(0.12, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.85);
  }

  public playWeatherShift(): void {
    this.playTone(440, 587.33, 0.16, 'sine', 0.08);
    setTimeout(() => this.playTone(587.33, 659.25, 0.2, 'triangle', 0.08), 110);
  }

  public playGarageBuy(): void {
    this.playTone(587.33, 783.99, 0.11, 'triangle', 0.12);
    setTimeout(() => this.playTone(783.99, 1046.5, 0.18, 'triangle', 0.12), 85);
    setTimeout(() => this.playTone(1046.5, 1318.5, 0.22, 'sine', 0.09), 175);
  }
}
