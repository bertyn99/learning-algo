import type { ProgressSave } from "#shared/schemas/progress.zod";
import { describe, expect, it } from "vitest";
import { computeProgressStats, mergeProgressSaves } from "#shared/engine/progressMerge";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";

describe("progressMerge", () => {
  it("merges local and remote progress keeping best stars, scores, fewest commands, and union of seals", () => {
    const local: ProgressSave = {
      ...createDefaultProgressSave(),
      worlds: {
        "abyssal-sanctum": { unlocked: true, completedLevels: 2 },
        "ember-forge": { unlocked: true, completedLevels: 1 },
      },
      levels: {
        "1": {
          stars: 3,
          bestScore: 1300,
          bestCommands: 4,
          bestSteps: 4,
          bestTimeSec: 12,
          runicSeals: ["compact"],
          sealEarned: "O(1)",
          updatedAt: "2026-12-18T10:00:00.000Z",
        },
        "2": {
          stars: 2,
          bestScore: 950,
          bestCommands: 7,
          bestSteps: 8,
          bestTimeSec: 20,
          runicSeals: [],
          updatedAt: "2026-12-18T10:05:00.000Z",
        },
      },
      streak: { count: 3, freezes: 1, lastPlayedDate: "2026-12-18" },
      unlockedCosmetics: ["hat_gold"],
      claimedChests: [1],
    };

    const remote: ProgressSave = {
      ...createDefaultProgressSave(),
      worlds: {
        "abyssal-sanctum": { unlocked: true, completedLevels: 3 },
      },
      levels: {
        "1": {
          stars: 2,
          bestScore: 1100,
          bestCommands: 5,
          bestSteps: 3,
          bestTimeSec: 10,
          runicSeals: ["swift"],
          sealEarned: "O(n)",
          updatedAt: "2026-12-17T08:00:00.000Z",
        },
        "7": {
          stars: 3,
          bestScore: 1250,
          bestCommands: 3,
          bestSteps: 7,
          bestTimeSec: 15,
          runicSeals: ["compact", "pure"],
          updatedAt: "2026-12-17T09:00:00.000Z",
        },
      },
      streak: { count: 2, freezes: 0, lastPlayedDate: "2026-12-17" },
      unlockedCosmetics: ["cape_mint"],
      claimedChests: [2],
    };

    const merged = mergeProgressSaves(local, remote);

    expect(merged.levels["1"]).toEqual({
      stars: 3,
      bestScore: 1300,
      bestCommands: 4,
      bestSteps: 3,
      bestTimeSec: 10,
      runicSeals: ["swift", "compact"],
      sealEarned: "O(1)",
      updatedAt: "2026-12-18T10:00:00.000Z",
    });
    expect(merged.levels["2"]?.bestScore).toBe(950);
    expect(merged.levels["7"]?.bestScore).toBe(1250);
    expect(merged.worlds["abyssal-sanctum"]?.completedLevels).toBe(3);
    expect(merged.worlds["ember-forge"]?.unlocked).toBe(true);
    expect(merged.streak).toEqual({ count: 3, freezes: 1, lastPlayedDate: "2026-12-18" });
    expect(merged.unlockedCosmetics).toEqual(["cape_mint", "hat_gold"]);
    expect(merged.claimedChests).toEqual([1, 2]);

    const stats = computeProgressStats(merged);
    expect(stats).toEqual({
      totalPoints: 3500,
      totalStars: 8,
      completedLevels: 3,
      runicSealsCount: 4,
    });
  });
});
