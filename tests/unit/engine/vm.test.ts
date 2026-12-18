import type { Level, ProgramBlock, Tile } from "../../../shared/schemas/level.zod";
import { describe, expect, it } from "vitest";
import levelsJson from "../../../app/data/levels.json";
import {
  collectUsedBlockTypes,
  countBlocks,
  countProgramBlocks,
  findBlockById,
  normalizeSensorRune,
  removeBlockById,
} from "../../../shared/engine/ast";
import {
  getTileAt,
  initInteractiveState,
  isTileWalkable,
  onEnterTile,
  onLeaveTile,
} from "../../../shared/engine/tiles";
import {
  applyCommand,
  initSimulationState,
  MAX_DEPTH,
  MAX_OPS,
  MAX_STEPS,
  runProgram,
} from "../../../shared/engine/vm";
import { LevelsSchema, ProgramBlockSchema } from "../../../shared/schemas/level.zod";
import { LegacyWorldIdSchema } from "../../../shared/schemas/world.zod";

function makeTile(partial: Partial<Tile> & Pick<Tile, "x" | "y" | "type" | "height">): Tile {
  return {
    floor: partial.height >= 2 ? 1 : 0,
    strictGate: false,
    probeMode: false,
    ...partial,
  };
}

function createGridLevel(overrides: Partial<Level> = {}, gridSize = 4): Level {
  const layout: Tile[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      layout.push(makeTile({ x, y, type: "ground", height: 0 }));
    }
  }

  return {
    schemaVersion: 2,
    id: 1,
    code: "T.1",
    title: "Test Level",
    description: "Unit test level",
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
    availableBlocks: ["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT", "PROC_1", "LOOP", "IF_RUNE"],
    maxCommands: 20,
    sealRules: [],
    sampleSolutions: [],
    ...overrides,
  };
}

function setTile(level: Level, updated: Tile): void {
  const idx = level.layout.findIndex(
    (t) => t.x === updated.x && t.y === updated.y && t.floor === updated.floor,
  );
  if (idx !== -1) {
    level.layout[idx] = updated;
  } else {
    level.layout.push(updated);
  }
}

function cmd(id: string, command: "MOVE" | "TURN_L" | "TURN_R" | "JUMP" | "LIGHT"): ProgramBlock {
  return { id, type: "COMMAND", command };
}

describe("shared schemas & compatibility", () => {
  it("maps legacy world IDs to canonical WorldIds", () => {
    expect(LegacyWorldIdSchema.parse("cyber-grid")).toBe("abyssal-sanctum");
    expect(LegacyWorldIdSchema.parse("plasma-foundry")).toBe("ember-forge");
    expect(LegacyWorldIdSchema.parse("quantum-core")).toBe("astral-observatory");
    expect(LegacyWorldIdSchema.parse("emerald-matrix")).toBe("sunken-jade");
    expect(LegacyWorldIdSchema.parse("abyssal-sanctum")).toBe("abyssal-sanctum");
  });

  it("validates app/data/levels.json against LevelsSchema", () => {
    const parsed = LevelsSchema.safeParse(levelsJson);
    expect(parsed.success).toBe(true);
  });

  it("rejects out-of-range LOOP literal count in ProgramBlockSchema", () => {
    const tooMany = ProgramBlockSchema.safeParse({
      id: "loop-too-big",
      type: "LOOP",
      count: { kind: "literal", value: 1000 },
      children: [],
    });
    expect(tooMany.success).toBe(false);
  });
});

describe("AST helpers", () => {
  it("counts, finds, collects, and immutably removes blocks", () => {
    const main: ProgramBlock[] = [
      cmd("1", "MOVE"),
      {
        id: "2",
        type: "LOOP",
        count: { kind: "literal", value: 2 },
        children: [cmd("3", "JUMP"), cmd("4", "LIGHT")],
      },
    ];
    const proc1: ProgramBlock[] = [cmd("5", "TURN_R")];

    expect(countBlocks(main)).toBe(4);
    expect(countProgramBlocks(main, proc1)).toBe(5);
    const found = findBlockById(main, "3");
    expect(found?.type === "COMMAND" ? found.command : null).toBe("JUMP");
    expect(findBlockById(main, "missing")).toBeUndefined();
    expect(collectUsedBlockTypes(main, proc1)).toEqual(["COMMAND", "LOOP"]);

    const afterRemove = removeBlockById(main, "3");
    expect(countBlocks(afterRemove)).toBe(3);
    expect(countBlocks(main)).toBe(4);
    expect(findBlockById(main, "3")).toBeDefined();
  });

  it("normalizes sensorRune and ignores linkRune", () => {
    expect(normalizeSensorRune({ sensorRune: "hexagon" })).toBe("hexagon");
    expect(normalizeSensorRune({ linkRune: "circle" })).toBeUndefined();
  });
});

describe("tile behaviors", () => {
  it("treats doors as closed by default and cracked tiles as intact by default", () => {
    const level = createGridLevel();
    const doorTile = makeTile({ x: 1, y: 0, type: "door", height: 0, id: "door_1" });
    const crackedTile = makeTile({ x: 2, y: 0, type: "cracked", height: 0, id: "crack_1" });
    setTile(level, doorTile);
    setTile(level, crackedTile);

    const state = initInteractiveState(level);
    const ctx = (interactiveState: Record<string, boolean>) => ({
      interactiveState,
      vars: { A: 0, B: 0, E: "" },
      shardsCollected: 0,
    });
    expect(state.door_1).toBe(false);
    expect(state.crack_1).toBe(true);
    expect(isTileWalkable(doorTile, ctx(state))).toBe(false);
    expect(isTileWalkable(crackedTile, ctx(state))).toBe(true);
  });

  it("toggles switches, single-hop teleports safely, and cracks tiles on leave", () => {
    const level = createGridLevel();
    const ctx = (interactiveState: Record<string, boolean>) => ({
      interactiveState,
      vars: { A: 0, B: 0, E: "" },
      shardsCollected: 0,
    });
    const sw = makeTile({ x: 1, y: 0, type: "switch", height: 0, targetId: "door_a" });
    const door = makeTile({ x: 2, y: 0, type: "door", height: 0, id: "door_a" });
    const tp1 = makeTile({ x: 0, y: 1, type: "teleport", height: 0, id: "tp1", targetId: "tp2" });
    const tp2 = makeTile({ x: 3, y: 1, type: "teleport", height: 0, id: "tp2", targetId: "tp1" });
    const tpBlocked = makeTile({
      x: 0,
      y: 2,
      type: "teleport",
      height: 0,
      id: "tpb",
      targetId: "door_a",
    });
    const cracked = makeTile({ x: 1, y: 2, type: "cracked", height: 0, id: "cr1" });

    setTile(level, sw);
    setTile(level, door);
    setTile(level, tp1);
    setTile(level, tp2);
    setTile(level, tpBlocked);
    setTile(level, cracked);

    const init = initInteractiveState(level);
    const enterSwitch = onEnterTile(level, sw, ctx(init));
    expect(enterSwitch.interactiveState.door_a).toBe(true);
    expect(isTileWalkable(getTileAt(level, 2, 0, 0), ctx(enterSwitch.interactiveState))).toBe(true);

    const enterTp1 = onEnterTile(level, tp1, ctx(init));
    expect(enterTp1.teleportedTo).toEqual({ x: 3, y: 1, floor: 0 });

    const enterTpBlocked = onEnterTile(level, tpBlocked, ctx(init));
    expect(enterTpBlocked.teleportedTo).toBeUndefined();

    const leaveCracked = onLeaveTile(cracked, init);
    expect(leaveCracked.interactiveState.cr1).toBe(false);
    expect(isTileWalkable(cracked, ctx(leaveCracked.interactiveState))).toBe(false);
  });
});

describe("VM execution engine", () => {
  it("executes MOVE, TURN_L, TURN_R, JUMP, and LIGHT to win", () => {
    const level = createGridLevel({
      start: { x: 0, y: 0, floor: 0, dir: "E" },
      goals: [
        { id: "g1", x: 2, y: 1, floor: 0, initialLit: false, targetLit: true, optional: false },
      ],
    });
    setTile(level, makeTile({ x: 2, y: 0, type: "ground", height: 1 }));
    setTile(level, makeTile({ x: 2, y: 1, type: "ground", height: 1 }));

    const program: ProgramBlock[] = [
      cmd("1", "MOVE"),
      cmd("2", "JUMP"),
      cmd("3", "TURN_R"),
      cmd("4", "MOVE"),
      cmd("5", "LIGHT"),
    ];

    const result = runProgram(level, program);
    expect(result.status).toBe("WIN");
    expect(result.steps).toBe(5);
    expect(result.finalState.robot).toEqual({ x: 2, y: 1, floor: 0, dir: "S" });
    expect(result.finalState.litLampIds).toEqual(["g1"]);
    expect(result.traceFrames).toHaveLength(5);
  });

  it("fails with INVALID_MOVE on void, out-of-bounds, or height mismatch", () => {
    const level = createGridLevel({ start: { x: 0, y: 0, floor: 0, dir: "N" } });
    const r1 = runProgram(level, [cmd("1", "MOVE")]);
    expect(r1.status === "FAIL" ? r1.failReason : null).toBe("INVALID_MOVE");

    const levelVoid = createGridLevel({ start: { x: 0, y: 0, floor: 0, dir: "E" } });
    setTile(levelVoid, makeTile({ x: 1, y: 0, type: "void", height: 0 }));
    const r2 = runProgram(levelVoid, [cmd("1", "MOVE")]);
    expect(r2.status === "FAIL" ? r2.failReason : null).toBe("INVALID_MOVE");

    const levelHeight = createGridLevel({ start: { x: 0, y: 0, floor: 0, dir: "E" } });
    setTile(levelHeight, makeTile({ x: 1, y: 0, type: "ground", height: 1 }));
    const r3 = runProgram(levelHeight, [cmd("1", "MOVE")]);
    expect(r3.status === "FAIL" ? r3.failReason : null).toBe("INVALID_MOVE");
  });

  it("fails with INVALID_JUMP when height delta exceeds 1", () => {
    const level = createGridLevel({ start: { x: 0, y: 0, floor: 0, dir: "E" } });
    level.layout = level.layout.filter((t) => !(t.x === 1 && t.y === 0 && t.floor === 0));
    setTile(level, makeTile({ x: 1, y: 0, floor: 1, type: "ground", height: 2 }));
    const r = runProgram(level, [cmd("1", "JUMP")]);
    expect(r.status === "FAIL" ? r.failReason : null).toBe("INVALID_JUMP");
  });

  it("fails with EMPTY_PROGRAM and INCOMPLETE_GOALS appropriately", () => {
    const level = createGridLevel();
    const r1 = runProgram(level, []);
    expect(r1.status === "FAIL" ? r1.failReason : null).toBe("EMPTY_PROGRAM");
    const r2 = runProgram(level, [cmd("1", "MOVE")]);
    expect(r2.status === "FAIL" ? r2.failReason : null).toBe("INCOMPLETE_GOALS");
  });

  it("handles LOOP and IF_ELSE while ignoring linkRune", () => {
    const level = createGridLevel({
      start: { x: 0, y: 0, floor: 0, dir: "E" },
      goals: [
        { id: "g1", x: 2, y: 0, floor: 0, initialLit: false, targetLit: true, optional: false },
      ],
    });
    setTile(level, makeTile({ x: 0, y: 0, type: "ground", height: 0, linkRune: "circle" }));
    setTile(level, makeTile({ x: 1, y: 0, type: "ground", height: 0, sensorRune: "triangle" }));

    const program: ProgramBlock[] = [
      {
        id: "if-link-spoof",
        type: "IF_ELSE",
        condition: { kind: "on_rune", rune: "circle" },
        children: [cmd("bad", "TURN_L")],
      },
      {
        id: "loop1",
        type: "LOOP",
        count: { kind: "literal", value: 2 },
        children: [cmd("m", "MOVE")],
      },
      cmd("l", "LIGHT"),
    ];

    const result = runProgram(level, program);
    expect(result.status).toBe("WIN");
    expect(result.finalState.robot.dir).toBe("E");
  });

  it("executes door/switch, single-hop teleport, and cracked tiles end-to-end", () => {
    const level = createGridLevel(
      {
        start: { x: 0, y: 0, floor: 0, dir: "E" },
        goals: [
          { id: "g1", x: 4, y: 2, floor: 0, initialLit: false, targetLit: true, optional: false },
        ],
      },
      5,
    );
    setTile(level, makeTile({ x: 1, y: 0, type: "switch", height: 0, targetId: "d1" }));
    setTile(level, makeTile({ x: 2, y: 0, type: "door", height: 0, id: "d1" }));
    setTile(level, makeTile({ x: 3, y: 0, type: "cracked", height: 0, id: "c1" }));
    setTile(
      level,
      makeTile({ x: 4, y: 0, type: "teleport", height: 0, id: "tpA", targetId: "tpB" }),
    );
    setTile(
      level,
      makeTile({ x: 4, y: 2, type: "teleport", height: 0, id: "tpB", targetId: "tpA" }),
    );

    const program: ProgramBlock[] = [
      {
        id: "loop",
        type: "LOOP",
        count: { kind: "literal", value: 4 },
        children: [cmd("m", "MOVE")],
      },
      cmd("lit", "LIGHT"),
    ];

    const result = runProgram(level, program);
    expect(result.status).toBe("WIN");
    expect(result.finalState.interactiveState.d1).toBe(true);
    expect(result.finalState.interactiveState.c1).toBe(false);
    expect(result.finalState.robot).toEqual({ x: 4, y: 2, floor: 0, dir: "E" });

    const state = initSimulationState(level);
    const afterWalk = applyCommand(level, state, "MOVE");
    expect(afterWalk.ok).toBe(true);
  });

  it("tracks P1 recursion depth and enforces MAX_DEPTH and MAX_STEPS", () => {
    const level = createGridLevel({ start: { x: 0, y: 0, floor: 0, dir: "E" } });

    const recMain: ProgramBlock[] = [{ id: "call", type: "PROC_CALL", proc: "P1" }];
    const recProc: ProgramBlock[] = [{ id: "self", type: "PROC_CALL", proc: "P1" }];
    const recResult = runProgram(level, recMain, recProc);
    expect(recResult.status).toBe("FAIL");
    expect(recResult.status === "FAIL" ? recResult.failReason : null).toBe("RECURSION_LIMIT");
    expect(recResult.traceFrames.length).toBeGreaterThanOrEqual(MAX_DEPTH);

    const stepLoop: ProgramBlock[] = [
      {
        id: "big-loop",
        type: "LOOP",
        count: { kind: "literal", value: 300 },
        children: [cmd("spin", "TURN_L")],
      },
    ];
    const stepResult = runProgram(level, stepLoop);
    expect(stepResult.status).toBe("FAIL");
    expect(stepResult.status === "FAIL" ? stepResult.failReason : null).toBe("STEP_LIMIT");
    expect(stepResult.steps).toBeLessThanOrEqual(MAX_STEPS);
  });

  it("aborts empty or high-iteration LOOPs at MAX_OPS with STEP_LIMIT without hanging", () => {
    const level = createGridLevel();
    const emptyBigLoop: ProgramBlock[] = [
      {
        id: "empty-loop",
        type: "LOOP",
        count: { kind: "literal", value: MAX_OPS + 500 },
        children: [],
      },
    ];

    const result = runProgram(level, emptyBigLoop);
    expect(result.status).toBe("FAIL");
    expect(result.status === "FAIL" ? result.failReason : null).toBe("STEP_LIMIT");
    expect(result.steps).toBe(0);
  });

  it("produces deterministic immutable TraceFrame snapshots", () => {
    const level = createGridLevel();
    const program = [cmd("1", "MOVE"), cmd("2", "MOVE"), cmd("3", "LIGHT")];

    const runA = runProgram(level, program);
    const runB = runProgram(level, program);
    expect(runA).toEqual(runB);

    if (runA.traceFrames[0]) {
      runA.traceFrames[0].robot.x = 99;
    }
    expect(runA.traceFrames[1]?.robot.x).toBe(2);
    expect(runA.finalState.robot.x).toBe(2);
  });
});
