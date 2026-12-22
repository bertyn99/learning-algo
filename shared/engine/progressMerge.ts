import type { BigOSeal } from "../schemas/level.zod";
import type {
  DailyHistoryEntry,
  LevelProgress,
  ProgressSave,
  WorldProgress,
} from "../schemas/progress.zod";
import type { WorldId } from "../schemas/world.zod";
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
  return {
    mode: a.mode,
    stars: Math.max(a.stars, b.stars) as 1 | 2 | 3,
    score: Math.max(a.score, b.score),
    commands: Math.min(a.commands, b.commands),
    steps: Math.min(a.steps, b.steps),
    probesUsed: Math.min(a.probesUsed, b.probesUsed),
    runicSeals: Array.from(new Set([...(a.runicSeals ?? []), ...(b.runicSeals ?? [])])),
    ...(bestSeal ? { sealEarned: bestSeal } : {}),
    completedAt: a.completedAt >= b.completedAt ? a.completedAt : b.completedAt,
  };
}

/**
 * Losslessly merges a local and remote ProgressSave, keeping the best stars,
 * scores, fewest commands/steps/time, union of runes/seals, daily history, and unlocked worlds.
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

  const lastPlayedDate =
    local.streak.lastPlayedDate && remote.streak.lastPlayedDate
      ? local.streak.lastPlayedDate >= remote.streak.lastPlayedDate
        ? local.streak.lastPlayedDate
        : remote.streak.lastPlayedDate
      : (local.streak.lastPlayedDate ?? remote.streak.lastPlayedDate);

  const combined: ProgressSave = {
    version: CURRENT_SAVE_VERSION,
    worlds: mergedWorlds,
    levels: mergedLevels,
    streak: {
      count: Math.max(local.streak.count, remote.streak.count),
      freezes: Math.max(local.streak.freezes, remote.streak.freezes),
      ...(lastPlayedDate ? { lastPlayedDate } : {}),
    },
    unlockedCosmetics: Array.from(
      new Set([...remote.unlockedCosmetics, ...local.unlockedCosmetics]),
    ),
    equippedCosmetics: {
      ...remote.equippedCosmetics,
      ...local.equippedCosmetics,
    },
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
  };

  const { achievements } = evaluateAchievements(combined);
  return {
    ...combined,
    achievements,
  };
}

/**
 * Computes aggregate leaderboard stats (points, stars, completed levels, runic seals)
 * deterministically from a ProgressSave.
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

  return {
    totalPoints,
    totalStars,
    completedLevels,
    runicSealsCount,
  };
}
