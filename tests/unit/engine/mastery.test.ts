import { describe, expect, it } from "vitest";
import { generateEchoReviewLevel } from "#shared/engine/daily";
import { validateLevelRules } from "#shared/engine/levelValidator";
import {
  computeMasteryRank,
  getConceptById,
  getNextDueEchoReview,
  inferConceptForLevel,
  updateConceptMastery,
} from "#shared/engine/mastery";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";

describe("mastery & Leitner-5 spaced repetition", () => {
  it("infers concepts deterministically across campaign levels and Black-Box modes", () => {
    expect(inferConceptForLevel({ levelId: 1 })).toBe("movement_jump");
    expect(inferConceptForLevel({ levelId: 5 })).toBe("switch_door");
    expect(inferConceptForLevel({ levelId: 10 })).toBe("fixed_loop");
    expect(inferConceptForLevel({ levelId: 15 })).toBe("if_rune");
    expect(inferConceptForLevel({ levelId: 20 })).toBe("memory_vars");
    expect(inferConceptForLevel({ levelId: 24 })).toBe("while_loop");
    expect(inferConceptForLevel({ levelId: 28 })).toBe("voice_io");
    expect(inferConceptForLevel({ levelId: 35 })).toBe("proc_params");
    expect(inferConceptForLevel({ levelId: 38 })).toBe("binary_probe");
    expect(inferConceptForLevel({ blackBoxMode: "veiled_sanctum" })).toBe("memory_vars");
    expect(inferConceptForLevel({ blackBoxMode: "echo_probe" })).toBe("binary_probe");
    expect(inferConceptForLevel({ blackBoxMode: "reverse_replay" })).toBe("if_rune");
  });

  it("enforces same-day spacing cooldown and promotes Leitner boxes only on later days", () => {
    const firstWin = updateConceptMastery(undefined, "win", "2026-12-22");
    expect(firstWin.box).toBe(1);
    expect(firstWin.nextReviewDate).toBe("2026-12-23");
    expect(firstWin.masteryWins).toBe(1);
    expect(firstWin.recentFails).toBe(0);

    // Repeat same-day clean wins must not farm box 1 -> 5
    const farmed = updateConceptMastery(firstWin, "win", "2026-12-22");
    expect(farmed.box).toBe(1);
    expect(farmed.masteryWins).toBe(1);
    expect(farmed.nextReviewDate).toBe("2026-12-23");

    // Spaced win on a later day promotes cleanly
    const spacedWin = updateConceptMastery(firstWin, "win", "2026-12-23");
    expect(spacedWin.box).toBe(2);
    expect(spacedWin.nextReviewDate).toBe("2026-12-26");
    expect(spacedWin.masteryWins).toBe(2);

    const fail1 = updateConceptMastery(spacedWin, "fail", "2026-12-23");
    expect(fail1.box).toBe(1);
    expect(fail1.recentFails).toBe(1);
    expect(fail1.nextReviewDate).toBe("2026-12-23");

    const fail2 = updateConceptMastery(fail1, "fail", "2026-12-23");
    expect(fail2.box).toBe(1);
    expect(fail2.recentFails).toBe(2);

    // Recovering from fails on the same day clears recentFails without jumping box
    const recovered = updateConceptMastery(fail2, "win", "2026-12-23");
    expect(recovered.box).toBe(1);
    expect(recovered.recentFails).toBe(0);
    expect(recovered.masteryWins).toBe(3);
  });

  it("prioritizes hesitating concepts and respects the daily Echo Review cap", () => {
    const save = createDefaultProgressSave();
    save.conceptMastery = {
      fixed_loop: {
        box: 1,
        lastReviewedDate: "2026-12-18",
        nextReviewDate: "2026-12-19",
        recentFails: 0,
        masteryWins: 1,
      },
      if_rune: {
        box: 2,
        lastReviewedDate: "2026-12-22",
        nextReviewDate: "2026-12-22",
        recentFails: 2,
        masteryWins: 1,
      },
    };

    const next = getNextDueEchoReview(save, "2026-12-22");
    expect(next?.conceptId).toBe("if_rune");
    expect(next?.reason).toBe("hesitation");

    // Once 2 Echo reviews are cleared today, stop surfacing more (calm daily cap)
    save.echoHistory = { "2026-12-22": ["if_rune", "fixed_loop"] };
    expect(getNextDueEchoReview(save, "2026-12-22")).toBeNull();
  });

  it("computes ascending Archaeologist / Rune Researcher ranks from breadth + Big-O seals", () => {
    const save = createDefaultProgressSave();
    expect(computeMasteryRank(save).current.id).toBe("ruin-novice");

    for (let i = 1; i <= 3; i += 1) {
      save.levels[String(i)] = {
        stars: 2,
        bestScore: 900,
        bestCommands: 3,
        bestSteps: 3,
        bestTimeSec: 12,
        runicSeals: [],
        updatedAt: "2026-12-22T10:00:00.000Z",
      };
    }
    save.conceptMastery = {
      movement_jump: updateConceptMastery(undefined, "win", "2026-12-22"),
      switch_door: updateConceptMastery(undefined, "win", "2026-12-22"),
    };
    const rank2 = computeMasteryRank(save);
    expect(rank2.current.id).toBe("glyph-decoder");
    expect(rank2.next?.id).toBe("runic-cartographer");
    expect(rank2.progressRatio).toBeGreaterThan(0);
    expect(rank2.progressRatio).toBeLessThan(1);
  });

  it("allows reaching Tier 8 Keeper of Algorune with the 5 campaign Big-O seals", () => {
    const save = createDefaultProgressSave();
    const campaignSeals: Record<number, "O(n)" | "O(1)" | "O(log n)"> = {
      23: "O(n)",
      24: "O(n)",
      28: "O(1)",
      30: "O(n)",
      38: "O(log n)",
    };
    for (let i = 1; i <= 40; i += 1) {
      save.levels[String(i)] = {
        stars: 3,
        bestScore: 1500,
        bestCommands: 3,
        bestSteps: 5,
        bestTimeSec: 15,
        runicSeals: ["compact"],
        ...(campaignSeals[i] ? { sealEarned: campaignSeals[i] } : {}),
        updatedAt: "2026-12-22T10:00:00.000Z",
      };
    }
    const concepts = [
      "movement_jump",
      "switch_door",
      "fixed_loop",
      "if_rune",
      "memory_vars",
      "while_loop",
      "voice_io",
      "proc_params",
    ] as const;
    save.conceptMastery = {};
    for (const c of concepts) {
      save.conceptMastery[c] = updateConceptMastery(undefined, "win", "2026-12-22");
    }
    const summary = computeMasteryRank(save);
    expect(summary.current.id).toBe("keeper-of-algorune");
    expect(summary.current.tier).toBe(8);
    expect(summary.next).toBeNull();
    expect(summary.progressRatio).toBe(1);
  });

  it("generates a valid Echo Review level using shared templates", () => {
    const def = getConceptById("memory_vars")!;
    const echoLevel = generateEchoReviewLevel(def.id, def.dailyTemplate, "2026-12-22", "salt-42");
    expect(echoLevel.id).toBe(901);
    expect(echoLevel.code).toBe("E-12-22");
    const report = validateLevelRules(echoLevel);
    expect(report.valid, JSON.stringify(report.issues)).toBe(true);
  });
});
