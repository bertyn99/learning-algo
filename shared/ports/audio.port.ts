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
  | "win"
  | "fail"
  | "click";

export interface AudioPort {
  play: (sound: SoundId) => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
}
