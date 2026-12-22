import type { SimulationResult } from "#shared/engine/vm";
import type { Level } from "#shared/schemas/level.zod";
import { describe, expect, it } from "vitest";
import { computeNearMissHint } from "#shared/engine/nearMiss";
import { evaluateScore } from "#shared/engine/scoring";
import { LevelSchema } from "#shared/schemas/level.zod";

function makeBaseLevel(overrides: Record<string, unknown> = {}): Level {
  return LevelSchema.parse({
    schemaVersion: 2,
    id: 1,
    code: "1-1",
    worldId: "abyssal-sanctum",
    title: { fr: "Test", en: "Test" },
    description: { fr: "Desc", en: "Desc" },
    topology: { archetype: "lanes", gridWidth: 4, gridHeight: 3, floors: 1, wrap: false },
    layout: [
      { x: 0, y: 0, floor: 0, height: 0, type: "ground" },
      { x: 1, y: 0, floor: 0, height: 0, type: "ground" },
      { x: 2, y: 0, floor: 0, height: 0, type: "ground" },
    ],
    start: { x: 0, y: 0, floor: 0, dir: "E" },
    goals: [
      { id: "g1", x: 1, y: 0, floor: 0 },
      { id: "g2", x: 2, y: 0, floor: 0 },
    ],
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
    ...overrides,
  });
}

function makeFailResult(
  failReason: Extract<SimulationResult, { status: "FAIL" }>["failReason"],
  litLampIds: string[],
  steps: number,
): SimulationResult {
  return {
    status: "FAIL",
    failReason,
    steps,
    finalState: {
      robot: { x: 1, y: 0, floor: 0, dir: "E" },
      litLampIds,
      interactiveState: {},
      dynamicSensorWords: {},
      vars: { A: 0, B: 0, E: "" },
      shardsCollected: 0,
      spokenLog: [],
      inputCursor: 0,
    },
    traceFrames: [],
  };
}

function makeWinResult(
  steps: number,
  optionalLampsLit = 0,
  optionalLampsTotal = 0,
): SimulationResult {
  return {
    status: "WIN",
    steps,
    finalState: {
      robot: { x: 2, y: 0, floor: 0, dir: "E" },
      litLampIds: ["g1", "g2"],
      interactiveState: {},
      dynamicSensorWords: {},
      vars: { A: 0, B: 0, E: "" },
      shardsCollected: 0,
      spokenLog: [],
      inputCursor: 0,
    },
    traceFrames: [],
    winMetrics: { optionalLampsLit, optionalLampsTotal },
  };
}

describe("computeNearMissHint", () => {
  it("reports beacon progress on INCOMPLETE_GOALS", () => {
    const level = makeBaseLevel();
    const hint = computeNearMissHint(level, makeFailResult("INCOMPLETE_GOALS", ["g1"], 3));
    expect(hint).toEqual({
      kind: "fail_beacons_lit",
      lit: 1,
      required: 2,
      step: 3,
    });
  });

  it("reports blocked step on INVALID_MOVE and INVALID_JUMP", () => {
    const level = makeBaseLevel();
    expect(computeNearMissHint(level, makeFailResult("INVALID_MOVE", [], 6))).toEqual({
      kind: "fail_blocked",
      reason: "INVALID_MOVE",
      step: 6,
    });
  });

  it("reports exact_state progress on WRONG_LAMP_STATE", () => {
    const level = makeBaseLevel({
      winCondition: { mode: "exact_state" },
      goals: [
        { id: "g1", x: 1, y: 0, floor: 0, targetLit: true },
        { id: "g2", x: 2, y: 0, floor: 0, targetLit: false },
      ],
    });
    const hint = computeNearMissHint(level, makeFailResult("WRONG_LAMP_STATE", ["g1", "g2"], 4));
    expect(hint).toEqual({
      kind: "fail_wrong_state",
      lit: 1,
      required: 2,
      step: 4,
    });
  });

  it("reports exit not reached for reach_exit levels", () => {
    const level = makeBaseLevel({
      goals: [],
      winCondition: { mode: "reach_exit" },
    });
    expect(computeNearMissHint(level, makeFailResult("EXIT_NOT_REACHED", [], 5))).toEqual({
      kind: "fail_exit_not_reached",
      step: 5,
    });
  });

  it("reports near-miss when 1-2 blocks over a compact seal on win", () => {
    const level = makeBaseLevel();
    const win = makeWinResult(4);
    const evaluation = evaluateScore(level, { blocks: 5, steps: 4, timeSec: 12 });
    const hint = computeNearMissHint(level, win, {
      evaluation,
      blocksUsed: 5,
      effectiveSteps: 4,
    });
    expect(hint).toEqual({
      kind: "win_near_seal_commands",
      sealKind: "compact",
      delta: 1,
    });
  });

  it("returns null on win when seal is already earned and no optional beacons remain", () => {
    const level = makeBaseLevel();
    const win = makeWinResult(4);
    const evaluation = evaluateScore(level, { blocks: 4, steps: 4, timeSec: 12 });
    const hint = computeNearMissHint(level, win, {
      evaluation,
      blocksUsed: 4,
      effectiveSteps: 4,
    });
    expect(hint).toBeNull();
  });

  it("reports failed oracle case progress when oracle override fails", () => {
    const level = makeBaseLevel();
    const failedOracleCase = makeFailResult("INCOMPLETE_GOALS", ["g1"], 9);
    const hint = computeNearMissHint(level, failedOracleCase, {
      overrideFailReason: "INCOMPLETE_GOALS",
    });
    expect(hint).toEqual({
      kind: "fail_beacons_lit",
      lit: 1,
      required: 2,
      step: 9,
    });
  });
});
