import type { WorldId, WorldTheme } from "~/types/game";
import { LEGACY_WORLD_ID_MAP } from "#shared/schemas/world.zod";

/**
 * Catalogue des sept mondes antiques (6 mondes de campagne + Sanctuaire du Maître).
 */
export const WORLDS: Record<WorldId, WorldTheme> = {
  "abyssal-sanctum": {
    id: "abyssal-sanctum",
    order: 1,
    isBonusAct: false,
    name: { fr: "Sanctuaire Abyssal", en: "Abyssal Sanctum" },
    subtitle: { fr: "Monde 01 // Séquences & Élévation", en: "World 01 // Sequences & Elevation" },
    description: {
      fr: "Monolithes d'ardoise abyssale et veines bioluminescentes menthe.",
      en: "Abyssal slate monoliths and bioluminescent seafoam-mint veins.",
    },
    backgroundImage: "",
    ambientAudioKey: "abyssal_sanctum",
    accentColor: "#8CE5C6",
    secondaryColor: "#C084FC",
    gridLineColor: "rgba(140, 229, 198, 0.16)",
    viewportGlow: "rgba(140, 229, 198, 0.2)",
    tilePalette: {
      topFrom: "#4A5B80",
      topTo: "#2E3A5C",
      topBorder: "rgba(140, 229, 198, 0.35)",
      leftFace: "#252E4C",
      rightFace: "#171D31",
      goalFrom: "#2F3C5A",
      goalTo: "#7C3AED",
      litFrom: "#1C5D55",
      litTo: "#8CE5C6",
    },
  },
  "ember-forge": {
    id: "ember-forge",
    order: 2,
    isBonusAct: false,
    name: { fr: "Forge de Braise", en: "Ember Forge" },
    subtitle: {
      fr: "Monde 02 // Boucles & Dalles Fragiles",
      en: "World 02 // Loops & Cracked Slabs",
    },
    description: {
      fr: "Terrasses de basalte volcanique et conduits d'ambre solaire.",
      en: "Volcanic basalt terraces and molten amber conduits.",
    },
    backgroundImage: "",
    ambientAudioKey: "ember_forge",
    accentColor: "#F59E0B",
    secondaryColor: "#FDE047",
    gridLineColor: "rgba(245, 158, 11, 0.16)",
    viewportGlow: "rgba(245, 158, 11, 0.2)",
    tilePalette: {
      topFrom: "#9E5C3E",
      topTo: "#4A332A",
      topBorder: "rgba(245, 158, 11, 0.36)",
      leftFace: "#38251E",
      rightFace: "#241713",
      goalFrom: "#3B2821",
      goalTo: "#B45309",
      litFrom: "#B45309",
      litTo: "#FDE047",
    },
  },
  "astral-observatory": {
    id: "astral-observatory",
    order: 3,
    isBonusAct: false,
    name: { fr: "Observatoire Astral", en: "Astral Observatory" },
    subtitle: {
      fr: "Monde 03 // Conditions & Lampes d'Éclipse",
      en: "World 03 // Conditions & Eclipse Lamps",
    },
    description: {
      fr: "Monolithes d'obsidienne prune, prismes sensoriels et anneaux astraux.",
      en: "Obsidian-plum monoliths, sensor runes, and astral teleporters.",
    },
    backgroundImage: "",
    ambientAudioKey: "astral_observatory",
    accentColor: "#C084FC",
    secondaryColor: "#38BDF8",
    gridLineColor: "rgba(192, 132, 252, 0.18)",
    viewportGlow: "rgba(192, 132, 252, 0.22)",
    tilePalette: {
      topFrom: "#5C4987",
      topTo: "#352857",
      topBorder: "rgba(192, 132, 252, 0.38)",
      leftFace: "#2B2046",
      rightFace: "#1C1430",
      goalFrom: "#382A57",
      goalTo: "#7E22CE",
      litFrom: "#0369A1",
      litTo: "#38BDF8",
    },
  },
  "sunken-jade": {
    id: "sunken-jade",
    order: 4,
    isBonusAct: false,
    name: { fr: "Caveau de Jade", en: "Sunken Jade Vault" },
    subtitle: {
      fr: "Monde 04 // Variables & Boucles Tant Que",
      en: "World 04 // Variables & While Loops",
    },
    description: {
      fr: "Basalte mousseux, cristaux de mémoire et portails de seuil.",
      en: "Mossy jade basalt, memory crystals, and threshold gates.",
    },
    backgroundImage: "",
    ambientAudioKey: "sunken_jade",
    accentColor: "#34D399",
    secondaryColor: "#E9C46A",
    gridLineColor: "rgba(52, 211, 153, 0.16)",
    viewportGlow: "rgba(52, 211, 153, 0.2)",
    tilePalette: {
      topFrom: "#3E7262",
      topTo: "#244A3E",
      topBorder: "rgba(52, 211, 153, 0.35)",
      leftFace: "#19342C",
      rightFace: "#10221D",
      goalFrom: "#264B40",
      goalTo: "#B68D34",
      litFrom: "#065F46",
      litTo: "#34D399",
    },
  },
  "echo-caverns": {
    id: "echo-caverns",
    order: 5,
    isBonusAct: false,
    name: { fr: "Cavernes d'Écho", en: "Echo Caverns" },
    subtitle: { fr: "Monde 05 // Entrées, Voix & Parole", en: "World 05 // Input, Voice & Speech" },
    description: {
      fr: "Calcaire cristallin, monolithes d'écho et portes des murmures.",
      en: "Bioluminescent crystal caverns, echo monoliths, and whisper gates.",
    },
    backgroundImage: "",
    ambientAudioKey: "echo_caverns",
    accentColor: "#FB7185",
    secondaryColor: "#2DD4BF",
    gridLineColor: "rgba(251, 113, 133, 0.16)",
    viewportGlow: "rgba(251, 113, 133, 0.2)",
    tilePalette: {
      topFrom: "#4B3B5E",
      topTo: "#2B213B",
      topBorder: "rgba(251, 113, 133, 0.38)",
      leftFace: "#211930",
      rightFace: "#151020",
      goalFrom: "#3D2645",
      goalTo: "#BE123C",
      litFrom: "#0F766E",
      litTo: "#2DD4BF",
    },
  },
  "runestone-citadel": {
    id: "runestone-citadel",
    order: 6,
    isBonusAct: false,
    name: { fr: "Citadelle des Runes", en: "Runestone Citadel" },
    subtitle: {
      fr: "Monde 06 // Procédures & Logique Booléenne",
      en: "World 06 // Procedures & Boolean Logic",
    },
    description: {
      fr: "Flèches d'albâtre céleste, procédures paramétrées et grande synthèse.",
      en: "Celestial alabaster spires, parameterized procedures, and grand synthesis.",
    },
    backgroundImage: "",
    ambientAudioKey: "runestone_citadel",
    accentColor: "#FBBF24",
    secondaryColor: "#E0F2FE",
    gridLineColor: "rgba(251, 191, 36, 0.18)",
    viewportGlow: "rgba(251, 191, 36, 0.22)",
    tilePalette: {
      topFrom: "#5A526E",
      topTo: "#342F45",
      topBorder: "rgba(251, 191, 36, 0.38)",
      leftFace: "#272336",
      rightFace: "#1A1726",
      goalFrom: "#42374F",
      goalTo: "#D97706",
      litFrom: "#B45309",
      litTo: "#FDE68A",
    },
  },
  "masters-sanctum": {
    id: "masters-sanctum",
    order: 7,
    isBonusAct: true,
    name: { fr: "Sanctuaire du Maître", en: "The Master's Sanctum" },
    subtitle: {
      fr: "Acte Bonus // Récursion & Recherche Binaire",
      en: "Bonus Act // Recursion & Binary Search",
    },
    description: {
      fr: "Monolithes étoilés flottants réservés aux maîtres des algorithmes.",
      en: "Starlit obsidian monoliths for masters of recursion and O(log n) algorithms.",
    },
    backgroundImage: "",
    ambientAudioKey: "masters_sanctum",
    accentColor: "#A78BFA",
    secondaryColor: "#E0F2FE",
    gridLineColor: "rgba(167, 139, 250, 0.2)",
    viewportGlow: "rgba(167, 139, 250, 0.24)",
    tilePalette: {
      topFrom: "#363A59",
      topTo: "#1E2138",
      topBorder: "rgba(167, 139, 250, 0.42)",
      leftFace: "#15172B",
      rightFace: "#0D0F1C",
      goalFrom: "#292D4F",
      goalTo: "#6D28D9",
      litFrom: "#312E81",
      litTo: "#E0F2FE",
    },
  },
};

export const WORLD_LIST: WorldTheme[] = Object.values(WORLDS).sort((a, b) => a.order - b.order);

/**
 * Resolves a world theme by canonical `WorldId` or legacy world identifier,
 * defaulting to `'abyssal-sanctum'`.
 */
export function getWorldTheme(worldId?: string): WorldTheme {
  if (!worldId) {
    return WORLDS["abyssal-sanctum"];
  }

  if (worldId in WORLDS) {
    return WORLDS[worldId as WorldId];
  }

  if (worldId in LEGACY_WORLD_ID_MAP) {
    const mapped = LEGACY_WORLD_ID_MAP[worldId as keyof typeof LEGACY_WORLD_ID_MAP];
    return WORLDS[mapped];
  }

  return WORLDS["abyssal-sanctum"];
}
