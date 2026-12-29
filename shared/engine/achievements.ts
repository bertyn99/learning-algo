import type { AchievementUnlock, ProgressSave } from "../schemas/progress.zod";

export type AchievementTier = "bronze" | "silver" | "gold" | "mythic";

export type AchievementId =
  | "first_spark"
  | "first_loop"
  | "condition_weaver"
  | "crystal_keeper"
  | "voice_whisperer"
  | "par_master"
  | "star_collector"
  | "rune_scholar"
  | "streak_keeper"
  | "world_1_clear"
  | "world_2_clear"
  | "world_3_clear"
  | "world_4_clear"
  | "world_5_clear"
  | "world_6_clear"
  | "world_7_clear"
  | "grand_archmage";

export interface AchievementDefinition {
  id: AchievementId;
  icon: string;
  tier: AchievementTier;
  title: { fr: string; en: string };
  description: { fr: string; en: string };
  getProgress: (save: ProgressSave) => { current: number; target: number };
}

function completedIds(save: ProgressSave): number[] {
  return Object.keys(save.levels)
    .map((k) => Number(k))
    .filter((id) => Number.isFinite(id) && id >= 1 && id <= 40);
}

function countRangeCompleted(save: ProgressSave, minId: number, maxId: number): number {
  let count = 0;
  for (let id = minId; id <= maxId; id++) {
    if (save.levels[String(id)]) {
      count += 1;
    }
  }
  return count;
}

function countThreeStarLevels(save: ProgressSave): number {
  let count = 0;
  for (const [k, entry] of Object.entries(save.levels)) {
    const id = Number(k);
    if (Number.isFinite(id) && id >= 1 && id <= 40 && entry.stars >= 3) {
      count += 1;
    }
  }
  return count;
}

function countTotalStars(save: ProgressSave): number {
  let total = 0;
  for (const [k, entry] of Object.entries(save.levels)) {
    const id = Number(k);
    if (Number.isFinite(id) && id >= 1 && id <= 40) {
      total += entry.stars;
    }
  }
  return total;
}

function countTotalRunicSeals(save: ProgressSave): number {
  let total = 0;
  for (const [k, entry] of Object.entries(save.levels)) {
    const id = Number(k);
    if (Number.isFinite(id) && id >= 1 && id <= 40) {
      total += entry.runicSeals?.length ?? 0;
    }
  }
  return total;
}

export const ACHIEVEMENT_CATALOG: readonly AchievementDefinition[] = [
  {
    id: "first_spark",
    icon: "i-ph-sparkle-bold",
    tier: "bronze",
    title: { fr: "Première Étincelle", en: "First Spark" },
    description: { fr: "Terminer ton tout premier niveau.", en: "Complete your very first level." },
    getProgress: (save) => ({ current: Math.min(1, completedIds(save).length), target: 1 }),
  },
  {
    id: "first_loop",
    icon: "i-ph-arrows-clockwise-bold",
    tier: "bronze",
    title: { fr: "Première Boucle", en: "First Loop" },
    description: {
      fr: "Maîtriser une boucle dans la Forge de Braise (niveaux 7 à 12).",
      en: "Master a loop level in the Ember Forge (levels 7–12).",
    },
    getProgress: (save) => ({ current: Math.min(1, countRangeCompleted(save, 7, 12)), target: 1 }),
  },
  {
    id: "condition_weaver",
    icon: "i-ph-git-branch-bold",
    tier: "silver",
    title: { fr: "Tisseur de Conditions", en: "Condition Weaver" },
    description: {
      fr: "Résoudre un niveau de branchement conditionnel (niveaux 13 à 18).",
      en: "Solve a conditional branching level (levels 13–18).",
    },
    getProgress: (save) => ({ current: Math.min(1, countRangeCompleted(save, 13, 18)), target: 1 }),
  },
  {
    id: "crystal_keeper",
    icon: "i-ph-cube-transparent-bold",
    tier: "silver",
    title: { fr: "Gardien des Variables", en: "Crystal Keeper" },
    description: {
      fr: "Manipuler les registres mémoire [A]/[B] (niveaux 19 à 24).",
      en: "Manipulate memory registers [A]/[B] (levels 19–24).",
    },
    getProgress: (save) => ({ current: Math.min(1, countRangeCompleted(save, 19, 24)), target: 1 }),
  },
  {
    id: "voice_whisperer",
    icon: "i-ph-microphone-stage-bold",
    tier: "silver",
    title: { fr: "Murmure des Runes", en: "Voice Whisperer" },
    description: {
      fr: "Réussir un niveau d'entrée vocale ou texte (niveaux 25 à 30).",
      en: "Clear a voice or text input level (levels 25–30).",
    },
    getProgress: (save) => ({ current: Math.min(1, countRangeCompleted(save, 25, 30)), target: 1 }),
  },
  {
    id: "par_master",
    icon: "i-ph-seal-check-bold",
    tier: "gold",
    title: { fr: "Maître du Par", en: "Par Master" },
    description: {
      fr: "Obtenir 3 étoiles sur au moins 5 niveaux.",
      en: "Earn 3 stars on at least 5 levels.",
    },
    getProgress: (save) => ({ current: Math.min(5, countThreeStarLevels(save)), target: 5 }),
  },
  {
    id: "star_collector",
    icon: "i-ph-star-bold",
    tier: "gold",
    title: { fr: "Collectionneur d'Étoiles", en: "Star Collector" },
    description: {
      fr: "Cumuler 30 étoiles à travers les sanctuaires.",
      en: "Collect 30 total stars across all sanctums.",
    },
    getProgress: (save) => ({ current: Math.min(30, countTotalStars(save)), target: 30 }),
  },
  {
    id: "rune_scholar",
    icon: "i-ph-diamond-bold",
    tier: "gold",
    title: { fr: "Érudit Runique", en: "Rune Scholar" },
    description: {
      fr: "Débloquer 10 sceaux runiques d'optimisation.",
      en: "Earn 10 optimization runic seals.",
    },
    getProgress: (save) => ({ current: Math.min(10, countTotalRunicSeals(save)), target: 10 }),
  },
  {
    id: "streak_keeper",
    icon: "i-ph-flame-bold",
    tier: "silver",
    title: { fr: "Flamme Assidue", en: "Streak Keeper" },
    description: {
      fr: "Jouer 3 jours de suite.",
      en: "Keep a 3-day coding streak.",
    },
    getProgress: (save) => ({ current: Math.min(3, save.streak.count), target: 3 }),
  },
  {
    id: "world_1_clear",
    icon: "i-ph-compass-bold",
    tier: "gold",
    title: { fr: "Sanctuaire Abyssal", en: "Abyssal Sanctum Clear" },
    description: {
      fr: "Terminer les 6 niveaux du Sanctuaire Abyssal (1–6).",
      en: "Complete all 6 levels of Abyssal Sanctum (1–6).",
    },
    getProgress: (save) => ({ current: countRangeCompleted(save, 1, 6), target: 6 }),
  },
  {
    id: "world_2_clear",
    icon: "i-ph-fire-bold",
    tier: "gold",
    title: { fr: "Forge de Braise", en: "Ember Forge Clear" },
    description: {
      fr: "Terminer les 6 niveaux de la Forge de Braise (7–12).",
      en: "Complete all 6 levels of Ember Forge (7–12).",
    },
    getProgress: (save) => ({ current: countRangeCompleted(save, 7, 12), target: 6 }),
  },
  {
    id: "world_3_clear",
    icon: "i-ph-planet-bold",
    tier: "gold",
    title: { fr: "Observatoire Astral", en: "Astral Observatory Clear" },
    description: {
      fr: "Terminer les 6 niveaux de l'Observatoire Astral (13–18).",
      en: "Complete all 6 levels of Astral Observatory (13–18).",
    },
    getProgress: (save) => ({ current: countRangeCompleted(save, 13, 18), target: 6 }),
  },
  {
    id: "world_4_clear",
    icon: "i-ph-diamond-bold",
    tier: "gold",
    title: { fr: "Caveau de Jade", en: "Sunken Jade Vault Clear" },
    description: {
      fr: "Terminer les 6 niveaux du Caveau de Jade (19–24).",
      en: "Complete all 6 levels of Sunken Jade Vault (19–24).",
    },
    getProgress: (save) => ({ current: countRangeCompleted(save, 19, 24), target: 6 }),
  },
  {
    id: "world_5_clear",
    icon: "i-ph-waveform-bold",
    tier: "gold",
    title: { fr: "Cavernes d'Écho", en: "Echo Caverns Clear" },
    description: {
      fr: "Terminer les 6 niveaux des Cavernes d'Écho (25–30).",
      en: "Complete all 6 levels of Echo Caverns (25–30).",
    },
    getProgress: (save) => ({ current: countRangeCompleted(save, 25, 30), target: 6 }),
  },
  {
    id: "world_6_clear",
    icon: "i-ph-castle-turret-bold",
    tier: "gold",
    title: { fr: "Citadelle des Runes", en: "Runestone Citadel Clear" },
    description: {
      fr: "Terminer les 6 niveaux de la Citadelle des Runes (31–36).",
      en: "Complete all 6 levels of Runestone Citadel (31–36).",
    },
    getProgress: (save) => ({ current: countRangeCompleted(save, 31, 36), target: 6 }),
  },
  {
    id: "world_7_clear",
    icon: "i-ph-star-four-bold",
    tier: "mythic",
    title: { fr: "Sanctuaire du Maître", en: "Master's Sanctum Clear" },
    description: {
      fr: "Terminer les 4 épreuves du Sanctuaire du Maître (37–40).",
      en: "Complete all 4 trials of The Master's Sanctum (37–40).",
    },
    getProgress: (save) => ({ current: countRangeCompleted(save, 37, 40), target: 4 }),
  },
  {
    id: "grand_archmage",
    icon: "i-ph-crown-bold",
    tier: "mythic",
    title: { fr: "Grand Archimage", en: "Grand Archmage" },
    description: {
      fr: "Compléter l'intégralité des 40 niveaux d'Algorune.",
      en: "Complete all 40 levels of Algorune.",
    },
    getProgress: (save) => ({ current: countRangeCompleted(save, 1, 40), target: 40 }),
  },
];

export function getAchievementById(id: string): AchievementDefinition | undefined {
  return ACHIEVEMENT_CATALOG.find((item) => item.id === id);
}

/**
 * Losslessly merges two achievement unlock lists, keeping the earliest unlock timestamp per badge.
 */
export function mergeAchievements(
  a: readonly AchievementUnlock[] | undefined,
  b: readonly AchievementUnlock[] | undefined,
): AchievementUnlock[] {
  const map = new Map<string, string>();
  for (const item of [...(a ?? []), ...(b ?? [])]) {
    const prev = map.get(item.id);
    if (!prev || item.unlockedAt < prev) {
      map.set(item.id, item.unlockedAt);
    }
  }
  return Array.from(map.entries())
    .map(([id, unlockedAt]) => ({ id, unlockedAt }))
    .sort((x, y) => x.unlockedAt.localeCompare(y.unlockedAt));
}

/**
 * Evaluates all badges against a ProgressSave and returns the full merged unlock list
 * plus any badge IDs that were newly unlocked by this evaluation.
 */
export function evaluateAchievements(
  save: ProgressSave,
  nowIso = new Date().toISOString(),
): { achievements: AchievementUnlock[]; newlyUnlocked: AchievementId[] } {
  const existingMap = new Map<string, string>(
    (save.achievements ?? []).map((item) => [item.id, item.unlockedAt]),
  );
  const newlyUnlocked: AchievementId[] = [];

  for (const def of ACHIEVEMENT_CATALOG) {
    if (existingMap.has(def.id)) {
      continue;
    }
    const { current, target } = def.getProgress(save);
    if (current >= target) {
      existingMap.set(def.id, nowIso);
      newlyUnlocked.push(def.id);
    }
  }

  const achievements = Array.from(existingMap.entries())
    .map(([id, unlockedAt]) => ({ id, unlockedAt }))
    .sort((x, y) => x.unlockedAt.localeCompare(y.unlockedAt));

  return { achievements, newlyUnlocked };
}
