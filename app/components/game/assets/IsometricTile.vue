<script setup lang="ts">
import type { Direction, Tile, VeiledFeature } from "#shared/schemas/level.zod";
import type { RuneGlyph, WorldId } from "#shared/schemas/world.zod";
import type { IsometricTileTheme, WorldTileVisuals } from "./tiles/tileVisuals";
import { computed } from "vue";
import TileCarvedMotif from "./tiles/TileCarvedMotif.vue";
import TileCrackedOverlay from "./tiles/TileCrackedOverlay.vue";
import TileGateOverlay from "./tiles/TileGateOverlay.vue";
import TileGoalBeacon from "./tiles/TileGoalBeacon.vue";
import TileLinkRuneBadge from "./tiles/TileLinkRuneBadge.vue";
import TileSensorRuneOverlay from "./tiles/TileSensorRuneOverlay.vue";
import TileSteppedMonolith from "./tiles/TileSteppedMonolith.vue";
import TileSwitchOverlay from "./tiles/TileSwitchOverlay.vue";
import TileTeleportOverlay from "./tiles/TileTeleportOverlay.vue";
import {
  BASE_THICKNESS,
  computeTierSeams,
  computeTileHash,
  getWorldTileVisuals,
  HEIGHT_STEP,
  resolveSensorRune,
  RUNE_COLORS,
} from "./tiles/tileVisuals";

const {
  tile,
  theme,
  isGoal = false,
  isOptionalGoal = false,
  isEclipseGoal = false,
  isLit = false,
  isActive = false,
  isSelected = false,
  isInteractiveOn = true,
  dynamicSensorWord,
  showVoidGrid = false,
  interactive = false,
  startDir = null,
  hideGoalBeacon = false,
  highlightGlyph = null,
  veiledFeatures = [],
  isRevealed = false,
} = defineProps<{
  tile: Tile;
  theme: IsometricTileTheme;
  isGoal?: boolean;
  isOptionalGoal?: boolean;
  isEclipseGoal?: boolean;
  isLit?: boolean;
  isActive?: boolean;
  isSelected?: boolean;
  isInteractiveOn?: boolean;
  dynamicSensorWord?: string;
  showVoidGrid?: boolean;
  interactive?: boolean;
  startDir?: Direction | null;
  hideGoalBeacon?: boolean;
  highlightGlyph?: RuneGlyph | null;
  veiledFeatures?: readonly VeiledFeature[];
  isRevealed?: boolean;
}>();

const isTileValueVeiled = computed(() => !isRevealed && veiledFeatures.includes("tile_values"));
const isThresholdVeiled = computed(() => !isRevealed && veiledFeatures.includes("thresholds"));
const isSwitchLinkVeiled = computed(() => !isRevealed && veiledFeatures.includes("switch_links"));

const emit = defineEmits<{
  select: [tile: Tile];
}>();

const worldId = computed<WorldId>(() => theme.id ?? "abyssal-sanctum");
const visuals = computed<WorldTileVisuals>(() => getWorldTileVisuals(worldId.value));

const tileHeight = computed(() => tile.height || 0);
const totalDepth = computed(() => BASE_THICKNESS + tileHeight.value * HEIGHT_STEP);
const svgHeight = computed(() => 32 + totalDepth.value + 2);
const topOffsetY = computed(() => tileHeight.value * HEIGHT_STEP);

// 2-tone alternating light/dark stone checkerboard
const isLightTile = computed(() => (tile.x + tile.y) % 2 === 0);
const tileHash = computed(() => computeTileHash(tile.x, tile.y, tileHeight.value));
const tierSeams = computed<number[]>(() => computeTierSeams(tileHeight.value));

const effectiveSensorRune = computed<RuneGlyph | undefined>(() => resolveSensorRune(tile));

const isDdaHighlighted = computed<boolean>(() =>
  Boolean(highlightGlyph && effectiveSensorRune.value === highlightGlyph),
);

const hasCarvedMotif = computed(() => {
  if (tile.type !== "ground" || effectiveSensorRune.value) return false;
  return tileHeight.value === 1;
});

const isCutawayArch = computed(() => {
  return Boolean(tile.cutaway) && tile.type === "ground" && tileHeight.value >= 1;
});

const isSteppedMonolith = computed(() => {
  return (
    tile.type === "ground" &&
    tileHeight.value >= 2 &&
    !isGoal &&
    !effectiveSensorRune.value &&
    !isCutawayArch.value
  );
});

const hasMossTufts = computed(() => {
  return (
    worldId.value === "sunken-jade" &&
    (tile.type === "ground" || tile.type === "door" || tile.type === "teleport") &&
    !effectiveSensorRune.value &&
    !isGoal &&
    !isSteppedMonolith.value &&
    (tileHash.value % 2 === 0 || tileHeight.value === 1 || tile.type === "door")
  );
});

const hasMarbleTrim = computed(() => {
  return (
    worldId.value === "astral-observatory" &&
    tile.type === "ground" &&
    tileHeight.value === 0 &&
    isLightTile.value &&
    !isGoal &&
    !effectiveSensorRune.value
  );
});

const hasGildedBevel = computed(() => {
  return (
    worldId.value === "runestone-citadel" &&
    tile.type === "ground" &&
    tileHeight.value === 0 &&
    isLightTile.value &&
    !isGoal &&
    !effectiveSensorRune.value
  );
});

const hasStarlightSpecks = computed(() => {
  return (
    worldId.value === "masters-sanctum" &&
    tile.type === "ground" &&
    tileHeight.value === 0 &&
    !isGoal &&
    !effectiveSensorRune.value
  );
});

// Deterministic weathering variant for plain H0/H2+ ground, door, and teleport slabs
const stoneCrackVariant = computed<0 | 1 | 2 | 3>(() => {
  if (
    (tile.type !== "ground" && tile.type !== "door" && tile.type !== "teleport") ||
    hasCarvedMotif.value ||
    effectiveSensorRune.value ||
    isGoal ||
    hasMarbleTrim.value ||
    hasMossTufts.value
  ) {
    return 0;
  }
  if (tileHash.value === 0 || tileHash.value === 5) return 1;
  if (tileHash.value === 2 || tileHash.value === 7) return 2;
  if (tileHash.value === 3 || tileHash.value === 8) return 3;
  return 0;
});

const sensorRuneColor = computed<string>(() => {
  if (effectiveSensorRune.value) return RUNE_COLORS[effectiveSensorRune.value];
  return theme.accentColor;
});

const displayedWord = computed<string | undefined>(() => {
  return dynamicSensorWord ?? tile.sensorWord;
});

const linkRuneColor = computed<string>(() => {
  if (tile.linkRune) return RUNE_COLORS[tile.linkRune];
  return theme.accentColor;
});

const showLinkRune = computed(() => {
  return Boolean(
    tile.linkRune && (tile.type === "switch" || tile.type === "door" || tile.type === "teleport"),
  );
});

const topFillColor = computed<string>(() => {
  const p = theme.tilePalette;
  if (isLit) return p.litFrom;
  if (isGoal) return p.goalFrom;
  if (hasCarvedMotif.value) return visuals.value.carvedTopFill;
  return isLightTile.value ? p.topFrom : p.topTo;
});

const leftFaceFill = computed<string>(() => {
  if (hasCarvedMotif.value) return visuals.value.carvedLeftFill;
  const p = theme.tilePalette;
  if (worldId.value === "ember-forge" && isLightTile.value && tileHeight.value === 0 && !isGoal)
    return "#7A422B";
  return isLightTile.value ? p.topTo : p.leftFace;
});

const rightFaceFill = computed<string>(() => {
  if (hasCarvedMotif.value) return visuals.value.carvedRightFill;
  const p = theme.tilePalette;
  if (worldId.value === "ember-forge" && isLightTile.value && tileHeight.value === 0 && !isGoal)
    return "#572D1C";
  return isLightTile.value ? p.leftFace : p.rightFace;
});

const blockClasses = computed(() => ({
  "type-cracked-broken": tile.type === "cracked" && !isInteractiveOn,
  "type-cutaway-arch": Boolean(tile.cutaway),
  "type-decorative": Boolean(tile.decorative),
  "is-active-tile": isActive,
  // Paire clair/sombre lisible sur les blocs sculptés H1
  "carved-light": hasCarvedMotif.value && isLightTile.value,
  "carved-dark": hasCarvedMotif.value && !isLightTile.value,
}));

const monolithSvgStyle = computed(() => ({
  width: "64px",
  height: `${svgHeight.value}px`,
  transform: `translateY(-${topOffsetY.value}px)`,
}));

const topPlaneStyle = computed(() => ({
  transform: `translateY(-${topOffsetY.value}px)`,
}));

function handleSelect() {
  if (interactive) emit("select", tile);
}
</script>

<template>
  <!-- Void tile (visible and clickable in builder mode) -->
  <div
    v-if="tile.type === 'void'"
    class="relative w-16 h-8 void-hitbox"
    :class="
      interactive && showVoidGrid ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
    "
    @click.stop="handleSelect"
  >
    <svg
      v-if="showVoidGrid"
      viewBox="0 0 64 32"
      class="w-16 h-8 opacity-55 hover:opacity-95 transition-opacity"
    >
      <polygon
        points="32,1 63,16 32,31 1,16"
        :fill="isSelected ? 'rgba(140, 229, 198, 0.2)' : 'rgba(24, 29, 46, 0.45)'"
        :stroke="isSelected ? '#E6ECF5' : theme.accentColor"
        :stroke-width="isSelected ? 1.8 : 1"
        stroke-dasharray="3 3"
      />
    </svg>
  </div>

  <!-- Solid 3D Isometric Monolith Block (Chiseled Hand-Inked Stone) -->
  <div v-else class="relative block-3d pointer-events-none" :class="blockClasses">
    <!-- Unified Hand-Inked 3D Monolith SVG (Left & Right Walls + Top Diamond) -->
    <svg
      :viewBox="`0 0 64 ${svgHeight}`"
      :style="monolithSvgStyle"
      class="absolute top-0 left-0 pointer-events-none overflow-visible"
    >
      <TileSteppedMonolith
        v-if="isSteppedMonolith"
        :world-id="worldId"
        :visuals="visuals"
        :tile-height="tileHeight"
        :total-depth="totalDepth"
        :is-light-tile="isLightTile"
        :top-color="topFillColor"
        :left-color="leftFaceFill"
        :right-color="rightFaceFill"
      />

      <!-- 2-Floor Translucent Cutaway Bridge Arch (open sightline to floor: 0) -->
      <g v-else-if="isCutawayArch">
        <!-- Left Arched Bridge Wall (cutaway opening between left & front piers) -->
        <path
          :d="`M 1,16 L 32,31.2 L 32,${31.2 + totalDepth} L 25,${27.8 + totalDepth} L 25,${31 + totalDepth * 0.42} Q 16.5,${17.5 + totalDepth * 0.16} 8,${22.6 + totalDepth * 0.42} L 8,${19.4 + totalDepth} L 1,${16 + totalDepth} Z`"
          :fill="leftFaceFill"
          fill-opacity="0.56"
          stroke="#0B0E17"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
        <!-- Right Arched Bridge Wall (cutaway opening between front & right piers) -->
        <path
          :d="`M 63,16 L 32,31.2 L 32,${31.2 + totalDepth} L 39,${27.8 + totalDepth} L 39,${31 + totalDepth * 0.42} Q 47.5,${17.5 + totalDepth * 0.16} 56,${22.6 + totalDepth * 0.42} L 56,${19.4 + totalDepth} L 63,${16 + totalDepth} Z`"
          :fill="rightFaceFill"
          fill-opacity="0.56"
          stroke="#0B0E17"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
        <!-- Dashed Cutaway Underside Sightline Rim -->
        <path
          :d="`M 8,${22.6 + totalDepth * 0.42} Q 16.5,${17.5 + totalDepth * 0.16} 25,${31 + totalDepth * 0.42} M 39,${31 + totalDepth * 0.42} Q 47.5,${17.5 + totalDepth * 0.16} 56,${22.6 + totalDepth * 0.42}`"
          fill="none"
          :stroke="theme.accentColor"
          stroke-width="1.2"
          stroke-dasharray="2.5 2"
          stroke-opacity="0.88"
          stroke-linecap="round"
        />
        <!-- Crisp Rim-Lit Top Bridge Deck Slab -->
        <polygon
          points="32,0.8 63,16 32,31.2 1,16"
          :fill="topFillColor"
          fill-opacity="0.92"
          stroke="#0B0E17"
          stroke-width="1.75"
          stroke-linejoin="round"
        />
        <polygon
          points="32,3 58.6,16 32,29 5.4,16"
          fill="none"
          :stroke="theme.accentColor"
          stroke-opacity="0.72"
          stroke-width="1.25"
          stroke-linejoin="round"
        />
        <polyline
          points="3.2,16 32,2.1 60.8,16"
          fill="none"
          stroke="rgba(224, 242, 254, 0.42)"
          stroke-width="1.15"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </g>

      <template v-else>
        <!-- Left Vertical Face (Mid-tone cel-shaded wall) -->
        <polygon
          :points="`1,16 32,31.2 32,${31.2 + totalDepth} 1,${16 + totalDepth}`"
          :fill="leftFaceFill"
          stroke="#0B0E17"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
        <!-- Subtle lower ambient-occlusion grounding band on left face -->
        <polygon
          :points="`1.8,${16 + totalDepth - 4} 31.2,${31.2 + totalDepth - 4} 31.2,${31.2 + totalDepth - 0.8} 1.8,${16 + totalDepth - 0.8}`"
          fill="rgba(11, 14, 23, 0.22)"
        />
        <!-- Subtle dark parity glaze on dark H1 blocks for checkerboard readability -->
        <polygon
          v-if="hasCarvedMotif && !isLightTile"
          :points="`1,16 32,31.2 32,${31.2 + totalDepth} 1,${16 + totalDepth}`"
          fill="rgba(11, 14, 23, 0.14)"
        />
        <!-- Subtle upper bevel shade right under top lip -->
        <polyline
          points="2.5,18.2 31.2,32.4"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-width="1"
          stroke-linecap="round"
        />

        <!-- Right Vertical Face (Deep shadow wall) -->
        <polygon
          :points="`63,16 32,31.2 32,${31.2 + totalDepth} 63,${16 + totalDepth}`"
          :fill="rightFaceFill"
          stroke="#0B0E17"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
        <!-- Lower ambient-occlusion band on right face -->
        <polygon
          :points="`62.2,${16 + totalDepth - 4} 32.8,${31.2 + totalDepth - 4} 32.8,${31.2 + totalDepth - 0.8} 62.2,${16 + totalDepth - 0.8}`"
          fill="rgba(11, 14, 23, 0.26)"
        />
        <polygon
          v-if="hasCarvedMotif && !isLightTile"
          :points="`63,16 32,31.2 32,${31.2 + totalDepth} 63,${16 + totalDepth}`"
          fill="rgba(11, 14, 23, 0.16)"
        />

        <!-- Crisp chiseled vertical ridge catchlight along front corner -->
        <line
          x1="30.6"
          y1="32"
          x2="30.6"
          :y2="30 + totalDepth"
          stroke="rgba(255, 255, 255, 0.1)"
          stroke-width="0.95"
        />

        <!-- Stacked Monolith horizontal stone courses & staggered masonry joints (height >= 2) -->
        <g v-for="(seamY, idx) in tierSeams" :key="seamY">
          <line
            x1="1.5"
            :y1="16 + seamY"
            x2="32"
            :y2="31.2 + seamY"
            stroke="#0B0E17"
            stroke-width="1.4"
          />
          <line
            x1="32"
            :y1="31.2 + seamY"
            x2="62.5"
            :y2="16 + seamY"
            stroke="#0B0E17"
            stroke-width="1.4"
          />
          <line
            x1="2.5"
            :y1="17.3 + seamY"
            x2="31"
            :y2="32 + seamY"
            stroke="rgba(255, 255, 255, 0.08)"
            stroke-width="0.9"
          />
          <line
            :x1="idx % 2 === 0 ? 14 : 22"
            :y1="(idx % 2 === 0 ? 22.4 : 26.3) + seamY - HEIGHT_STEP"
            :x2="idx % 2 === 0 ? 14 : 22"
            :y2="(idx % 2 === 0 ? 22.4 : 26.3) + seamY"
            stroke="#0B0E17"
            stroke-width="1.2"
            opacity="0.78"
          />
          <line
            :x1="idx % 2 === 0 ? 50 : 42"
            :y1="(idx % 2 === 0 ? 22.4 : 26.3) + seamY - HEIGHT_STEP"
            :x2="idx % 2 === 0 ? 50 : 42"
            :y2="(idx % 2 === 0 ? 22.4 : 26.3) + seamY"
            stroke="#0B0E17"
            stroke-width="1.2"
            opacity="0.78"
          />
        </g>

        <!-- World-Specific Carved H1 Side Reliefs -->
        <TileCarvedMotif
          v-if="hasCarvedMotif"
          :world-id="worldId"
          :visuals="visuals"
          layer="sides"
        />

        <!-- Chanfreins biseautés & éclats de pierre (blocs sculptés H1) -->
        <g v-if="hasCarvedMotif">
          <!-- Front vertical chamfer strip -->
          <polygon
            :points="`30.4,32.4 32,31.2 33.6,32.4 33.6,${29.8 + totalDepth} 32,${31.2 + totalDepth} 30.4,${29.8 + totalDepth}`"
            :fill="visuals.stoneBevelLight"
            fill-opacity="0.35"
            stroke="#0B0E17"
            stroke-width="0.9"
            stroke-linejoin="round"
          />
          <!-- Outer silhouette corner bevels -->
          <path
            :d="`M 1,19.5 L 3.2,17.2 M 63,19.5 L 60.8,17.2 M 1,${12.5 + totalDepth} L 3.4,${15.2 + totalDepth} M 63,${12.5 + totalDepth} L 60.6,${15.2 + totalDepth}`"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.2"
            stroke-linecap="round"
          />
          <!-- Chipped bottom-front corner -->
          <path
            :d="`M 27,${28.8 + totalDepth} L 29,${26.6 + totalDepth} L 31.2,${27.6 + totalDepth} L 32,${31.2 + totalDepth} Z M 36.5,${29 + totalDepth} L 35,${27 + totalDepth} L 33.4,${28.4 + totalDepth}`"
            fill="rgba(11, 14, 23, 0.45)"
            stroke="#0B0E17"
            stroke-width="0.95"
            stroke-linejoin="round"
          />
          <!-- Small edge nicks along top rims -->
          <path
            d="M 12,21.6 L 13.4,23.6 L 15.2,22.6 M 50.6,22.6 L 49.2,24.4 L 47.6,23.4"
            fill="none"
            stroke="#0B0E17"
            stroke-width="0.9"
            stroke-linejoin="round"
          />
        </g>

        <!-- Top Face Diamond (Matte Cel-Shaded Stone Slab) -->
        <polygon
          points="32,0.8 63,16 32,31.2 1,16"
          :fill="topFillColor"
          stroke="#0B0E17"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
        <polygon
          v-if="hasCarvedMotif && !isLightTile"
          points="32,0.8 63,16 32,31.2 1,16"
          fill="rgba(11, 14, 23, 0.14)"
        />

        <path
          v-if="hasCarvedMotif"
          d="M 29.4,3.2 L 32,2 L 34.6,3.2 M 5.2,14.6 L 2.6,16 L 5.2,17.4 M 29.4,28.8 L 32,30 L 34.6,28.8"
          fill="none"
          :stroke="visuals.stoneTopHighlight"
          stroke-opacity="0.28"
          stroke-width="0.8"
          stroke-linejoin="round"
        />
        <!-- Cel-Shaded Chiseled Inner Bevel Band (creates physical bevel thickness) -->
        <polygon
          v-if="tile.type === 'ground' && !isGoal && !effectiveSensorRune"
          points="32,2.6 59.6,16 32,29.4 4.4,16"
          fill="none"
          :stroke="
            isLightTile || hasCarvedMotif ? visuals.stoneTopHighlight : visuals.stoneBevelLight
          "
          :stroke-opacity="isLightTile ? 0.34 : 0.24"
          stroke-width="1.4"
          stroke-linejoin="round"
        />

        <!-- Top Face Upper-Edge Rim Catchlight -->
        <polyline
          points="3.2,16 32,2.1 60.8,16"
          fill="none"
          :stroke="isLit ? visuals.crystalLit : 'rgba(255, 255, 255, 0.2)'"
          stroke-width="1.15"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <!-- Front-Left Lip Subtle Highlight -->
        <polyline
          points="4.2,16.9 32,30.1"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-width="0.9"
          stroke-linecap="round"
        />

        <!-- Active / Selected inner bevel highlight -->
        <polygon
          v-if="isSelected || isActive || isLit"
          points="32,3.4 57.5,16 32,28.6 6.5,16"
          fill="none"
          :stroke="isSelected ? '#E6ECF5' : isLit ? visuals.crystalLit : theme.accentColor"
          :stroke-width="isSelected ? 1.8 : 1.2"
          stroke-opacity="0.85"
        />

        <!-- World 3 Chunky Frosted Marble Border Frame on Light H0 Tiles -->
        <g v-if="hasMarbleTrim">
          <!-- Outer frosted marble bezel -->
          <polygon
            points="32,1.6 61.4,16 32,30.4 2.6,16"
            fill="#9EA3BD"
            fill-opacity="0.88"
            stroke="#0B0E17"
            stroke-width="1.35"
            stroke-linejoin="round"
          />
          <!-- Recessed plum obsidian center inset -->
          <polygon
            points="32,5.6 53.2,16 32,26.4 10.8,16"
            :fill="topFillColor"
            stroke="#0B0E17"
            stroke-width="1.35"
            stroke-linejoin="round"
          />
          <!-- Inner recessed upper shadow along marble wall -->
          <polyline
            points="12,16 32,6.4 52,16"
            fill="none"
            stroke="rgba(11, 14, 23, 0.45)"
            stroke-width="1.1"
            stroke-linejoin="round"
          />
          <!-- Subtle mitered stone seam lines at corners -->
          <path
            d="M 32,1.8 L 32,5.6 M 61,16 L 53.2,16 M 32,30.2 L 32,26.4 M 3,16 L 10.8,16"
            stroke="#0B0E17"
            stroke-width="0.85"
            opacity="0.65"
          />
        </g>

        <!-- World 6 Gilded Corner Bevels on Light Alabaster H0 Slabs -->
        <g v-if="hasGildedBevel">
          <path
            d="M 27.5,4.2 L 32,2 L 36.5,4.2 M 57.2,13.8 L 61.2,16 L 57.2,18.2 M 27.5,27.8 L 32,30 L 36.5,27.8 M 6.8,13.8 L 2.8,16 L 6.8,18.2"
            fill="none"
            stroke="#FBBF24"
            stroke-width="1.25"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-opacity="0.85"
          />
        </g>

        <!-- World 7 Deterministic Starlight Pinpoints on Obsidian H0 Slabs -->
        <g v-if="hasStarlightSpecks">
          <circle
            :cx="18 + (tileHash % 3) * 3"
            :cy="14 + (tileHash % 2) * 3"
            r="0.85"
            fill="#E0F2FE"
            opacity="0.85"
          />
          <circle
            :cx="42 - (tileHash % 4) * 2"
            :cy="12 + (tileHash % 3) * 2.5"
            r="0.7"
            fill="#A78BFA"
            opacity="0.9"
          />
          <circle
            :cx="31 + (tileHash % 3) * 2"
            :cy="21 - (tileHash % 2) * 2"
            r="0.65"
            fill="#E0F2FE"
            opacity="0.72"
          />
        </g>

        <!-- World-Specific Carved H1 Top Motif -->
        <TileCarvedMotif v-if="hasCarvedMotif" :world-id="worldId" :visuals="visuals" layer="top" />

        <!-- Fine hand-inked weathered stone hairlines & corner chips on plain slabs -->
        <g v-if="stoneCrackVariant === 1">
          <path
            d="M 46.5,9 L 43,11.8 L 44.2,14 M 43,11.8 L 40,11.4"
            fill="none"
            stroke="#0B0E17"
            stroke-width="0.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.6"
          />
          <path
            d="M 18.5,24.4 L 20,23.2 M 18.5,24.4 L 18,28.5"
            fill="none"
            stroke="#0B0E17"
            stroke-width="0.85"
            stroke-linecap="round"
            opacity="0.55"
          />
        </g>
        <g v-else-if="stoneCrackVariant === 2">
          <path
            d="M 18.5,9.5 L 22.2,12.2 L 21.2,14.5 M 47.5,22.8 L 45.8,21.8"
            fill="none"
            stroke="#0B0E17"
            stroke-width="0.88"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.58"
          />
        </g>
        <g v-else-if="stoneCrackVariant === 3">
          <path
            d="M 35.5,29 L 34.4,26.8 L 36.8,25.8 M 25.5,7.2 L 27.6,8.8"
            fill="none"
            stroke="#0B0E17"
            stroke-width="0.85"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.55"
          />
        </g>

        <!-- World 4 Organic Tufted Overhanging Moss (H1 Lush Cascade vs H0 Tufted Corners) -->
        <g v-if="hasMossTufts && hasCarvedMotif">
          <!-- Front-corner cascading leafy moss cluster -->
          <path
            d="M 22,25.5 L 25,23.8 L 27.5,25.2 L 30.2,23.4 L 32,25 L 34.2,23.5 L 36.8,25.2 L 39.5,23.8 L 42,26 L 39,28.4 L 36.5,29.5 L 35.2,34.5 L 33.4,37.8 L 32,42.5 L 30.5,37.2 L 29.2,34.8 L 28,29.8 L 24.8,28.2 Z"
            fill="#4A7A4A"
            stroke="#0B0E17"
            stroke-width="1.05"
            stroke-linejoin="round"
          />
          <path
            d="M 25.5,25.2 L 29.5,24.6 L 32,26.4 L 35,24.6 L 38.5,25.5 L 35.8,27.6 L 32,28.2 L 28,27.5 Z"
            fill="#69A35B"
          />
          <!-- Upper-right overhanging leafy moss shoulder -->
          <path
            d="M 46,8.2 L 49.5,7.4 L 52.5,8.8 L 56,9.5 L 59.5,12.2 L 62.6,15.5 L 62.6,22 L 59.8,20.2 L 58.2,23.2 L 56.5,18.2 L 53.2,17.2 L 50.8,13.8 L 47.5,11.8 Z"
            fill="#4A7A4A"
            stroke="#0B0E17"
            stroke-width="1.05"
            stroke-linejoin="round"
          />
          <path d="M 49,9.2 L 53.5,9.6 L 57.2,12.2 L 55,14.2 L 51.2,12 Z" fill="#69A35B" />
          <!-- Upper-left creeping moss edge -->
          <path
            d="M 1.4,15.5 L 4.8,13.5 L 8.2,15 L 10.2,17.2 L 7.5,19.4 L 5.4,22.8 L 3.4,21.2 L 1.4,25.5 Z"
            fill="#3E6B40"
            stroke="#0B0E17"
            stroke-width="1"
            stroke-linejoin="round"
          />
          <!-- Bottom-edge temple moss tufts (matches World 4 H1 catalog) -->
          <path
            d="M 1.4,45.5 L 4.5,47.2 L 7.5,51.2 L 4.2,51.4 L 1.4,49.8 Z"
            fill="#3E6B40"
            stroke="#0B0E17"
            stroke-width="0.95"
            stroke-linejoin="round"
          />
          <path
            d="M 62.6,45.5 L 59.2,47.4 L 56.5,51.2 L 59.8,51.4 L 62.6,49.8 Z"
            fill="#2F5734"
            stroke="#0B0E17"
            stroke-width="0.95"
            stroke-linejoin="round"
          />
        </g>
        <g v-else-if="hasMossTufts">
          <!-- Tufted irregular moss clinging to H0 slab corners -->
          <path
            d="M 2,15.2 L 5.2,12.8 L 8.4,13.8 L 11.4,12.8 L 13,15.5 L 10.2,17.8 L 7.6,19.6 L 5,21.8 L 2,19.2 Z"
            fill="#4A7A4A"
            stroke="#0B0E17"
            stroke-width="1"
            stroke-linejoin="round"
          />
          <path d="M 4.8,14.6 L 8.2,13.8 L 10.6,15.4 L 8.4,16.8 L 5.8,16.4 Z" fill="#69A35B" />
          <path
            d="M 51.5,11.6 L 54.8,10.6 L 57.6,12.2 L 60.8,14.2 L 61.5,17.2 L 58.2,18.2 L 55,17.2 L 52.5,14.8 Z"
            fill="#4A7A4A"
            stroke="#0B0E17"
            stroke-width="1"
            stroke-linejoin="round"
          />
          <path d="M 53.8,12.4 L 56.8,12.2 L 58.8,14.4 L 56.2,15.6 L 53.8,14.4 Z" fill="#69A35B" />
          <path
            d="M 26.2,27.8 L 29.2,26 L 32,27.6 L 34.8,26.2 L 38,28.2 L 36.2,30.8 L 34,33.6 L 32,35.4 L 30,33.2 L 28,30.5 Z"
            fill="#3E6B40"
            stroke="#0B0E17"
            stroke-width="1"
            stroke-linejoin="round"
          />
          <path d="M 28.8,28 L 32,27.2 L 35.2,28.4 L 33,29.8 L 30.2,29.5 Z" fill="#619956" />
        </g>
      </template>

      <!-- Start Pad Indicator (for Builder mode) -->
      <polygon
        v-if="startDir"
        points="32,5 54,16 32,27 10,16"
        fill="rgba(140, 229, 198, 0.16)"
        stroke="#8CE5C6"
        stroke-width="1.3"
        stroke-dasharray="3 2"
      />
    </svg>

    <!-- Top Face Interactive Hitbox (clipped to isometric diamond) -->
    <div
      class="face top"
      :class="interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'"
      :style="topPlaneStyle"
      @click.stop="handleSelect"
    />

    <!-- Unclipped Mechanic & 3D Surface Overlays -->
    <div
      class="absolute top-0 left-0 w-16 h-8 pointer-events-none overflow-visible"
      :style="topPlaneStyle"
    >
      <TileSensorRuneOverlay
        v-if="effectiveSensorRune"
        :world-id="worldId"
        :visuals="visuals"
        :rune="effectiveSensorRune"
        :color="sensorRuneColor"
      />

      <TileCrackedOverlay v-if="tile.type === 'cracked'" :world-id="worldId" :visuals="visuals" />

      <TileSwitchOverlay
        v-if="tile.type === 'switch'"
        :world-id="worldId"
        :visuals="visuals"
        :is-active="isInteractiveOn"
      />

      <TileTeleportOverlay v-if="tile.type === 'teleport'" :world-id="worldId" :visuals="visuals" />

      <TileGateOverlay
        v-if="
          tile.type === 'door' || tile.type === 'threshold_gate' || tile.type === 'whisper_gate'
        "
        :world-id="worldId"
        :visuals="visuals"
        :is-open="isInteractiveOn"
      />

      <!-- Floating Faceted Energy Shard Overlay -->
      <svg
        v-if="tile.type === 'shard' && isInteractiveOn"
        viewBox="0 0 64 40"
        class="absolute -top-2 left-0 w-16 h-10 overflow-visible"
        aria-hidden="true"
      >
        <!-- Ground shadow diamond -->
        <ellipse cx="32" cy="24" rx="7.5" ry="3.4" fill="rgba(11, 14, 23, 0.52)" />
        <!-- Hovering faceted crystal shard -->
        <polygon
          points="32,3 39,14.5 32,23 25,14.5"
          :fill="worldId === 'sunken-jade' ? '#34D399' : visuals.crystalLit"
          stroke="#0B0E17"
          stroke-width="1.55"
          stroke-linejoin="round"
        />
        <polygon
          points="32,3 32,23 25,14.5"
          :fill="worldId === 'sunken-jade' ? '#059669' : visuals.crystalLitShadow"
          opacity="0.7"
        />
        <polygon
          points="32,5.2 36.8,14.2 32,20.4"
          :fill="worldId === 'sunken-jade' ? '#A7F3D0' : visuals.crystalLitHighlight"
          opacity="0.9"
        />
        <line x1="32" y1="3" x2="32" y2="23" stroke="#0B0E17" stroke-width="0.75" opacity="0.55" />
      </svg>

      <!-- Echo Monolith / Probe Monolith 3D Carved Standing Obelisk -->
      <svg
        v-if="tile.type === 'echo_monolith'"
        viewBox="0 0 64 56"
        class="absolute -top-6 left-0 w-16 h-14 overflow-visible"
        aria-hidden="true"
      >
        <!-- Acoustic / Probe Floor Ring -->
        <ellipse
          cx="32"
          cy="40"
          rx="16.5"
          ry="8.2"
          fill="none"
          :stroke="tile.probeMode ? '#E0F2FE' : '#FB7185'"
          stroke-width="1.25"
          stroke-dasharray="4 2.5"
          opacity="0.88"
        />
        <!-- Stepped Plinth Base -->
        <polygon
          points="32,34.5 41.5,39.2 32,44 22.5,39.2"
          :fill="visuals.pedestalTop"
          stroke="#0B0E17"
          stroke-width="1.3"
          stroke-linejoin="round"
        />
        <polygon
          points="22.5,39.2 32,44 32,46.8 22.5,42"
          :fill="visuals.pedestalLeft"
          stroke="#0B0E17"
          stroke-width="1.3"
          stroke-linejoin="round"
        />
        <polygon
          points="41.5,39.2 32,44 32,46.8 41.5,42"
          :fill="visuals.pedestalRight"
          stroke="#0B0E17"
          stroke-width="1.3"
          stroke-linejoin="round"
        />
        <!-- Standing Tapered Obelisk Shaft -->
        <polygon
          points="26,38.2 32,41.2 32,12 27.6,14.4"
          :fill="tile.probeMode ? '#232742' : visuals.carvedLeftFill"
          stroke="#0B0E17"
          stroke-width="1.45"
          stroke-linejoin="round"
        />
        <polygon
          points="38,38.2 32,41.2 32,12 36.4,14.4"
          :fill="tile.probeMode ? '#121526' : visuals.carvedRightFill"
          stroke="#0B0E17"
          stroke-width="1.45"
          stroke-linejoin="round"
        />
        <!-- Obelisk Pyramid Cap -->
        <polygon
          points="32,7 36.4,14.4 32,12 27.6,14.4"
          :fill="tile.probeMode ? '#E0F2FE' : '#FB7185'"
          stroke="#0B0E17"
          stroke-width="1.35"
          stroke-linejoin="round"
        />
        <!-- Floating Waveform Rings (Echo Mode) vs Binary Readout (Probe Mode) -->
        <template v-if="tile.probeMode">
          <ellipse
            cx="32"
            cy="22"
            rx="10.5"
            ry="3.8"
            fill="none"
            stroke="#A78BFA"
            stroke-width="1.15"
            stroke-dasharray="3 2"
          />
          <text
            x="32"
            y="29"
            text-anchor="middle"
            fill="#E0F2FE"
            font-family="JetBrains Mono, monospace"
            font-size="7"
            font-weight="800"
          >
            ±✓
          </text>
        </template>
        <template v-else>
          <ellipse
            cx="32"
            cy="19"
            rx="11"
            ry="4"
            fill="none"
            stroke="#FB7185"
            stroke-width="1.15"
            opacity="0.9"
          />
          <ellipse
            cx="32"
            cy="26"
            rx="8.5"
            ry="3"
            fill="none"
            stroke="#2DD4BF"
            stroke-width="1"
            opacity="0.82"
          />
        </template>
      </svg>

      <!-- Exit Portal Overlay (World-Reactive Ground Portal Ring + Rising Light Motes) -->
      <svg
        v-if="tile.type === 'exit'"
        viewBox="0 0 64 44"
        class="absolute -top-3 left-0 w-16 h-11 overflow-visible"
        aria-hidden="true"
      >
        <g transform="translate(0, 12)">
          <polygon
            points="32,4 52,16 32,28 12,16"
            :fill="visuals.gateFieldFill"
            :stroke="visuals.crystalLit"
            stroke-width="1.65"
            stroke-linejoin="round"
          />
          <polygon
            points="32,9 43,16 32,23 21,16"
            :fill="visuals.crystalLitHighlight"
            fill-opacity="0.58"
            :stroke="visuals.crystalLit"
            stroke-width="1"
            stroke-linejoin="round"
          />
        </g>
        <!-- Rising light motes -->
        <circle cx="24" cy="18" r="1.2" :fill="visuals.crystalLitHighlight" opacity="0.88" />
        <circle cx="32" cy="11" r="1.4" :fill="visuals.crystalLit" opacity="0.92" />
        <circle cx="40" cy="16" r="1.1" :fill="visuals.crystalLitHighlight" opacity="0.82" />
      </svg>

      <!-- Eclipse Lamp Aura (targetLit === false) -->
      <svg
        v-if="isEclipseGoal"
        viewBox="0 0 64 32"
        class="absolute inset-0 w-16 h-8 overflow-visible"
        aria-hidden="true"
      >
        <ellipse
          cx="32"
          cy="16"
          rx="19"
          ry="9.5"
          fill="none"
          stroke="#C084FC"
          stroke-width="1.5"
          stroke-dasharray="4 2"
        />
      </svg>

      <!-- Optional Bonus Lamp Star Badge -->
      <span
        v-if="isOptionalGoal"
        class="absolute -top-3 right-1 text-[10px] font-mono font-bold text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
      >
        ★
      </span>

      <!-- Numeric Tile Value / Threshold / Whisper / Word Pill -->
      <span
        v-if="tile.tileValue !== undefined && !isActive"
        class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#0B0E17]/90 border text-[10px] font-mono font-bold leading-none shadow"
        :class="
          isTileValueVeiled
            ? 'border-violet-400/75 text-violet-200'
            : 'border-emerald-400/60 text-emerald-200'
        "
      >
        {{ isTileValueVeiled ? "?" : tile.tileValue }}
      </span>
      <span
        v-else-if="tile.type === 'threshold_gate' && tile.threshold"
        class="absolute left-1/2 -top-2 -translate-x-1/2 px-1 py-0.5 rounded bg-[#0B0E17]/90 border text-[9px] font-mono font-bold leading-none whitespace-nowrap"
        :class="
          isThresholdVeiled
            ? 'border-violet-400/75 text-violet-200'
            : 'border-amber-400/70 text-amber-200'
        "
      >
        [{{ tile.threshold.slot }}]≥{{ isThresholdVeiled ? "?" : tile.threshold.minVar }}
      </span>
      <span
        v-else-if="tile.type === 'whisper_gate'"
        class="absolute left-1/2 -top-2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#0B0E17]/90 border text-[9px] font-mono font-bold leading-none whitespace-nowrap"
        :class="
          displayedWord
            ? 'border-mint-300/80 text-mint-200'
            : isThresholdVeiled
              ? 'border-violet-400/75 text-violet-200'
              : 'border-sky-400/70 text-sky-200'
        "
      >
        {{ displayedWord || (isThresholdVeiled ? "♪ ?" : "♪") }}
      </span>
      <span
        v-else-if="displayedWord"
        class="absolute left-1/2 -top-2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#0B0E17]/90 border border-sky-400/70 text-[9px] font-mono font-bold text-sky-200 leading-none whitespace-nowrap"
      >
        {{ displayedWord }}
      </span>

      <span
        v-if="showLinkRune && tile.linkRune && isSwitchLinkVeiled"
        class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-violet-950/90 border border-violet-400/80 text-[9px] font-mono font-bold text-violet-200 flex items-center justify-center"
      >
        ?
      </span>
      <TileLinkRuneBadge
        v-else-if="showLinkRune && tile.linkRune"
        :rune="tile.linkRune"
        :color="linkRuneColor"
      />

      <div
        v-if="isDdaHighlighted"
        aria-hidden="true"
        data-testid="dda-glyph-pulse"
        class="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-6 rounded-full border-2 border-amber-300/85 animate-pulse shadow-[0_0_16px_rgba(251,191,36,0.55)]"
      />

      <TileGoalBeacon
        v-if="isGoal && !hideGoalBeacon"
        :world-id="worldId"
        :visuals="visuals"
        :is-lit="isLit"
      />
    </div>
  </div>
</template>

<style scoped>
.void-hitbox {
  clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
}

.block-3d {
  position: relative;
  width: 64px;
  height: 32px;
  transition:
    transform 0.25s ease,
    filter 0.2s ease;
}

.block-3d:hover {
  filter: brightness(1.08);
}

.face.top {
  position: absolute;
  top: 0;
  left: 0;
  width: 64px;
  height: 32px;
  clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
}

.type-cracked-broken {
  opacity: 0.2;
  transform: translateY(8px) scale(0.88);
  filter: grayscale(1);
}
.type-cutaway-arch {
  opacity: 0.82;
}
.type-decorative {
  filter: saturate(0.72) brightness(0.78);
  opacity: 0.9;
}
.carved-light {
  filter: brightness(1.12) saturate(1.05);
}

.carved-dark {
  filter: brightness(0.68) saturate(0.9);
}
</style>
