import type { NarrativeMood } from "#shared/schemas/narrative.zod";
import { onBeforeUnmount } from "vue";
import { useGameAudio } from "~/composables/useGameAudio";

interface ChirpNote {
  sound: "light" | "crystal" | "turn" | "badge";
  pitchStep: number;
  delayMs: number;
}

const MOOD_PATTERNS: Record<NarrativeMood, readonly ChirpNote[]> = {
  calm: [{ sound: "light", pitchStep: 0, delayMs: 0 }],
  curious: [
    { sound: "light", pitchStep: 1, delayMs: 0 },
    { sound: "light", pitchStep: 3, delayMs: 85 },
  ],
  excited: [
    { sound: "crystal", pitchStep: 2, delayMs: 0 },
    { sound: "light", pitchStep: 4, delayMs: 70 },
    { sound: "light", pitchStep: 6, delayMs: 140 },
  ],
  proud: [
    { sound: "light", pitchStep: 2, delayMs: 0 },
    { sound: "light", pitchStep: 5, delayMs: 90 },
  ],
  playful: [
    { sound: "turn", pitchStep: 3, delayMs: 0 },
    { sound: "light", pitchStep: 5, delayMs: 75 },
  ],
  worried: [
    { sound: "turn", pitchStep: 3, delayMs: 0 },
    { sound: "turn", pitchStep: 1, delayMs: 90 },
  ],
};

/**
 * Plays gentle mood-pitched pentatonic Lumen chirps via the active AudioPort.
 * Zero latency, offline-safe, and automatically respects global mute + SFX bus.
 */
export const useLumenChirp = () => {
  const timers: ReturnType<typeof setTimeout>[] = [];

  const clearTimers = (): void => {
    for (const id of timers) {
      clearTimeout(id);
    }
    timers.length = 0;
  };

  const chirp = (mood: NarrativeMood = "calm"): void => {
    if (typeof window === "undefined") return;
    const audio = useGameAudio();
    if (!audio) return;

    clearTimers();
    const pattern = MOOD_PATTERNS[mood];
    for (const note of pattern) {
      if (note.delayMs === 0) {
        audio.play(note.sound, { pitchStep: note.pitchStep });
      } else {
        const id = setTimeout(() => {
          audio.play(note.sound, { pitchStep: note.pitchStep });
        }, note.delayMs);
        timers.push(id);
      }
    }
  };

  onBeforeUnmount(clearTimers);

  return { chirp, clearTimers };
};
