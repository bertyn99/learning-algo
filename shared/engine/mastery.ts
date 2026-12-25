import type { BigOSeal, BlackBoxMode } from "../schemas/level.zod";
import type { ConceptId, ConceptMasteryEntry, ProgressSave } from "../schemas/progress.zod";
import type { WorldId } from "../schemas/world.zod";
import { shiftDateKey } from "./daily";

export interface ConceptDefinition {
  id: ConceptId;
  worldId: WorldId;
  icon: string;
  label: { fr: string; en: string };
  dailyTemplate: BlackBoxMode;
}

export const CONCEPT_CATALOG: readonly ConceptDefinition[] = [
  {
    id: "movement_jump",
    worldId: "abyssal-sanctum",
    icon: "i-ph-footprints-bold",
    label: { fr: "Orientation & Saut", en: "Movement & Jump" },
    dailyTemplate: "reverse_replay",
  },
  {
    id: "switch_door",
    worldId: "abyssal-sanctum",
    icon: "i-ph-toggle-right-bold",
    label: { fr: "Interrupteurs & Portes", en: "Switches & Doors" },
    dailyTemplate: "reverse_replay",
  },
  {
    id: "fixed_loop",
    worldId: "ember-forge",
    icon: "i-ph-arrows-clockwise-bold",
    label: { fr: "Boucles Répéter", en: "Repeat Loops" },
    dailyTemplate: "reverse_replay",
  },
  {
    id: "if_rune",
    worldId: "astral-observatory",
    icon: "i-ph-git-branch-bold",
    label: { fr: "Conditions Si Rune", en: "If Rune Branching" },
    dailyTemplate: "reverse_replay",
  },
  {
    id: "memory_vars",
    worldId: "sunken-jade",
    icon: "i-ph-cube-transparent-bold",
    label: { fr: "Cristaux Mémoire [A]", en: "Memory Crystals [A]" },
    dailyTemplate: "veiled_sanctum",
  },
  {
    id: "while_loop",
    worldId: "sunken-jade",
    icon: "i-ph-infinity-bold",
    label: { fr: "Boucles Tant que", en: "While Loops" },
    dailyTemplate: "veiled_sanctum",
  },
  {
    id: "voice_io",
    worldId: "echo-caverns",
    icon: "i-ph-waveform-bold",
    label: { fr: "Échos & Dialogue", en: "Echoes & Dialogue" },
    dailyTemplate: "echo_probe",
  },
  {
    id: "proc_params",
    worldId: "runestone-citadel",
    icon: "i-ph-function-bold",
    label: { fr: "Procédures P1(n)", en: "Procedures P1(n)" },
    dailyTemplate: "reverse_replay",
  },
  {
    id: "binary_probe",
    worldId: "masters-sanctum",
    icon: "i-ph-binary-bold",
    label: { fr: "Sondage & Recherche", en: "Probing & Binary Search" },
    dailyTemplate: "echo_probe",
  },
];

/** Leitner-5 review intervals in calendar days for boxes 1..5 */
export const LEITNER_INTERVALS_DAYS: Record<number, number> = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30,
};

export const MAX_DAILY_ECHO_REVIEWS = 2;

export function getConceptById(id: ConceptId): ConceptDefinition | undefined {
  return CONCEPT_CATALOG.find((c) => c.id === id);
}

/**
 * Maps a campaign level (1..40) or Black-Box mode to its primary algorithmic concept.
 */
export function inferConceptForLevel(params: {
  levelId?: number;
  worldId?: WorldId;
  blackBoxMode?: BlackBoxMode;
}): ConceptId {
  if (params.blackBoxMode === "veiled_sanctum") {
    return "memory_vars";
  }
  if (params.blackBoxMode === "echo_probe") {
    return "binary_probe";
  }
  if (params.blackBoxMode === "reverse_replay") {
    return "if_rune";
  }

  const id = params.levelId;
  if (typeof id === "number" && id >= 1 && id <= 40) {
    if (id <= 3) return "movement_jump";
    if (id <= 6) return "switch_door";
    if (id <= 12) return "fixed_loop";
    if (id <= 18) return "if_rune";
    if (id <= 21) return "memory_vars";
    if (id <= 24) return "while_loop";
    if (id <= 30) return "voice_io";
    if (id <= 36) return "proc_params";
    return "binary_probe";
  }

  switch (params.worldId) {
    case "ember-forge":
      return "fixed_loop";
    case "astral-observatory":
      return "if_rune";
    case "sunken-jade":
      return "memory_vars";
    case "echo-caverns":
      return "voice_io";
    case "runestone-citadel":
      return "proc_params";
    case "masters-sanctum":
      return "binary_probe";
    case "abyssal-sanctum":
    default:
      return "movement_jump";
  }
}

/**
 * Applies a Leitner-5 review outcome (win or fail) to a concept mastery entry.
 * Clean spaced wins (on a later calendar day) promote the concept by 1 box (up to 5).
 * First-ever wins start at box 1 (due tomorrow) and repeat same-day clean wins do not
 * fast-track box progression; repeated fails demote to box 1.
 */
export function updateConceptMastery(
  current: ConceptMasteryEntry | undefined,
  outcome: "win" | "fail",
  todayKey: string,
): ConceptMasteryEntry {
  const prevBox = current?.box ?? 1;
  const prevFails = current?.recentFails ?? 0;
  const prevWins = current?.masteryWins ?? 0;

  if (outcome === "win") {
    if (!current) {
      return {
        box: 1,
        lastReviewedDate: todayKey,
        nextReviewDate: shiftDateKey(todayKey, LEITNER_INTERVALS_DAYS[1] ?? 1),
        recentFails: 0,
        masteryWins: 1,
      };
    }

    // Same-day spacing cooldown: prevent farming box 1 -> 5 in one session.
    if (current.lastReviewedDate === todayKey) {
      if (current.recentFails > 0) {
        const interval = LEITNER_INTERVALS_DAYS[prevBox] ?? 1;
        return {
          box: prevBox,
          lastReviewedDate: todayKey,
          nextReviewDate: shiftDateKey(todayKey, interval),
          recentFails: 0,
          masteryWins: prevWins + 1,
        };
      }
      return { ...current };
    }

    const nextBox = Math.min(5, prevBox + 1);
    const interval = LEITNER_INTERVALS_DAYS[nextBox] ?? 1;
    return {
      box: nextBox,
      lastReviewedDate: todayKey,
      nextReviewDate: shiftDateKey(todayKey, interval),
      recentFails: 0,
      masteryWins: prevWins + 1,
    };
  }

  const nextFails = prevFails + 1;
  const nextBox = nextFails >= 2 ? 1 : Math.max(1, prevBox - 1);
  return {
    box: nextBox,
    lastReviewedDate: todayKey,
    nextReviewDate: todayKey,
    recentFails: nextFails,
    masteryWins: prevWins,
  };
}

export interface DueEchoReview {
  conceptId: ConceptId;
  definition: ConceptDefinition;
  entry: ConceptMasteryEntry;
  reason: "hesitation" | "due";
}

/**
 * Returns the single highest-priority Echo Review concept due today (never a daunting backlog).
 * Prioritizes concepts with recent hesitation (`recentFails >= 2`), then lowest Leitner box,
 * then oldest `nextReviewDate`.
 */
export function getNextDueEchoReview(save: ProgressSave, todayKey: string): DueEchoReview | null {
  const clearedToday = save.echoHistory?.[todayKey] ?? [];
  if (clearedToday.length >= MAX_DAILY_ECHO_REVIEWS) {
    return null;
  }

  const candidates: DueEchoReview[] = [];
  for (const def of CONCEPT_CATALOG) {
    const entry = save.conceptMastery?.[def.id];
    if (!entry) continue;
    if (clearedToday.includes(def.id)) continue;

    const isHesitating = entry.recentFails >= 2;
    const isDue = entry.nextReviewDate <= todayKey && entry.box <= 3;
    if (!isHesitating && !isDue) continue;

    candidates.push({
      conceptId: def.id,
      definition: def,
      entry,
      reason: isHesitating ? "hesitation" : "due",
    });
  }

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((a, b) => {
    if (a.reason !== b.reason) {
      return a.reason === "hesitation" ? -1 : 1;
    }
    if (a.entry.recentFails !== b.entry.recentFails) {
      return b.entry.recentFails - a.entry.recentFails;
    }
    if (a.entry.box !== b.entry.box) {
      return a.entry.box - b.entry.box;
    }
    return a.entry.nextReviewDate.localeCompare(b.entry.nextReviewDate);
  });

  return candidates[0] ?? null;
}

// ---------------------------------------------------------------------------
// Ascending Archeologist / Rune Researcher Mastery Ranks (Single Identity Badge)
// ---------------------------------------------------------------------------

export interface MasteryRankDefinition {
  tier: number;
  id: string;
  icon: string;
  colorHex: string;
  title: { fr: string; en: string };
  requirements: {
    minLevels: number;
    minConcepts: number;
    minBigOSeals: number;
    minHighSeals?: number;
  };
}

export const MASTERY_RANKS: readonly MasteryRankDefinition[] = [
  {
    tier: 1,
    id: "ruin-novice",
    icon: "i-ph-compass-bold",
    colorHex: "#94A3B8",
    title: { fr: "Novice des Vestiges", en: "Ruin Novice" },
    requirements: { minLevels: 0, minConcepts: 0, minBigOSeals: 0 },
  },
  {
    tier: 2,
    id: "glyph-decoder",
    icon: "i-ph-magnifying-glass-bold",
    colorHex: "#8CE5C6",
    title: { fr: "Déchiffreur", en: "Glyph Decoder" },
    requirements: { minLevels: 3, minConcepts: 2, minBigOSeals: 0 },
  },
  {
    tier: 3,
    id: "runic-cartographer",
    icon: "i-ph-map-trifold-bold",
    colorHex: "#38BDF8",
    title: { fr: "Cartographe Runique", en: "Runic Cartographer" },
    requirements: { minLevels: 8, minConcepts: 3, minBigOSeals: 0 },
  },
  {
    tier: 4,
    id: "seal-scholar",
    icon: "i-ph-scroll-bold",
    colorHex: "#34D399",
    title: { fr: "Érudit des Sceaux", en: "Seal Scholar" },
    requirements: { minLevels: 15, minConcepts: 4, minBigOSeals: 1 },
  },
  {
    tier: 5,
    id: "astral-excavator",
    icon: "i-ph-planet-bold",
    colorHex: "#C084FC",
    title: { fr: "Excavateur Astral", en: "Astral Excavator" },
    requirements: { minLevels: 22, minConcepts: 5, minBigOSeals: 2 },
  },
  {
    tier: 6,
    id: "sanctum-curator",
    icon: "i-ph-bank-bold",
    colorHex: "#F59E0B",
    title: { fr: "Conservateur du Sanctuaire", en: "Sanctum Curator" },
    requirements: { minLevels: 30, minConcepts: 6, minBigOSeals: 3 },
  },
  {
    tier: 7,
    id: "master-archaeologist",
    icon: "i-ph-diamond-bold",
    colorHex: "#FBBF24",
    title: { fr: "Maître Archéologue", en: "Master Archaeologist" },
    requirements: { minLevels: 36, minConcepts: 7, minBigOSeals: 4, minHighSeals: 1 },
  },
  {
    tier: 8,
    id: "keeper-of-algorune",
    icon: "i-ph-crown-bold",
    colorHex: "#E0F2FE",
    title: { fr: "Gardien d'Algorune", en: "Keeper of Algorune" },
    requirements: { minLevels: 40, minConcepts: 8, minBigOSeals: 5, minHighSeals: 2 },
  },
];

export interface MasteryRankSummary {
  current: MasteryRankDefinition;
  next: MasteryRankDefinition | null;
  progressRatio: number;
  metrics: {
    completedLevels: number;
    masteredConcepts: number;
    bigOSeals: number;
    highBigOSeals: number;
  };
}

function isHighBigOSeal(seal: BigOSeal | undefined): boolean {
  return seal === "O(1)" || seal === "O(log n)";
}

/**
 * Computes the player's ascending Archaeologist / Rune Researcher mastery rank
 * purely from demonstrated breadth, concept mastery, and Big-O seals (never grindable XP).
 */
export function computeMasteryRank(save: ProgressSave): MasteryRankSummary {
  let completedLevels = 0;
  let bigOSeals = 0;
  let highBigOSeals = 0;

  for (const [k, entry] of Object.entries(save.levels)) {
    const id = Number(k);
    if (!Number.isFinite(id) || id < 1 || id > 40) continue;
    completedLevels += 1;
    if (entry.sealEarned) {
      bigOSeals += 1;
      if (isHighBigOSeal(entry.sealEarned)) {
        highBigOSeals += 1;
      }
    }
  }

  for (const entry of Object.values(save.dailyHistory ?? {})) {
    if (entry.sealEarned) {
      bigOSeals += 1;
      if (isHighBigOSeal(entry.sealEarned)) {
        highBigOSeals += 1;
      }
    }
  }

  let masteredConcepts = 0;
  for (const def of CONCEPT_CATALOG) {
    const entry = save.conceptMastery?.[def.id];
    if (entry && (entry.box >= 2 || (entry.masteryWins >= 1 && entry.recentFails === 0))) {
      masteredConcepts += 1;
    }
  }

  let currentIndex = 0;
  for (let i = 0; i < MASTERY_RANKS.length; i += 1) {
    const rank = MASTERY_RANKS[i]!;
    const req = rank.requirements;
    const meetsAll =
      completedLevels >= req.minLevels &&
      masteredConcepts >= req.minConcepts &&
      bigOSeals >= req.minBigOSeals &&
      highBigOSeals >= (req.minHighSeals ?? 0);
    if (meetsAll) {
      currentIndex = i;
    } else {
      break;
    }
  }

  const current = MASTERY_RANKS[currentIndex]!;
  const next = MASTERY_RANKS[currentIndex + 1] ?? null;

  let progressRatio = 1;
  if (next) {
    const req = next.requirements;
    const parts: number[] = [
      req.minLevels > 0 ? Math.min(1, completedLevels / req.minLevels) : 1,
      req.minConcepts > 0 ? Math.min(1, masteredConcepts / req.minConcepts) : 1,
      req.minBigOSeals > 0 ? Math.min(1, bigOSeals / req.minBigOSeals) : 1,
    ];
    if (req.minHighSeals && req.minHighSeals > 0) {
      parts.push(Math.min(1, highBigOSeals / req.minHighSeals));
    }
    progressRatio = Math.round((parts.reduce((s, p) => s + p, 0) / parts.length) * 100) / 100;
  }

  return {
    current,
    next,
    progressRatio,
    metrics: {
      completedLevels,
      masteredConcepts,
      bigOSeals,
      highBigOSeals,
    },
  };
}
