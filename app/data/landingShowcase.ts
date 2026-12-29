import type { Level, LocalizedText } from "#shared/schemas/level.zod";
import type { WorldId } from "#shared/schemas/world.zod";

export const CAMPAIGN_LEVEL_COUNT = 40;
export const MAX_CAMPAIGN_STARS = CAMPAIGN_LEVEL_COUNT * 3;

export interface WorldEntryStub {
  worldId: WorldId;
  levelId: number;
  levelTitle: LocalizedText;
}

/**
 * Lightweight static subset of Level 3 for the landing page isometric hero preview.
 * Avoids importing the full 250 KB `levels.json` dataset into the `/` route bundle.
 * Verified against `app/data/levels.json` by `tests/unit/engine/landing-showcase.test.ts`.
 */
export const HERO_SHOWCASE_LEVEL: Level = {
  schemaVersion: 2,
  id: 3,
  code: "1.3",
  title: { fr: "Sentier Brisé", en: "Broken Trail" },
  description: {
    fr: "Répare le programme cassé grâce au débogueur temporel.",
    en: "Fix the broken program using the time-travel debugger.",
  },
  worldId: "abyssal-sanctum",
  topology: {
    archetype: "multi-floor",
    lanes: 1,
    floors: 2,
    gridWidth: 4,
    gridHeight: 1,
  },
  layout: [
    { x: 0, y: 0, floor: 0, type: "ground", height: 0, strictGate: true, probeMode: false },
    { x: 1, y: 0, floor: 0, type: "ground", height: 1, strictGate: true, probeMode: false },
    { x: 2, y: 0, floor: 1, type: "ground", height: 2, strictGate: true, probeMode: false },
    { x: 3, y: 0, floor: 1, type: "ground", height: 2, strictGate: true, probeMode: false },
  ],
  start: { x: 0, y: 0, floor: 0, dir: "E" },
  goals: [{ id: "g1", x: 3, y: 0, floor: 1, initialLit: false, targetLit: true, optional: false }],
  lightMode: "ignite_only",
  winCondition: { mode: "all_lit" },
  availableBlocks: ["MOVE", "TURN_L", "TURN_R", "JUMP", "LIGHT"],
  maxCommands: 8,
  parCommands: 4,
  parSteps: 4,
  sealRules: [
    {
      kind: "compact",
      maxCommands: 4,
      tooltip: { fr: "4 blocs", en: "4 blocks" },
    },
  ],
  hints: [],
  sampleSolutions: [
    {
      tier: "compact",
      program: {
        main: [
          { id: "1", type: "COMMAND", command: "JUMP" },
          { id: "2", type: "COMMAND", command: "JUMP" },
          { id: "3", type: "COMMAND", command: "MOVE" },
          { id: "4", type: "COMMAND", command: "LIGHT" },
        ],
      },
    },
  ],
};

export const WORLD_ENTRY_STUBS: readonly WorldEntryStub[] = [
  {
    worldId: "abyssal-sanctum",
    levelId: 1,
    levelTitle: { fr: "Première Lueur", en: "First Glimmer" },
  },
  {
    worldId: "ember-forge",
    levelId: 7,
    levelTitle: { fr: "Couloir de Braise", en: "Molten Corridor" },
  },
  {
    worldId: "astral-observatory",
    levelId: 13,
    levelTitle: { fr: "Filtre Stellaire", en: "Starlight Filter" },
  },
  {
    worldId: "sunken-jade",
    levelId: 19,
    levelTitle: { fr: "Cristal de Mémoire", en: "Crystal of Memory" },
  },
  {
    worldId: "echo-caverns",
    levelId: 25,
    levelTitle: { fr: "La Porte des Murmures", en: "The Whisper Gate" },
  },
  {
    worldId: "runestone-citadel",
    levelId: 31,
    levelTitle: { fr: "Le Sort Réutilisable", en: "The Reusable Spell" },
  },
  {
    worldId: "masters-sanctum",
    levelId: 37,
    levelTitle: { fr: "La Spirale Infinie", en: "The Infinite Spiral" },
  },
];
