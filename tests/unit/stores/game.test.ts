import type { ProgramBlock } from "~/types/game";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "~/stores/game";

describe("Game Store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  describe("State Management", () => {
    it("should initialize with default state", () => {
      const store = useGameStore();
      expect(store.currentLevelId).toBe(1);
      expect(store.program).toEqual([]);
      expect(store.status).toBe("IDLE");
      expect(store.litLampIds).toEqual([]);
    });

    it("should have correct initial robot position", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel;
      if (level) {
        expect(store.robot).toEqual(level.start);
      }
    });
  });

  describe("Program Management", () => {
    it("should add a command", () => {
      const store = useGameStore();
      store.loadLevel(1);
      store.addCommand("MOVE");

      expect(store.program.length).toBe(1);
      expect(store.program[0]?.type).toBe("COMMAND");
      expect(store.program[0]?.type === "COMMAND" ? store.program[0].command : null).toBe("MOVE");
    });

    it("should not add command if limit reached", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel;

      if (level) {
        for (let i = 0; i < level.maxCommands; i++) {
          store.addCommand("MOVE");
        }
        const initialLength = store.program.length;
        store.addCommand("MOVE");
        expect(store.program.length).toBe(initialLength);
      }
    });

    it("should remove a command by id", () => {
      const store = useGameStore();
      store.loadLevel(2);
      store.addCommand("MOVE");
      store.addCommand("TURN_L");
      store.addCommand("LIGHT");

      const idToRemove = store.program[1]!.id;
      expect(store.program.length).toBe(3);
      store.removeCommand(idToRemove);
      expect(store.program.length).toBe(2);
      expect(store.program[1]?.type === "COMMAND" ? store.program[1].command : null).toBe("LIGHT");
    });

    it("should set program", () => {
      const store = useGameStore();
      const newProgram: ProgramBlock[] = [
        { id: "1", type: "COMMAND", command: "MOVE" },
        { id: "2", type: "COMMAND", command: "LIGHT" },
      ];
      store.setProgram(newProgram);
      expect(store.program).toEqual(newProgram);
    });

    it("should clear program", () => {
      const store = useGameStore();
      store.loadLevel(1);
      store.addCommand("MOVE");
      store.addCommand("LIGHT");

      expect(store.program.length).toBeGreaterThan(0);
      store.clearProgram();
      expect(store.program).toEqual([]);
    });
  });

  describe("Robot Movement", () => {
    it("should move robot to new position", () => {
      const store = useGameStore();
      store.loadLevel(1);
      store.moveRobot(2, 3);

      expect(store.robot.x).toBe(2);
      expect(store.robot.y).toBe(3);
    });

    it("should turn robot to different direction", () => {
      const store = useGameStore();
      store.loadLevel(1);

      store.turnRobot("E");
      expect(store.robot.dir).toBe("E");
      store.turnRobot("S");
      expect(store.robot.dir).toBe("S");
      store.turnRobot("W");
      expect(store.robot.dir).toBe("W");
      store.turnRobot("N");
      expect(store.robot.dir).toBe("N");
    });
  });

  describe("Goal Lamp State", () => {
    it("initializes litLampIds from level goals with initialLit: true", () => {
      const store = useGameStore();
      store.loadLevel(15);
      expect(store.litLampIds).toEqual(["g1", "g3"]);
    });
  });

  describe("Level Management", () => {
    it("should load a level", () => {
      const store = useGameStore();
      store.loadLevel(1);

      expect(store.currentLevelId).toBe(1);
      expect(store.currentLevel).toBeDefined();
      expect(store.program).toEqual([]);
      expect(store.status).toBe("IDLE");
    });

    it("should progress to next level", () => {
      const store = useGameStore();
      const initialLevel = store.currentLevelId;

      if (store.hasNextLevel) {
        store.nextLevel();
        expect(store.currentLevelId).toBe(initialLevel + 1);
      }
    });

    it("should reset position without changing status", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel;

      if (level) {
        store.moveRobot(1, 1);
        store.setStatus("RUNNING");
        store.resetPosition();

        expect(store.robot).toEqual(level.start);
        expect(store.status).toBe("RUNNING");
      }
    });

    it("should reset completely", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel;

      store.moveRobot(1, 1);
      store.addCommand("MOVE");
      store.setStatus("RUNNING");
      store.litLampIds = ["g1"];

      store.reset();

      expect(store.robot).toEqual(level!.start);
      expect(store.program.length).toBe(1);
      expect(store.status).toBe("IDLE");
      expect(store.litLampIds).toEqual([]);
    });
  });

  describe("Game Status & Getters", () => {
    it("should change game status and track command index", () => {
      const store = useGameStore();

      expect(store.status).toBe("IDLE");
      store.setStatus("RUNNING");
      expect(store.status).toBe("RUNNING");
      store.setStatus("WIN");
      expect(store.status).toBe("WIN");
      store.setStatus("FAIL");
      expect(store.status).toBe("FAIL");

      expect(store.currentCommandIndex).toBe(-1);
      store.setCurrentCommandIndex(2);
      expect(store.currentCommandIndex).toBe(2);
    });

    it("should calculate isWin, canExecute, and levelLoadedAt", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-11-27T10:00:00Z"));
      const store = useGameStore();
      store.loadLevel(1);
      const firstLoadedAt = store.levelLoadedAt;

      expect(store.canExecute).toBe(false);
      store.addCommand("MOVE");
      expect(store.canExecute).toBe(true);
      store.setStatus("RUNNING");
      expect(store.canExecute).toBe(false);
      store.setStatus("WIN");
      expect(store.canExecute).toBe(true);

      const level = store.currentLevel!;
      store.litLampIds = level.goals.map((g) => g.id);
      expect(store.litLampIds).toEqual(["g1"]);

      vi.advanceTimersByTime(5000);
      store.loadLevel(2);
      expect(store.levelLoadedAt).toBeGreaterThan(firstLoadedAt);
      vi.useRealTimers();
    });
  });

  describe("Runes, Procedures, and Custom Level Guards", () => {
    it("supports IF_RUNE blocks on World 3 levels", () => {
      const store = useGameStore();
      store.loadLevel(13);

      store.addCommand("IF_RUNE");
      const block = store.program[0];
      expect(block?.type).toBe("IF_ELSE");
      expect(
        block?.type === "IF_ELSE" && block.condition.kind === "on_rune"
          ? block.condition.rune
          : null,
      ).toBe("circle");
    });

    it("keeps hasNextLevel false on last campaign level even when a custom level 99 is loaded", () => {
      const store = useGameStore();
      const baseLevel = store.levels[0]!;
      store.loadCustomLevel({ ...baseLevel, id: 99, title: "Custom Test" });
      expect(store.hasNextLevel).toBe(false);

      const lastCampaign = store.campaignLevels[store.campaignLevels.length - 1]!;
      store.loadLevel(lastCampaign.id);
      expect(store.hasNextLevel).toBe(false);
    });

    it("manages proc1, activeBlockId, and trace frames", () => {
      const store = useGameStore();
      store.loadLevel(1);

      store.setProc1([{ id: "p1_1", type: "COMMAND", command: "MOVE" }]);
      expect(store.proc1.length).toBe(1);
      expect(store.programLength).toBe(1);

      store.setActiveBlockId("p1_1");
      expect(store.activeBlockId).toBe("p1_1");

      store.setTrace([], 0);
      expect(store.traceCursor).toBe(0);
    });
  });

  describe("undo / redo, insertBlock, and updateBlock", () => {
    it("tracks undo and redo across program mutations and resets on loadLevel", () => {
      const store = useGameStore();
      store.loadLevel(2);

      expect(store.canUndo).toBe(false);
      expect(store.canRedo).toBe(false);
      expect(store.undo()).toBe(false);

      store.addCommand("MOVE");
      store.addCommand("LIGHT");
      expect(store.program.length).toBe(2);

      expect(store.undo()).toBe(true);
      expect(store.program.length).toBe(1);
      expect(store.undo()).toBe(true);
      expect(store.program).toEqual([]);

      expect(store.redo()).toBe(true);
      expect(store.redo()).toBe(true);
      expect(store.program.length).toBe(2);

      store.undo();
      store.addCommand("TURN_R");
      expect(store.canRedo).toBe(false);

      store.loadLevel(1);
      expect(store.canUndo).toBe(false);
      expect(store.canRedo).toBe(false);
    });

    it("inserts blocks into nested LOOP containers and proc1 while respecting maxCommands", () => {
      const store = useGameStore();
      store.loadLevel(10);

      expect(store.insertBlock("LOOP", { root: "main" })).toBe(true);
      const loopId = store.program[0]!.id;
      expect(store.insertBlock("MOVE", { root: "main", containerId: loopId })).toBe(true);
      const loopBlock = store.program[0];
      expect(loopBlock?.type === "LOOP" ? loopBlock.children.length : 0).toBe(1);

      expect(store.insertBlock("LOOP", { root: "proc1" })).toBe(true);
      const procLoopId = store.proc1[0]!.id;
      expect(store.insertBlock("LIGHT", { root: "proc1", containerId: procLoopId })).toBe(true);
      const procLoop = store.proc1[0];
      expect(procLoop?.type === "LOOP" ? procLoop.children.length : 0).toBe(1);

      expect(store.insertBlock("TURN_L", { root: "proc1", containerId: "non_existent" })).toBe(
        true,
      );
      expect(store.proc1.length).toBe(2);

      const level = store.currentLevel!;
      while (store.programLength < level.maxCommands) {
        expect(store.insertBlock("MOVE", { root: "main" })).toBe(true);
      }
      expect(store.insertBlock("MOVE", { root: "main" })).toBe(false);
    });

    it("updates blocks via updateBlock in program and proc1 and records history", () => {
      const store = useGameStore();
      store.loadLevel(13);

      store.insertBlock("LOOP", { root: "main" });
      const mainLoop = store.program[0]!;
      store.insertBlock("IF_RUNE", { root: "proc1" });
      const procIf = store.proc1[0]!;

      if (mainLoop.type === "LOOP") {
        store.updateBlock(mainLoop.id, { ...mainLoop, count: { kind: "literal", value: 6 } });
      }
      expect(
        store.program[0]?.type === "LOOP" && store.program[0].count.kind === "literal"
          ? store.program[0].count.value
          : null,
      ).toBe(6);

      if (procIf.type === "IF_ELSE") {
        store.updateBlock(procIf.id, {
          ...procIf,
          condition: { kind: "on_rune", rune: "hexagon" },
        });
      }
      expect(
        store.proc1[0]?.type === "IF_ELSE" && store.proc1[0].condition.kind === "on_rune"
          ? store.proc1[0].condition.rune
          : null,
      ).toBe("hexagon");

      expect(store.undo()).toBe(true);
      expect(
        store.proc1[0]?.type === "IF_ELSE" && store.proc1[0].condition.kind === "on_rune"
          ? store.proc1[0].condition.rune
          : null,
      ).toBe("circle");
      expect(store.undo()).toBe(true);
      expect(
        store.program[0]?.type === "LOOP" && store.program[0].count.kind === "literal"
          ? store.program[0].count.value
          : null,
      ).toBe(2);
    });
  });

  describe("Trace Playback, clearTraceState, consecutiveFails, and lastRunResult", () => {
    it("applies trace frames forward/backward and restores initial state when index < 0", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel!;
      store.addCommand("MOVE");
      const moveId = store.program[0]!.id;

      store.setTrace([
        {
          step: 0,
          blockId: moveId,
          command: "MOVE",
          robot: { x: level.start.x + 1, y: level.start.y, floor: 0, dir: level.start.dir },
          litLampIds: [],
          interactiveState: {},
          dynamicSensorWords: {},
          vars: { A: 0, B: 0, E: "" },
          shardsCollected: 0,
          events: [],
        },
        {
          step: 1,
          blockId: "other-block",
          command: "LIGHT",
          robot: { x: level.start.x + 1, y: level.start.y, floor: 0, dir: level.start.dir },
          litLampIds: ["g1"],
          interactiveState: { door1: true },
          dynamicSensorWords: {},
          vars: { A: 0, B: 0, E: "" },
          shardsCollected: 0,
          events: [],
        },
      ]);

      store.applyTraceFrame(0);
      expect(store.traceCursor).toBe(0);
      expect(store.robot.x).toBe(level.start.x + 1);
      expect(store.activeBlockId).toBe(moveId);
      expect(store.activeAction).toBe("MOVE");
      expect(store.currentCommandIndex).toBe(0);

      store.applyTraceFrame(99);
      expect(store.traceCursor).toBe(1);
      expect(store.litLampIds).toEqual(["g1"]);
      expect(store.interactiveState).toEqual({ door1: true });
      expect(store.currentCommandIndex).toBe(-1);

      store.applyTraceFrame(-1);
      expect(store.traceCursor).toBe(-1);
      expect(store.robot).toEqual(level.start);
      expect(store.litLampIds).toEqual([]);
      expect(store.activeBlockId).toBeNull();
      expect(store.activeAction).toBeNull();
    });

    it("clears trace state and resets WIN/FAIL board when program or proc1 is edited", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel!;
      store.addCommand("MOVE");
      store.setTrace(
        [
          {
            step: 0,
            blockId: store.program[0]!.id,
            command: "MOVE",
            robot: { x: 2, y: 0, floor: 0, dir: "S" },
            litLampIds: ["g1"],
            interactiveState: {},
            dynamicSensorWords: {},
            vars: { A: 0, B: 0, E: "" },
            shardsCollected: 0,
            events: [],
          },
        ],
        0,
      );
      store.setPaused(true);
      store.setStatus("FAIL");
      store.setLastRunResult({ status: "FAIL", failReason: "INCOMPLETE_GOALS", steps: 1 });
      store.robot = { x: 2, y: 0, floor: 0, dir: "S" };
      store.litLampIds = ["g1"];

      store.addCommand("LIGHT");

      expect(store.traceFrames).toEqual([]);
      expect(store.traceCursor).toBe(-1);
      expect(store.isPaused).toBe(false);
      expect(store.lastRunResult).toBeNull();
      expect(store.status).toBe("IDLE");
      expect(store.robot).toEqual(level.start);
      expect(store.litLampIds).toEqual([]);
    });

    it("tracks consecutiveFails across reset() and resets it on loadLevel() or resetConsecutiveFails()", () => {
      const store = useGameStore();
      store.loadLevel(1);

      store.incrementConsecutiveFails();
      store.incrementConsecutiveFails();
      expect(store.consecutiveFails).toBe(2);

      store.reset();
      expect(store.consecutiveFails).toBe(2);

      store.resetConsecutiveFails();
      expect(store.consecutiveFails).toBe(0);

      store.incrementConsecutiveFails();
      store.loadLevel(2);
      expect(store.consecutiveFails).toBe(0);
    });
  });
});
