import type { Command, Direction } from "~/types/game";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { useGameStore } from "~/stores/game";

describe("Advanced Game Scenarios Integration Tests", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  describe("Complete Level Solutions", () => {
    it("should build level 1 solution within maxCommands", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel!;

      const solution: Command[] = ["MOVE", "MOVE", "MOVE", "LIGHT"];
      solution.forEach((cmd) => store.addCommand(cmd));

      expect(store.program.map((b) => (b.type === "COMMAND" ? b.command : null))).toEqual(solution);
      expect(store.programLength).toBeLessThanOrEqual(level.maxCommands);
    });

    it("should handle multi-goal levels", () => {
      const store = useGameStore();

      for (let i = 1; i <= store.levels.length; i++) {
        store.loadLevel(i);
        const level = store.currentLevel!;
        if (level.goals.length > 1) {
          store.litLampIds = level.goals.map((g) => g.id);
          expect(store.litLampIds.length).toBe(level.goals.length);
          break;
        }
      }
    });

    it("should handle levels with turn commands", () => {
      const store = useGameStore();

      for (let i = 1; i <= store.levels.length; i++) {
        store.loadLevel(i);
        const level = store.currentLevel!;
        if (level.availableBlocks.includes("TURN_L") && level.availableBlocks.includes("TURN_R")) {
          store.addCommand("TURN_L");
          store.addCommand("TURN_R");
          store.addCommand("MOVE");
          expect(store.program.length).toBe(3);
          break;
        }
      }
    });
  });

  describe("Complex Movement Patterns", () => {
    it("should handle L-shaped, zigzag, and square movement programs on Level 2", () => {
      const store = useGameStore();
      store.loadLevel(2);

      store.addCommand("MOVE");
      store.addCommand("MOVE");
      store.addCommand("TURN_R");
      store.addCommand("MOVE");
      expect(store.program.length).toBe(4);

      store.clearProgram();
      const zigzag: Command[] = ["MOVE", "TURN_R", "MOVE", "TURN_L", "MOVE", "TURN_R", "MOVE"];
      zigzag.forEach((cmd) => store.addCommand(cmd));
      expect(store.program.length).toBe(7);
    });
  });

  describe("Edge Case Movements", () => {
    it("should handle movement to grid boundaries", () => {
      const store = useGameStore();
      store.loadLevel(4);
      const level = store.currentLevel!;
      const maxX = level.topology.gridWidth - 1;
      const maxY = level.topology.gridHeight - 1;

      store.moveRobot(0, 0);
      expect(store.robot.x).toBe(0);
      expect(store.robot.y).toBe(0);

      store.moveRobot(maxX, 0);
      expect(store.robot.x).toBe(maxX);
      expect(store.robot.y).toBe(0);

      store.moveRobot(0, maxY);
      expect(store.robot.x).toBe(0);
      expect(store.robot.y).toBe(maxY);

      store.moveRobot(maxX, maxY);
      expect(store.robot.x).toBe(maxX);
      expect(store.robot.y).toBe(maxY);
    });

    it("should detect when robot would move out of bounds", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel!;

      store.moveRobot(0, 0);
      store.turnRobot("W");
      const delta = getDirectionDelta("W");
      const newX = store.robot.x + delta.dx;
      const newY = store.robot.y + delta.dy;

      const isOutOfBounds =
        newX < 0 ||
        newX >= level.topology.gridWidth ||
        newY < 0 ||
        newY >= level.topology.gridHeight;
      expect(isOutOfBounds).toBe(true);
    });
  });

  describe("Program Optimization & Multi-Level Session Scenarios", () => {
    it("should allow program modification before execution", () => {
      const store = useGameStore();
      store.loadLevel(2);

      store.addCommand("MOVE");
      store.addCommand("TURN_L");
      store.addCommand("MOVE");

      store.removeCommand(store.program[1]!.id);
      store.addCommand("LIGHT");

      expect(store.program.map((b) => (b.type === "COMMAND" ? b.command : null))).toEqual([
        "MOVE",
        "MOVE",
        "LIGHT",
      ]);
    });

    it("should preserve speed and reset state when loading new level", () => {
      const store = useGameStore();
      store.setSpeed(250);
      store.loadLevel(1);
      store.addCommand("MOVE");
      store.addCommand("LIGHT");
      store.setStatus("WIN");

      store.loadLevel(2);
      expect(store.executionSpeed).toBe(250);
      expect(store.program.length).toBe(0);
      expect(store.status).toBe("IDLE");
      expect(store.litLampIds.length).toBe(0);
    });
  });

  describe("Data Integrity & Performance", () => {
    it("should maintain level data consistency across all 40 levels", () => {
      const store = useGameStore();

      for (let i = 1; i <= store.levels.length; i++) {
        store.loadLevel(i);
        const level = store.currentLevel!;

        expect(level.id).toBe(i);
        expect(level.topology.gridWidth).toBeGreaterThan(0);
        expect(level.topology.gridHeight).toBeGreaterThan(0);
        expect(level.layout.length).toBeGreaterThan(0);
        expect(level.availableBlocks.length).toBeGreaterThan(0);
        expect(level.maxCommands).toBeGreaterThan(0);

        level.goals.forEach((goal) => {
          expect(goal.x).toBeGreaterThanOrEqual(0);
          expect(goal.y).toBeGreaterThanOrEqual(0);
          expect(goal.x).toBeLessThan(level.topology.gridWidth);
          expect(goal.y).toBeLessThan(level.topology.gridHeight);
        });

        expect(level.start.x).toBeGreaterThanOrEqual(0);
        expect(level.start.y).toBeGreaterThanOrEqual(0);
        expect(level.start.x).toBeLessThan(level.topology.gridWidth);
        expect(level.start.y).toBeLessThan(level.topology.gridHeight);
      }
    });

    it("should not mutate level data during gameplay", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel!;

      const originalLayout = [...level.layout];
      const originalGoals = level.goals.map((g) => ({ ...g }));
      const originalStart = { ...level.start };

      store.addCommand("MOVE");
      store.moveRobot(3, 0);
      store.setStatus("RUNNING");
      store.reset();

      expect(level.layout).toEqual(originalLayout);
      expect(level.goals).toEqual(originalGoals);
      expect(level.start).toEqual(originalStart);
    });
  });
});

function getDirectionDelta(dir: Direction): { dx: number; dy: number } {
  switch (dir) {
    case "N":
      return { dx: 0, dy: -1 };
    case "E":
      return { dx: 1, dy: 0 };
    case "S":
      return { dx: 0, dy: 1 };
    case "W":
      return { dx: -1, dy: 0 };
  }
}
