import type { WorldId } from "../schemas/world.zod";

export type SoundId =
  | "move"
  | "turn"
  | "jump"
  | "light"
  | "light_off"
  | "switch"
  | "teleport"
  | "crack"
  | "shard"
  | "if_true"
  | "if_false"
  | "crystal"
  | "whisper_unlock"
  | "probe_ping"
  | "probe_reveal"
  | "ghost_step"
  | "badge"
  | "win"
  | "fail"
  | "click";

export interface AudioPlayOptions {
  /** Optional semitone step escalation for consecutive valid actions (clamped by adapters). */
  pitchStep?: number;
}

export const MAJOR_PENTATONIC_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16, 19] as const;

export const SOUND_THROTTLE_MS = 45;

/**
 * Maps a discrete combo step (0..8) onto a Major Pentatonic semitone offset
 * so escalating chimes always stay harmonic instead of drifting sour.
 */
export function pitchStepToSemitones(step: number | undefined): number {
  const clamped = Math.max(
    0,
    Math.min(MAJOR_PENTATONIC_SEMITONES.length - 1, Math.round(step ?? 0)),
  );
  return MAJOR_PENTATONIC_SEMITONES[clamped] ?? 0;
}

export interface AudioPort {
  play: (sound: SoundId, opts?: AudioPlayOptions) => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  setSfxVolume: (volume: number) => void;
  getSfxVolume: () => number;
  setMusicVolume: (volume: number) => void;
  getMusicVolume: () => number;
  startAmbient: (worldId: WorldId) => void;
  stopAmbient: () => void;
  setAmbientMuted: (muted: boolean) => void;
  isAmbientMuted: () => boolean;
  setMusicIntensity: (intensity: number) => void;
  setMusicDucked: (ducked: boolean) => void;
}
