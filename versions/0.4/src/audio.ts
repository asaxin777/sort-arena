import { ALGORITHM_IDS, type Algorithm } from './engine';
type SoundSource = 'both' | Algorithm;
type SoundKind = 'compare' | 'swap' | 'write';

export const SOUND_PRESETS = [
  { id: 'classic', label: '經典電子音', wave: 'sine', swapWave: 'triangle', pitch: 1, length: 1, peak: 0.22 },
  { id: 'bell', label: '水晶鐘聲', wave: 'sine', swapWave: 'sine', pitch: 2, length: 2.4, peak: 0.19, overtone: 2.76 },
  { id: 'arcade', label: '復古電玩', wave: 'square', swapWave: 'sawtooth', pitch: 1, length: 0.8, peak: 0.105 },
  { id: 'pluck', label: '木質撥弦', wave: 'triangle', swapWave: 'triangle', pitch: 0.75, length: 0.65, peak: 0.25 },
  { id: 'bass', label: '低音合成器', wave: 'triangle', swapWave: 'sawtooth', pitch: 0.38, length: 1.4, peak: 0.17 },
  { id: 'chime', label: '節慶鈴聲', wave: 'triangle', swapWave: 'sine', pitch: 1.5, length: 1.8, peak: 0.18, overtone: 1.5 },
] as const;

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
  private capture: MediaStreamAudioDestinationNode | null = null;
  private active = false;

  constructor(private readonly record = false) {}

  get stream(): MediaStream | undefined {
    return this.capture?.stream;
  }
  private preset: (typeof SOUND_PRESETS)[number] = SOUND_PRESETS[0];
  private volume = 0.35;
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
        this.master.gain.value = this.volume * 0.75;
        this.capture = this.record ? this.context.createMediaStreamDestination() : null;
        this.master.connect(this.capture ?? this.context.destination);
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
    this.volume = Math.min(1, Math.max(0, volume));
    try {
      if (this.context && this.master && this.context.state !== 'closed') {
        this.master.gain.setTargetAtTime(
          this.volume * 0.75,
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
    if (now - this.lastPlayed[algorithm] < 0.05) return;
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
    this.tone(660, now, 0.24, 'both', 'compare', 0);
    this.tone(880, now + 0.28, 0.32, 'both', 'swap', 0);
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
      if (this.context && this.context.state !== 'closed') {
        void this.context.close().catch(() => undefined);
      }
    } catch {
      // Disposal is safe even after browser-driven context shutdown.
    }
    this.capture?.stream.getTracks().forEach(track => track.stop());
    this.capture = null;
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
    const wave = kind === 'swap' ? preset.swapWave : preset.wave;
    const pitch = frequency * preset.pitch;
    const length = duration * preset.length;
    this.playVoice(pitch, start, length, source, laneIndex, wave, preset.peak);
    if ('overtone' in preset) {
      this.playVoice(pitch * preset.overtone, start, length * 0.7, source, laneIndex, 'sine', preset.peak * 0.28);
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
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);

      if (typeof context.createStereoPanner === 'function') {
        panner = context.createStereoPanner();
        panner.pan.value = source === 'both' ? (laneIndex === 0 ? -0.55 : 0.55) : 0;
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
