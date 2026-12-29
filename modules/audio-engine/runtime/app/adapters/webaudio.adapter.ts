import type { AudioPlayOptions, AudioPort, SoundId } from "#shared/ports/audio.port";
import type { WorldId } from "#shared/schemas/world.zod";
import { pitchStepToSemitones, SOUND_THROTTLE_MS } from "#shared/ports/audio.port";

interface AmbientProfile {
  droneFreqs: readonly [number, number];
  chimeScale: readonly number[];
  filterHz: number;
  chimeIntervalMs: number;
  waveform: OscillatorType;
}

const AMBIENT_PROFILES: Record<WorldId, AmbientProfile> = {
  "abyssal-sanctum": {
    droneFreqs: [110, 164.81],
    chimeScale: [293.66, 329.63, 392, 440, 523.25],
    filterHz: 420,
    chimeIntervalMs: 5200,
    waveform: "sine",
  },
  "sunken-jade": {
    droneFreqs: [116.54, 174.61],
    chimeScale: [311.13, 349.23, 415.3, 466.16, 554.37],
    filterHz: 460,
    chimeIntervalMs: 5000,
    waveform: "sine",
  },
  "ember-forge": {
    droneFreqs: [98, 146.83],
    chimeScale: [261.63, 293.66, 349.23, 392, 440],
    filterHz: 380,
    chimeIntervalMs: 5600,
    waveform: "triangle",
  },
  "echo-caverns": {
    droneFreqs: [138.59, 207.65],
    chimeScale: [369.99, 415.3, 493.88, 554.37, 659.25],
    filterHz: 620,
    chimeIntervalMs: 4600,
    waveform: "triangle",
  },
  "astral-observatory": {
    droneFreqs: [123.47, 185],
    chimeScale: [329.63, 369.99, 440, 493.88, 659.25],
    filterHz: 520,
    chimeIntervalMs: 5100,
    waveform: "sine",
  },
  "runestone-citadel": {
    droneFreqs: [130.81, 196],
    chimeScale: [392, 440, 493.88, 587.33, 659.25],
    filterHz: 560,
    chimeIntervalMs: 4900,
    waveform: "sine",
  },
  "masters-sanctum": {
    droneFreqs: [146.83, 220],
    chimeScale: [440, 493.88, 587.33, 659.25, 783.99],
    filterHz: 640,
    chimeIntervalMs: 4700,
    waveform: "sine",
  },
};

interface ToneProfile {
  frequencies: readonly number[];
  durationSec: number;
  stepGapSec: number;
  waveform: OscillatorType;
  gainScale: number;
}

const SOUND_PROFILES: Record<SoundId, ToneProfile> = {
  move: {
    frequencies: [220, 260],
    durationSec: 0.06,
    stepGapSec: 0.03,
    waveform: "triangle",
    gainScale: 0.7,
  },
  turn: {
    frequencies: [330, 392],
    durationSec: 0.05,
    stepGapSec: 0.025,
    waveform: "sine",
    gainScale: 0.6,
  },
  jump: {
    frequencies: [262, 392, 523],
    durationSec: 0.07,
    stepGapSec: 0.04,
    waveform: "triangle",
    gainScale: 0.8,
  },
  light: {
    frequencies: [587, 880],
    durationSec: 0.12,
    stepGapSec: 0.05,
    waveform: "sine",
    gainScale: 0.85,
  },
  light_off: {
    frequencies: [660, 440],
    durationSec: 0.1,
    stepGapSec: 0.04,
    waveform: "sine",
    gainScale: 0.65,
  },
  switch: {
    frequencies: [440, 554],
    durationSec: 0.07,
    stepGapSec: 0.04,
    waveform: "square",
    gainScale: 0.45,
  },
  teleport: {
    frequencies: [330, 660, 990],
    durationSec: 0.08,
    stepGapSec: 0.04,
    waveform: "sine",
    gainScale: 0.75,
  },
  crack: {
    frequencies: [190, 140],
    durationSec: 0.09,
    stepGapSec: 0.03,
    waveform: "sawtooth",
    gainScale: 0.55,
  },
  shard: {
    frequencies: [784, 1046],
    durationSec: 0.08,
    stepGapSec: 0.035,
    waveform: "sine",
    gainScale: 0.7,
  },
  if_true: {
    frequencies: [523, 659],
    durationSec: 0.06,
    stepGapSec: 0.03,
    waveform: "sine",
    gainScale: 0.5,
  },
  if_false: {
    frequencies: [220, 196],
    durationSec: 0.06,
    stepGapSec: 0.03,
    waveform: "triangle",
    gainScale: 0.4,
  },
  crystal: {
    frequencies: [659, 987],
    durationSec: 0.07,
    stepGapSec: 0.03,
    waveform: "sine",
    gainScale: 0.55,
  },
  whisper_unlock: {
    frequencies: [440, 554, 659, 880],
    durationSec: 0.1,
    stepGapSec: 0.05,
    waveform: "sine",
    gainScale: 0.8,
  },
  probe_ping: {
    frequencies: [587.33, 880],
    durationSec: 0.075,
    stepGapSec: 0.03,
    waveform: "sine",
    gainScale: 0.55,
  },
  probe_reveal: {
    frequencies: [523.25, 783.99, 1046.5],
    durationSec: 0.11,
    stepGapSec: 0.045,
    waveform: "triangle",
    gainScale: 0.65,
  },
  ghost_step: {
    frequencies: [392],
    durationSec: 0.04,
    stepGapSec: 0,
    waveform: "sine",
    gainScale: 0.28,
  },
  badge: {
    frequencies: [523.25, 659.25, 783.99, 1046.5, 1318.5],
    durationSec: 0.13,
    stepGapSec: 0.07,
    waveform: "sine",
    gainScale: 0.85,
  },
  win: {
    frequencies: [523.25, 659.25, 783.99, 1046.5],
    durationSec: 0.14,
    stepGapSec: 0.09,
    waveform: "triangle",
    gainScale: 0.9,
  },
  fail: {
    frequencies: [246.94, 196],
    durationSec: 0.16,
    stepGapSec: 0.12,
    waveform: "sawtooth",
    gainScale: 0.5,
  },
  click: {
    frequencies: [680],
    durationSec: 0.035,
    stepGapSec: 0,
    waveform: "sine",
    gainScale: 0.4,
  },
};

type AudioContextConstructor = typeof AudioContext;

interface WindowWithWebkitAudio {
  AudioContext?: AudioContextConstructor;
  webkitAudioContext?: AudioContextConstructor;
}

export class WebAudioAdapter implements AudioPort {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOscs: OscillatorNode[] = [];
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientChimeTimer: ReturnType<typeof setInterval> | null = null;
  private activeWorldId: WorldId | null = null;
  private muted = false;
  private ambientMuted = false;
  private volume = 0.45;
  private sfxVolume = 1;
  private musicVolume = 1;
  private lastPlayedAt = new Map<SoundId, number>();
  private resumeListenersAttached = false;
  private readonly handleTryResume = (): void => {
    if (this.ctx && this.ctx.state === "suspended" && document.visibilityState !== "hidden") {
      void this.ctx.resume().catch(() => {});
    }
  };

  private attachResumeListeners(): void {
    if (this.resumeListenersAttached || typeof window === "undefined") {
      return;
    }
    this.resumeListenersAttached = true;
    window.addEventListener("pointerdown", this.handleTryResume, { passive: true });
    window.addEventListener("keydown", this.handleTryResume, { passive: true });
    document.addEventListener("visibilitychange", this.handleTryResume);
  }

  private detachResumeListeners(): void {
    if (!this.resumeListenersAttached || typeof window === "undefined") {
      return;
    }
    this.resumeListenersAttached = false;
    window.removeEventListener("pointerdown", this.handleTryResume);
    window.removeEventListener("keydown", this.handleTryResume);
    document.removeEventListener("visibilitychange", this.handleTryResume);
  }

  private effectiveMasterGain(): number {
    return this.muted || this.volume <= 0 ? 0 : this.volume * this.volume;
  }

  private effectiveAmbientGain(): number {
    return this.ambientMuted || this.musicVolume <= 0
      ? 0
      : 0.14 * this.musicVolume * this.musicVolume;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") {
      return null;
    }
    this.attachResumeListeners();
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const win = window as unknown as WindowWithWebkitAudio;
    const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }

    try {
      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      const master = ctx.createGain();
      master.gain.value = this.effectiveMasterGain();
      master.connect(compressor);
      compressor.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
      return ctx;
    } catch {
      return null;
    }
  }

  private scheduleToneProfile(sound: SoundId, opts?: AudioPlayOptions): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== "running") {
      return;
    }
    const ctx = this.ctx;
    const profile = SOUND_PROFILES[sound];
    const semitoneShift = opts?.pitchStep !== undefined ? pitchStepToSemitones(opts.pitchStep) : 0;
    const pitchMultiplier = 2 ** (semitoneShift / 12);
    const sfxGain = this.sfxVolume * this.sfxVolume;
    const peakGain = Math.max(0.0002, profile.gainScale * sfxGain);
    const now = ctx.currentTime;

    profile.frequencies.forEach((baseFreq, index) => {
      const startTime = now + index * profile.stepGapSec;
      const endTime = startTime + profile.durationSec;
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();

      osc.type = profile.waveform;
      osc.frequency.setValueAtTime(baseFreq * pitchMultiplier, startTime);

      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.01);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc.connect(noteGain);
      noteGain.connect(this.masterGain!);
      osc.onended = () => {
        osc.disconnect();
        noteGain.disconnect();
      };

      osc.start(startTime);
      osc.stop(endTime + 0.01);
    });
  }

  play(sound: SoundId, opts?: AudioPlayOptions): void {
    if (this.muted || this.volume <= 0 || this.sfxVolume <= 0) {
      return;
    }

    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    const prevMs = this.lastPlayedAt.get(sound) ?? -Infinity;
    if (nowMs - prevMs < SOUND_THROTTLE_MS) {
      return;
    }
    this.lastPlayedAt.set(sound, nowMs);

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      return;
    }

    if (ctx.state === "running") {
      this.scheduleToneProfile(sound, opts);
      return;
    }

    if (ctx.state === "suspended") {
      void ctx
        .resume()
        .then(() => {
          if (!this.muted && this.volume > 0 && this.sfxVolume > 0) {
            this.scheduleToneProfile(sound, opts);
          }
        })
        .catch(() => {});
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.effectiveMasterGain(), this.ctx.currentTime, 0.015);
    }
  }

  getVolume(): number {
    return this.volume;
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(
        this.effectiveAmbientGain(),
        this.ctx.currentTime,
        0.15,
      );
    }
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.effectiveMasterGain(), this.ctx.currentTime, 0.015);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playAmbientChime(profile: AmbientProfile): void {
    if (this.muted || this.ambientMuted || !this.ctx || !this.ambientGain) {
      return;
    }
    if (this.ctx.state !== "running") {
      return;
    }
    const freq =
      profile.chimeScale[Math.floor(Math.random() * profile.chimeScale.length)] ??
      profile.chimeScale[0] ??
      392;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(0.18, now + 0.35);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc.connect(noteGain);
    noteGain.connect(this.ambientGain);
    osc.onended = () => {
      osc.disconnect();
      noteGain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 2.5);
  }

  startAmbient(worldId: WorldId): void {
    if (this.activeWorldId === worldId && this.ambientOscs.length > 0) {
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setTargetAtTime(
          this.effectiveAmbientGain(),
          this.ctx.currentTime,
          0.25,
        );
      }
      return;
    }

    this.stopAmbient();
    this.activeWorldId = worldId;

    if (this.ambientMuted) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      return;
    }

    const profile = AMBIENT_PROFILES[worldId] ?? AMBIENT_PROFILES["abyssal-sanctum"];
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(profile.filterHz, ctx.currentTime);

    const ambGain = ctx.createGain();
    ambGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    ambGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, this.effectiveAmbientGain()),
      ctx.currentTime + 1.2,
    );

    filter.connect(ambGain);
    ambGain.connect(this.masterGain);

    const oscs: OscillatorNode[] = [];
    for (const [idx, freq] of profile.droneFreqs.entries()) {
      const osc = ctx.createOscillator();
      osc.type = profile.waveform;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.detune.setValueAtTime(idx === 0 ? -4 : 4, ctx.currentTime);
      osc.connect(filter);
      osc.start(ctx.currentTime);
      oscs.push(osc);
    }

    this.ambientFilter = filter;
    this.ambientGain = ambGain;
    this.ambientOscs = oscs;
    this.ambientChimeTimer = setInterval(() => {
      this.playAmbientChime(profile);
    }, profile.chimeIntervalMs);
  }

  stopAmbient(): void {
    if (this.ambientChimeTimer !== null) {
      clearInterval(this.ambientChimeTimer);
      this.ambientChimeTimer = null;
    }
    for (const osc of this.ambientOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
    }
    this.ambientOscs = [];
    if (this.ambientFilter) {
      try {
        this.ambientFilter.disconnect();
      } catch {
        // Ignore
      }
      this.ambientFilter = null;
    }
    if (this.ambientGain) {
      try {
        this.ambientGain.disconnect();
      } catch {
        // Ignore
      }
      this.ambientGain = null;
    }
    this.activeWorldId = null;
  }

  setAmbientMuted(muted: boolean): void {
    this.ambientMuted = muted;
    if (muted) {
      const prevWorld = this.activeWorldId;
      this.stopAmbient();
      this.activeWorldId = prevWorld;
    } else if (this.activeWorldId) {
      const worldId = this.activeWorldId;
      this.activeWorldId = null;
      this.startAmbient(worldId);
    }
  }

  isAmbientMuted(): boolean {
    return this.ambientMuted;
  }

  setMusicIntensity(_intensity: number): void {
    // Procedural fallback ignores stem intensity
  }

  setMusicDucked(ducked: boolean): void {
    if (this.ambientGain && this.ctx && !this.ambientMuted) {
      this.ambientGain.gain.setTargetAtTime(ducked ? 0.045 : 0.14, this.ctx.currentTime, 0.18);
    }
  }

  dispose(): void {
    this.detachResumeListeners();
    this.stopAmbient();
    if (this.ctx) {
      this.masterGain?.disconnect();
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
