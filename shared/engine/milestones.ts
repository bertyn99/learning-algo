import type { Level, LocalizedText, RunicSealKind } from "../schemas/level.zod";
import type { LevelProgress } from "../schemas/progress.zod";

export type CosmeticSlot = "scarf" | "eyes" | "crown";

export interface CosmeticDefinition {
  id: string;
  slot: CosmeticSlot;
  label: LocalizedText;
  colorHex: string;
}

export interface MilestoneChestDefinition {
  levelId: number;
  label: LocalizedText;
  cosmeticId: string;
  freezesGranted: number;
}

export interface ZeigarnikSealHint {
  sealKind: RunicSealKind;
  delta: number;
}

export const COSMETIC_CATALOG: Record<string, CosmeticDefinition> = {
  "scarf-seafoam": {
    id: "scarf-seafoam",
    slot: "scarf",
    label: { fr: "Écharpe Écume", en: "Seafoam Scarf" },
    colorHex: "#8CE5C6",
  },
  "scarf-ember": {
    id: "scarf-ember",
    slot: "scarf",
    label: { fr: "Écharpe de Braise", en: "Ember Scarf" },
    colorHex: "#F59E0B",
  },
  "eyes-astral": {
    id: "eyes-astral",
    slot: "eyes",
    label: { fr: "Regard Astral", en: "Astral Eyes" },
    colorHex: "#C084FC",
  },
  "scarf-jade": {
    id: "scarf-jade",
    slot: "scarf",
    label: { fr: "Écharpe de Jade", en: "Jade Scarf" },
    colorHex: "#34D399",
  },
  "eyes-rose": {
    id: "eyes-rose",
    slot: "eyes",
    label: { fr: "Regard d'Écho", en: "Echo Eyes" },
    colorHex: "#FB7185",
  },
  "scarf-gold": {
    id: "scarf-gold",
    slot: "scarf",
    label: { fr: "Écharpe Solaire", en: "Solar Scarf" },
    colorHex: "#FBBF24",
  },
  "crown-eternal": {
    id: "crown-eternal",
    slot: "crown",
    label: { fr: "Couronne Runique Éternelle", en: "Eternal Rune Crown" },
    colorHex: "#FDE047",
  },
};

export const MILESTONE_CHESTS: readonly MilestoneChestDefinition[] = [
  {
    levelId: 6,
    label: { fr: "Coffre Abyssal", en: "Abyssal Chest" },
    cosmeticId: "scarf-seafoam",
    freezesGranted: 1,
  },
  {
    levelId: 12,
    label: { fr: "Coffre de Braise", en: "Ember Chest" },
    cosmeticId: "scarf-ember",
    freezesGranted: 1,
  },
  {
    levelId: 18,
    label: { fr: "Coffre Astral", en: "Astral Chest" },
    cosmeticId: "eyes-astral",
    freezesGranted: 1,
  },
  {
    levelId: 24,
    label: { fr: "Coffre de Jade", en: "Jade Chest" },
    cosmeticId: "scarf-jade",
    freezesGranted: 1,
  },
  {
    levelId: 30,
    label: { fr: "Coffre d'Écho", en: "Echo Chest" },
    cosmeticId: "eyes-rose",
    freezesGranted: 1,
  },
  {
    levelId: 36,
    label: { fr: "Coffre de la Citadelle", en: "Citadel Chest" },
    cosmeticId: "scarf-gold",
    freezesGranted: 1,
  },
  {
    levelId: 40,
    label: { fr: "Relique du Maître", en: "Master's Relic" },
    cosmeticId: "crown-eternal",
    freezesGranted: 2,
  },
];

export function getMilestoneChestForLevel(levelId: number): MilestoneChestDefinition | undefined {
  return MILESTONE_CHESTS.find((chest) => chest.levelId === levelId);
}

/**
 * Returns a Zeigarnik badge payload when a cleared level is 1-2 runes away
 * from an uncollected `compact` or `architect` seal.
 */
export function getZeigarnikSealHint(
  level: Level,
  progress: LevelProgress | undefined,
): ZeigarnikSealHint | null {
  if (!progress) {
    return null;
  }

  const earned = new Set(progress.runicSeals ?? []);
  let best: ZeigarnikSealHint | null = null;

  for (const rule of level.sealRules) {
    if (earned.has(rule.kind) || rule.maxCommands === undefined) {
      continue;
    }
    const delta = progress.bestCommands - rule.maxCommands;
    if (delta >= 1 && delta <= 2 && (!best || delta < best.delta)) {
      best = { sealKind: rule.kind, delta };
    }
  }

  return best;
}
