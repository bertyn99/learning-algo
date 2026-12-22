import type { Level } from "#shared/schemas/level.zod";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import {
  getMilestoneChestForLevel,
  getZeigarnikSealHint,
  MILESTONE_CHESTS,
} from "#shared/engine/milestones";
import { mergeProgressSaves } from "#shared/engine/progressMerge";
import { LevelSchema } from "#shared/schemas/level.zod";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";
import { useProgressStore } from "~/stores/progress";

function makeCompactLevel(): Level {
  return LevelSchema.parse({
    schemaVersion: 2,
    id: 1,
    code: "1-1",
    worldId: "abyssal-sanctum",
    title: { fr: "Test", en: "Test" },
    description: { fr: "Desc", en: "Desc" },
    topology: { archetype: "lanes", gridWidth: 4, gridHeight: 3, floors: 1, wrap: false },
    layout: [{ x: 0, y: 0, floor: 0, height: 0, type: "ground" }],
    start: { x: 0, y: 0, floor: 0, dir: "E" },
    goals: [{ id: "g1", x: 0, y: 0, floor: 0 }],
    winCondition: { mode: "all_lit" },
    availableBlocks: ["MOVE", "LIGHT"],
    maxCommands: 6,
    parCommands: 4,
    parSteps: 4,
    sealRules: [
      {
        kind: "compact",
        maxCommands: 4,
        tooltip: { fr: "Compact", en: "Compact" },
      },
    ],
    hints: [],
  });
}

describe("milestones and Zeigarnik badges", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("defines chests at world capstone levels 6, 12, 18, 24, 30, 36, and 40", () => {
    expect(MILESTONE_CHESTS.map((c) => c.levelId)).toEqual([6, 12, 18, 24, 30, 36, 40]);
    expect(getMilestoneChestForLevel(40)?.cosmeticId).toBe("crown-eternal");
  });

  it("flags cleared levels within 1-2 commands of an uncollected compact seal", () => {
    const level = makeCompactLevel();
    expect(
      getZeigarnikSealHint(level, {
        stars: 2,
        bestScore: 900,
        bestCommands: 6,
        bestSteps: 4,
        bestTimeSec: 12,
        runicSeals: [],
        updatedAt: "2026-01-01T00:00:00Z",
      }),
    ).toEqual({ sealKind: "compact", delta: 2 });

    expect(
      getZeigarnikSealHint(level, {
        stars: 3,
        bestScore: 1200,
        bestCommands: 4,
        bestSteps: 4,
        bestTimeSec: 12,
        runicSeals: ["compact"],
        updatedAt: "2026-01-01T00:00:00Z",
      }),
    ).toBeNull();
  });

  it("claims a milestone chest once, unlocks cosmetic, equips it, and grants freezes", async () => {
    const store = useProgressStore();
    await store.recordCompletion({
      levelId: 6,
      worldId: "abyssal-sanctum",
      stars: 2,
      score: 900,
      commands: 5,
      steps: 5,
      timeSec: 15,
    });

    const first = await store.claimMilestoneChest(6);
    expect(first).toEqual({ ok: true, cosmeticId: "scarf-seafoam", freezesGranted: 1 });
    expect(store.saveData.unlockedCosmetics).toContain("scarf-seafoam");
    expect(store.saveData.equippedCosmetics?.scarf).toBe("scarf-seafoam");
    expect(store.saveData.streak.freezes).toBe(1);

    const second = await store.claimMilestoneChest(6);
    expect(second).toEqual({ ok: false });
  });

  it("merges equippedCosmetics preferring local selections", () => {
    const local = createDefaultProgressSave();
    local.equippedCosmetics = { scarf: "scarf-ember" };

    const remote = createDefaultProgressSave();
    remote.equippedCosmetics = { scarf: "scarf-seafoam", crown: "crown-eternal" };

    const merged = mergeProgressSaves(local, remote);
    expect(merged.equippedCosmetics).toEqual({
      scarf: "scarf-ember",
      crown: "crown-eternal",
    });
  });
});
