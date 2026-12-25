import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useExecution } from "~/composables/game/useExecution";
import { useGameStore } from "~/stores/game";
import { useProgressStore } from "~/stores/progress";

describe("useExecution", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const store = useGameStore();
    const base = store.levels[0]!;
    store.loadCustomLevel({
      ...base,
      id: 95,
      topology: { archetype: "lanes", lanes: 1, floors: 1, gridWidth: 3, gridHeight: 1 },
      start: { x: 0, y: 0, floor: 0, dir: "E" },
      goals: [
        { id: "g1", x: 2, y: 0, floor: 0, initialLit: false, targetLit: true, optional: false },
      ],
      maxCommands: 10,
      layout: [
        { x: 0, y: 0, floor: 0, type: "ground", height: 0, strictGate: false, probeMode: false },
        { x: 1, y: 0, floor: 0, type: "ground", height: 0, strictGate: false, probeMode: false },
        { x: 2, y: 0, floor: 0, type: "ground", height: 0, strictGate: false, probeMode: false },
      ],
    });
    store.setSpeed(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sets lastRunResult and resets consecutiveFails on WIN", async () => {
    const store = useGameStore();
    const execution = useExecution();

    store.incrementConsecutiveFails();
    expect(store.consecutiveFails).toBe(1);

    store.addCommand("MOVE");
    store.addCommand("MOVE");
    store.addCommand("LIGHT");

    await execution.execute();

    expect(store.status).toBe("WIN");
    expect(store.consecutiveFails).toBe(0);
    expect(store.lastRunResult).not.toBeNull();
    expect(store.lastRunResult?.status).toBe("WIN");
    expect(store.lastRunResult?.steps).toBe(3);
    expect(store.lastRunResult?.score).toBeDefined();
    expect(store.lastRunResult?.elapsedSec).toBeGreaterThanOrEqual(1);
  });

  it("sets lastRunResult with failReason and increments consecutiveFails on FAIL", async () => {
    const store = useGameStore();
    const execution = useExecution();

    store.addCommand("MOVE");

    await execution.execute();

    expect(store.status).toBe("FAIL");
    expect(store.consecutiveFails).toBe(1);
    expect(store.lastRunResult).toEqual({
      status: "FAIL",
      failReason: "INCOMPLETE_GOALS",
      steps: 1,
      nearMissHint: {
        kind: "fail_beacons_lit",
        lit: 0,
        required: 1,
        step: 1,
      },
    });
  });

  it("supports stepForward, stepBackward, and seekTrace, finalizing at the last frame", () => {
    const store = useGameStore();
    const execution = useExecution();

    store.addCommand("MOVE");
    store.addCommand("MOVE");
    store.addCommand("LIGHT");

    // Step 1: MOVE -> (1, 0)
    execution.stepForward();
    expect(store.isPaused).toBe(true);
    expect(store.status).toBe("IDLE");
    expect(store.traceCursor).toBe(0);
    expect(store.robot.x).toBe(1);

    // Step 2: MOVE -> (2, 0)
    execution.stepForward();
    expect(store.traceCursor).toBe(1);
    expect(store.robot.x).toBe(2);

    // Step backward -> (1, 0)
    execution.stepBackward();
    expect(store.traceCursor).toBe(0);
    expect(store.robot.x).toBe(1);

    // Step backward past 0 -> initial state (-1)
    execution.stepBackward();
    expect(store.traceCursor).toBe(-1);
    expect(store.robot.x).toBe(0);

    // Seek directly to frame 1
    execution.seekTrace(1);
    expect(store.traceCursor).toBe(1);
    expect(store.robot.x).toBe(2);

    // Step forward to final frame (index 2) -> finalizes as WIN
    execution.stepForward();
    expect(store.traceCursor).toBe(2);
    expect(store.status).toBe("WIN");
    expect(store.lastRunResult?.status).toBe("WIN");
    expect(store.isPaused).toBe(false);

    // Stepping backward from WIN pauses while preserving lastRunResult for trace inspection
    execution.stepBackward();
    expect(store.isPaused).toBe(true);
    expect(store.traceCursor).toBe(1);
    expect(store.lastRunResult?.status).toBe("WIN");

    // Stepping forward back to final frame keeps WIN and does not re-emit completion
    execution.stepForward();
    expect(store.traceCursor).toBe(2);
    expect(store.status).toBe("WIN");
    expect(store.isPaused).toBe(false);
  });

  it("shares execution runtime across multiple useExecution callers and does not double-count fails", async () => {
    vi.useFakeTimers();
    const store = useGameStore();
    const execA = useExecution();
    const execB = useExecution();

    store.setSpeed(100);
    store.addCommand("MOVE");

    const runPromise = execA.execute();
    expect(execA.isExecuting.value).toBe(true);
    expect(execB.isExecuting.value).toBe(true);

    execB.pause();
    expect(execA.isExecuting.value).toBe(false);
    expect(execB.isExecuting.value).toBe(false);

    await vi.advanceTimersByTimeAsync(200);
    await runPromise;

    // Step to final frame (FAIL) then step back and forward again
    store.setSpeed(0);
    await execA.execute();
    expect(store.status).toBe("FAIL");
    expect(store.consecutiveFails).toBe(1);

    execB.stepBackward();
    expect(store.traceCursor).toBe(-1);
    expect(store.lastRunResult?.failReason).toBe("INCOMPLETE_GOALS");

    execB.stepForward();
    expect(store.status).toBe("FAIL");
    expect(store.consecutiveFails).toBe(1);
  });

  it("pauses mid-execution and resumes from the paused cursor", async () => {
    vi.useFakeTimers();
    const store = useGameStore();
    const execution = useExecution();

    store.setSpeed(100);
    store.addCommand("MOVE");
    store.addCommand("MOVE");
    store.addCommand("LIGHT");

    const runPromise = execution.execute();

    // Frame 0 is applied immediately before waiting 100ms
    expect(execution.isExecuting.value).toBe(true);
    expect(store.traceCursor).toBe(0);
    expect(store.robot.x).toBe(1);

    // Pause during the first wait
    execution.pause();
    expect(execution.isExecuting.value).toBe(false);
    expect(store.isPaused).toBe(true);
    expect(store.status).toBe("IDLE");
    expect(store.traceCursor).toBe(0);

    // Advance timers to ensure the cancelled run does not continue
    await vi.advanceTimersByTimeAsync(500);
    await runPromise;
    expect(store.traceCursor).toBe(0);
    expect(store.robot.x).toBe(1);

    // Resume execution from traceCursor + 1
    store.setSpeed(0);
    await execution.execute();
    expect(store.status).toBe("WIN");
    expect(store.robot.x).toBe(2);
    expect(store.lastRunResult?.status).toBe("WIN");
  });

  it("does not record campaign progress or concept mastery in custom mode", async () => {
    const store = useGameStore();
    const progressStore = useProgressStore();
    const execution = useExecution();
    const recordCompletionSpy = vi.spyOn(progressStore, "recordCompletion");
    const recordOutcomeSpy = vi.spyOn(progressStore, "recordConceptOutcome");

    store.addCommand("MOVE");
    await execution.execute();
    expect(store.status).toBe("FAIL");
    expect(recordOutcomeSpy).not.toHaveBeenCalled();

    store.addCommand("MOVE");
    store.addCommand("LIGHT");
    await execution.execute();
    expect(store.status).toBe("WIN");
    expect(recordCompletionSpy).not.toHaveBeenCalled();
  });
});
