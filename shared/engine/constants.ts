export interface PlaybackSpeedOption {
  value: number;
  label: string;
  icon: string;
}

export const PLAYBACK_SPEEDS: readonly PlaybackSpeedOption[] = [
  { value: 800, label: "0.5×", icon: "i-ph-hourglass-bold" },
  { value: 450, label: "1×", icon: "i-ph-clock-bold" },
  { value: 225, label: "2×", icon: "i-ph-lightning-bold" },
  { value: 110, label: "4×", icon: "i-ph-rocket-launch-bold" },
] as const;
