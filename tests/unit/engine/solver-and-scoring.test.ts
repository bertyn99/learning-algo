import type { Level, Tile } from "../../../shared/schemas/level.zod";
import { describe, expect, it } from "vitest";
import { evaluateScore } from "../../../shared/engine/scoring";
import { checkLevelReachability } from "../../../shared/engine/solver";
import {
  createDefaultProgressSave,
  migrateProgress,
  ProgressSaveSchema,
} from "../../../shared/schemas/progress.zod";
import { TelemetryEventSchema } from "../../../shared/schemas/telemetry.zod";

function createTestLevel(overrides: Partial<Level> = {}): Level {
  const gridSize = overrides.gridSize ?? 4;
  const layout: Tile[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      layout.push({ x, y, type: "ground", height: 0 });
    }
  }

  return {
    id: 10,
    title: "Solver & Scoring Level",
    description: "Test level",
    worldId: "abyssal-sanctum",
    gridSize,
    layout,
    start: { x: 0, y: 0, dir: "E" },
    goals: [{ x: 2, y: 0 }],
    availableBlocks: ["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT"],
    maxCommands: 10,
    parCommands: 4,
    parSteps: 6,
    parTimeSec: 30,
    ...overrides,
  };
}

function replaceTile(level: Level, tile: Tile): void {
  const idx = level.layout.findIndex((t) => t.x === tile.x && t.y === tile.y);
  if (idx !== -1) {
    level.layout[idx] = tile;
  } else {
    level.layout.push(tile);
  }
}

describe("bFS reachability solver", () => {
  it("finds minimum steps for a reachable goal", () => {
    const level = createTestLevel();
    const result = checkLevelReachability(level);

    expect(result.reachable).toBe(true);
    expect(result.minSteps).toBe(3); // MOVE, MOVE, LIGHT
    expect(result.truncated).toBe(false);
  });

  it("solves switch-and-door puzzles", () => {
    const level = createTestLevel({
      gridSize: 4,
      start: { x: 0, y: 0, dir: "E" },
      goals: [{ x: 3, y: 0 }],
    });
    replaceTile(level, { x: 1, y: 0, type: "void", height: 0 });
    replaceTile(level, {
      x: 2,
      y: 0,
      type: "door",
      height: 0,
      id: "d1",
    });
    replaceTile(level, {
      x: 0,
      y: 1,
      type: "switch",
      height: 0,
      targetId: "d1",
    });
    replaceTile(level, {
      x: 1,
      y: 1,
      type: "ground",
      height: 0,
    });
    replaceTile(level, {
      x: 2,
      y: 1,
      type: "ground",
      height: 0,
    });

    const result = checkLevelReachability(level);
    expect(result.reachable).toBe(true);
    expect(result.truncated).toBe(false);
  });

  it("detects unreachable goals and cracked-tile soft-locks", () => {
    const blocked = createTestLevel({
      goals: [{ x: 2, y: 0 }],
    });
    replaceTile(blocked, { x: 1, y: 0, type: "void", height: 0 });
    replaceTile(blocked, { x: 2, y: 1, type: "void", height: 0 });
    replaceTile(blocked, { x: 3, y: 0, type: "void", height: 0 });

    const blockedResult = checkLevelReachability(blocked);
    expect(blockedResult.reachable).toBe(false);
    expect(blockedResult.truncated).toBe(false);

    // Soft-lock: switch is on a dead-end across a cracked tile so robot cannot return
    const softLock = createTestLevel({
      gridSize: 4,
      start: { x: 0, y: 0, dir: "E" },
      goals: [{ x: 0, y: 2 }],
    });
    for (const tile of softLock.layout) {
      tile.type = "void";
    }
    replaceTile(softLock, {
      x: 0,
      y: 0,
      type: "ground",
      height: 0,
    });
    replaceTile(softLock, {
      x: 1,
      y: 0,
      type: "cracked",
      height: 0,
      id: "bridge",
    });
    replaceTile(softLock, {
      x: 2,
      y: 0,
      type: "switch",
      height: 0,
      targetId: "exit_door",
    });
    replaceTile(softLock, {
      x: 0,
      y: 1,
      type: "door",
      height: 0,
      id: "exit_door",
    });
    replaceTile(softLock, {
      x: 0,
      y: 2,
      type: "ground",
      height: 0,
    });

    const softLockResult = checkLevelReachability(softLock);
    expect(softLockResult.reachable).toBe(false);
    expect(softLockResult.truncated).toBe(false);
  });

  it("truncates cleanly when maxStates is reached", () => {
    const bigLevel = createTestLevel({
      gridSize: 8,
      goals: [{ x: 7, y: 7 }],
    });
    const result = checkLevelReachability(bigLevel, 5);
    expect(result.reachable).toBe(false);
    expect(result.truncated).toBe(true);
    expect(result.statesExplored).toBe(5);
  });

  it("respects availableBlocks when checking reachability unless disabled", () => {
    const level = createTestLevel({
      availableBlocks: ["MOVE", "TURN_L", "TURN_R", "LIGHT"],
      goals: [{ x: 1, y: 0 }],
    });
    replaceTile(level, {
      x: 1,
      y: 0,
      type: "ground",
      height: 1,
    });
    replaceTile(level, { x: 0, y: 1, type: "void", height: 0 });
    replaceTile(level, { x: 1, y: 1, type: "void", height: 0 });
    replaceTile(level, { x: 2, y: 0, type: "void", height: 0 });

    const restricted = checkLevelReachability(level);
    expect(restricted.reachable).toBe(false);
    expect(restricted.truncated).toBe(false);

    const unrestricted = checkLevelReachability(level, 25_000, { respectAvailableBlocks: false });
    expect(unrestricted.reachable).toBe(true);
    expect(unrestricted.minSteps).toBe(2); // JUMP, LIGHT
  });
});

describe("scoring and Big-O seals", () => {
  it("awards 3 stars and rank S for par-optimal completion", () => {
    const level = createTestLevel();
    const score = evaluateScore(level, {
      blocks: 4,
      steps: 6,
      timeSec: 20,
    });

    expect(score.totalScore).toBe(1300);
    expect(score.breakdown).toEqual({
      base: 500,
      blocksBonus: 300,
      stepsBonus: 300,
      timeBonus: 200,
    });
    expect(score.stars).toBe(3);
    expect(score.rank).toBe("S");
  });

  it("degrades stars and rank when exceeding par thresholds", () => {
    const level = createTestLevel();

    const mid = evaluateScore(level, {
      blocks: 8,
      steps: 16,
      timeSec: 45,
    });
    expect(mid.stars).toBe(2);
    expect(mid.rank).toBe("B");

    const low = evaluateScore(level, {
      blocks: 14,
      steps: 40,
      timeSec: 120,
    });
    expect(low.stars).toBe(1);
    expect(low.rank).toBe("C");
    expect(low.totalScore).toBe(500);
  });

  it("evaluates curated Big-O seal rules accurately", () => {
    const level = createTestLevel({
      sealRule: {
        targetSeal: "O(1)",
        maxCommands: 3,
        maxSteps: 10,
        requireBlock: "LOOP",
        tooltip: { fr: "Utilise une boucle", en: "Use a loop" },
      },
    });

    const earned = evaluateScore(level, {
      blocks: 3,
      steps: 8,
      timeSec: 15,
      usedBlocks: ["LOOP", "MOVE", "LIGHT"],
    });
    expect(earned.earnedSeal).toBe("O(1)");

    const missingLoop = evaluateScore(level, {
      blocks: 3,
      steps: 8,
      timeSec: 15,
      usedBlocks: ["MOVE", "LIGHT"],
    });
    expect(missingLoop.earnedSeal).toBeUndefined();

    const tooManyBlocks = evaluateScore(level, {
      blocks: 4,
      steps: 8,
      timeSec: 15,
      usedBlocks: ["LOOP", "MOVE", "LIGHT"],
    });
    expect(tooManyBlocks.earnedSeal).toBeUndefined();
  });
});

describe("progress persistence & telemetry schemas", () => {
  it("creates a valid default v1 progress save", () => {
    const save = createDefaultProgressSave();
    expect(ProgressSaveSchema.safeParse(save).success).toBe(true);
    expect(save.version).toBe(1);
    expect(save.worlds["abyssal-sanctum"]?.unlocked).toBe(true);
  });

  it("migrates valid v1 payloads and refuses newer or corrupt payloads", () => {
    const validV1 = {
      version: 1,
      worlds: {
        "abyssal-sanctum": { unlocked: true, completedLevels: 3 },
      },
      levels: {
        1: {
          stars: 3,
          bestScore: 1300,
          bestCommands: 3,
          bestSteps: 4,
          bestTimeSec: 12,
          sealEarned: "O(1)",
          updatedAt: "2026-11-26T15:00:00Z",
        },
      },
    };

    const okRes = migrateProgress(validV1);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.streak.count).toBe(0);
      expect(okRes.data.unlockedCosmetics).toEqual([]);
      expect(okRes.data.claimedChests).toEqual([]);
    }

    expect(migrateProgress({ version: 99, levels: {} })).toEqual({
      ok: false,
      reason: "newer_version",
    });

    expect(migrateProgress(null)).toEqual({ ok: false, reason: "invalid" });
    expect(migrateProgress([])).toEqual({ ok: false, reason: "invalid" });
    expect(
      migrateProgress({
        version: 1,
        levels: {
          1: { stars: 5 },
        },
      }),
    ).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("validates discriminated telemetry events", () => {
    const start = TelemetryEventSchema.safeParse({
      type: "level_start",
      levelId: 1,
      worldId: "cyber-grid",
      timestamp: "2026-11-26T15:00:00Z",
      attempt: 1,
    });
    expect(start.success).toBe(true);
    if (start.success) {
      expect(start.data.worldId).toBe("abyssal-sanctum");
    }

    const complete = TelemetryEventSchema.safeParse({
      type: "level_complete",
      levelId: 1,
      worldId: "abyssal-sanctum",
      timestamp: "2026-11-26T15:01:00Z",
      attempt: 2,
      stars: 3,
      score: 1250,
    });
    expect(complete.success).toBe(true);

    const invalid = TelemetryEventSchema.safeParse({
      type: "unknown_event",
      levelId: 1,
    });
    expect(invalid.success).toBe(false);
  });
});
