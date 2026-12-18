import type { BigOSeal, Level, RunicSealKind } from "../schemas/level.zod";
import type { OracleSuiteResult } from "./vm";

export interface ScoreMetrics {
  blocks: number;
  steps: number;
  timeSec: number;
  optionalLampsLit?: number;
  optionalLampsTotal?: number;
  oracleSuite?: OracleSuiteResult;
}

export interface ScoreBreakdown {
  base: number;
  blocksBonus: number;
  stepsBonus: number;
  optionalBonus: number;
  timeBonus: number;
}

export interface ScoreEvaluation {
  totalScore: number;
  breakdown: ScoreBreakdown;
  stars: 1 | 2 | 3;
  rank: "S" | "A" | "B" | "C";
  runicSeals: RunicSealKind[];
  earnedSeal?: BigOSeal;
}

function evaluateRunicSeals(
  level: Level,
  metrics: ScoreMetrics,
): { runicSeals: RunicSealKind[]; earnedSeal?: BigOSeal } {
  const runicSeals: RunicSealKind[] = [];
  let earnedSeal: BigOSeal | undefined;

  const optionalLit = metrics.optionalLampsLit ?? 0;
  const optionalTotal = metrics.optionalLampsTotal ?? level.goals.filter((g) => g.optional).length;
  const oracleCases = metrics.oracleSuite?.passed ? metrics.oracleSuite.cases : [];
  const oracleCaseMap = new Map(oracleCases.map((c) => [c.caseId, c]));
  const oracleSteps =
    oracleCases.length > 0 ? Math.max(...oracleCases.map((c) => c.result.steps)) : metrics.steps;

  for (const rule of level.sealRules) {
    if (rule.maxCommands !== undefined && metrics.blocks > rule.maxCommands) {
      continue;
    }
    if (rule.maxSteps !== undefined && oracleSteps > rule.maxSteps) {
      continue;
    }
    if (rule.requireAllOptionalLamps && optionalLit < optionalTotal) {
      continue;
    }
    if (rule.maxStepsByOracleCase) {
      const entries = Object.entries(rule.maxStepsByOracleCase);
      if (entries.length === 0 || !metrics.oracleSuite?.passed) {
        continue;
      }
      const satisfiesOracle = entries.every(([caseId, limit]) => {
        const match = oracleCaseMap.get(caseId);
        return match !== undefined && match.result.steps <= limit;
      });
      if (!satisfiesOracle) {
        continue;
      }
    }
    if (!runicSeals.includes(rule.kind)) {
      runicSeals.push(rule.kind);
    }
  }

  if (metrics.oracleSuite?.earnedBigO) {
    earnedSeal = metrics.oracleSuite.earnedBigO;
  }

  return {
    runicSeals,
    ...(earnedSeal ? { earnedSeal } : {}),
  };
}

/**
 * Evaluates a completed level run purely from runtime execution metrics,
 * returning score breakdown, star rating, rank, Runic Mastery Seals, and optional Big-O seal.
 */
export function evaluateScore(level: Level, metrics: ScoreMetrics): ScoreEvaluation {
  const base = 500;
  const parCommands = level.parCommands ?? Math.max(1, Math.ceil(level.maxCommands * 0.75));
  const optionalLit = metrics.optionalLampsLit ?? 0;
  const optionalTotal = metrics.optionalLampsTotal ?? level.goals.filter((g) => g.optional).length;
  const bonusAllowance = optionalLit * (level.bonusStepAllowance ?? 6);
  const baseParSteps = level.parSteps ?? Math.max(1, parCommands * 2);
  const effectiveParSteps = baseParSteps + bonusAllowance;
  const parTimeSec = level.parTimeSec ?? 60;

  const effectiveSteps =
    metrics.oracleSuite?.passed && metrics.oracleSuite.cases.length > 0
      ? Math.max(...metrics.oracleSuite.cases.map((c) => c.result.steps))
      : metrics.steps;

  const blocksOver = Math.max(0, metrics.blocks - parCommands);
  const stepsOver = Math.max(0, effectiveSteps - effectiveParSteps);
  const timeOver = Math.max(0, metrics.timeSec - parTimeSec);

  const blocksBonus = Math.max(0, Math.round(300 - blocksOver * 40));
  const stepsBonus = Math.max(0, Math.round(300 - stepsOver * 15));
  const optionalBonus = optionalLit * 150;
  const timeBonus = Math.max(0, Math.round(200 - timeOver * 3));

  const totalScore = base + blocksBonus + stepsBonus + optionalBonus + timeBonus;

  let stars: 1 | 2 | 3 = 1;
  const allOptionalLit = optionalTotal === 0 || optionalLit >= optionalTotal;
  if (
    allOptionalLit &&
    ((metrics.blocks <= parCommands && effectiveSteps <= effectiveParSteps) || totalScore >= 1200)
  ) {
    stars = 3;
  } else if (metrics.blocks <= level.maxCommands && totalScore >= 850) {
    stars = 2;
  }

  let rank: "S" | "A" | "B" | "C" = "C";
  if (totalScore >= 1200) {
    rank = "S";
  } else if (totalScore >= 1000) {
    rank = "A";
  } else if (totalScore >= 800) {
    rank = "B";
  }

  const { runicSeals, earnedSeal } = evaluateRunicSeals(level, metrics);

  return {
    totalScore,
    breakdown: {
      base,
      blocksBonus,
      stepsBonus,
      optionalBonus,
      timeBonus,
    },
    stars,
    rank,
    runicSeals,
    ...(earnedSeal ? { earnedSeal } : {}),
  };
}
