import { z } from "zod";
import { BigOSealSchema } from "./level.zod";
import { WorldIdSchema } from "./world.zod";

export const CURRENT_SAVE_VERSION = 1;

export const LevelProgressSchema = z.object({
  stars: z.number().int().min(1).max(3),
  bestScore: z.number().int().min(0),
  bestCommands: z.number().int().min(1),
  bestSteps: z.number().int().min(0),
  bestTimeSec: z.number().min(0),
  sealEarned: BigOSealSchema.optional(),
  updatedAt: z.string(),
});

export const WorldProgressSchema = z.object({
  unlocked: z.boolean(),
  completedLevels: z.number().int().min(0),
});

export const StreakProgressSchema = z.object({
  count: z.number().int().min(0).default(0),
  lastPlayedDate: z.string().optional(),
  freezes: z.number().int().min(0).default(0),
});

export const ProgressSaveSchema = z.object({
  version: z.literal(1),
  worlds: z.partialRecord(WorldIdSchema, WorldProgressSchema).default({}),
  levels: z.record(z.string(), LevelProgressSchema).default({}),
  streak: StreakProgressSchema.default({ count: 0, freezes: 0 }),
  unlockedCosmetics: z.array(z.string()).default([]),
  claimedChests: z.array(z.number().int()).default([]),
});

export type LevelProgress = z.infer<typeof LevelProgressSchema>;
export type WorldProgress = z.infer<typeof WorldProgressSchema>;
export type StreakProgress = z.infer<typeof StreakProgressSchema>;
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
    claimedChests: [],
  };
}

/**
 * Validates and migrates an unknown persisted save payload to the current schema version.
 */
export function migrateProgress(raw: unknown): MigrateProgressResult {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, reason: "invalid" };
  }

  if ("version" in raw && typeof raw.version === "number" && raw.version > CURRENT_SAVE_VERSION) {
    return { ok: false, reason: "newer_version" };
  }

  const parsed = ProgressSaveSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, data: parsed.data };
}
