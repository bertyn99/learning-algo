import type { AudioPort, SoundId } from "#shared/ports/audio.port";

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
  private muted = false;
  private volume = 0.35;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") {
      return null;
    }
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
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
      return ctx;
    } catch {
      return null;
    }
  }

  play(sound: SoundId): void {
    if (this.muted) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      return;
    }

    const profile = SOUND_PROFILES[sound];
    // Subtle +/- 1 semitone pitch variation for organic procedural feel
    const semitoneShift = Math.random() * 2 - 1;
    const pitchMultiplier = 2 ** (semitoneShift / 12);
    const now = ctx.currentTime;

    profile.frequencies.forEach((baseFreq, index) => {
      const startTime = now + index * profile.stepGapSec;
      const endTime = startTime + profile.durationSec;
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();

      osc.type = profile.waveform;
      osc.frequency.setValueAtTime(baseFreq * pitchMultiplier, startTime);

      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.exponentialRampToValueAtTime(profile.gainScale, startTime + 0.01);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc.connect(noteGain);
      noteGain.connect(this.masterGain!);

      osc.start(startTime);
      osc.stop(endTime + 0.01);
    });
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && !this.muted) {
      this.masterGain.gain.value = this.volume;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }
}
