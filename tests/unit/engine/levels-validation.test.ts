import { describe, expect, it } from "vitest";
import { countProgramBlocks } from "#shared/engine/ast";
import { checkLevelReachability } from "#shared/engine/solver";
import { runProgram } from "#shared/engine/vm";
import { LevelsSchema } from "#shared/schemas/level.zod";
import levelsRaw from "~/data/levels.json";

describe("campaign levels validation", () => {
  it("parses all levels in app/data/levels.json with LevelsSchema", () => {
    const parsed = LevelsSchema.safeParse(levelsRaw);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.length).toBeGreaterThan(0);
    }
  });

  it("verifies every level has bilingual title/description, a winning sampleSolution within maxCommands, and is reachable", () => {
    const levels = LevelsSchema.parse(levelsRaw);

    for (const level of levels) {
      expect(typeof level.title).toBe("object");
      if (typeof level.title === "object") {
        expect(level.title.fr.length).toBeGreaterThan(0);
        expect(level.title.en.length).toBeGreaterThan(0);
      }

      expect(typeof level.description).toBe("object");
      if (typeof level.description === "object") {
        expect(level.description.fr.length).toBeGreaterThan(0);
        expect(level.description.en.length).toBeGreaterThan(0);
      }

      expect(level.sampleSolution, `Level ${level.id} should define sampleSolution`).toBeDefined();
      const solution = level.sampleSolution!;

      const totalBlocks = countProgramBlocks(solution.main, solution.proc1 ?? []);
      expect(totalBlocks).toBeLessThanOrEqual(level.maxCommands);

      const simResult = runProgram(level, solution.main, solution.proc1 ?? []);
      expect(
        simResult.status,
        `Level ${level.id} sampleSolution failed: ${simResult.failReason}`,
      ).toBe("WIN");

      const reachability = checkLevelReachability(level);
      expect(reachability.reachable, `Level ${level.id} should be reachable`).toBe(true);
    }
  });
});
