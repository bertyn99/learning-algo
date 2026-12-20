import type { Command, ProgramBlock } from "~/types/game";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { useGameStore } from "~/stores/game";

describe("Edge Cases and Error Handling Tests", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  describe("Boundary Conditions", () => {
    it("should handle empty program and single command", () => {
      const store = useGameStore();
      store.loadLevel(1);
      expect(store.program.length).toBe(0);
      expect(store.canExecute).toBe(false);

      store.addCommand("MOVE");
      expect(store.program.length).toBe(1);
      expect(store.canExecute).toBe(true);
    });

    it("should handle maximum command limit exactly", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel!;

      for (let i = 0; i < level.maxCommands; i++) {
        store.addCommand("MOVE");
      }
      expect(store.program.length).toBe(level.maxCommands);

      store.addCommand("MOVE");
      expect(store.program.length).toBe(level.maxCommands);
    });

    it("should validate grid topology bounds across all 40 levels", () => {
      const store = useGameStore();

      for (let i = 1; i <= store.levels.length; i++) {
        store.loadLevel(i);
        const level = store.currentLevel!;
        expect(level.topology.gridWidth).toBeGreaterThan(0);
        expect(level.topology.gridWidth).toBeLessThanOrEqual(32);
        expect(level.topology.gridHeight).toBeGreaterThan(0);
        expect(level.topology.gridHeight).toBeLessThanOrEqual(32);
        expect(level.layout.length).toBeGreaterThan(0);
      }
    });
  });

  describe("Invalid State Transitions & Level Operations", () => {
    it("should allow reset from any state and clear litLampIds", () => {
      const store = useGameStore();
      store.loadLevel(1);
      const level = store.currentLevel!;

      const states: ("IDLE" | "RUNNING" | "WIN" | "FAIL")[] = ["IDLE", "RUNNING", "WIN", "FAIL"];
      states.forEach((state) => {
        store.setStatus(state);
        store.reset();
        expect(store.status).toBe("IDLE");
        expect(store.robot).toEqual(level.start);
        expect(store.litLampIds.length).toBe(0);
      });
    });

    it("should ignore invalid level IDs and stop at last level", () => {
      const store = useGameStore();
      const initialLevelId = store.currentLevelId;

      store.loadLevel(9999);
      expect(store.currentLevelId).toBe(initialLevelId);
      store.loadLevel(0);
      expect(store.currentLevelId).toBe(initialLevelId);
      store.loadLevel(-1);
      expect(store.currentLevelId).toBe(initialLevelId);

      const lastLevel = store.levels.length;
      store.loadLevel(lastLevel);
      expect(store.hasNextLevel).toBe(false);
      store.nextLevel();
      expect(store.currentLevelId).toBe(lastLevel);
    });
  });

  describe("Program Manipulation & Data Type Edge Cases", () => {
    it("should handle removing non-existent commands safely", () => {
      const store = useGameStore();
      store.loadLevel(1);
      store.removeCommand("non-existent");
      expect(store.program.length).toBe(0);

      store.addCommand("MOVE");
      store.addCommand("LIGHT");
      store.removeCommand("999");
      expect(store.program.length).toBe(2);
    });

    it("should handle all available command types on Level 2", () => {
      const store = useGameStore();
      store.loadLevel(2);

      const commands: Command[] = ["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT"];
      commands.forEach((cmd) => {
        store.clearProgram();
        store.addCommand(cmd);
        expect(store.program[0]?.type === "COMMAND" ? store.program[0].command : null).toBe(cmd);
      });
    });

    it("should validate all v2 tile types across the campaign", () => {
      const store = useGameStore();
      const validTypes = [
        "ground",
        "void",
        "switch",
        "door",
        "teleport",
        "cracked",
        "shard",
        "threshold_gate",
        "echo_monolith",
        "whisper_gate",
        "exit",
      ];

      for (let i = 1; i <= store.levels.length; i++) {
        store.loadLevel(i);
        const level = store.currentLevel!;
        level.layout.forEach((cell) => {
          expect(validTypes).toContain(cell.type);
        });
      }
    });

    it("should handle large programs and sequential level loading quickly", () => {
      const store = useGameStore();
      store.loadLevel(1);

      const commands: ProgramBlock[] = Array.from({ length: 1000 }, (_, idx) => ({
        id: `cmd_${idx}`,
        type: "COMMAND",
        command: "MOVE",
      }));
      store.setProgram(commands);
      expect(store.program.length).toBe(1000);

      const startTime = Date.now();
      for (let i = 1; i <= store.levels.length; i++) {
        store.loadLevel(i);
        expect(store.currentLevelId).toBe(i);
      }
      expect(Date.now() - startTime).toBeLessThan(1500);
    });
  });
});
