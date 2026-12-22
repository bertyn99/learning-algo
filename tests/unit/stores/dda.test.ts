import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { useExecution } from "~/composables/game/useExecution";
import { useGameStore } from "~/stores/game";

describe("2-fail gentle DDA state", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("increments consecutiveFails on repeat failures and preserves 1-star win eligibility", async () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.setSpeed(0);

    // Level 1 expects robot to move forward and light the beacon; moving alone fails
    store.addCommand("MOVE");
    const execution = useExecution();

    await execution.execute();
    expect(store.status).toBe("FAIL");
    expect(store.consecutiveFails).toBe(1);
    expect(store.lastRunResult?.nearMissHint).toBeTruthy();

    await execution.execute();
    expect(store.status).toBe("FAIL");
    expect(store.consecutiveFails).toBe(2);

    // Clearing program and solving normally resets consecutiveFails and grants at least 1 star
    store.clearProgram();
    const level = store.currentLevel;
    expect(level).toBeDefined();
    if (!level) {
      return;
    }

    const goal = level.goals[0];
    expect(goal).toBeDefined();
    if (!goal) {
      return;
    }

    const dist = Math.abs(goal.x - level.start.x) + Math.abs(goal.y - level.start.y);
    for (let i = 0; i < dist; i++) {
      store.addCommand("MOVE");
    }
    store.addCommand("LIGHT");

    await execution.execute();
    expect(store.status).toBe("WIN");
    expect(store.consecutiveFails).toBe(0);
    expect(store.lastRunResult?.score?.stars).toBeGreaterThanOrEqual(1);
  });

  it("resets consecutiveFails when loading a new level", () => {
    const store = useGameStore();
    store.loadLevel(1);
    store.incrementConsecutiveFails();
    store.incrementConsecutiveFails();
    expect(store.consecutiveFails).toBe(2);

    store.loadLevel(2);
    expect(store.consecutiveFails).toBe(0);
  });
});
