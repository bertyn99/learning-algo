import type { BigOSeal, BlockType, Command, Level } from "../schemas/level.zod";

export interface ScoreMetrics {
  blocks: number;
  steps: number;
  timeSec: number;
  usedBlocks?: (Command | BlockType)[];
}

export interface ScoreBreakdown {
  base: number;
  blocksBonus: number;
  stepsBonus: number;
  timeBonus: number;
}

export interface ScoreEvaluation {
  totalScore: number;
  breakdown: ScoreBreakdown;
  stars: 1 | 2 | 3;
  rank: "S" | "A" | "B" | "C";
  earnedSeal?: BigOSeal;
}

function normalizeBlockToken(token: Command | BlockType | "IF_COLOR"): Command | BlockType {
  return token === "IF_COLOR" ? "IF_RUNE" : token;
}

function evaluateSeal(level: Level, metrics: ScoreMetrics): BigOSeal | undefined {
  const rule = level.sealRule;
  if (!rule) {
    return undefined;
  }

  if (rule.maxCommands !== undefined && metrics.blocks > rule.maxCommands) {
    return undefined;
  }

  if (rule.maxSteps !== undefined && metrics.steps > rule.maxSteps) {
    return undefined;
  }

  if (rule.requireBlock !== undefined) {
    const required = normalizeBlockToken(rule.requireBlock);
    const used = (metrics.usedBlocks ?? []).map(normalizeBlockToken);
    if (!used.includes(required)) {
      return undefined;
    }
  }

  return rule.targetSeal;
}

/**
 * Evaluates a completed level run, returning score breakdown, star rating, rank, and optional Big-O seal.
 */
export function evaluateScore(level: Level, metrics: ScoreMetrics): ScoreEvaluation {
  const base = 500;
  const parCommands = level.parCommands ?? Math.max(1, Math.ceil(level.maxCommands * 0.75));
  const parSteps = level.parSteps ?? Math.max(1, parCommands * 2);
  const parTimeSec = level.parTimeSec ?? 60;

  const blocksOver = Math.max(0, metrics.blocks - parCommands);
  const stepsOver = Math.max(0, metrics.steps - parSteps);
  const timeOver = Math.max(0, metrics.timeSec - parTimeSec);

  const blocksBonus = Math.max(0, Math.round(300 - blocksOver * 40));
  const stepsBonus = Math.max(0, Math.round(300 - stepsOver * 15));
  const timeBonus = Math.max(0, Math.round(200 - timeOver * 3));

  const totalScore = base + blocksBonus + stepsBonus + timeBonus;

  let stars: 1 | 2 | 3 = 1;
  if ((metrics.blocks <= parCommands && metrics.steps <= parSteps) || totalScore >= 1200) {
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

  const earnedSeal = evaluateSeal(level, metrics);

  return {
    totalScore,
    breakdown: {
      base,
      blocksBonus,
      stepsBonus,
      timeBonus,
    },
    stars,
    rank,
    ...(earnedSeal ? { earnedSeal } : {}),
  };
}
