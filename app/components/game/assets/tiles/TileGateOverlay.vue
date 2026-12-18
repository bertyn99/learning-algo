<script setup lang="ts">
import type { WorldId } from "#shared/schemas/world.zod";
import type { WorldTileVisuals } from "./tileVisuals";
import { computed, useId } from "vue";

const { worldId, visuals, isOpen } = defineProps<{
  worldId: WorldId;
  visuals: WorldTileVisuals;
  isOpen: boolean;
}>();

const veilGradId = useId();
const splitLeftGradId = useId();
const splitRightGradId = useId();

interface PillarGeometry {
  cx: number;
  cy: number;
  plinthTop: string;
  plinthLeft: string;
  plinthRight: string;
  shaftLeft: string;
  shaftRight: string;
  capLowerLeft: string;
  capLowerRight: string;
  capTop: string;
  capLeft: string;
  capRight: string;
  panelLeft: string;
  panelRight: string;
  vineOuter: string;
  vineInner: string;
  roots: string;
}

function makePillar(cx: number, cy: number): PillarGeometry {
  return {
    cx,
    cy,
    // Wide stepped plinth base
    plinthTop: `${cx},${cy - 2.9} ${cx + 5.8},${cy} ${cx},${cy + 2.9} ${cx - 5.8},${cy}`,
    plinthLeft: `${cx - 5.8},${cy} ${cx},${cy + 2.9} ${cx},${cy + 5.7} ${cx - 5.8},${cy + 2.8}`,
    plinthRight: `${cx},${cy + 2.9} ${cx + 5.8},${cy} ${cx + 5.8},${cy + 2.8} ${cx},${cy + 5.7}`,
    // Chunkier shaft (rx=3.8, ry=1.9, height=20)
    shaftLeft: `${cx - 3.8},${cy - 1.2} ${cx},${cy + 0.7} ${cx},${cy - 19.3} ${cx - 3.8},${cy - 21.2}`,
    shaftRight: `${cx},${cy + 0.7} ${cx + 3.8},${cy - 1.2} ${cx + 3.8},${cy - 21.2} ${cx},${cy - 19.3}`,
    // Lower molded capital collar
    capLowerLeft: `${cx - 4.5},${cy - 21.2} ${cx},${cy - 19} ${cx},${cy - 17.5} ${cx - 4.5},${cy - 19.7}`,
    capLowerRight: `${cx},${cy - 19} ${cx + 4.5},${cy - 21.2} ${cx + 4.5},${cy - 19.7} ${cx},${cy - 17.5}`,
    // Upper wide capital cap
    capTop: `${cx},${cy - 26} ${cx + 5.2},${cy - 23.4} ${cx},${cy - 20.8} ${cx - 5.2},${cy - 23.4}`,
    capLeft: `${cx - 5.2},${cy - 23.4} ${cx},${cy - 20.8} ${cx},${cy - 18.6} ${cx - 5.2},${cy - 21.2}`,
    capRight: `${cx},${cy - 20.8} ${cx + 5.2},${cy - 23.4} ${cx + 5.2},${cy - 21.2} ${cx},${cy - 18.6}`,
    // Recessed shaft panel carving
    panelLeft: `${cx - 2.7},${cy - 4.2} ${cx - 1.1},${cy - 3.4} ${cx - 1.1},${cy - 17.6} ${cx - 2.7},${cy - 18.4}`,
    panelRight: `${cx + 1.1},${cy - 3.4} ${cx + 2.7},${cy - 4.2} ${cx + 2.7},${cy - 18.4} ${cx + 1.1},${cy - 17.6}`,
    // Gnarled 3D wrapping vines (World 4)
    vineOuter: `M${cx - 4} ${cy - 18} Q${cx + 2.5} ${cy - 15} ${cx - 3.6} ${cy - 10.5} Q${cx + 3.2} ${cy - 7} ${cx - 3} ${cy - 3} Q${cx + 3.8} ${cy + 0.5} ${cx + 2.5} ${cy + 3.5}`,
    vineInner: `M${cx - 3.8} ${cy - 18} Q${cx + 2.5} ${cy - 15} ${cx - 3.6} ${cy - 10.5} Q${cx + 3.2} ${cy - 7} ${cx - 3} ${cy - 3} Q${cx + 3.8} ${cy + 0.5} ${cx + 2.5} ${cy + 3.5}`,
    roots: `M${cx - 4} ${cy + 3.5} Q${cx - 6.5} ${cy + 4.8} ${cx - 8} ${cy + 4.2} M${cx + 3.5} ${cy + 3.5} Q${cx + 6.5} ${cy + 4.5} ${cx + 8} ${cy + 3.2}`,
  };
}

const pillars = computed(() => [makePillar(17, 47), makePillar(47, 32)]);

const pillarColors = computed(() => {
  if (worldId === "astral-observatory") {
    return {
      top: "#A4A8C0",
      light: "#8B8FA8",
      dark: "#575B75",
      plinthDark: "#3E3B59",
    };
  }
  if (worldId === "ember-forge") {
    return {
      top: "#5C3E32",
      light: "#4A3128",
      dark: "#2B1B16",
      plinthDark: "#241713",
    };
  }
  if (worldId === "sunken-jade") {
    return {
      top: "#447A68",
      light: "#2F5C4E",
      dark: "#19342C",
      plinthDark: "#132821",
    };
  }
  if (worldId === "echo-caverns") {
    return {
      top: "#624E7A",
      light: "#4B3B5E",
      dark: "#2B213B",
      plinthDark: "#151020",
    };
  }
  if (worldId === "runestone-citadel") {
    return {
      top: "#7D7396",
      light: "#5A526E",
      dark: "#342F45",
      plinthDark: "#1A1726",
    };
  }
  if (worldId === "masters-sanctum") {
    return {
      top: "#4A4F78",
      light: "#363A59",
      dark: "#1E2138",
      plinthDark: "#0D0F1C",
    };
  }
  return {
    top: "#52628A",
    light: visuals.gatePillarLight,
    dark: visuals.gatePillarDark,
    plinthDark: "#171D31",
  };
});
</script>

<template>
  <!-- Open Gate Sockets (Isometric Axis Aligned, keeping underlying stone) -->
  <svg
    v-if="isOpen"
    viewBox="0 0 64 32"
    class="absolute inset-0 w-16 h-8 pointer-events-none overflow-visible"
  >
    <!-- World 3 Frosted Marble 2x2 Base Overlay -->
    <g v-if="worldId === 'astral-observatory'">
      <polygon
        points="32,1.2 61.8,16 32,30.8 2.2,16"
        fill="#8B8FA8"
        fill-opacity="0.72"
        stroke="#0B0E17"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <path
        d="M17 8.6 L47 23.4 M47 8.6 L17 23.4"
        stroke="#0B0E17"
        stroke-width="1"
        stroke-opacity="0.65"
      />
    </g>

    <g
      v-for="pos in [
        { cx: 17, cy: 23 },
        { cx: 47, cy: 8 },
      ]"
      :key="pos.cx"
    >
      <polygon
        :points="`${pos.cx},${pos.cy - 2.6} ${pos.cx + 5.2},${pos.cy} ${pos.cx},${pos.cy + 2.6} ${pos.cx - 5.2},${pos.cy}`"
        :fill="pillarColors.plinthDark"
        stroke="#0B0E17"
        stroke-width="1"
        stroke-linejoin="round"
      />
      <ellipse
        :cx="pos.cx"
        :cy="pos.cy"
        rx="2.4"
        ry="1.25"
        :fill="visuals.gatePrimary"
        fill-opacity="0.85"
        stroke="#0B0E17"
        stroke-width="0.7"
      />
    </g>
    <line
      x1="21"
      y1="21"
      x2="43"
      y2="10"
      :stroke="visuals.gatePrimary"
      stroke-width="1.15"
      stroke-dasharray="2.5 2.5"
      stroke-opacity="0.65"
    />
  </svg>

  <!-- Closed World-Reactive Isometric Barrier Gate -->
  <svg
    v-else
    viewBox="0 0 64 56"
    class="absolute -top-6 left-0 w-16 h-14 pointer-events-none overflow-visible"
  >
    <defs>
      <linearGradient :id="veilGradId" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" :stop-color="visuals.gatePrimary" stop-opacity="0.18" />
        <stop offset="50%" :stop-color="visuals.gateSecondary" stop-opacity="0.34" />
        <stop offset="100%" :stop-color="visuals.gatePrimary" stop-opacity="0.52" />
      </linearGradient>
      <linearGradient :id="splitLeftGradId" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" :stop-color="visuals.gatePrimary" stop-opacity="0.16" />
        <stop offset="100%" :stop-color="visuals.gatePrimary" stop-opacity="0.46" />
      </linearGradient>
      <linearGradient :id="splitRightGradId" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" :stop-color="visuals.gateSecondary" stop-opacity="0.16" />
        <stop offset="100%" :stop-color="visuals.gateSecondary" stop-opacity="0.46" />
      </linearGradient>
    </defs>

    <!-- World 3 Frosted Marble 2x2 Tiled Base (matching Split-Rune Gate catalog) -->
    <g v-if="worldId === 'astral-observatory'" transform="translate(0, 24)">
      <polygon
        points="32,1.2 61.8,16 32,30.8 2.2,16"
        fill="#8B8FA8"
        fill-opacity="0.78"
        stroke="#0B0E17"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <path
        d="M17 8.6 L47 23.4 M47 8.6 L17 23.4 M26 19 L31 16.5 M40 12 L43 13.5"
        stroke="#0B0E17"
        stroke-width="0.95"
        stroke-opacity="0.65"
        stroke-linecap="round"
      />
    </g>

    <!-- Back-Right Pillar (rendered behind the energy veil) -->
    <g>
      <polygon
        :points="pillars[1]!.plinthLeft"
        :fill="pillarColors.plinthDark"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.plinthRight"
        :fill="pillarColors.dark"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.plinthTop"
        :fill="pillarColors.light"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.shaftLeft"
        :fill="pillarColors.dark"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.shaftRight"
        :fill="pillarColors.light"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.panelLeft"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.8"
        stroke-opacity="0.7"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.panelRight"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.8"
        stroke-opacity="0.7"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.capLowerLeft"
        :fill="pillarColors.dark"
        stroke="#0B0E17"
        stroke-width="1"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.capLowerRight"
        :fill="pillarColors.light"
        stroke="#0B0E17"
        stroke-width="1"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.capLeft"
        :fill="pillarColors.dark"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.capRight"
        :fill="pillarColors.light"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[1]!.capTop"
        :fill="pillarColors.top"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />

      <!-- World 2 Carved Scrollwork on Back Pillar -->
      <path
        v-if="worldId === 'ember-forge'"
        :d="`M${pillars[1]!.cx + 1.5} ${pillars[1]!.cy - 14} Q${pillars[1]!.cx + 3} ${pillars[1]!.cy - 11.5} ${pillars[1]!.cx + 1.4} ${pillars[1]!.cy - 9} Q${pillars[1]!.cx + 2.8} ${pillars[1]!.cy - 6.5} ${pillars[1]!.cx + 1.4} ${pillars[1]!.cy - 5}`"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linecap="round"
      />

      <!-- World 4 Gnarled 3D Vines, Roots & Moss on Back Pillar -->
      <template v-if="worldId === 'sunken-jade'">
        <path
          :d="pillars[1]!.roots"
          fill="none"
          stroke="#4D7C4F"
          stroke-width="1.5"
          stroke-linecap="round"
        />
        <path
          :d="pillars[1]!.vineOuter"
          fill="none"
          stroke="#0B0E17"
          stroke-width="2.4"
          stroke-linecap="round"
        />
        <path
          :d="pillars[1]!.vineInner"
          fill="none"
          stroke="#4D7C4F"
          stroke-width="1.35"
          stroke-linecap="round"
        />
        <polygon
          :points="`${pillars[1]!.cx - 1},${pillars[1]!.cy - 25.4} ${pillars[1]!.cx + 3.8},${pillars[1]!.cy - 23.4} ${pillars[1]!.cx + 0.5},${pillars[1]!.cy - 21.8}`"
          fill="#4D7C4F"
          stroke="#0B0E17"
          stroke-width="0.7"
        />
      </template>
    </g>

    <!-- Isometric Energy Veil (between 19,45 and 45,32) -->
    <g>
      <!-- World 3: Soft-Edged Split-Rune Dual Panels -->
      <template v-if="worldId === 'astral-observatory'">
        <polygon
          points="19.5,25.5 31.3,19.6 31.3,38.8 19.5,44.7"
          :fill="`url(#${splitLeftGradId})`"
        />
        <polygon
          points="32.7,18.9 44.5,13 44.5,32.2 32.7,38.1"
          :fill="`url(#${splitRightGradId})`"
        />
        <!-- Soft Glowing Bottom & Split Seam Edges -->
        <line
          x1="19.5"
          y1="44.7"
          x2="31.3"
          y2="38.8"
          :stroke="visuals.gatePrimary"
          stroke-width="1.1"
          stroke-opacity="0.8"
        />
        <line
          x1="32.7"
          y1="38.1"
          x2="44.5"
          y2="32.2"
          :stroke="visuals.gateSecondary"
          stroke-width="1.1"
          stroke-opacity="0.8"
        />
        <line
          x1="32"
          y1="19.5"
          x2="32"
          y2="38.5"
          stroke="#E0F2FE"
          stroke-width="0.8"
          stroke-dasharray="2 2"
          stroke-opacity="0.65"
        />
        <!-- Fine Vertical Astral Runes -->
        <path
          d="M24 29 L24 37 M24 32 L26 31 M28 27 L28 33 M36 22 L36 30 M36 25 L38 24 M40 21 L40 27"
          fill="none"
          stroke="#E0F2FE"
          stroke-width="0.85"
          stroke-linecap="round"
          stroke-opacity="0.9"
        />
        <polygon
          points="32,26 33.8,28.8 32,31.6 30.2,28.8"
          fill="#E0F2FE"
          fill-opacity="0.45"
          stroke="#E0F2FE"
          stroke-width="0.8"
        />
      </template>

      <!-- Worlds 1, 2, 4 Soft Translucent Energy Veil -->
      <template v-else>
        <polygon points="19.5,25.5 44.5,13 44.5,32.2 19.5,44.7" :fill="`url(#${veilGradId})`" />
        <!-- Luminous Ground Contact Edge -->
        <line
          x1="19.5"
          y1="44.7"
          x2="44.5"
          y2="32.2"
          :stroke="visuals.gatePrimary"
          stroke-width="1.25"
          stroke-opacity="0.9"
        />

        <!-- World 1: 3 Fine Vertical Columns of Arcane Runes -->
        <template v-if="worldId === 'abyssal-sanctum'">
          <path
            d="M24 30 L24 38 M23 32.5 L25.2 31.4 M23 35.5 L25 36.5
               M32 23.5 L32 34 M30.5 26.5 L33.5 25 M32 28.5 L33.4 30 L32 31.5 L30.6 30 Z
               M40 21.5 L40 29.5 M38.8 24 L41.2 22.8 M38.8 27 L41 28"
            fill="none"
            stroke="#CCFBAE"
            stroke-width="0.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-opacity="0.9"
          />
        </template>

        <!-- World 2: Organic Vertical Solar Flame Striations + Diamond Core + Sparks -->
        <template v-else-if="worldId === 'ember-forge'">
          <path
            d="M23.5 41 Q25 34 23 28 Q24.5 25 23.5 23
               M27.5 39 Q29.5 32 27.5 25
               M36.5 34.5 Q38.5 27.5 36.5 20.5
               M40.5 32.5 Q42 25.5 40 19.5"
            fill="none"
            stroke="#FDE047"
            stroke-width="0.85"
            stroke-linecap="round"
            stroke-opacity="0.8"
          />
          <polygon
            points="32,23.5 34.4,28.5 32,33.5 29.6,28.5"
            fill="#FDE047"
            fill-opacity="0.4"
            stroke="#FEF08A"
            stroke-width="0.95"
          />
          <circle cx="26" cy="23" r="0.65" fill="#FEF08A" />
          <circle cx="38" cy="17.5" r="0.65" fill="#FEF08A" />
        </template>

        <!-- World 4: Tall Misty Emerald Spirit Wisps -->
        <template v-else-if="worldId === 'sunken-jade'">
          <path
            d="M22.5 40 Q27 32 32 31 Q37 30 41.5 21
               M24 32 Q29 27 34 26 Q38 25 40.5 19
               M28 38 Q32 34 36 33"
            fill="none"
            stroke="#CCFBAE"
            stroke-width="0.9"
            stroke-linecap="round"
            stroke-opacity="0.72"
          />
        </template>

        <!-- World 5: Coral-and-Teal Harmonic Speech-Ripple Veil -->
        <template v-else-if="worldId === 'echo-caverns'">
          <path
            d="M22 39 Q27 33 32 31 Q37 29 42 23
               M22 33 Q27 27 32 25 Q37 23 42 17"
            fill="none"
            stroke="#2DD4BF"
            stroke-width="0.95"
            stroke-linecap="round"
            stroke-opacity="0.88"
          />
          <ellipse
            cx="32"
            cy="28"
            rx="4.8"
            ry="2.6"
            fill="none"
            stroke="#FB7185"
            stroke-width="1"
            stroke-opacity="0.92"
          />
          <circle cx="32" cy="28" r="1.2" fill="#FDA4AF" />
        </template>

        <!-- World 6: Gold-and-Ice Lattice Barrier Etched with Logic-Gate Runes -->
        <template v-else-if="worldId === 'runestone-citadel'">
          <path
            d="M23 39 L23 26 M32 34.5 L32 21.5 M41 30 L41 17
               M20 35 L44 23 M20 29 L44 17"
            fill="none"
            stroke="#E0F2FE"
            stroke-width="0.75"
            stroke-linecap="round"
            stroke-opacity="0.72"
          />
          <polygon
            points="32,24 35,28 32,32 29,28"
            fill="#FBBF24"
            fill-opacity="0.45"
            stroke="#FEF3C7"
            stroke-width="0.9"
          />
        </template>

        <!-- World 7: Iridescent Violet & Starlight Binary Halving Curtain -->
        <template v-else>
          <path
            d="M24 37 L24 27 M28 35 L28 24 M32 34 L32 21 M36 31 L36 20 M40 29 L40 19"
            fill="none"
            stroke="#E0F2FE"
            stroke-width="0.85"
            stroke-dasharray="2.5 2"
            stroke-linecap="round"
            stroke-opacity="0.85"
          />
          <polygon
            points="32,23.5 34.6,28 32,32.5 29.4,28"
            fill="#A78BFA"
            fill-opacity="0.42"
            stroke="#E0F2FE"
            stroke-width="0.9"
          />
        </template>
      </template>
    </g>

    <!-- Front-Left Pillar (rendered in front of the energy veil) -->
    <g>
      <polygon
        :points="pillars[0]!.plinthLeft"
        :fill="pillarColors.plinthDark"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.plinthRight"
        :fill="pillarColors.dark"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.plinthTop"
        :fill="pillarColors.light"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.shaftLeft"
        :fill="pillarColors.dark"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.shaftRight"
        :fill="pillarColors.light"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.panelLeft"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.8"
        stroke-opacity="0.7"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.panelRight"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.8"
        stroke-opacity="0.7"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.capLowerLeft"
        :fill="pillarColors.dark"
        stroke="#0B0E17"
        stroke-width="1"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.capLowerRight"
        :fill="pillarColors.light"
        stroke="#0B0E17"
        stroke-width="1"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.capLeft"
        :fill="pillarColors.dark"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.capRight"
        :fill="pillarColors.light"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        :points="pillars[0]!.capTop"
        :fill="pillarColors.top"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />

      <!-- World 2 Carved Scrollwork on Front Pillar -->
      <path
        v-if="worldId === 'ember-forge'"
        :d="`M${pillars[0]!.cx - 2} ${pillars[0]!.cy - 14} Q${pillars[0]!.cx - 3.3} ${pillars[0]!.cy - 11.5} ${pillars[0]!.cx - 1.8} ${pillars[0]!.cy - 9} Q${pillars[0]!.cx - 3.1} ${pillars[0]!.cy - 6.5} ${pillars[0]!.cx - 1.8} ${pillars[0]!.cy - 5}`"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linecap="round"
      />

      <!-- World 4 Gnarled 3D Vines, Roots & Moss on Front Pillar -->
      <template v-if="worldId === 'sunken-jade'">
        <path
          :d="pillars[0]!.roots"
          fill="none"
          stroke="#4D7C4F"
          stroke-width="1.5"
          stroke-linecap="round"
        />
        <path
          :d="pillars[0]!.vineOuter"
          fill="none"
          stroke="#0B0E17"
          stroke-width="2.4"
          stroke-linecap="round"
        />
        <path
          :d="pillars[0]!.vineInner"
          fill="none"
          stroke="#4D7C4F"
          stroke-width="1.35"
          stroke-linecap="round"
        />
        <polygon
          :points="`${pillars[0]!.cx - 4},${pillars[0]!.cy - 23.4} ${pillars[0]!.cx},${pillars[0]!.cy - 25.4} ${pillars[0]!.cx + 1.4},${pillars[0]!.cy - 23}`"
          fill="#4D7C4F"
          stroke="#0B0E17"
          stroke-width="0.7"
        />
      </template>
    </g>
  </svg>
</template>
