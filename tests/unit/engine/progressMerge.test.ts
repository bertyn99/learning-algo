import type { ProgressSave } from "#shared/schemas/progress.zod";
import { describe, expect, it } from "vitest";
import {
  computeProgressStats,
  hasProgressDiverged,
  mergeProgressSaves,
} from "#shared/engine/progressMerge";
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
    expect(merged.streak).toEqual({
      count: 3,
      longestStreak: 3,
      freezes: 1,
      lastPlayedDate: "2026-12-18",
    });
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

  it("prefers the newer streak date instead of resurrecting stale counts or spent freezes", () => {
    const newerDevice: ProgressSave = {
      ...createDefaultProgressSave(),
      streak: { count: 1, longestStreak: 5, freezes: 0, lastPlayedDate: "2026-12-22" },
      dailyHistory: {
        "2026-12-22": {
          mode: "reverse_replay",
          stars: 3,
          score: 1200,
          commands: 5,
          steps: 8,
          probesUsed: 1,
          runicSeals: ["compact"],
          sealEarned: "O(n)",
          completedAt: "2026-12-22T12:00:00.000Z",
        },
      },
      echoHistory: { "2026-12-22": ["if_rune"] },
    };
    const staleDevice: ProgressSave = {
      ...createDefaultProgressSave(),
      streak: { count: 5, longestStreak: 5, freezes: 2, lastPlayedDate: "2026-12-15" },
      echoHistory: { "2026-12-22": ["fixed_loop"] },
    };

    const merged = mergeProgressSaves(staleDevice, newerDevice);
    expect(merged.streak).toEqual({
      count: 1,
      longestStreak: 5,
      freezes: 0,
      lastPlayedDate: "2026-12-22",
    });
    expect(merged.echoHistory["2026-12-22"]?.sort()).toEqual(["fixed_loop", "if_rune"]);
    const stats = computeProgressStats(merged);
    expect(stats.totalPoints).toBe(1200);
    expect(stats.totalStars).toBe(3);
    expect(stats.runicSealsCount).toBe(1);
  });

  it("keeps same-day conceptMastery coherent and picks newer dailyHistory mode", () => {
    const local: ProgressSave = {
      ...createDefaultProgressSave(),
      conceptMastery: {
        if_rune: {
          box: 1,
          lastReviewedDate: "2026-12-22",
          nextReviewDate: "2026-12-22",
          recentFails: 3,
          masteryWins: 2,
        },
      },
      dailyHistory: {
        "2026-12-22": {
          mode: "reverse_replay",
          stars: 2,
          score: 900,
          commands: 6,
          steps: 10,
          probesUsed: 0,
          runicSeals: [],
          completedAt: "2026-12-22T09:00:00.000Z",
        },
      },
    };
    const remote: ProgressSave = {
      ...createDefaultProgressSave(),
      conceptMastery: {
        if_rune: {
          box: 5,
          lastReviewedDate: "2026-12-22",
          nextReviewDate: "2027-01-21",
          recentFails: 0,
          masteryWins: 4,
        },
      },
      dailyHistory: {
        "2026-12-22": {
          mode: "veiled_sanctum",
          stars: 3,
          score: 1300,
          commands: 5,
          steps: 8,
          probesUsed: 1,
          runicSeals: ["compact"],
          completedAt: "2026-12-22T15:00:00.000Z",
        },
      },
    };

    const merged = mergeProgressSaves(local, remote);
    // Must not combine box: 5 with recentFails: 3
    expect(merged.conceptMastery.if_rune).toEqual({
      box: 1,
      lastReviewedDate: "2026-12-22",
      nextReviewDate: "2026-12-22",
      recentFails: 3,
      masteryWins: 4,
    });
    expect(merged.dailyHistory["2026-12-22"]?.mode).toBe("veiled_sanctum");
  });

  it("detects divergence independent of key order and includes equippedCosmetics", () => {
    const base: ProgressSave = {
      ...createDefaultProgressSave(),
      equippedCosmetics: { scarf: "scarf-ember", eyes: "eyes-astral" },
      levels: {
        "1": {
          stars: 3,
          bestScore: 1000,
          bestCommands: 4,
          bestSteps: 4,
          bestTimeSec: 10,
          runicSeals: ["compact"],
          updatedAt: "2026-12-22T10:00:00.000Z",
        },
        "2": {
          stars: 2,
          bestScore: 800,
          bestCommands: 5,
          bestSteps: 6,
          bestTimeSec: 15,
          runicSeals: [],
          updatedAt: "2026-12-22T10:05:00.000Z",
        },
      },
    };
    const reordered: ProgressSave = {
      ...base,
      equippedCosmetics: { eyes: "eyes-astral", scarf: "scarf-ember" },
      levels: {
        "2": base.levels["2"]!,
        "1": base.levels["1"]!,
      },
    };
    expect(hasProgressDiverged(reordered, base)).toBe(false);

    const changedCosmetic: ProgressSave = {
      ...base,
      equippedCosmetics: { scarf: "scarf-jade", eyes: "eyes-astral" },
    };
    expect(hasProgressDiverged(changedCosmetic, base)).toBe(true);
  });

  it("respects equippedCosmetics unequip when local updatedAt is newer", () => {
    const remote: ProgressSave = {
      ...createDefaultProgressSave(),
      equippedCosmetics: {
        scarf: "scarf-ember",
        eyes: "eyes-astral",
        updatedAt: "2026-12-28T10:00:00.000Z",
      },
    };
    const localUnequipped: ProgressSave = {
      ...createDefaultProgressSave(),
      equippedCosmetics: {
        eyes: "eyes-astral",
        updatedAt: "2026-12-28T11:00:00.000Z",
      },
    };

    const merged = mergeProgressSaves(localUnequipped, remote);
    expect(merged.equippedCosmetics.scarf).toBeUndefined();
    expect(merged.equippedCosmetics.eyes).toBe("eyes-astral");
    expect(merged.equippedCosmetics.updatedAt).toBe("2026-12-28T11:00:00.000Z");
    expect(hasProgressDiverged(merged, remote)).toBe(true);
  });
});
