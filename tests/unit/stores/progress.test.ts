import type { ProgressRepository, TelemetryRepository } from "#shared/ports/storage.port";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useProgressStore } from "~/stores/progress";

describe("progress store", () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    const progress = useProgressStore();
    await progress.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("loads default save and records level completion with best metrics", async () => {
    const progress = useProgressStore();
    await progress.load();

    expect(progress.saveData.version).toBe(2);
    expect(progress.saveData.worlds["abyssal-sanctum"]?.unlocked).toBe(true);

    await progress.recordCompletion({
      levelId: 1,
      worldId: "abyssal-sanctum",
      stars: 2,
      score: 900,
      commands: 4,
      steps: 4,
      timeSec: 25,
      sealEarned: "O(n)",
    });

    const saved1 = progress.getLevelProgress(1);
    expect(saved1?.stars).toBe(2);
    expect(saved1?.bestScore).toBe(900);
    expect(saved1?.sealEarned).toBe("O(n)");

    await progress.recordCompletion({
      levelId: 1,
      worldId: "abyssal-sanctum",
      stars: 3,
      score: 1200,
      commands: 3,
      steps: 3,
      timeSec: 15,
      sealEarned: "O(1)",
    });

    const saved2 = progress.getLevelProgress(1);
    expect(saved2?.stars).toBe(3);
    expect(saved2?.bestScore).toBe(1200);
    expect(saved2?.bestCommands).toBe(3);
    expect(saved2?.sealEarned).toBe("O(1)");
  });

  it("tracks telemetry events and increments attempt counter on level_start", async () => {
    const progress = useProgressStore();

    await progress.trackEvent({
      type: "level_start",
      levelId: 2,
      worldId: "ember-forge",
    });
    expect(progress.attemptsForLevel(2)).toBe(1);

    await progress.trackEvent({
      type: "level_fail",
      levelId: 2,
      worldId: "ember-forge",
      reason: "INVALID_MOVE",
    });
    expect(progress.attemptsForLevel(2)).toBe(1);

    await progress.trackEvent({
      type: "level_start",
      levelId: 2,
      worldId: "ember-forge",
    });
    expect(progress.attemptsForLevel(2)).toBe(2);
  });

  it("increments streak on consecutive days, consumes a freeze on 2-day gap, and resets on multi-day gap", async () => {
    vi.useFakeTimers();
    const progress = useProgressStore();

    vi.setSystemTime(new Date(2026, 10, 10, 12, 0, 0));
    await progress.recordCompletion({
      levelId: 1,
      worldId: "abyssal-sanctum",
      stars: 2,
      score: 800,
      commands: 3,
      steps: 3,
      timeSec: 10,
    });
    expect(progress.saveData.streak.count).toBe(1);
    expect(progress.saveData.streak.lastPlayedDate).toBe("2026-11-10");

    // Same calendar day keeps streak unchanged
    await progress.recordCompletion({
      levelId: 1,
      worldId: "abyssal-sanctum",
      stars: 3,
      score: 1000,
      commands: 3,
      steps: 3,
      timeSec: 8,
    });
    expect(progress.saveData.streak.count).toBe(1);

    // Consecutive day increments streak
    vi.setSystemTime(new Date(2026, 10, 11, 12, 0, 0));
    await progress.recordCompletion({
      levelId: 2,
      worldId: "ember-forge",
      stars: 3,
      score: 1100,
      commands: 5,
      steps: 5,
      timeSec: 12,
    });
    expect(progress.saveData.streak.count).toBe(2);
    expect(progress.saveData.streak.lastPlayedDate).toBe("2026-11-11");

    // 2-day gap with available freeze consumes 1 freeze and increments streak
    progress.saveData.streak.freezes = 1;
    vi.setSystemTime(new Date(2026, 10, 13, 12, 0, 0));
    await progress.recordCompletion({
      levelId: 3,
      worldId: "astral-observatory",
      stars: 3,
      score: 1150,
      commands: 7,
      steps: 5,
      timeSec: 14,
    });
    expect(progress.saveData.streak.count).toBe(3);
    expect(progress.saveData.streak.freezes).toBe(0);
    expect(progress.saveData.streak.lastPlayedDate).toBe("2026-11-13");

    // Multi-day gap without freeze resets streak to 1
    vi.setSystemTime(new Date(2026, 10, 16, 12, 0, 0));
    await progress.recordCompletion({
      levelId: 4,
      worldId: "sunken-jade",
      stars: 3,
      score: 1200,
      commands: 6,
      steps: 6,
      timeSec: 15,
    });
    expect(progress.saveData.streak.count).toBe(1);
    expect(progress.saveData.streak.lastPlayedDate).toBe("2026-11-16");
  });

  it("refuses saves when repository signals newer_version (null load)", async () => {
    const saveSpy = vi.fn(async () => {});
    const mockProgressRepo: ProgressRepository = {
      load: async () => null,
      save: saveSpy,
      clear: async () => {},
    };
    const mockTelemetryRepo: TelemetryRepository = {
      record: async () => {},
      list: async () => [],
      clear: async () => {},
    };

    vi.stubGlobal("tryUseNuxtApp", () => ({
      $progressRepo: mockProgressRepo,
      $telemetryRepo: mockTelemetryRepo,
    }));

    setActivePinia(createPinia());
    const progress = useProgressStore();
    await progress.load();

    expect(progress.newerVersionBlocked).toBe(true);
    await progress.save();
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it("snapshots CompletionAwards including badges, unlocked chest, and freeze consumption", async () => {
    const progress = useProgressStore();
    await progress.load();

    progress.saveData.streak = {
      count: 3,
      longestStreak: 3,
      freezes: 1,
      lastPlayedDate: "2026-11-10",
    };

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-12T10:00:00.000Z"));
    await progress.recordCompletion({
      levelId: 6,
      worldId: "abyssal-sanctum",
      stars: 3,
      score: 1200,
      commands: 5,
      steps: 8,
      timeSec: 18,
    });

    const awards = progress.lastCompletionAwards;
    expect(awards).not.toBeNull();
    expect(awards?.newlyUnlockedBadges).toContain("first_spark");
    expect(awards?.unlockedChestLevelId).toBe(6);
    expect(awards?.streakFreezeConsumed).toBe(true);

    const consumed = progress.consumeLastCompletionAwards();
    expect(consumed?.unlockedChestLevelId).toBe(6);
    expect(progress.lastCompletionAwards).toBeNull();
  });
});
