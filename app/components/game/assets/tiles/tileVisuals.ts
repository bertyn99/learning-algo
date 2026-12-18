import type { Tile } from "#shared/schemas/level.zod";
import type { RuneGlyph, WorldId, WorldTheme } from "#shared/schemas/world.zod";

// D1 Bioluminescent Monolith Ruins isometric proportions
// H0 = 14px paving slab; H1 = 14 + 20 = 34px true 1:1:1 isometric cube
export const HEIGHT_STEP = 20;
export const BASE_THICKNESS = 14;

export type IsometricTileTheme = Pick<WorldTheme, "accentColor" | "tilePalette"> &
  Partial<Pick<WorldTheme, "id" | "secondaryColor">>;

export const RUNE_COLORS: Record<RuneGlyph, string> = {
  circle: "#F87171",
  triangle: "#38BDF8",
  diamond: "#34D399",
  hexagon: "#FBBF24",
};

export interface WorldTileVisuals {
  stoneTopHighlight: string;
  stoneBevelLight: string;
  carvedTopFill: string;
  carvedLeftFill: string;
  carvedRightFill: string;
  pedestalTop: string;
  pedestalLeft: string;
  pedestalRight: string;
  crystalUnlit: string;
  crystalUnlitShadow: string;
  crystalUnlitHighlight: string;
  crystalLit: string;
  crystalLitShadow: string;
  crystalLitHighlight: string;
  switchPlinth: string;
  switchActive: string;
  switchDormant: string;
  gatePillarDark: string;
  gatePillarLight: string;
  gateFieldFill: string;
  gatePrimary: string;
  gateSecondary: string;
  teleportBase: string;
  teleportOuter: string;
  teleportInner: string;
  teleportCore: string;
  crackGlow: string;
  crackStroke: string;
}

export const WORLD_VISUALS: Record<WorldId, WorldTileVisuals> = {
  "abyssal-sanctum": {
    stoneTopHighlight: "#7286B0",
    stoneBevelLight: "rgba(166, 191, 232, 0.26)",
    carvedTopFill: "#45567A",
    carvedLeftFill: "#2C3757",
    carvedRightFill: "#1B223A",
    pedestalTop: "#45567A",
    pedestalLeft: "#2E3A5C",
    pedestalRight: "#1E2740",
    crystalUnlit: "#4C3B73",
    crystalUnlitShadow: "#2B2046",
    crystalUnlitHighlight: "#8B8FA8",
    crystalLit: "#8CE5C6",
    crystalLitShadow: "#38B891",
    crystalLitHighlight: "#CCFBAE",
    switchPlinth: "#252E4C",
    switchActive: "#8CE5C6",
    switchDormant: "#F59E0B",
    gatePillarDark: "#252E4C",
    gatePillarLight: "#3E4C6E",
    gateFieldFill: "rgba(140, 229, 198, 0.22)",
    gatePrimary: "#8CE5C6",
    gateSecondary: "#C084FC",
    teleportBase: "rgba(23, 29, 49, 0.78)",
    teleportOuter: "#C084FC",
    teleportInner: "#8CE5C6",
    teleportCore: "#CCFBAE",
    crackGlow: "rgba(140, 229, 198, 0.12)",
    crackStroke: "#8CE5C6",
  },
  "ember-forge": {
    stoneTopHighlight: "#C9825B",
    stoneBevelLight: "rgba(228, 168, 126, 0.22)",
    carvedTopFill: "#4D362C",
    carvedLeftFill: "#34221B",
    carvedRightFill: "#211510",
    pedestalTop: "#6E4B3A",
    pedestalLeft: "#38251E",
    pedestalRight: "#241713",
    crystalUnlit: "#6E4B3A",
    crystalUnlitShadow: "#38251E",
    crystalUnlitHighlight: "#9A6B52",
    crystalLit: "#F59E0B",
    crystalLitShadow: "#D97706",
    crystalLitHighlight: "#FDE047",
    switchPlinth: "#38251E",
    switchActive: "#FDE047",
    switchDormant: "#B45309",
    gatePillarDark: "#241713",
    gatePillarLight: "#6E4B3A",
    gateFieldFill: "rgba(245, 158, 11, 0.26)",
    gatePrimary: "#F59E0B",
    gateSecondary: "#FDE047",
    teleportBase: "rgba(36, 23, 19, 0.8)",
    teleportOuter: "#F59E0B",
    teleportInner: "#FDE047",
    teleportCore: "#FEF08A",
    crackGlow: "rgba(245, 158, 11, 0.2)",
    crackStroke: "#FDE047",
  },
  "astral-observatory": {
    stoneTopHighlight: "#8D7BB8",
    stoneBevelLight: "rgba(196, 184, 235, 0.26)",
    carvedTopFill: "#54427D",
    carvedLeftFill: "#3B2C5C",
    carvedRightFill: "#241A3D",
    pedestalTop: "#8B8FA8",
    pedestalLeft: "#4C3B73",
    pedestalRight: "#2B2046",
    crystalUnlit: "#4C3B73",
    crystalUnlitShadow: "#2B2046",
    crystalUnlitHighlight: "#A78BFA",
    crystalLit: "#C084FC",
    crystalLitShadow: "#7E22CE",
    crystalLitHighlight: "#38BDF8",
    switchPlinth: "#2B2046",
    switchActive: "#38BDF8",
    switchDormant: "#7E22CE",
    gatePillarDark: "#4C3B73",
    gatePillarLight: "#8B8FA8",
    gateFieldFill: "rgba(192, 132, 252, 0.24)",
    gatePrimary: "#C084FC",
    gateSecondary: "#38BDF8",
    teleportBase: "rgba(43, 32, 70, 0.78)",
    teleportOuter: "#C084FC",
    teleportInner: "#38BDF8",
    teleportCore: "#E9D5FF",
    crackGlow: "rgba(56, 189, 248, 0.16)",
    crackStroke: "#38BDF8",
  },
  "sunken-jade": {
    stoneTopHighlight: "#64A18D",
    stoneBevelLight: "rgba(148, 212, 188, 0.24)",
    carvedTopFill: "#3D6E5F",
    carvedLeftFill: "#264B40",
    carvedRightFill: "#162E27",
    pedestalTop: "#2F5C4E",
    pedestalLeft: "#19342C",
    pedestalRight: "#0B1613",
    crystalUnlit: "#2F5C4E",
    crystalUnlitShadow: "#19342C",
    crystalUnlitHighlight: "#4D7C4F",
    crystalLit: "#34D399",
    crystalLitShadow: "#059669",
    crystalLitHighlight: "#A7F3D0",
    switchPlinth: "#19342C",
    switchActive: "#34D399",
    switchDormant: "#2F5C4E",
    gatePillarDark: "#19342C",
    gatePillarLight: "#2F5C4E",
    gateFieldFill: "rgba(52, 211, 153, 0.24)",
    gatePrimary: "#34D399",
    gateSecondary: "#E9C46A",
    teleportBase: "rgba(11, 22, 19, 0.8)",
    teleportOuter: "#E9C46A",
    teleportInner: "#34D399",
    teleportCore: "#A7F3D0",
    crackGlow: "rgba(233, 196, 106, 0.16)",
    crackStroke: "#E9C46A",
  },
  "echo-caverns": {
    stoneTopHighlight: "#7D6899",
    stoneBevelLight: "rgba(251, 113, 133, 0.24)",
    carvedTopFill: "#4B3B5E",
    carvedLeftFill: "#2B213B",
    carvedRightFill: "#1A1326",
    pedestalTop: "#4B3B5E",
    pedestalLeft: "#2B213B",
    pedestalRight: "#151020",
    crystalUnlit: "#5B3256",
    crystalUnlitShadow: "#351C36",
    crystalUnlitHighlight: "#A86C9E",
    crystalLit: "#2DD4BF",
    crystalLitShadow: "#0D9488",
    crystalLitHighlight: "#99F6E4",
    switchPlinth: "#211930",
    switchActive: "#FB7185",
    switchDormant: "#883D5B",
    gatePillarDark: "#211930",
    gatePillarLight: "#4B3B5E",
    gateFieldFill: "rgba(251, 113, 133, 0.22)",
    gatePrimary: "#FB7185",
    gateSecondary: "#2DD4BF",
    teleportBase: "rgba(21, 16, 32, 0.84)",
    teleportOuter: "#FB7185",
    teleportInner: "#2DD4BF",
    teleportCore: "#CCFBF1",
    crackGlow: "rgba(251, 113, 133, 0.22)",
    crackStroke: "#FB7185",
  },
  "runestone-citadel": {
    stoneTopHighlight: "#8E84A8",
    stoneBevelLight: "rgba(251, 191, 36, 0.28)",
    carvedTopFill: "#5A526E",
    carvedLeftFill: "#342F45",
    carvedRightFill: "#1F1B2B",
    pedestalTop: "#6A6082",
    pedestalLeft: "#3D3752",
    pedestalRight: "#221E30",
    crystalUnlit: "#5C526B",
    crystalUnlitShadow: "#342F45",
    crystalUnlitHighlight: "#A69BB8",
    crystalLit: "#FBBF24",
    crystalLitShadow: "#D97706",
    crystalLitHighlight: "#E0F2FE",
    switchPlinth: "#272336",
    switchActive: "#FBBF24",
    switchDormant: "#7C6D8A",
    gatePillarDark: "#272336",
    gatePillarLight: "#6A6082",
    gateFieldFill: "rgba(251, 191, 36, 0.22)",
    gatePrimary: "#FBBF24",
    gateSecondary: "#E0F2FE",
    teleportBase: "rgba(26, 23, 38, 0.86)",
    teleportOuter: "#FBBF24",
    teleportInner: "#E0F2FE",
    teleportCore: "#FEF3C7",
    crackGlow: "rgba(251, 191, 36, 0.2)",
    crackStroke: "#FBBF24",
  },
  "masters-sanctum": {
    stoneTopHighlight: "#6E75A3",
    stoneBevelLight: "rgba(224, 242, 254, 0.26)",
    carvedTopFill: "#363A59",
    carvedLeftFill: "#1E2138",
    carvedRightFill: "#111326",
    pedestalTop: "#3E4366",
    pedestalLeft: "#232742",
    pedestalRight: "#121526",
    crystalUnlit: "#3B3E63",
    crystalUnlitShadow: "#1E2138",
    crystalUnlitHighlight: "#7E84B8",
    crystalLit: "#E0F2FE",
    crystalLitShadow: "#A78BFA",
    crystalLitHighlight: "#FFFFFF",
    switchPlinth: "#15172B",
    switchActive: "#A78BFA",
    switchDormant: "#4C517A",
    gatePillarDark: "#15172B",
    gatePillarLight: "#3E4366",
    gateFieldFill: "rgba(167, 139, 250, 0.22)",
    gatePrimary: "#A78BFA",
    gateSecondary: "#E0F2FE",
    teleportBase: "rgba(13, 15, 28, 0.88)",
    teleportOuter: "#A78BFA",
    teleportInner: "#E0F2FE",
    teleportCore: "#FFFFFF",
    crackGlow: "rgba(167, 139, 250, 0.22)",
    crackStroke: "#E0F2FE",
  },
};

export function getWorldTileVisuals(worldId: WorldId): WorldTileVisuals {
  return WORLD_VISUALS[worldId] ?? WORLD_VISUALS["abyssal-sanctum"];
}

/**
 * Deterministic SSR-safe per-tile hash (0..9) for weathered cracks & moss tufts.
 */
export function computeTileHash(x: number, y: number, height: number): number {
  const raw = x * 37 + y * 17 + height * 13;
  return ((raw % 10) + 10) % 10;
}

/**
 * Horizontal tier seam Y offsets for stacked monoliths (height >= 2).
 */
export function computeTierSeams(height: number): number[] {
  if (height < 2) return [];
  const seams: number[] = [];
  for (let i = 1; i <= height; i++) {
    seams.push(i * HEIGHT_STEP);
  }
  return seams;
}

/**
 * Resolve the effective CVD-safe sensor rune from a tile.
 */
export function resolveSensorRune(tile: Pick<Tile, "sensorRune">): RuneGlyph | undefined {
  return tile.sensorRune;
}
