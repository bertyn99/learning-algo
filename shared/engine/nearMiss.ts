import type { Level, RunicSealKind } from "../schemas/level.zod";
import type { ScoreEvaluation } from "./scoring";
import type { FailReason, SimulationResult } from "./vm";

/**
 * Locale-agnostic near-miss feedback payload returned after a run finishes.
 * UI layers map each discriminant to localized FR/EN copy.
 */
export type NearMissHint =
  | { kind: "fail_beacons_lit"; lit: number; required: number; step: number }
  | { kind: "fail_blocked"; reason: "INVALID_MOVE" | "INVALID_JUMP"; step: number }
  | { kind: "fail_exit_not_reached"; step: number }
  | { kind: "fail_wrong_state"; lit: number; required: number; step: number }
  | { kind: "fail_wrong_speech"; step: number }
  | {
      kind: "fail_limit";
      reason: "STEP_LIMIT" | "RECURSION_LIMIT" | "INFINITE_LOOP" | "INPUT_LIMIT";
      step: number;
    }
  | { kind: "win_near_seal_commands"; sealKind: RunicSealKind; delta: number }
  | { kind: "win_near_seal_steps"; sealKind: RunicSealKind; delta: number }
  | { kind: "win_optional_beacons"; lit: number; total: number };

function countRequiredBeaconProgress(
  level: Level,
  litLampIds: readonly string[],
): { lit: number; required: number } {
  const rawWin = level.winCondition;
  const win = rawWin.mode === "hybrid" ? rawWin.primary : rawWin;
  const litSet = new Set(litLampIds);

  if (win.mode === "at_least") {
    const required = win.minLit;
    const pool = level.goals.filter((g) => !g.optional);
    const lit = pool.length > 0 ? pool.filter((g) => litSet.has(g.id)).length : litLampIds.length;
    return { lit: Math.min(lit, required), required };
  }

  if (win.mode === "dynamic_count") {
    const pool = level.goals.filter((g) => !g.optional);
    const required = pool.length;
    const lit = pool.filter((g) => litSet.has(g.id)).length;
    return { lit, required };
  }

  if (win.mode === "exact_state") {
    const mandatory = level.goals.filter((g) => !g.optional);
    const required = mandatory.length;
    let matched = 0;
    for (const goal of mandatory) {
      const isLit = litSet.has(goal.id);
      if (isLit === goal.targetLit) {
        matched += 1;
      }
    }
    return { lit: matched, required };
  }

  // all_lit, reach_exit, whisper_speech
  const mandatory = level.goals.filter((g) => !g.optional);
  const required = mandatory.length;
  const lit = mandatory.filter((g) => litSet.has(g.id)).length;
  return { lit, required };
}

/**
 * Computes a concise, structured near-miss hint for a finished simulation run.
 * Works across every win mode (`all_lit`, `at_least`, `exact_state`, `dynamic_count`,
 * `reach_exit`, `whisper_speech`, `hybrid`) without embedding English/French prose.
 */
export function computeNearMissHint(
  level: Level,
  simResult: SimulationResult,
  options?: {
    evaluation?: ScoreEvaluation;
    blocksUsed?: number;
    effectiveSteps?: number;
    overrideFailReason?: FailReason;
  },
): NearMissHint | null {
  if (simResult.status === "WAITING_FOR_INPUT") {
    return null;
  }

  const effectiveFail = options?.overrideFailReason;
  const isWin = simResult.status === "WIN" && !effectiveFail;

  if (!isWin) {
    const reason: FailReason =
      effectiveFail ?? (simResult.status === "FAIL" ? simResult.failReason : "INCOMPLETE_GOALS");
    const step = simResult.steps;

    if (reason === "INVALID_MOVE" || reason === "INVALID_JUMP") {
      return { kind: "fail_blocked", reason, step };
    }
    if (reason === "EXIT_NOT_REACHED") {
      return { kind: "fail_exit_not_reached", step };
    }
    if (reason === "WRONG_SPEECH") {
      return { kind: "fail_wrong_speech", step };
    }
    if (
      reason === "STEP_LIMIT" ||
      reason === "RECURSION_LIMIT" ||
      reason === "INFINITE_LOOP" ||
      reason === "INPUT_LIMIT"
    ) {
      return { kind: "fail_limit", reason, step };
    }
    if (reason === "WRONG_LAMP_STATE") {
      const { lit, required } = countRequiredBeaconProgress(level, simResult.finalState.litLampIds);
      return { kind: "fail_wrong_state", lit, required, step };
    }
    if (reason === "INCOMPLETE_GOALS" || reason === "ORACLE_INPUT_EXHAUSTED") {
      const { lit, required } = countRequiredBeaconProgress(level, simResult.finalState.litLampIds);
      if (required > 0) {
        return { kind: "fail_beacons_lit", lit, required, step };
      }
      const rawWin = level.winCondition;
      const winMode = rawWin.mode === "hybrid" ? rawWin.primary.mode : rawWin.mode;
      if (winMode === "reach_exit") {
        return { kind: "fail_exit_not_reached", step };
      }
      return null;
    }
    return null;
  }

  const evaluation = options?.evaluation;
  if (!evaluation) {
    return null;
  }

  const earnedSeals = new Set(evaluation.runicSeals);
  const blocksUsed = options?.blocksUsed ?? 0;
  const stepsUsed = options?.effectiveSteps ?? simResult.steps;

  let bestCommandNearMiss: { sealKind: RunicSealKind; delta: number } | null = null;
  let bestStepNearMiss: { sealKind: RunicSealKind; delta: number } | null = null;

  for (const rule of level.sealRules) {
    if (earnedSeals.has(rule.kind)) {
      continue;
    }
    if (rule.maxCommands !== undefined && blocksUsed > rule.maxCommands) {
      const delta = blocksUsed - rule.maxCommands;
      if (delta <= 2 && (!bestCommandNearMiss || delta < bestCommandNearMiss.delta)) {
        bestCommandNearMiss = { sealKind: rule.kind, delta };
      }
    }
    if (rule.maxSteps !== undefined && stepsUsed > rule.maxSteps) {
      const delta = stepsUsed - rule.maxSteps;
      if (delta <= 4 && (!bestStepNearMiss || delta < bestStepNearMiss.delta)) {
        bestStepNearMiss = { sealKind: rule.kind, delta };
      }
    }
  }

  if (bestCommandNearMiss) {
    return {
      kind: "win_near_seal_commands",
      sealKind: bestCommandNearMiss.sealKind,
      delta: bestCommandNearMiss.delta,
    };
  }
  if (bestStepNearMiss) {
    return {
      kind: "win_near_seal_steps",
      sealKind: bestStepNearMiss.sealKind,
      delta: bestStepNearMiss.delta,
    };
  }

  const { optionalLampsLit, optionalLampsTotal } = simResult.winMetrics;
  if (optionalLampsTotal > 0 && optionalLampsLit < optionalLampsTotal) {
    return {
      kind: "win_optional_beacons",
      lit: optionalLampsLit,
      total: optionalLampsTotal,
    };
  }

  return null;
}
