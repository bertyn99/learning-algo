import { describe, expect, it } from "vitest";
import { countBlocks } from "../../../shared/engine/ast";
import {
  findGoalBackdropViolations,
  findUnreachableTiles,
} from "../../../shared/engine/levelValidator";
import { evaluateScore } from "../../../shared/engine/scoring";
import { validateTwoFloorVisibility } from "../../../shared/engine/tiles";
import { applyOracleCaseToLevel, runOracleSuite, runProgram } from "../../../shared/engine/vm";
import type { ConditionExpr, PaletteToken, ProgramBlock } from "../../../shared/schemas/block.zod";
import { LevelsSchema } from "../../../shared/schemas/level.zod";
import levelsData from "../../../app/data/levels.json";

function collectConditionTokens(
  cond: ConditionExpr,
  tokens: Set<PaletteToken>,
  inWhileSentinel: boolean,
): void {
  switch (cond.kind) {
    case "on_rune":
    case "on_exit":
    case "path_ahead":
      break;
    case "not":
      // WHILE (not on_rune / not on_exit) is the standard sentinel negation taught in World 4.
      if (!inWhileSentinel || (cond.expr.kind !== "on_rune" && cond.expr.kind !== "on_exit")) {
        tokens.add("BOOL_OPS");
      }
      collectConditionTokens(cond.expr, tokens, false);
      break;
    case "and":
    case "or":
      tokens.add("BOOL_OPS");
      collectConditionTokens(cond.left, tokens, false);
      collectConditionTokens(cond.right, tokens, false);
      break;
    case "compare_num":
      break;
    case "compare_word":
      break;
  }
}

function collectRequiredPaletteTokens(
  blocks: readonly ProgramBlock[],
  tokens: Set<PaletteToken>,
): void {
  for (const block of blocks) {
    switch (block.type) {
      case "COMMAND":
        tokens.add(block.command);
        break;
      case "LOOP":
        tokens.add("LOOP");
        if (block.count.kind === "var") {
          tokens.add("LOOP_VAR");
        }
        collectRequiredPaletteTokens(block.children, tokens);
        break;
      case "WHILE":
        tokens.add("WHILE");
        collectConditionTokens(block.condition, tokens, true);
        collectRequiredPaletteTokens(block.children, tokens);
        break;
      case "IF_ELSE": {
        const hasElse = (block.elseChildren?.length ?? 0) > 0;
        if (hasElse) {
          tokens.add("IF_ELSE");
        } else if (block.condition.kind === "compare_word") {
          tokens.add("IF_WORD");
        } else if (block.condition.kind === "on_rune") {
          tokens.add("IF_RUNE");
        }
        collectConditionTokens(block.condition, tokens, false);
        collectRequiredPaletteTokens(block.children, tokens);
        if (block.elseChildren) {
          collectRequiredPaletteTokens(block.elseChildren, tokens);
        }
        break;
      }
      case "PROC_CALL":
        tokens.add(block.arg ? "PROC_1_ARG" : "PROC_1");
        break;
      case "VAR_SET":
        tokens.add("VAR_SET");
        break;
      case "VAR_CHANGE":
        tokens.add("VAR_CHANGE");
        break;
      case "VAR_READ":
        tokens.add("VAR_READ");
        break;
      case "VAR_DIV2":
        tokens.add("VAR_DIV2");
        break;
      case "INPUT_ASK":
        tokens.add("INPUT_ASK");
        break;
      case "INPUT_LISTEN":
        tokens.add("INPUT_LISTEN");
        break;
      case "OUTPUT_SAY":
        tokens.add("OUTPUT_SAY");
        break;
    }
  }
}

function isTokenAllowed(token: PaletteToken, available: readonly PaletteToken[]): boolean {
  if (available.includes(token)) return true;
  if (token === "IF_RUNE" && available.includes("IF_ELSE")) return true;
  if (token === "IF_WORD" && available.includes("IF_ELSE")) return true;
  if (token === "PROC_1" && available.includes("PROC_1_ARG")) return true;
  return false;
}

describe("40-Level Campaign Validation & CI Verification", () => {
  const levels = LevelsSchema.parse(levelsData);

  it("parses all 40 levels cleanly against v2 LevelsSchema with walkable cutaways and multi-path coverage", () => {
    expect(levels).toHaveLength(40);
    expect(levels[0]?.code).toBe("1.1");
    expect(levels[39]?.code).toBe("M4");

    const cutawayLevels = levels.filter((lvl) => lvl.layout.some((t) => t.cutaway === true));
    expect(cutawayLevels.length).toBeGreaterThanOrEqual(4);

    // Ensure rich multi-path / Pareto-optimal coverage on both single-floor and multi-floor boards
    const multiSolutionLevels = levels.filter((lvl) => lvl.sampleSolutions.length >= 2);
    expect(multiSolutionLevels.length).toBeGreaterThanOrEqual(20);

    const singleFloorMultiPath = multiSolutionLevels.filter((lvl) => lvl.topology.floors === 1);
    expect(singleFloorMultiPath.length).toBeGreaterThanOrEqual(12);
  });

  for (const level of levels) {
    it(`Level ${level.id} (${level.code}) satisfies spatial, seal, palette, hint, and Oracle invariants`, () => {
      // 1. 2-Floor isometric visibility, dark-world goal backdrop, and zero dead/unreachable tiles (base + Oracle layouts)
      expect(validateTwoFloorVisibility(level)).toEqual([]);
      expect(findGoalBackdropViolations(level)).toEqual([]);
      expect(findUnreachableTiles(level)).toEqual([]);
      for (const oc of level.oracleCases ?? []) {
        const merged = applyOracleCaseToLevel(level, oc);
        expect(validateTwoFloorVisibility(merged)).toEqual([]);
        expect(findGoalBackdropViolations(merged)).toEqual([]);
        expect(findUnreachableTiles(merged)).toEqual([]);
      }

      // 2. Spatial bounds, uniqueness, tight bounding box, and topology honesty
      const seenTiles = new Set<string>();
      let minX = Number.POSITIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let maxX = -1;
      let maxY = -1;
      const tileIds = new Set<string>();
      for (const tile of level.layout) {
        expect(tile.x).toBeGreaterThanOrEqual(0);
        expect(tile.x).toBeLessThan(level.topology.gridWidth);
        expect(tile.y).toBeGreaterThanOrEqual(0);
        expect(tile.y).toBeLessThan(level.topology.gridHeight);
        minX = Math.min(minX, tile.x);
        minY = Math.min(minY, tile.y);
        maxX = Math.max(maxX, tile.x);
        maxY = Math.max(maxY, tile.y);
        if (tile.id) {
          tileIds.add(tile.id);
        }
        const key = `${tile.x},${tile.y},${tile.floor}`;
        expect(seenTiles.has(key)).toBe(false);
        seenTiles.add(key);
      }
      for (const oc of level.oracleCases ?? []) {
        for (const ov of oc.tileOverrides ?? []) {
          minX = Math.min(minX, ov.x);
          minY = Math.min(minY, ov.y);
          maxX = Math.max(maxX, ov.x);
          maxY = Math.max(maxY, ov.y);
        }
      }
      expect(minX).toBe(0);
      expect(minY).toBe(0);
      expect(maxX + 1).toBe(level.topology.gridWidth);
      expect(maxY + 1).toBe(level.topology.gridHeight);

      // Link integrity: switch/teleport targetId and whisper_speech.gateId must exist
      for (const tile of level.layout) {
        if (tile.type === "switch" || tile.type === "teleport") {
          expect(tile.targetId).toBeDefined();
          expect(tileIds.has(tile.targetId ?? "")).toBe(true);
        }
      }
      if (level.winCondition.mode === "whisper_speech" && level.winCondition.gateId) {
        expect(tileIds.has(level.winCondition.gateId)).toBe(true);
      }

      expect(level.start.x).toBeGreaterThanOrEqual(0);
      expect(level.start.x).toBeLessThan(level.topology.gridWidth);
      expect(level.start.y).toBeGreaterThanOrEqual(0);
      expect(level.start.y).toBeLessThan(level.topology.gridHeight);

      const seenGoalIds = new Set<string>();
      for (const goal of level.goals) {
        expect(goal.x).toBeGreaterThanOrEqual(0);
        expect(goal.x).toBeLessThan(level.topology.gridWidth);
        expect(goal.y).toBeGreaterThanOrEqual(0);
        expect(goal.y).toBeLessThan(level.topology.gridHeight);
        expect(seenGoalIds.has(goal.id)).toBe(false);
        seenGoalIds.add(goal.id);
        expect(
          level.layout.some(
            (t) => t.x === goal.x && t.y === goal.y && t.floor === (goal.floor ?? 0),
          ),
        ).toBe(true);
      }

      if (level.topology.floors === 2) {
        expect(level.layout.some((t) => t.floor === 1)).toBe(true);
      }
      if (level.topology.archetype === "open-field") {
        expect(level.topology.gridWidth).toBeGreaterThanOrEqual(3);
        expect(level.topology.gridHeight).toBeGreaterThanOrEqual(3);
      }
      if (level.topology.archetype === "lanes" && level.topology.lanes >= 2) {
        expect(
          level.topology.gridHeight >= level.topology.lanes ||
            level.topology.gridWidth >= level.topology.lanes,
        ).toBe(true);
      }

      // 3. 3-tier bilingual hints on every level & any "(x,y)" coords must exist on layout
      expect(level.hints?.length).toBe(3);
      for (const hint of level.hints ?? []) {
        expect(typeof hint).toBe("object");
        if (typeof hint === "object") {
          expect(hint.fr.length).toBeGreaterThan(0);
          expect(hint.en.length).toBeGreaterThan(0);
          for (const text of [hint.fr, hint.en]) {
            for (const match of text.matchAll(/\((\d+),(\d+)\)/g)) {
              const hx = Number(match[1]);
              const hy = Number(match[2]);
              expect(level.layout.some((t) => t.x === hx && t.y === hy)).toBe(true);
            }
          }
        }
      }

      // 4. Seal rule oracle keys exist in oracleCases
      const oracleIds = new Set((level.oracleCases ?? []).map((c) => c.id));
      for (const rule of level.sealRules) {
        if (rule.maxStepsByOracleCase) {
          for (const caseId of Object.keys(rule.maxStepsByOracleCase)) {
            expect(oracleIds.has(caseId)).toBe(true);
          }
        }
      }

      // 5. Oracle labels are bilingual and antiHardcodeProgram is required
      if (level.oracleCases && level.oracleCases.length > 0) {
        for (const oc of level.oracleCases) {
          expect(typeof oc.label).toBe("object");
        }
        expect(level.antiHardcodeProgram).toBeDefined();
        if (level.antiHardcodeProgram) {
          const negative = runOracleSuite(
            level,
            level.antiHardcodeProgram.main,
            level.antiHardcodeProgram.proc1 ?? [],
          );
          expect(negative.passed).toBe(false);
        }
      }

      // 6. Every sampleSolution is within budget, palette-legal, wins, passes Oracle, and respects Pareto tiers
      expect(level.sampleSolutions.length).toBeGreaterThanOrEqual(1);
      const seenPrograms = new Set<string>();
      const higherTiers = new Set(
        level.sampleSolutions.filter((s) => s.tier !== "clear").map((s) => s.tier),
      );
      for (const sample of level.sampleSolutions) {
        const programKey = JSON.stringify(sample.program);
        expect(seenPrograms.has(programKey)).toBe(false);
        seenPrograms.add(programKey);
        const proc1 = sample.program.proc1 ?? [];
        const blockCount = countBlocks(sample.program.main) + countBlocks(proc1);
        expect(blockCount).toBeLessThanOrEqual(level.maxCommands);

        const usedTokens = new Set<PaletteToken>();
        collectRequiredPaletteTokens(sample.program.main, usedTokens);
        collectRequiredPaletteTokens(proc1, usedTokens);
        for (const tok of usedTokens) {
          expect(isTokenAllowed(tok, level.availableBlocks)).toBe(true);
        }

        const res = runProgram(level, sample.program.main, proc1, sample.inputTape ?? []);
        expect(res.status).toBe("WIN");
        if (res.status !== "WIN") continue;

        const oracle =
          level.oracleCases && level.oracleCases.length > 0
            ? runOracleSuite(level, sample.program.main, proc1)
            : undefined;
        if (oracle) {
          expect(oracle.passed).toBe(true);
          if (sample.expectedBigO) {
            expect(oracle.earnedBigO).toBe(sample.expectedBigO);
          }
        }

        const score = evaluateScore(level, {
          blocks: blockCount,
          steps: res.steps,
          timeSec: 10,
          optionalLampsLit: res.winMetrics.optionalLampsLit,
          optionalLampsTotal: res.winMetrics.optionalLampsTotal,
          oracleSuite: oracle,
        });
        expect(score.stars).toBeGreaterThanOrEqual(1);
        if (sample.tier === "clear") {
          for (const higher of higherTiers) {
            expect(score.runicSeals).not.toContain(higher);
          }
        } else {
          expect(score.runicSeals).toContain(sample.tier);
          expect(score.stars).toBe(3);
          if (level.parCommands !== undefined) {
            expect(blockCount).toBeLessThanOrEqual(level.parCommands);
          }
        }
      }
    });
  }
});
