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

export interface AudioPort {
  play: (sound: SoundId, opts?: AudioPlayOptions) => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  startAmbient: (worldId: WorldId) => void;
  stopAmbient: () => void;
  setAmbientMuted: (muted: boolean) => void;
  isAmbientMuted: () => boolean;
  setMusicIntensity: (intensity: number) => void;
  setMusicDucked: (ducked: boolean) => void;
}
