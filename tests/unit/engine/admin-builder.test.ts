import { describe, expect, it } from "vitest";
import rawLevelsData from "../../../app/data/levels.json";
import { parseAdminBuilderFlag } from "../../../server/utils/adminBuilder";
import {
  summarizeLevelComplexity,
  validateLevelRules,
} from "../../../shared/engine/levelValidator";
import { LevelsSchema } from "../../../shared/schemas/level.zod";
import { useLevelBuilder } from "../../../app/composables/game/useLevelBuilder";

const levels = LevelsSchema.parse(rawLevelsData);

describe("Admin Builder Env Gate", () => {
  it("enables only when flag is 1 or true (case-insensitive)", () => {
    expect(parseAdminBuilderFlag(true)).toBe(true);
    expect(parseAdminBuilderFlag("1")).toBe(true);
    expect(parseAdminBuilderFlag("true")).toBe(true);
    expect(parseAdminBuilderFlag(" TRUE ")).toBe(true);
    expect(parseAdminBuilderFlag(" 1 ")).toBe(true);

    expect(parseAdminBuilderFlag(false)).toBe(false);
    expect(parseAdminBuilderFlag("0")).toBe(false);
    expect(parseAdminBuilderFlag("false")).toBe(false);
    expect(parseAdminBuilderFlag("")).toBe(false);
    expect(parseAdminBuilderFlag(undefined)).toBe(false);
    expect(parseAdminBuilderFlag(null)).toBe(false);
    expect(parseAdminBuilderFlag("yes")).toBe(false);
  });
});

describe("Shared Level Validator & Complexity Summary", () => {
  it("validates Level 1 and Level 40 (M4) with solution complexity metrics", () => {
    const lvl1 = levels[0]!;
    const report1 = validateLevelRules(lvl1);
    expect(report1.valid).toBe(true);
    expect(report1.schemaValid).toBe(true);
    expect(report1.solutions.length).toBeGreaterThanOrEqual(1);
    expect(report1.solutions[0]?.won).toBe(true);

    const m4 = levels[39]!;
    const report40 = validateLevelRules(m4);
    expect(report40.valid).toBe(true);
    expect(report40.complexity.gridWidth).toBe(16);
    expect(report40.complexity.gridHeight).toBe(9);
    expect(report40.complexity.hasCutaway).toBe(true);
    expect(report40.complexity.oracleCases).toBeGreaterThan(0);
    expect(report40.antiHardcodePassed).toBe(true);
  });

  it("reports unreachable tiles and broken links after visual modification", () => {
    const base = structuredClone(levels[0]!);
    base.layout.push({
      x: 0,
      y: 0,
      floor: 1,
      type: "ground",
      height: 2,
      strictGate: false,
      probeMode: false,
    });
    const report = validateLevelRules(base);
    expect(report.valid).toBe(false);
    expect(report.issues.some((i) => i.code === "OCCLUDED_WALKABLE_FLOOR0")).toBe(true);

    const complexity = summarizeLevelComplexity(levels[39]!);
    expect(complexity.activeSurfaceRatio).toBeGreaterThan(0);
    expect(complexity.activeSurfaceRatio).toBeLessThanOrEqual(1);
  });
});

describe("useLevelBuilder admin helpers", () => {
  it("deep-clones loaded levels and clears stale optional fields when switching", () => {
    const builder = useLevelBuilder();
    const m4 = levels[39]!;
    const lvl1 = levels[0]!;

    builder.loadLevel(m4);
    expect(builder.level.code).toBe("M4");
    expect(builder.level.oracleCases?.length).toBeGreaterThan(0);

    // Mutate builder copy and verify source is untouched
    builder.level.maxCommands = 99;
    expect(m4.maxCommands).not.toBe(99);

    // Switch back to Level 1 and verify stale oracleCases are cleared
    builder.loadLevel(lvl1);
    expect(builder.level.code).toBe("1.1");
    expect(builder.level.oracleCases).toBeUndefined();

    const report = builder.validateRules();
    expect(report.valid).toBe(true);
  });
});
