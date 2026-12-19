import type { Level } from "#shared/schemas/level.zod";
import { describe, expect, it } from "vitest";
import { computeMusicIntensity } from "#shared/engine/musicIntensity";

function makeLevel(overrides: Partial<Level> = {}): Level {
  return {
    id: 1,
    worldId: "abyssal-sanctum",
    title: { fr: "Test", en: "Test" },
    description: { fr: "Test", en: "Test" },
    start: { x: 0, y: 0, dir: "E", floor: 0 },
    goals: [{ id: "g1", x: 1, y: 0, floor: 0 }],
    layout: [
      { x: 0, y: 0, floor: 0, type: "ground", height: 0 },
      { x: 1, y: 0, floor: 0, type: "ground", height: 0 },
    ],
    availableBlocks: ["MOVE", "LIGHT"],
    par: { commands: 2, steps: 2 },
    ...overrides,
  } as Level;
}

describe("computeMusicIntensity", () => {
  it("keeps intro level 1 calm when idle and increases suspense while running", () => {
    const level1 = makeLevel({ id: 1 });
    const idle = computeMusicIntensity({ level: level1, status: "IDLE", consecutiveFails: 0 });
    const running = computeMusicIntensity({
      level: level1,
      status: "RUNNING",
      consecutiveFails: 0,
    });

    expect(idle).toBeLessThan(0.2);
    expect(running).toBeGreaterThan(idle + 0.15);
  });

  it("raises baseline suspense for higher-difficulty worlds, multi-floor levels, and hazards", () => {
    const early = makeLevel({ id: 1, worldId: "abyssal-sanctum" });
    const lateBoss = makeLevel({
      id: 36,
      worldId: "masters-sanctum",
      topology: { archetype: "multi-floor", floors: 2, gridWidth: 6, gridHeight: 6 },
      goals: [
        { id: "g1", x: 1, y: 0, floor: 0 },
        { id: "g2", x: 2, y: 0, floor: 0 },
        { id: "g3", x: 3, y: 0, floor: 1 },
      ],
      layout: [
        { x: 0, y: 0, floor: 0, type: "ground", height: 0 },
        { x: 1, y: 0, floor: 0, type: "cracked", height: 0 },
      ],
    });

    const earlyVal = computeMusicIntensity({ level: early, status: "IDLE", consecutiveFails: 0 });
    const bossVal = computeMusicIntensity({ level: lateBoss, status: "IDLE", consecutiveFails: 0 });

    expect(bossVal).toBeGreaterThan(0.75);
    expect(bossVal).toBeGreaterThan(earlyVal + 0.5);
  });

  it("drops intensity cleanly to calm relief on WIN", () => {
    const hard = makeLevel({ id: 38, worldId: "masters-sanctum" });
    expect(computeMusicIntensity({ level: hard, status: "WIN", consecutiveFails: 2 })).toBe(0.1);
  });
});
