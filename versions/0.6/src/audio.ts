import { ALGORITHM_IDS, type Algorithm } from './engine';
type SoundSource = 'both' | Algorithm;
type SoundKind = 'compare' | 'swap' | 'write';

interface TonePreset {
  id: string;
  label: string;
  wave: OscillatorType;
  swapWave: OscillatorType;
  writeWave?: OscillatorType;
  pitch: number;
  length: number;
  peak: number;
  overtone?: number;
  glide?: number;
  attack?: number;
}

export const DEFAULT_SOUND_VOLUME = 55;
export const MAX_SOUND_VOLUME = 150;
const OUTPUT_GAIN = 1.25;

export const SOUND_PRESETS = [
  { id: 'classic', label: '經典電子音', wave: 'sine', swapWave: 'triangle', pitch: 1, length: 1, peak: 0.22 },
  { id: 'bell', label: '水晶鐘聲', wave: 'sine', swapWave: 'sine', pitch: 2, length: 2.4, peak: 0.19, overtone: 2.76 },
  { id: 'arcade', label: '復古電玩', wave: 'square', swapWave: 'sawtooth', pitch: 1, length: 0.8, peak: 0.105 },
  { id: 'pluck', label: '木質撥弦', wave: 'triangle', swapWave: 'triangle', pitch: 0.75, length: 0.65, peak: 0.25 },
  { id: 'bass', label: '低音合成器', wave: 'triangle', swapWave: 'sawtooth', pitch: 0.38, length: 1.4, peak: 0.17 },
  { id: 'chime', label: '節慶鈴聲', wave: 'triangle', swapWave: 'sine', pitch: 1.5, length: 1.8, peak: 0.18, overtone: 1.5 },
  { id: 'marimba', label: '木琴敲擊', wave: 'sine', swapWave: 'triangle', pitch: 1.1, length: 1.45, peak: 0.24, overtone: 4 },
  { id: 'laser', label: '霓虹雷射', wave: 'sawtooth', swapWave: 'square', writeWave: 'triangle', pitch: 1.6, length: 0.95, peak: 0.14, glide: 0.28 },
  { id: 'kick', label: '電子鼓點', wave: 'sine', swapWave: 'triangle', pitch: 0.44, length: 1.3, peak: 0.27, glide: 0.35, attack: 0.002 },
  { id: 'flute', label: '輕柔長笛', wave: 'sine', swapWave: 'sine', pitch: 1.25, length: 1.8, peak: 0.24, overtone: 2, attack: 0.026 },
  { id: 'chip', label: '晶片跳音', wave: 'square', swapWave: 'triangle', writeWave: 'sawtooth', pitch: 1.15, length: 0.52, peak: 0.13, glide: 1.8 },
  { id: 'glass', label: '玻璃風鈴', wave: 'sine', swapWave: 'sine', pitch: 1.75, length: 2.1, peak: 0.19, overtone: 3.58, attack: 0.013 },
  { id: 'brass', label: '合成銅管', wave: 'sawtooth', swapWave: 'triangle', pitch: 0.66, length: 1.3, peak: 0.16, overtone: 1.5, attack: 0.023 },
  { id: 'droplet', label: '水滴彈跳', wave: 'sine', swapWave: 'sine', pitch: 0.74, length: 1.05, peak: 0.25, glide: 2.15 },
] as const satisfies readonly TonePreset[];

export type SoundPreset = (typeof SOUND_PRESETS)[number]['id'];

interface Voice {
  oscillator: OscillatorNode;
  gain: GainNode;
  panner: StereoPannerNode | null;
}

/** Small, optional audio layer. No sorting state or timing depends on this class. */
export class SortAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private capture: MediaStreamAudioDestinationNode | null = null;
  private active = false;

  constructor(private readonly record = false) {}

  get stream(): MediaStream | undefined {
    return this.capture?.stream;
  }
  private preset: TonePreset = SOUND_PRESETS[0];
  private volume = DEFAULT_SOUND_VOLUME / 100;
  private generation = 0;
  private voices = new Set<Voice>();
  private lastPlayed: Record<Algorithm, number> = Object.fromEntries(
    ALGORITHM_IDS.map((algorithm) => [algorithm, -Infinity]),
  ) as Record<Algorithm, number>;

  get enabled(): boolean {
    return this.active && this.context?.state === 'running';
  }

  /** Call from a click/keyboard handler so browser autoplay rules are respected. */
  async enable(): Promise<boolean> {
    const generation = ++this.generation;
    try {
      if (typeof window === 'undefined') return false;
      const audioWindow = window as Window & {
        webkitAudioContext?: typeof AudioContext;
      };
      const Context = window.AudioContext ?? audioWindow.webkitAudioContext;
      if (!Context) return false;

      if (!this.context || this.context.state === 'closed') {
        this.context = new Context();
        this.master = this.context.createGain();
        this.master.gain.value = this.volume * OUTPUT_GAIN;
        this.compressor = this.context.createDynamicsCompressor();
        this.compressor.threshold.value = -12;
        this.compressor.knee.value = 8;
        this.compressor.ratio.value = 10;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.085;
        this.capture = this.record ? this.context.createMediaStreamDestination() : null;
        this.master.connect(this.compressor);
        this.compressor.connect(this.capture ?? this.context.destination);
      }
      if (this.context.state !== 'running') await this.context.resume();
      // A pending resume must not re-enable audio after the user has disabled it.
      if (generation !== this.generation) return false;
      this.active = this.context.state === 'running';
      return this.active;
    } catch {
      if (generation === this.generation) {
        this.active = false;
        this.stop();
      }
      return false;
    }
  }

  setPreset(id: SoundPreset): void {
    const preset = SOUND_PRESETS.find((option) => option.id === id);
    if (!preset || preset === this.preset) return;
    this.stop();
    this.preset = preset;
  }

  setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    this.volume = Math.min(MAX_SOUND_VOLUME / 100, Math.max(0, volume));
    try {
      if (this.context && this.master && this.context.state !== 'closed') {
        this.master.gain.setTargetAtTime(
          this.volume * OUTPUT_GAIN,
          this.context.currentTime,
          0.015,
        );
      }
    } catch {
      // A browser can close an audio context independently of the application.
    }
  }

  play(
    value: number,
    min: number,
    max: number,
    algorithm: Algorithm,
    kind: SoundKind,
    source: SoundSource,
    laneIndex: number,
  ): void {
    if (!this.enabled || (source !== 'both' && source !== algorithm)) return;
    if (![value, min, max].every(Number.isFinite)) return;
    const context = this.context;
    if (!context) return;
    const now = context.currentTime;
    if (now - (this.lastPlayed[algorithm] ?? -Infinity) < 0.05) return;
    this.lastPlayed[algorithm] = now;
    const t = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0.5;
    const frequency = 220 * Math.pow(4, t);
    this.tone(frequency, now, kind === 'swap' ? 0.095 : 0.065, source, kind, laneIndex);
  }

  complete(algorithm: Algorithm, source: SoundSource, laneIndex: number): void {
    if (!this.enabled || (source !== 'both' && source !== algorithm)) return;
    const context = this.context;
    if (!context) return;
    const now = context.currentTime;
    // Schedule within Web Audio, rather than timers, so stop() cancels every note.
    [440, 554.365, 659.255].forEach((frequency, index) => {
      this.tone(frequency, now + index * 0.075, 0.16, source, 'compare', laneIndex);
    });
  }

  preview(): void {
    if (!this.enabled || !this.context) return;
    const now = this.context.currentTime;
    this.stop();
    this.tone(440, now, 0.18, 'both', 'compare', -1);
    this.tone(550, now + 0.25, 0.19, 'both', 'swap', -1);
    this.tone(660, now + 0.51, 0.26, 'both', 'write', -1);
  }

  /** Silence current and future scheduled notes, without changing the user's setting. */
  stop(): void {
    for (const voice of [...this.voices]) this.release(voice);
    this.lastPlayed = Object.fromEntries(
      ALGORITHM_IDS.map((algorithm) => [algorithm, -Infinity]),
    ) as Record<Algorithm, number>;
  }

  disable(): void {
    this.generation++;
    this.active = false;
    this.stop();
  }

  dispose(): void {
    this.disable();
    try {
      this.master?.disconnect();
      this.compressor?.disconnect();
      if (this.context && this.context.state !== 'closed') {
        void this.context.close().catch(() => undefined);
      }
    } catch {
      // Disposal is safe even after browser-driven context shutdown.
    }
    this.capture?.stream.getTracks().forEach(track => track.stop());
    this.capture = null;
    this.compressor = null;
    this.master = null;
    this.context = null;
  }

  private tone(
    frequency: number,
    start: number,
    duration: number,
    source: SoundSource,
    kind: SoundKind,
    laneIndex: number,
  ): void {
    const preset = this.preset;
    const wave = kind === 'swap' ? preset.swapWave : kind === 'write' ? preset.writeWave ?? preset.wave : preset.wave;
    const pitch = frequency * preset.pitch;
    const length = duration * preset.length;
    this.playVoice(pitch, start, length, source, laneIndex, wave, preset.peak, preset.attack, preset.glide);
    if (preset.overtone) {
      this.playVoice(pitch * preset.overtone, start, length * 0.7, source, laneIndex, 'sine', preset.peak * 0.28, preset.attack);
    }
  }

  private playVoice(
    frequency: number,
    start: number,
    duration: number,
    source: SoundSource,
    laneIndex: number,
    wave: OscillatorType,
    peak: number,
    attack = 0.006,
    glide = 1,
  ): void {
    const context = this.context;
    const master = this.master;
    if (!context || !master) return;
    let oscillator: OscillatorNode | undefined;
    let gain: GainNode | undefined;
    let panner: StereoPannerNode | null = null;
    let voice: Voice | undefined;
    try {
      // Both algorithms and completion notes share the same hard voice limit.
      if (this.voices.size >= 8) {
        const oldest = this.voices.values().next().value;
        if (oldest) this.release(oldest);
      }
      oscillator = context.createOscillator();
      gain = context.createGain();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (glide !== 1) oscillator.frequency.exponentialRampToValueAtTime(frequency * glide, start + duration * 0.8);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(peak, start + Math.min(attack, duration / 2));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);

      if (typeof context.createStereoPanner === 'function') {
        panner = context.createStereoPanner();
        panner.pan.value = source === 'both' && laneIndex >= 0 ? (laneIndex === 0 ? -0.55 : 0.55) : 0;
        gain.connect(panner);
        panner.connect(master);
      } else {
        gain.connect(master);
      }

      voice = { oscillator, gain, panner };
      const playingVoice = voice;
      this.voices.add(voice);
      oscillator.onended = () => this.release(playingVoice);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.01);
    } catch {
      // Missing/closed audio devices must never interrupt the visualizer.
      if (voice) this.release(voice);
      else if (oscillator && gain) this.release({ oscillator, gain, panner });
      else {
        try { oscillator?.disconnect(); } catch { /* already disconnected */ }
        try { gain?.disconnect(); } catch { /* already disconnected */ }
      }
    }
  }

  private release(voice: Voice): void {
    this.voices.delete(voice);
    voice.oscillator.onended = null;
    try { voice.oscillator.stop(); } catch { /* already stopped */ }
    try { voice.oscillator.disconnect(); } catch { /* already disconnected */ }
    try { voice.gain.disconnect(); } catch { /* already disconnected */ }
    try { voice.panner?.disconnect(); } catch { /* already disconnected */ }
  }
}
