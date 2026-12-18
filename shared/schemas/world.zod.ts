import { z } from "zod";

export const LocalizedTextSchema = z.union([
  z.string(),
  z.object({
    fr: z.string(),
    en: z.string(),
  }),
]);

export const WorldIdSchema = z.enum([
  "abyssal-sanctum",
  "ember-forge",
  "astral-observatory",
  "sunken-jade",
  "echo-caverns",
  "runestone-citadel",
  "masters-sanctum",
]);

export const LEGACY_WORLD_ID_MAP = {
  "cyber-grid": "abyssal-sanctum",
  "plasma-foundry": "ember-forge",
  "quantum-core": "astral-observatory",
  "emerald-matrix": "sunken-jade",
} as const;

export const LegacyWorldIdMap = LEGACY_WORLD_ID_MAP;

export const LegacyWorldIdSchema = z.preprocess(
  (val) =>
    typeof val === "string" && val in LEGACY_WORLD_ID_MAP
      ? LEGACY_WORLD_ID_MAP[val as keyof typeof LEGACY_WORLD_ID_MAP]
      : val,
  WorldIdSchema,
);

export const RuneGlyphSchema = z.enum(["circle", "triangle", "diamond", "hexagon"]);

export const WorldTilePaletteSchema = z.object({
  topFrom: z.string(),
  topTo: z.string(),
  topBorder: z.string(),
  leftFace: z.string(),
  rightFace: z.string(),
  goalFrom: z.string(),
  goalTo: z.string(),
  litFrom: z.string(),
  litTo: z.string(),
});

export const WorldThemeSchema = z.object({
  id: WorldIdSchema,
  order: z.number().int().min(1).max(7),
  isBonusAct: z.boolean().default(false),
  name: LocalizedTextSchema,
  subtitle: LocalizedTextSchema,
  description: LocalizedTextSchema,
  backgroundImage: z.string(),
  ambientAudioKey: z.string(),
  accentColor: z.string(),
  secondaryColor: z.string(),
  gridLineColor: z.string(),
  viewportGlow: z.string(),
  tilePalette: WorldTilePaletteSchema,
});

export type LocalizedText = z.infer<typeof LocalizedTextSchema>;
export type WorldId = z.infer<typeof WorldIdSchema>;
export type RuneGlyph = z.infer<typeof RuneGlyphSchema>;
export type WorldTilePalette = z.infer<typeof WorldTilePaletteSchema>;
export type WorldTheme = z.infer<typeof WorldThemeSchema>;
