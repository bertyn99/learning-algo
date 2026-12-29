import type { BigOSeal } from "../schemas/level.zod";
import type { NarrativeProgress } from "../schemas/narrative.zod";
import type {
  ConceptId,
  ConceptMasteryEntry,
  DailyHistoryEntry,
  IntroTourProgress,
  LevelProgress,
  ProgressSave,
  StreakProgress,
  WorldProgress,
} from "../schemas/progress.zod";
import type { WorldId } from "../schemas/world.zod";
import {
  MAX_NARRATIVE_CODEX_READ,
  MAX_NARRATIVE_SEEN_BARKS,
  MAX_NARRATIVE_SEEN_SCENES,
} from "../schemas/narrative.zod";
import { CURRENT_SAVE_VERSION } from "../schemas/progress.zod";
import { evaluateAchievements, mergeAchievements } from "./achievements";

const BIG_O_SEAL_RANK: Record<BigOSeal, number> = {
  "O(n^2)": 0,
  "O(n)": 1,
  "O(log n)": 2,
  "O(1)": 3,
};

export interface ProgressStatsSummary {
  totalPoints: number;
  totalStars: number;
  completedLevels: number;
  runicSealsCount: number;
}

function pickBetterBigOSeal(
  a: BigOSeal | undefined,
  b: BigOSeal | undefined,
): BigOSeal | undefined {
  if (!a) return b;
  if (!b) return a;
  return BIG_O_SEAL_RANK[b] >= BIG_O_SEAL_RANK[a] ? b : a;
}

export { pickBetterBigOSeal };

function mergeLevelProgress(a: LevelProgress, b: LevelProgress): LevelProgress {
  const bestSeal = pickBetterBigOSeal(a.sealEarned, b.sealEarned);
  const runicSeals = Array.from(new Set([...(a.runicSeals ?? []), ...(b.runicSeals ?? [])]));
  return {
    stars: Math.max(a.stars, b.stars) as 1 | 2 | 3,
    bestScore: Math.max(a.bestScore, b.bestScore),
    bestCommands: Math.min(a.bestCommands, b.bestCommands),
    bestSteps: Math.min(a.bestSteps, b.bestSteps),
    bestTimeSec: Math.min(a.bestTimeSec, b.bestTimeSec),
    runicSeals,
    ...(bestSeal ? { sealEarned: bestSeal } : {}),
    updatedAt: a.updatedAt >= b.updatedAt ? a.updatedAt : b.updatedAt,
  };
}

function mergeDailyEntry(a: DailyHistoryEntry, b: DailyHistoryEntry): DailyHistoryEntry {
  const bestSeal = pickBetterBigOSeal(a.sealEarned, b.sealEarned);
  const newer = a.completedAt >= b.completedAt ? a : b;
  return {
    mode: newer.mode,
    stars: Math.max(a.stars, b.stars) as 1 | 2 | 3,
    score: Math.max(a.score, b.score),
    commands: Math.min(a.commands, b.commands),
    steps: Math.min(a.steps, b.steps),
    probesUsed: Math.min(a.probesUsed, b.probesUsed),
    runicSeals: Array.from(new Set([...(a.runicSeals ?? []), ...(b.runicSeals ?? [])])),
    ...(bestSeal ? { sealEarned: bestSeal } : {}),
    completedAt: newer.completedAt,
  };
}

function mergeStreakProgress(local: StreakProgress, remote: StreakProgress): StreakProgress {
  const longestStreak = Math.max(
    local.longestStreak ?? 0,
    remote.longestStreak ?? 0,
    local.count,
    remote.count,
  );
  const localDate = local.lastPlayedDate ?? "";
  const remoteDate = remote.lastPlayedDate ?? "";

  // Prefer the streak record from the save with the most recent active day so a
  // spent freeze or reset streak is never resurrected by a stale device.
  const winner =
    localDate > remoteDate
      ? local
      : remoteDate > localDate
        ? remote
        : local.count >= remote.count
          ? local
          : remote;

  return {
    count: winner.count,
    freezes: winner.freezes,
    longestStreak,
    ...(winner.lastPlayedDate ? { lastPlayedDate: winner.lastPlayedDate } : {}),
  };
}

function mergeConceptMastery(
  local: Partial<Record<ConceptId, ConceptMasteryEntry>> | undefined,
  remote: Partial<Record<ConceptId, ConceptMasteryEntry>> | undefined,
): Partial<Record<ConceptId, ConceptMasteryEntry>> {
  const merged: Partial<Record<ConceptId, ConceptMasteryEntry>> = { ...remote };
  for (const [key, localEntry] of Object.entries(local ?? {}) as Array<
    [ConceptId, ConceptMasteryEntry | undefined]
  >) {
    if (!localEntry) continue;
    const remoteEntry = merged[key];
    if (!remoteEntry) {
      merged[key] = { ...localEntry };
      continue;
    }
    if (localEntry.lastReviewedDate > remoteEntry.lastReviewedDate) {
      merged[key] = {
        ...localEntry,
        masteryWins: Math.max(localEntry.masteryWins, remoteEntry.masteryWins),
      };
    } else if (remoteEntry.lastReviewedDate > localEntry.lastReviewedDate) {
      merged[key] = {
        ...remoteEntry,
        masteryWins: Math.max(localEntry.masteryWins, remoteEntry.masteryWins),
      };
    } else {
      // Pick one coherent same-day snapshot so we never synthesize impossible states
      // like `box: 5` alongside `recentFails: 3`.
      const localScore = localEntry.masteryWins + localEntry.recentFails;
      const remoteScore = remoteEntry.masteryWins + remoteEntry.recentFails;
      const winner =
        localScore > remoteScore
          ? localEntry
          : remoteScore > localScore
            ? remoteEntry
            : localEntry.box > remoteEntry.box
              ? localEntry
              : remoteEntry.box > localEntry.box
                ? remoteEntry
                : localEntry.recentFails <= remoteEntry.recentFails
                  ? localEntry
                  : remoteEntry;
      merged[key] = {
        ...winner,
        masteryWins: Math.max(localEntry.masteryWins, remoteEntry.masteryWins),
      };
    }
  }
  return merged;
}

function mergeEchoHistory(
  local: Record<string, ConceptId[]> | undefined,
  remote: Record<string, ConceptId[]> | undefined,
): Record<string, ConceptId[]> {
  const merged: Record<string, ConceptId[]> = {};
  const allKeys = new Set([...Object.keys(remote ?? {}), ...Object.keys(local ?? {})]);
  for (const key of allKeys) {
    merged[key] = Array.from(new Set([...(remote?.[key] ?? []), ...(local?.[key] ?? [])]));
  }
  return merged;
}

export function mergeIntroTour(
  local: IntroTourProgress | undefined,
  remote: IntroTourProgress | undefined,
): IntroTourProgress | undefined {
  if (!local && !remote) return undefined;
  if (!local) return { ...remote! };
  if (!remote) return { ...local };
  const completed = local.completed || remote.completed;
  const localTs = local.updatedAt ?? "";
  const remoteTs = remote.updatedAt ?? "";
  const newer = localTs >= remoteTs ? local : remote;
  // Once completed, keep the furthest step; while in progress, trust updatedAt so Back persists.
  const step = completed ? Math.max(local.step, remote.step) : newer.step;
  return {
    completed,
    step,
    ...(newer.updatedAt ? { updatedAt: newer.updatedAt } : {}),
  };
}

/**
 * Commutative, idempotent CRDT merge for NarrativeProgress:
 * - seenScenes / seenBarks / codexRead: sorted deduplicated G-Set unions capped to schema max
 * - choices: per-key LWW by ISO `updatedAt` with lexical value tie-break
 */
export function mergeNarrative(
  local: NarrativeProgress | undefined,
  remote: NarrativeProgress | undefined,
): NarrativeProgress | undefined {
  if (!local && !remote) return undefined;
  const a = local ?? { seenScenes: [], seenBarks: [], codexRead: [], choices: {} };
  const b = remote ?? { seenScenes: [], seenBarks: [], codexRead: [], choices: {} };

  const unionSorted = (xs: readonly string[], ys: readonly string[], cap: number): string[] =>
    Array.from(new Set([...xs, ...ys]))
      .sort()
      .slice(0, cap);

  const choices: NarrativeProgress["choices"] = {};
  const choiceKeys = new Set([...Object.keys(a.choices), ...Object.keys(b.choices)]);
  for (const key of Array.from(choiceKeys).sort()) {
    const la = a.choices[key];
    const rb = b.choices[key];
    if (la && !rb) {
      choices[key] = { ...la };
    } else if (!la && rb) {
      choices[key] = { ...rb };
    } else if (la && rb) {
      if (la.updatedAt > rb.updatedAt) {
        choices[key] = { ...la };
      } else if (rb.updatedAt > la.updatedAt) {
        choices[key] = { ...rb };
      } else {
        choices[key] = la.value >= rb.value ? { ...la } : { ...rb };
      }
    }
  }

  return {
    seenScenes: unionSorted(a.seenScenes, b.seenScenes, MAX_NARRATIVE_SEEN_SCENES),
    seenBarks: unionSorted(a.seenBarks, b.seenBarks, MAX_NARRATIVE_SEEN_BARKS),
    codexRead: unionSorted(a.codexRead, b.codexRead, MAX_NARRATIVE_CODEX_READ),
    choices,
  };
}

function mergeEquippedCosmetics(
  local: ProgressSave["equippedCosmetics"],
  remote: ProgressSave["equippedCosmetics"],
): ProgressSave["equippedCosmetics"] {
  const localTs = local?.updatedAt ? Date.parse(local.updatedAt) : Number.NaN;
  const remoteTs = remote?.updatedAt ? Date.parse(remote.updatedAt) : Number.NaN;
  const hasLocalTs = Number.isFinite(localTs);
  const hasRemoteTs = Number.isFinite(remoteTs);

  if (hasLocalTs && hasRemoteTs) {
    return localTs >= remoteTs ? { ...local } : { ...remote };
  }
  if (hasLocalTs) {
    return { ...local };
  }
  if (hasRemoteTs) {
    return { ...remote };
  }
  return {
    ...remote,
    ...local,
  };
}

/**
 * Losslessly merges a local and remote ProgressSave, keeping the best stars,
 * scores, fewest commands/steps/time, union of runes/seals, daily history,
 * concept mastery, and unlocked worlds.
 */
export function mergeProgressSaves(local: ProgressSave, remote: ProgressSave): ProgressSave {
  const mergedLevels: Record<string, LevelProgress> = { ...remote.levels };

  for (const [levelKey, localEntry] of Object.entries(local.levels)) {
    const existing = mergedLevels[levelKey];
    mergedLevels[levelKey] = existing
      ? mergeLevelProgress(existing, localEntry)
      : { ...localEntry };
  }

  const mergedWorlds: Partial<Record<WorldId, WorldProgress>> = { ...remote.worlds };
  for (const [worldKey, localWorld] of Object.entries(local.worlds) as Array<
    [WorldId, WorldProgress | undefined]
  >) {
    if (!localWorld) continue;
    const remoteWorld = mergedWorlds[worldKey];
    if (!remoteWorld) {
      mergedWorlds[worldKey] = { ...localWorld };
    } else {
      mergedWorlds[worldKey] = {
        unlocked: remoteWorld.unlocked || localWorld.unlocked,
        completedLevels: Math.max(remoteWorld.completedLevels, localWorld.completedLevels),
      };
    }
  }

  const combined: ProgressSave = {
    version: CURRENT_SAVE_VERSION,
    worlds: mergedWorlds,
    levels: mergedLevels,
    streak: mergeStreakProgress(local.streak, remote.streak),
    unlockedCosmetics: Array.from(
      new Set([...remote.unlockedCosmetics, ...local.unlockedCosmetics]),
    ),
    equippedCosmetics: mergeEquippedCosmetics(local.equippedCosmetics, remote.equippedCosmetics),
    claimedChests: Array.from(new Set([...remote.claimedChests, ...local.claimedChests])).sort(
      (x, y) => x - y,
    ),
    achievements: mergeAchievements(local.achievements, remote.achievements),
    ...(local.dailySalt && remote.dailySalt
      ? { dailySalt: local.dailySalt <= remote.dailySalt ? local.dailySalt : remote.dailySalt }
      : local.dailySalt || remote.dailySalt
        ? { dailySalt: local.dailySalt ?? remote.dailySalt }
        : {}),
    dailyHistory: (() => {
      const merged: Record<string, DailyHistoryEntry> = { ...remote.dailyHistory };
      for (const [dateKey, entry] of Object.entries(local.dailyHistory ?? {})) {
        const existing = merged[dateKey];
        merged[dateKey] = existing ? mergeDailyEntry(existing, entry) : { ...entry };
      }
      return merged;
    })(),
    conceptMastery: mergeConceptMastery(local.conceptMastery, remote.conceptMastery),
    echoHistory: mergeEchoHistory(local.echoHistory, remote.echoHistory),
    ...(local.introTour || remote.introTour
      ? { introTour: mergeIntroTour(local.introTour, remote.introTour) }
      : {}),
    ...(local.narrative || remote.narrative
      ? { narrative: mergeNarrative(local.narrative, remote.narrative) }
      : {}),
  };

  const { achievements } = evaluateAchievements(combined);
  return {
    ...combined,
    achievements,
  };
}

/**
 * Key-order-independent structural equality check for detecting whether a merged
 * ProgressSave diverges from a baseline (e.g. remote cloud save).
 */
function canonicalEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) {
    return a === b;
  }
  if (typeof a !== typeof b || typeof a !== "object") {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    return a.every((val, idx) => canonicalEqual(val, b[idx]));
  }
  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keysA = Object.keys(objA).filter((k) => objA[k] !== undefined);
  const keysB = Object.keys(objB).filter((k) => objB[k] !== undefined);
  if (keysA.length !== keysB.length) {
    return false;
  }
  return keysA.every((k) => Object.hasOwn(objB, k) && canonicalEqual(objA[k], objB[k]));
}

export function hasProgressDiverged(merged: ProgressSave, baseline: ProgressSave): boolean {
  return (
    !canonicalEqual(merged.levels, baseline.levels) ||
    !canonicalEqual(merged.worlds, baseline.worlds) ||
    !canonicalEqual(merged.achievements, baseline.achievements) ||
    !canonicalEqual(merged.dailyHistory ?? {}, baseline.dailyHistory ?? {}) ||
    !canonicalEqual(merged.conceptMastery ?? {}, baseline.conceptMastery ?? {}) ||
    !canonicalEqual(merged.echoHistory ?? {}, baseline.echoHistory ?? {}) ||
    !canonicalEqual(merged.introTour ?? null, baseline.introTour ?? null) ||
    !canonicalEqual(merged.narrative ?? null, baseline.narrative ?? null) ||
    !canonicalEqual(merged.unlockedCosmetics, baseline.unlockedCosmetics) ||
    !canonicalEqual(merged.equippedCosmetics ?? {}, baseline.equippedCosmetics ?? {}) ||
    !canonicalEqual(merged.claimedChests, baseline.claimedChests) ||
    (merged.dailySalt ?? "") !== (baseline.dailySalt ?? "") ||
    !canonicalEqual(
      {
        count: merged.streak.count,
        longestStreak: merged.streak.longestStreak ?? 0,
        freezes: merged.streak.freezes,
        lastPlayedDate: merged.streak.lastPlayedDate ?? "",
      },
      {
        count: baseline.streak.count,
        longestStreak: baseline.streak.longestStreak ?? 0,
        freezes: baseline.streak.freezes,
        lastPlayedDate: baseline.streak.lastPlayedDate ?? "",
      },
    )
  );
}

/**
 * Computes aggregate leaderboard stats (points, stars, completed levels, runic seals)
 * deterministically from a ProgressSave, including Daily Ruin Trial scores/stars/seals.
 */
export function computeProgressStats(save: ProgressSave): ProgressStatsSummary {
  let totalPoints = 0;
  let totalStars = 0;
  let completedLevels = 0;
  let runicSealsCount = 0;

  for (const [levelKey, entry] of Object.entries(save.levels)) {
    const levelId = Number(levelKey);
    if (!Number.isFinite(levelId) || levelId >= 90) {
      continue;
    }
    completedLevels += 1;
    totalPoints += Math.max(0, Math.round(entry.bestScore));
    totalStars += entry.stars;
    runicSealsCount += entry.runicSeals?.length ?? 0;
  }

  for (const entry of Object.values(save.dailyHistory ?? {})) {
    totalPoints += Math.max(0, Math.round(entry.score));
    totalStars += entry.stars;
    runicSealsCount += entry.runicSeals?.length ?? 0;
  }

  return {
    totalPoints,
    totalStars,
    completedLevels,
    runicSealsCount,
  };
}
