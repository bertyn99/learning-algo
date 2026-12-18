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

function makeTile(partial: Partial<Tile> & Pick<Tile, "x" | "y" | "type" | "height">): Tile {
  return {
    floor: partial.height >= 2 ? 1 : 0,
    strictGate: false,
    probeMode: false,
    ...partial,
  };
}

function createTestLevel(overrides: Partial<Level> = {}, gridSize = 4): Level {
  const layout: Tile[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      layout.push(makeTile({ x, y, type: "ground", height: 0 }));
    }
  }

  return {
    schemaVersion: 2,
    id: 10,
    code: "T.1",
    title: "Solver & Scoring Level",
    description: "Test level",
    worldId: "abyssal-sanctum",
    topology: {
      archetype: "open-field",
      lanes: 1,
      floors: 1,
      gridWidth: gridSize,
      gridHeight: gridSize,
    },
    layout,
    start: { x: 0, y: 0, floor: 0, dir: "E" },
    goals: [
      { id: "g1", x: 2, y: 0, floor: 0, initialLit: false, targetLit: true, optional: false },
    ],
    lightMode: "ignite_only",
    winCondition: { mode: "all_lit" },
    availableBlocks: ["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT"],
    maxCommands: 10,
    parCommands: 4,
    parSteps: 6,
    parTimeSec: 30,
    sealRules: [],
    sampleSolutions: [],
    ...overrides,
  };
}

function replaceTile(level: Level, tile: Tile): void {
  const idx = level.layout.findIndex(
    (t) => t.x === tile.x && t.y === tile.y && t.floor === tile.floor,
  );
  if (idx !== -1) {
    level.layout[idx] = tile;
  } else {
    level.layout.push(tile);
  }
}

describe("BFS reachability solver", () => {
  it("finds minimum steps for a reachable goal", () => {
    const level = createTestLevel();
    const result = checkLevelReachability(level);

    expect(result.reachable).toBe(true);
    expect(result.minSteps).toBe(3);
    expect(result.truncated).toBe(false);
  });

  it("solves switch-and-door puzzles", () => {
    const level = createTestLevel({
      start: { x: 0, y: 0, floor: 0, dir: "E" },
      goals: [
        { id: "g1", x: 3, y: 0, floor: 0, initialLit: false, targetLit: true, optional: false },
      ],
    });
    replaceTile(level, makeTile({ x: 1, y: 0, type: "void", height: 0 }));
    replaceTile(level, makeTile({ x: 2, y: 0, type: "door", height: 0, id: "d1" }));
    replaceTile(level, makeTile({ x: 0, y: 1, type: "switch", height: 0, targetId: "d1" }));

    const result = checkLevelReachability(level);
    expect(result.reachable).toBe(true);
    expect(result.truncated).toBe(false);
  });

  it("detects unreachable goals and cracked-tile soft-locks", () => {
    const blocked = createTestLevel();
    replaceTile(blocked, makeTile({ x: 1, y: 0, type: "void", height: 0 }));
    replaceTile(blocked, makeTile({ x: 2, y: 1, type: "void", height: 0 }));
    replaceTile(blocked, makeTile({ x: 3, y: 0, type: "void", height: 0 }));

    const blockedResult = checkLevelReachability(blocked);
    expect(blockedResult.reachable).toBe(false);
    expect(blockedResult.truncated).toBe(false);

    const softLock = createTestLevel({
      start: { x: 0, y: 0, floor: 0, dir: "E" },
      goals: [
        { id: "g1", x: 0, y: 2, floor: 0, initialLit: false, targetLit: true, optional: false },
      ],
    });
    for (const tile of softLock.layout) {
      tile.type = "void";
    }
    replaceTile(softLock, makeTile({ x: 0, y: 0, type: "ground", height: 0 }));
    replaceTile(softLock, makeTile({ x: 1, y: 0, type: "cracked", height: 0, id: "bridge" }));
    replaceTile(
      softLock,
      makeTile({ x: 2, y: 0, type: "switch", height: 0, targetId: "exit_door" }),
    );
    replaceTile(softLock, makeTile({ x: 0, y: 1, type: "door", height: 0, id: "exit_door" }));
    replaceTile(softLock, makeTile({ x: 0, y: 2, type: "ground", height: 0 }));

    const softLockResult = checkLevelReachability(softLock);
    expect(softLockResult.reachable).toBe(false);
    expect(softLockResult.truncated).toBe(false);
  });

  it("truncates cleanly when maxStates is reached", () => {
    const bigLevel = createTestLevel(
      {
        goals: [
          { id: "g1", x: 7, y: 7, floor: 0, initialLit: false, targetLit: true, optional: false },
        ],
      },
      8,
    );
    const result = checkLevelReachability(bigLevel, 5);
    expect(result.reachable).toBe(false);
    expect(result.truncated).toBe(true);
    expect(result.statesExplored).toBe(5);
  });

  it("respects availableBlocks when checking reachability unless disabled", () => {
    const level = createTestLevel({
      availableBlocks: ["MOVE", "TURN_L", "TURN_R", "LIGHT"],
      goals: [
        { id: "g1", x: 1, y: 0, floor: 0, initialLit: false, targetLit: true, optional: false },
      ],
    });
    replaceTile(level, makeTile({ x: 1, y: 0, type: "ground", height: 1 }));
    replaceTile(level, makeTile({ x: 0, y: 1, type: "void", height: 0 }));
    replaceTile(level, makeTile({ x: 1, y: 1, type: "void", height: 0 }));
    replaceTile(level, makeTile({ x: 2, y: 0, type: "void", height: 0 }));

    const restricted = checkLevelReachability(level);
    expect(restricted.reachable).toBe(false);
    expect(restricted.truncated).toBe(false);

    const unrestricted = checkLevelReachability(level, 25_000, { respectAvailableBlocks: false });
    expect(unrestricted.reachable).toBe(true);
    expect(unrestricted.minSteps).toBe(2);
  });
});

describe("scoring and Runic seals", () => {
  it("awards 3 stars and rank S for par-optimal completion", () => {
    const level = createTestLevel();
    const score = evaluateScore(level, { blocks: 4, steps: 6, timeSec: 20 });

    expect(score.totalScore).toBe(1300);
    expect(score.breakdown).toEqual({
      base: 500,
      blocksBonus: 300,
      stepsBonus: 300,
      optionalBonus: 0,
      timeBonus: 200,
    });
    expect(score.stars).toBe(3);
    expect(score.rank).toBe("S");
  });

  it("degrades stars and rank when exceeding par thresholds", () => {
    const level = createTestLevel();

    const mid = evaluateScore(level, { blocks: 8, steps: 16, timeSec: 45 });
    expect(mid.stars).toBe(2);
    expect(mid.rank).toBe("B");

    const low = evaluateScore(level, { blocks: 14, steps: 40, timeSec: 120 });
    expect(low.stars).toBe(1);
    expect(low.rank).toBe("C");
    expect(low.totalScore).toBe(500);
  });

  it("evaluates runtime Runic seal rules accurately", () => {
    const level = createTestLevel({
      sealRules: [
        {
          kind: "compact",
          maxCommands: 3,
          maxSteps: 10,
          tooltip: { fr: "Utilise une boucle", en: "Use a loop" },
        },
      ],
    });

    const earned = evaluateScore(level, { blocks: 3, steps: 8, timeSec: 15 });
    expect(earned.runicSeals).toContain("compact");

    const tooManyBlocks = evaluateScore(level, { blocks: 4, steps: 8, timeSec: 15 });
    expect(tooManyBlocks.runicSeals).toEqual([]);
  });
});

describe("progress persistence & telemetry schemas", () => {
  it("creates a valid default v2 progress save", () => {
    const save = createDefaultProgressSave();
    expect(ProgressSaveSchema.safeParse(save).success).toBe(true);
    expect(save.version).toBe(2);
    expect(save.worlds["abyssal-sanctum"]?.unlocked).toBe(true);
  });

  it("migrates valid v1 payloads to v2 and refuses newer or corrupt payloads", () => {
    const validV1 = {
      version: 1,
      worlds: { "abyssal-sanctum": { unlocked: true, completedLevels: 3 } },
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
      expect(okRes.data.version).toBe(2);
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
    expect(migrateProgress({ version: 1, levels: { 1: { stars: 5 } } })).toEqual({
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

    const invalid = TelemetryEventSchema.safeParse({ type: "unknown_event", levelId: 1 });
    expect(invalid.success).toBe(false);
  });
});
