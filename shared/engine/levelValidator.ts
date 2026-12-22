import type { BigOSeal, Level, RunicSealKind } from "../schemas/level.zod";
import { LevelSchema } from "../schemas/level.zod";
import { countBlocks } from "./ast";
import { evaluateScore } from "./scoring";
import { validateTwoFloorVisibility } from "./tiles";
import { applyOracleCaseToLevel, runOracleSuite, runProgram } from "./vm";

const DARK_BIOMES = new Set(["astral-observatory", "masters-sanctum"]);
const ISO_BACKDROP_OFFSETS = [
  [-1, 0],
  [0, -1],
  [-1, -1],
] as const;

export type ValidationSeverity = "error" | "warning";

export interface LevelValidationIssue {
  severity: ValidationSeverity;
  code: string;
  message: string;
  context?: string;
}

export interface SolutionCheckResult {
  index: number;
  tier: "clear" | "swift" | "compact" | "architect";
  blocks: number;
  maxCommands: number;
  steps: number;
  status: string;
  won: boolean;
  oraclePassed?: boolean;
  expectedBigO?: BigOSeal;
  earnedBigO?: BigOSeal;
  stars: 1 | 2 | 3;
  rank: "S" | "A" | "B" | "C";
  runicSeals: RunicSealKind[];
  issues: string[];
}

export interface LevelComplexitySummary {
  gridWidth: number;
  gridHeight: number;
  floors: 1 | 2;
  archetype: Level["topology"]["archetype"];
  totalTiles: number;
  walkableTiles: number;
  decorativeTiles: number;
  voidTiles: number;
  activeSurfaceRatio: number;
  requiredGoals: number;
  optionalGoals: number;
  oracleCases: number;
  hasCutaway: boolean;
  maxCommands: number;
  parCommands?: number;
  parSteps?: number;
  parTimeSec?: number;
  sealRules: Array<{
    kind: RunicSealKind;
    maxCommands?: number;
    maxSteps?: number;
    bigOBadge?: BigOSeal;
    requireAllOptionalLamps?: boolean;
  }>;
}

export interface LevelValidationReport {
  valid: boolean;
  schemaValid: boolean;
  issues: LevelValidationIssue[];
  complexity: LevelComplexitySummary;
  solutions: SolutionCheckResult[];
  antiHardcodePassed?: boolean;
}

/**
 * Prevents 2+ adjacent opaque floor-1 (height >= 2) blocks from clustering directly behind
 * a goal beacon or exit in dark biomes, preserving silhouette separation.
 */
export function findGoalBackdropViolations(level: Level): string[] {
  if (!DARK_BIOMES.has(level.worldId)) {
    return [];
  }

  const byKey = new Map(level.layout.map((t) => [`${t.x},${t.y},${t.floor}`, t]));
  const targets = [
    ...level.goals.map((g) => ({
      x: g.x,
      y: g.y,
      floor: g.floor ?? 0,
      label: `goal:${g.id}`,
    })),
    ...level.layout
      .filter((t) => t.type === "exit")
      .map((t) => ({ x: t.x, y: t.y, floor: t.floor, label: `exit:${t.x},${t.y}` })),
  ];

  const violations: string[] = [];
  for (const target of targets) {
    const targetTile = byKey.get(`${target.x},${target.y},${target.floor}`);
    const targetHeight = targetTile?.height ?? target.floor * 2;
    let stacked = 0;
    for (const [dx, dy] of ISO_BACKDROP_OFFSETS) {
      const behind = byKey.get(`${target.x + dx},${target.y + dy},1`);
      if (
        behind &&
        behind.type !== "void" &&
        !behind.cutaway &&
        behind.height >= Math.max(2, targetHeight)
      ) {
        stacked += 1;
      }
    }
    if (stacked >= 2) {
      violations.push(
        `${target.label}@(${target.x},${target.y},f${target.floor}) has ${stacked} opaque f1 backdrops`,
      );
    }
  }
  return violations;
}

/**
 * Finds all non-void, non-decorative tiles unreachable from `level.start` via
 * step/jump height transitions or teleport links.
 */
export function findUnreachableTiles(level: Level): string[] {
  const startKey = `${level.start.x},${level.start.y},${level.start.floor}`;
  const startTile = level.layout.find(
    (t) => t.x === level.start.x && t.y === level.start.y && t.floor === level.start.floor,
  );
  if (!startTile) {
    return [startKey];
  }

  const visited = new Set<string>([startKey]);
  const queue = [startTile];

  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur) {
      continue;
    }
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      for (const cand of level.layout) {
        if (
          cand.x !== cur.x + dx ||
          cand.y !== cur.y + dy ||
          cand.type === "void" ||
          cand.decorative
        ) {
          continue;
        }
        const diff = Math.abs(cand.height - cur.height);
        const canStep =
          (cand.floor === cur.floor && diff <= 1) || (cand.floor !== cur.floor && diff === 1);
        if (!canStep) {
          continue;
        }
        const key = `${cand.x},${cand.y},${cand.floor}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push(cand);
        }
      }
    }
    if (cur.type === "teleport" && cur.targetId) {
      const dst = level.layout.find((t) => t.id === cur.targetId);
      if (dst && dst.type !== "void") {
        const key = `${dst.x},${dst.y},${dst.floor}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push(dst);
        }
      }
    }
  }

  return level.layout
    .filter((t) => t.type !== "void" && !t.decorative && !visited.has(`${t.x},${t.y},${t.floor}`))
    .map((t) => `${t.x},${t.y},f${t.floor}`);
}

/**
 * Computes a structural complexity summary for a level without executing solutions.
 */
export function summarizeLevelComplexity(level: Level): LevelComplexitySummary {
  let walkableTiles = 0;
  let decorativeTiles = 0;
  let voidTiles = 0;
  let hasCutaway = false;

  for (const tile of level.layout) {
    if (tile.cutaway) {
      hasCutaway = true;
    }
    if (tile.type === "void") {
      voidTiles += 1;
    } else if (tile.decorative) {
      decorativeTiles += 1;
    } else {
      walkableTiles += 1;
    }
  }

  const gridArea = Math.max(1, level.topology.gridWidth * level.topology.gridHeight);
  const requiredGoals = level.goals.filter((g) => !g.optional).length;
  const optionalGoals = level.goals.filter((g) => g.optional).length;

  return {
    gridWidth: level.topology.gridWidth,
    gridHeight: level.topology.gridHeight,
    floors: level.topology.floors,
    archetype: level.topology.archetype,
    totalTiles: level.layout.length,
    walkableTiles,
    decorativeTiles,
    voidTiles,
    activeSurfaceRatio: Math.round((walkableTiles / gridArea) * 100) / 100,
    requiredGoals,
    optionalGoals,
    oracleCases: level.oracleCases?.length ?? 0,
    hasCutaway,
    maxCommands: level.maxCommands,
    parCommands: level.parCommands,
    parSteps: level.parSteps,
    parTimeSec: level.parTimeSec,
    sealRules: level.sealRules.map((rule) => ({
      kind: rule.kind,
      maxCommands: rule.maxCommands,
      maxSteps: rule.maxSteps,
      bigOBadge: rule.bigOBadge,
      requireAllOptionalLamps: rule.requireAllOptionalLamps,
    })),
  };
}

/**
 * Runs schema, spatial, visibility, backdrop, reachability, Oracle anti-hardcode,
 * and sample-solution checks for a level definition.
 */
export function validateLevelRules(rawLevel: Level): LevelValidationReport {
  const issues: LevelValidationIssue[] = [];
  const parsed = LevelSchema.safeParse(rawLevel);
  const schemaValid = parsed.success;

  if (!parsed.success) {
    for (const err of parsed.error.issues) {
      issues.push({
        severity: "error",
        code: "SCHEMA_INVALID",
        message: `${err.path.join(".") || "level"}: ${err.message}`,
      });
    }
  }

  const level = parsed.success ? parsed.data : rawLevel;
  const complexity = summarizeLevelComplexity(level);

  // 1. Base & Oracle spatial visibility / backdrop / reachability
  const layoutsToCheck: Array<{ label: string; target: Level }> = [
    { label: "base", target: level },
  ];
  for (const oc of level.oracleCases ?? []) {
    try {
      layoutsToCheck.push({ label: `oracle:${oc.id}`, target: applyOracleCaseToLevel(level, oc) });
    } catch (e) {
      issues.push({
        severity: "error",
        code: "ORACLE_MERGE_FAILED",
        message: e instanceof Error ? e.message : "Failed to apply oracle case overrides",
        context: `oracle:${oc.id}`,
      });
    }
  }

  for (const entry of layoutsToCheck) {
    const visIssues = validateTwoFloorVisibility(entry.target);
    for (const v of visIssues) {
      issues.push({
        severity: "error",
        code: v.reason,
        message: `(${v.x},${v.y}) ${v.reason}`,
        context: entry.label,
      });
    }
    const backdropViolations = findGoalBackdropViolations(entry.target);
    for (const b of backdropViolations) {
      issues.push({
        severity: "error",
        code: "GOAL_BACKDROP_VIOLATION",
        message: b,
        context: entry.label,
      });
    }
    const unreachable = findUnreachableTiles(entry.target);
    if (unreachable.length > 0) {
      issues.push({
        severity: "error",
        code: "UNREACHABLE_TILES",
        message: unreachable.join(", "),
        context: entry.label,
      });
    }
  }

  // 2. Link integrity & goal presence
  const tileIds = new Set(level.layout.filter((t) => t.id).map((t) => t.id as string));
  for (const tile of level.layout) {
    if (
      (tile.type === "switch" || tile.type === "teleport") &&
      (!tile.targetId || !tileIds.has(tile.targetId))
    ) {
      issues.push({
        severity: "error",
        code: "BROKEN_TILE_LINK",
        message: `${tile.type} at (${tile.x},${tile.y}) targets missing id "${tile.targetId ?? ""}"`,
      });
    }
  }
  if (level.goals.length === 0 && !level.layout.some((t) => t.type === "exit")) {
    issues.push({
      severity: "error",
      code: "MISSING_OBJECTIVE",
      message: "At least one goal beacon or exit tile is required",
    });
  }

  // 3. Oracle anti-hardcode check
  let antiHardcodePassed: boolean | undefined;
  if (level.oracleCases && level.oracleCases.length > 0) {
    if (!level.antiHardcodeProgram) {
      issues.push({
        severity: "warning",
        code: "MISSING_ANTI_HARDCODE",
        message: "Oracle level has no antiHardcodeProgram defined",
      });
    } else {
      const negative = runOracleSuite(
        level,
        level.antiHardcodeProgram.main,
        level.antiHardcodeProgram.proc1 ?? [],
      );
      antiHardcodePassed = !negative.passed;
      if (negative.passed) {
        issues.push({
          severity: "error",
          code: "ANTI_HARDCODE_PASSED",
          message: "antiHardcodeProgram unexpectedly passed the Oracle suite",
        });
      }
    }
  }

  // 4. Sample solutions validation & complexity evaluation
  const solutions: SolutionCheckResult[] = [];
  const hasOracle = (level.oracleCases?.length ?? 0) > 0;
  for (const [index, sample] of level.sampleSolutions.entries()) {
    const proc1 = sample.program.proc1 ?? [];
    const blocks = countBlocks(sample.program.main) + countBlocks(proc1);
    const solIssues: string[] = [];

    if (blocks > level.maxCommands) {
      solIssues.push(`blocks ${blocks} > maxCommands ${level.maxCommands}`);
    }

    const res = runProgram(level, sample.program.main, proc1, sample.inputTape ?? []);
    const won = res.status === "WIN";
    if (!won) {
      const reason = res.status === "FAIL" ? ` (${res.failReason})` : "";
      solIssues.push(`status ${res.status}${reason}`);
    }

    let oracleSuite;
    let oraclePassed: boolean | undefined;
    if (won && hasOracle) {
      oracleSuite = runOracleSuite(level, sample.program.main, proc1);
      oraclePassed = oracleSuite.passed;
      if (!oracleSuite.passed) {
        solIssues.push("oracle suite failed");
      } else if (sample.expectedBigO && oracleSuite.earnedBigO !== sample.expectedBigO) {
        solIssues.push(
          `expected ${sample.expectedBigO} but earned ${oracleSuite.earnedBigO ?? "none"}`,
        );
      }
    }

    const score = evaluateScore(level, {
      blocks,
      steps: res.steps,
      timeSec: 10,
      optionalLampsLit: res.status === "WIN" ? res.winMetrics.optionalLampsLit : 0,
      optionalLampsTotal:
        res.status === "WIN"
          ? res.winMetrics.optionalLampsTotal
          : level.goals.filter((g) => g.optional).length,
      oracleSuite,
    });

    if (sample.tier !== "clear" && !score.runicSeals.includes(sample.tier)) {
      solIssues.push(`missing expected seal "${sample.tier}"`);
    }

    if (solIssues.length > 0) {
      issues.push({
        severity: "error",
        code: "SAMPLE_SOLUTION_FAILED",
        message: `${sample.tier}: ${solIssues.join("; ")}`,
        context: `solution:${index + 1}`,
      });
    }

    solutions.push({
      index,
      tier: sample.tier,
      blocks,
      maxCommands: level.maxCommands,
      steps: res.steps,
      status: res.status,
      won,
      oraclePassed,
      expectedBigO: sample.expectedBigO,
      earnedBigO: oracleSuite?.earnedBigO,
      stars: score.stars,
      rank: score.rank,
      runicSeals: score.runicSeals,
      issues: solIssues,
    });
  }

  return {
    valid: issues.every((i) => i.severity !== "error"),
    schemaValid,
    issues,
    complexity,
    solutions,
    antiHardcodePassed,
  };
}
