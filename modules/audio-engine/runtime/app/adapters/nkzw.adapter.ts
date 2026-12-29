import type { Audio, Sound } from "@nkzw/audio";
import type { AudioPlayOptions, AudioPort, SoundId } from "#shared/ports/audio.port";
import type { WorldId } from "#shared/schemas/world.zod";
import { pitchStepToSemitones, SOUND_THROTTLE_MS } from "#shared/ports/audio.port";
import { createAudio } from "@nkzw/audio";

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

interface WorldStemPair {
  base: Sound;
  suspense: Sound;
  baseVoiceId: number | null;
  suspenseVoiceId: number | null;
  currentBaseGain: number;
  currentSuspenseGain: number;
  loadListenerAttached: boolean;
}

const BASE_MUSIC_GAIN = 0.42;
const MAX_SUSPENSE_GAIN = 0.46;
const DUCK_MULTIPLIER = 0.28; // ~ -11 dB ducking under Companion TTS

/**
 * Adaptive music & SFX engine built on @nkzw/audio.
 * - Uses squared perceptual slider-to-gain curve (audio-design best practice).
 * - Plays sample-aligned 2-stem vertical loops (base + suspense) per world.
 * - Smoothly crossfades suspense layer based on difficulty & gameplay intensity with hysteresis.
 * - Ducks music cleanly under Companion TTS without mutating the user's volume slider.
 */
export class NkzwAudioAdapter implements AudioPort {
  private audio: Audio | null = null;
  private stems = new Map<WorldId, WorldStemPair>();
  private stopTimers = new Set<ReturnType<typeof setTimeout>>();
  private activeWorldId: WorldId | null = null;
  private pendingStartSeq = 0;

  private muted = false;
  private ambientMuted = false;
  private volume = 0.65;
  private sfxVolume = 1;
  private musicVolume = 1;
  private lastPlayedAt = new Map<SoundId, number>();
  private intensity = 0;
  private suspenseEngaged = false;
  private ducked = false;

  private ensureAudio(): Audio | null {
    if (typeof window === "undefined") {
      return null;
    }
    if (!this.audio) {
      this.audio = createAudio({ autoSuspend: true });
      this.applyMasterVolume();
    }
    return this.audio;
  }

  private applyMasterVolume(): void {
    if (!this.audio) return;
    // Square slider value for perceptual loudness curve; true silence at 0
    const linear = this.muted || this.volume <= 0 ? 0 : this.volume * this.volume;
    this.audio.mute(this.muted || linear === 0);
    this.audio.volume(linear);
  }

  private getTargetGains(): { base: number; suspense: number } {
    if (this.ambientMuted || this.musicVolume <= 0) {
      return { base: 0, suspense: 0 };
    }
    const musicBus = this.musicVolume * this.musicVolume;
    const duck = this.ducked ? DUCK_MULTIPLIER : 1;
    // Hysteresis prevents suspense from flickering near threshold boundaries
    if (!this.suspenseEngaged && this.intensity >= 0.25) {
      this.suspenseEngaged = true;
    } else if (this.suspenseEngaged && this.intensity < 0.15) {
      this.suspenseEngaged = false;
    }

    const suspenseLevel = this.suspenseEngaged
      ? Math.max(0, Math.min(1, (this.intensity - 0.15) / 0.85))
      : 0;
    // Slight perceptual curve on suspense fade-in
    const suspenseGain = suspenseLevel * suspenseLevel * MAX_SUSPENSE_GAIN * duck * musicBus;
    return {
      base: BASE_MUSIC_GAIN * duck * musicBus,
      suspense: suspenseGain,
    };
  }

  private getOrCreateStemPair(worldId: WorldId): WorldStemPair | null {
    const audio = this.ensureAudio();
    if (!audio) return null;

    const existing = this.stems.get(worldId);
    if (existing) {
      return existing;
    }

    const base = audio.sound({
      src: [`/audio/music/${worldId}-base.ogg`, `/audio/music/${worldId}-base.mp3`],
      loop: true,
      volume: 0,
      preload: true,
    });

    const suspense = audio.sound({
      src: [`/audio/music/${worldId}-suspense.ogg`, `/audio/music/${worldId}-suspense.mp3`],
      loop: true,
      volume: 0,
      preload: true,
    });

    const pair: WorldStemPair = {
      base,
      suspense,
      baseVoiceId: null,
      suspenseVoiceId: null,
      currentBaseGain: 0,
      currentSuspenseGain: 0,
      loadListenerAttached: false,
    };
    this.stems.set(worldId, pair);
    return pair;
  }

  private readVoiceGain(sound: Sound, voiceId: number, fallback: number): number {
    const live = sound.volume(voiceId);
    return typeof live === "number" && Number.isFinite(live) ? live : fallback;
  }

  private fadeActiveStems(durationMs: number): void {
    if (!this.activeWorldId) return;
    const pair = this.stems.get(this.activeWorldId);
    if (!pair) return;

    const target = this.getTargetGains();
    if (pair.baseVoiceId !== null) {
      const fromBase = this.readVoiceGain(pair.base, pair.baseVoiceId, pair.currentBaseGain);
      pair.base.fade(fromBase, target.base, durationMs, pair.baseVoiceId);
      pair.currentBaseGain = target.base;
    }
    if (pair.suspenseVoiceId !== null) {
      const fromSusp = this.readVoiceGain(
        pair.suspense,
        pair.suspenseVoiceId,
        pair.currentSuspenseGain,
      );
      pair.suspense.fade(fromSusp, target.suspense, durationMs, pair.suspenseVoiceId);
      pair.currentSuspenseGain = target.suspense;
    }
  }

  private scheduleStop(sound: Sound, voiceId: number, delayMs: number): void {
    const timer = setTimeout(() => {
      this.stopTimers.delete(timer);
      sound.stop(voiceId);
    }, delayMs);
    this.stopTimers.add(timer);
  }

  private stopStemPair(pair: WorldStemPair, fadeMs = 350): void {
    const baseId = pair.baseVoiceId;
    const suspId = pair.suspenseVoiceId;
    pair.baseVoiceId = null;
    pair.suspenseVoiceId = null;

    if (baseId !== null) {
      const fromBase = this.readVoiceGain(pair.base, baseId, pair.currentBaseGain);
      pair.base.fade(fromBase, 0, fadeMs, baseId);
      pair.currentBaseGain = 0;
      this.scheduleStop(pair.base, baseId, fadeMs + 30);
    }
    if (suspId !== null) {
      const fromSusp = this.readVoiceGain(pair.suspense, suspId, pair.currentSuspenseGain);
      pair.suspense.fade(fromSusp, 0, fadeMs, suspId);
      pair.currentSuspenseGain = 0;
      this.scheduleStop(pair.suspense, suspId, fadeMs + 30);
    }
  }

  private startAlignedPair(worldId: WorldId, pair: WorldStemPair, seq: number): void {
    if (seq !== this.pendingStartSeq || this.activeWorldId !== worldId || this.ambientMuted) {
      return;
    }
    // Start both stems in the same synchronous tick so they stay sample-aligned
    const baseId = pair.base.play() ?? null;
    const suspId = pair.suspense.play() ?? null;
    pair.baseVoiceId = baseId;
    pair.suspenseVoiceId = suspId;
    pair.currentBaseGain = 0;
    pair.currentSuspenseGain = 0;

    if (baseId !== null) {
      pair.base.volume(0, baseId);
    }
    if (suspId !== null) {
      pair.suspense.volume(0, suspId);
    }
    this.fadeActiveStems(850);
  }

  startAmbient(worldId: WorldId): void {
    if (this.activeWorldId === worldId) {
      const pair = this.stems.get(worldId);
      if (pair && pair.baseVoiceId !== null) {
        this.fadeActiveStems(500);
        return;
      }
    }

    if (this.activeWorldId && this.activeWorldId !== worldId) {
      const prev = this.stems.get(this.activeWorldId);
      if (prev) {
        this.stopStemPair(prev, 420);
      }
    }

    this.activeWorldId = worldId;
    const seq = ++this.pendingStartSeq;

    if (this.ambientMuted) {
      return;
    }

    const pair = this.getOrCreateStemPair(worldId);
    if (!pair) return;

    if (pair.base.state() === "loaded" && pair.suspense.state() === "loaded") {
      this.startAlignedPair(worldId, pair, seq);
      return;
    }

    if (!pair.loadListenerAttached) {
      pair.loadListenerAttached = true;
      const tryStartWhenBothLoaded = () => {
        if (pair.base.state() === "loaded" && pair.suspense.state() === "loaded") {
          pair.loadListenerAttached = false;
          this.startAlignedPair(worldId, pair, this.pendingStartSeq);
        }
      };
      if (pair.base.state() !== "loaded") {
        pair.base.once("load", tryStartWhenBothLoaded);
      }
      if (pair.suspense.state() !== "loaded") {
        pair.suspense.once("load", tryStartWhenBothLoaded);
      }
    }

    if (pair.base.state() === "unloaded") {
      pair.base.load();
    }
    if (pair.suspense.state() === "unloaded") {
      pair.suspense.load();
    }
  }

  stopAmbient(): void {
    this.pendingStartSeq += 1;
    if (this.activeWorldId) {
      const pair = this.stems.get(this.activeWorldId);
      if (pair) {
        this.stopStemPair(pair, 300);
      }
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

  setMusicIntensity(intensity: number): void {
    const clamped = Math.max(0, Math.min(1, intensity));
    if (Math.abs(clamped - this.intensity) < 0.02) {
      return;
    }
    this.intensity = clamped;
    this.fadeActiveStems(900);
  }

  setMusicDucked(ducked: boolean): void {
    if (this.ducked === ducked) {
      return;
    }
    this.ducked = ducked;
    this.fadeActiveStems(ducked ? 240 : 420);
  }

  private scheduleToneProfile(sound: SoundId, opts?: AudioPlayOptions): void {
    const output = this.audio?.getOutput();
    if (!output || output.context.state !== "running") {
      return;
    }
    const { context: ctx, destination } = output;
    const release = output.retain();
    const profile = SOUND_PROFILES[sound];
    const semitoneShift = opts?.pitchStep !== undefined ? pitchStepToSemitones(opts.pitchStep) : 0;
    const pitchMultiplier = 2 ** (semitoneShift / 12);
    const sfxBus = this.sfxVolume * this.sfxVolume;
    const peakGain = Math.max(0.0002, profile.gainScale * 0.5 * sfxBus);
    const now = ctx.currentTime;
    let remaining = profile.frequencies.length;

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
      noteGain.connect(destination);
      osc.onended = () => {
        osc.disconnect();
        noteGain.disconnect();
        remaining -= 1;
        if (remaining <= 0) {
          release();
        }
      };

      osc.start(startTime);
      osc.stop(endTime + 0.01);
    });
  }

  play(sound: SoundId, opts?: AudioPlayOptions): void {
    if (this.muted || this.volume <= 0 || this.sfxVolume <= 0) {
      return;
    }

    const nowMs = Date.now();
    const prevMs = this.lastPlayedAt.get(sound) ?? 0;
    if (nowMs - prevMs < SOUND_THROTTLE_MS) {
      return;
    }
    this.lastPlayedAt.set(sound, nowMs);

    const audio = this.ensureAudio();
    const output = audio?.getOutput();
    if (!output) {
      return;
    }

    if (output.context.state === "running") {
      this.scheduleToneProfile(sound, opts);
      return;
    }

    if (output.context.state === "suspended") {
      void output.context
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
    this.applyMasterVolume();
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
    this.fadeActiveStems(150);
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMasterVolume();
  }

  isMuted(): boolean {
    return this.muted;
  }

  dispose(): void {
    this.stopAmbient();
    for (const timer of this.stopTimers) {
      clearTimeout(timer);
    }
    this.stopTimers.clear();
    for (const pair of this.stems.values()) {
      pair.base.unload();
      pair.suspense.unload();
    }
    this.stems.clear();
    if (this.audio) {
      void this.audio.dispose().catch(() => {});
      this.audio = null;
    }
  }
}
