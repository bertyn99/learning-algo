import { z } from "zod";
import { BigOSealSchema, BlackBoxModeSchema, RunicSealKindSchema } from "./level.zod";
import { NarrativeProgressSchema } from "./narrative.zod";
import { LEGACY_WORLD_ID_MAP, WorldIdSchema } from "./world.zod";

export const CURRENT_SAVE_VERSION = 2;

export const LevelProgressSchema = z.object({
  stars: z.number().int().min(1).max(3),
  bestScore: z.number().int().min(0),
  bestCommands: z.number().int().min(1),
  bestSteps: z.number().int().min(0),
  bestTimeSec: z.number().min(0),
  runicSeals: z.array(RunicSealKindSchema).default([]),
  sealEarned: BigOSealSchema.optional(),
  updatedAt: z.string(),
});

export const WorldProgressSchema = z.object({
  unlocked: z.boolean(),
  completedLevels: z.number().int().min(0),
});

export const StreakProgressSchema = z.object({
  count: z.number().int().min(0).default(0),
  longestStreak: z.number().int().min(0).optional(),
  lastPlayedDate: z.string().optional(),
  freezes: z.number().int().min(0).default(0),
});

export const ConceptIdSchema = z.enum([
  "movement_jump",
  "switch_door",
  "fixed_loop",
  "if_rune",
  "memory_vars",
  "while_loop",
  "voice_io",
  "proc_params",
  "binary_probe",
]);

export const ConceptMasteryEntrySchema = z.object({
  box: z.number().int().min(1).max(5).default(1),
  lastReviewedDate: z.string(),
  nextReviewDate: z.string(),
  recentFails: z.number().int().min(0).default(0),
  masteryWins: z.number().int().min(0).default(0),
});

export const AchievementUnlockSchema = z.object({
  id: z.string().min(1),
  unlockedAt: z.string(),
});

export const EquippedCosmeticsSchema = z.object({
  scarf: z.string().optional(),
  eyes: z.string().optional(),
  crown: z.string().optional(),
  updatedAt: z.string().optional(),
});

export const IntroTourProgressSchema = z.object({
  completed: z.boolean().default(false),
  step: z.number().int().min(0).default(0),
  updatedAt: z.string().optional(),
});

export const DailyHistoryEntrySchema = z.object({
  mode: BlackBoxModeSchema,
  stars: z.number().int().min(1).max(3),
  score: z.number().int().min(0),
  commands: z.number().int().min(1),
  steps: z.number().int().min(0),
  probesUsed: z.number().int().min(0).default(0),
  runicSeals: z.array(RunicSealKindSchema).default([]),
  sealEarned: BigOSealSchema.optional(),
  completedAt: z.string(),
});

export const ProgressSaveSchema = z.object({
  version: z.literal(2),
  worlds: z.partialRecord(WorldIdSchema, WorldProgressSchema).default({}),
  levels: z.record(z.string(), LevelProgressSchema).default({}),
  streak: StreakProgressSchema.default({ count: 0, freezes: 0 }),
  unlockedCosmetics: z.array(z.string()).default([]),
  equippedCosmetics: EquippedCosmeticsSchema.default({}),
  claimedChests: z.array(z.number().int()).default([]),
  achievements: z.array(AchievementUnlockSchema).default([]),
  /** Per-user stable salt for deterministic weighted Daily Ruin Trial rolls */
  dailySalt: z.string().min(1).optional(),
  /** Completed Daily Ruin Trial records keyed by local YYYY-MM-DD */
  dailyHistory: z.record(z.string(), DailyHistoryEntrySchema).default({}),
  /** Leitner-5 spaced-repetition state keyed by algorithmic concept */
  conceptMastery: z.partialRecord(ConceptIdSchema, ConceptMasteryEntrySchema).default({}),
  /** Echo Review completions keyed by local YYYY-MM-DD -> concept IDs cleared that day */
  echoHistory: z.record(z.string(), z.array(ConceptIdSchema)).default({}),
  /** Opening Level 1.1 tutorial state (Lumen) synced across devices */
  introTour: IntroTourProgressSchema.optional(),
  /** Lumen narrative progress (G-Sets + LWW choices) synced across devices */
  narrative: NarrativeProgressSchema.optional(),
});

export type ConceptId = z.infer<typeof ConceptIdSchema>;
export type ConceptMasteryEntry = z.infer<typeof ConceptMasteryEntrySchema>;
export type IntroTourProgress = z.infer<typeof IntroTourProgressSchema>;

export type LevelProgress = z.infer<typeof LevelProgressSchema>;
export type WorldProgress = z.infer<typeof WorldProgressSchema>;
export type StreakProgress = z.infer<typeof StreakProgressSchema>;
export type AchievementUnlock = z.infer<typeof AchievementUnlockSchema>;
export type EquippedCosmetics = z.infer<typeof EquippedCosmeticsSchema>;
export type DailyHistoryEntry = z.infer<typeof DailyHistoryEntrySchema>;
export type ProgressSave = z.infer<typeof ProgressSaveSchema>;

export type MigrateProgressResult =
  | { ok: true; data: ProgressSave }
  | { ok: false; reason: "newer_version" | "invalid" };

/**
 * Creates a fresh default progress save matching the current save schema version.
 */
export function createDefaultProgressSave(): ProgressSave {
  return {
    version: CURRENT_SAVE_VERSION,
    worlds: {
      "abyssal-sanctum": { unlocked: true, completedLevels: 0 },
    },
    levels: {},
    streak: {
      count: 0,
      freezes: 0,
    },
    unlockedCosmetics: [],
    equippedCosmetics: {},
    claimedChests: [],
    achievements: [],
    dailyHistory: {},
    conceptMastery: {},
    echoHistory: {},
  };
}

/**
 * Validates and migrates an unknown persisted save payload (v1 or v2) to v2.
 */
export function migrateProgress(raw: unknown): MigrateProgressResult {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, reason: "invalid" };
  }

  const record = raw as Record<string, unknown>;
  if (
    "version" in record &&
    typeof record.version === "number" &&
    record.version > CURRENT_SAVE_VERSION
  ) {
    return { ok: false, reason: "newer_version" };
  }

  const remapWorlds = (rawWorlds: unknown): Record<string, unknown> => {
    if (!rawWorlds || typeof rawWorlds !== "object" || Array.isArray(rawWorlds)) {
      return {};
    }
    const remapped: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawWorlds as Record<string, unknown>)) {
      const canonicalKey =
        k in LEGACY_WORLD_ID_MAP ? LEGACY_WORLD_ID_MAP[k as keyof typeof LEGACY_WORLD_ID_MAP] : k;
      remapped[canonicalKey] = v;
    }
    return remapped;
  };

  const normalized: Record<string, unknown> =
    record.version === 1
      ? {
          ...record,
          version: 2,
          worlds: remapWorlds(record.worlds),
          levels:
            record.levels && typeof record.levels === "object" && !Array.isArray(record.levels)
              ? Object.fromEntries(
                  Object.entries(record.levels as Record<string, unknown>).map(([k, v]) => [
                    k,
                    v && typeof v === "object" && !Array.isArray(v)
                      ? { runicSeals: [], ...(v as Record<string, unknown>) }
                      : v,
                  ]),
                )
              : {},
        }
      : record;

  const parsed = ProgressSaveSchema.safeParse(normalized);
  if (!parsed.success) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, data: parsed.data };
}
