import type { LevelProgress, ProgressSave } from "#shared/schemas/progress.zod";
import { describe, expect, it } from "vitest";
import { evaluateAchievements, mergeAchievements } from "#shared/engine/achievements";
import { mergeProgressSaves } from "#shared/engine/progressMerge";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";

function makeLevel(stars: 1 | 2 | 3 = 3): LevelProgress {
  return {
    stars,
    bestScore: 1000,
    bestCommands: 4,
    bestSteps: 8,
    bestTimeSec: 12,
    runicSeals: ["par"],
    updatedAt: "2026-12-18T12:00:00.000Z",
  };
}

describe("Achievements Evaluator & Merge", () => {
  it("unlocks First Spark and First Loop when Ember Forge loop level 7 is completed", () => {
    const save: ProgressSave = createDefaultProgressSave();
    save.levels["7"] = makeLevel(3);

    const { achievements, newlyUnlocked } = evaluateAchievements(save, "2026-12-18T12:00:00.000Z");

    expect(newlyUnlocked).toContain("first_spark");
    expect(newlyUnlocked).toContain("first_loop");
    expect(achievements.map((a) => a.id)).toContain("first_loop");
  });

  it("unlocks World 1 Clear and Par Master when Abyssal Sanctum levels 1..6 have 3 stars", () => {
    const save: ProgressSave = createDefaultProgressSave();
    for (let i = 1; i <= 6; i++) {
      save.levels[String(i)] = makeLevel(3);
    }

    const { newlyUnlocked } = evaluateAchievements(save, "2026-12-18T12:00:00.000Z");

    expect(newlyUnlocked).toContain("world_1_clear");
    expect(newlyUnlocked).toContain("par_master");
    expect(newlyUnlocked).not.toContain("world_2_clear");
  });

  it("unlocks all 7 world clears and Grand Archmage when all 40 levels are completed", () => {
    const save: ProgressSave = createDefaultProgressSave();
    for (let i = 1; i <= 40; i++) {
      save.levels[String(i)] = makeLevel(2);
    }

    const { newlyUnlocked } = evaluateAchievements(save, "2026-12-18T12:00:00.000Z");

    expect(newlyUnlocked).toContain("grand_archmage");
    expect(newlyUnlocked).toContain("world_1_clear");
    expect(newlyUnlocked).toContain("world_2_clear");
    expect(newlyUnlocked).toContain("world_3_clear");
    expect(newlyUnlocked).toContain("world_4_clear");
    expect(newlyUnlocked).toContain("world_5_clear");
    expect(newlyUnlocked).toContain("world_6_clear");
    expect(newlyUnlocked).toContain("world_7_clear");
    expect(newlyUnlocked).toContain("voice_whisperer");
    expect(newlyUnlocked).toContain("star_collector");
    expect(newlyUnlocked).toContain("rune_scholar");
  });

  it("merges achievements losslessly keeping the earliest unlock timestamp", () => {
    const merged = mergeAchievements(
      [{ id: "first_spark", unlockedAt: "2026-12-18T10:00:00.000Z" }],
      [
        { id: "first_spark", unlockedAt: "2026-12-18T12:00:00.000Z" },
        { id: "first_loop", unlockedAt: "2026-12-18T11:00:00.000Z" },
      ],
    );

    expect(merged).toEqual([
      { id: "first_spark", unlockedAt: "2026-12-18T10:00:00.000Z" },
      { id: "first_loop", unlockedAt: "2026-12-18T11:00:00.000Z" },
    ]);
  });

  it("evaluates combined achievements when merging local and remote saves", () => {
    const local = createDefaultProgressSave();
    const remote = createDefaultProgressSave();
    for (let i = 1; i <= 3; i++) local.levels[String(i)] = makeLevel(3);
    for (let i = 4; i <= 6; i++) remote.levels[String(i)] = makeLevel(3);

    const merged = mergeProgressSaves(local, remote);
    expect(merged.achievements.map((a) => a.id)).toContain("world_1_clear");
  });
});
