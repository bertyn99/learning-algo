<script setup lang="ts">
import type { WorldId } from "#shared/schemas/world.zod";
import type { WorldTileVisuals } from "./tileVisuals";

const { worldId, visuals, layer } = defineProps<{
  worldId: WorldId;
  visuals: WorldTileVisuals;
  layer: "sides" | "top";
}>();
</script>

<template>
  <!-- ============================================================ -->
  <!-- SIDE FACES (H1 True 1:1:1 Isometric Cube: 34px wall height) -->
  <!-- ============================================================ -->
  <g v-if="layer === 'sides'">
    <!-- WORLD 1: Abyssal Sanctum — Deeply Chiseled Nested Diamond Labyrinth -->
    <template v-if="worldId === 'abyssal-sanctum'">
      <!-- Left Face Relief -->
      <g transform="translate(16.5, 40.6) skewY(26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="0.8"
          fill="rgba(11, 14, 23, 0.28)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <polyline
          points="-10.2,12.5 10.2,12.5 10.2,-12.5"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-width="0.9"
        />
        <!-- Corner geometric chevron wedges -->
        <path
          d="M -11.2,-6.5 L -5.5,-13.5 M 11.2,-6.5 L 5.5,-13.5 M -11.2,6.5 L -5.5,13.5 M 11.2,6.5 L 5.5,13.5"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.35"
          stroke-linecap="round"
        />
        <!-- Outer Raised Diamond -->
        <polygon
          points="0,-11.8 9.8,0 0,11.8 -9.8,0"
          :fill="visuals.carvedLeftFill"
          stroke="#0B0E17"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
        <polyline
          points="-8.8,0 0,-10.5 8.8,0"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-width="0.85"
        />
        <!-- Mid Recessed Diamond Channel -->
        <polygon
          points="0,-8 6.6,0 0,8 -6.6,0"
          fill="rgba(11, 14, 23, 0.36)"
          stroke="#0B0E17"
          stroke-width="2.1"
          stroke-linejoin="round"
        />
        <!-- Raised Central Boss -->
        <polygon
          points="0,-4.4 3.6,0 0,4.4 -3.6,0"
          :fill="visuals.carvedLeftFill"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <polyline
          points="-2.8,0 0,-3.4 2.8,0"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-width="0.75"
        />
        <path
          d="M -11.2,-2.2 L -9,-1 L -10,1.6 M 11.2,3 L 9,2 M -3,13.5 L -2,11 L -4,9.6"
          stroke="#0B0E17"
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
          stroke-width="1.1"
        />
        <path
          d="M -10.8,-12.8 L -5.2,-12.8 L -10.8,-8 Z M 10.8,-12.8 L 5.2,-12.8 L 10.8,-8 Z M -10.8,12.8 L -5.2,12.8 L -10.8,8 Z M 10.8,12.8 L 5.2,12.8 L 10.8,8 Z"
          fill="rgba(11, 14, 23, 0.55)"
          stroke="#0B0E17"
          stroke-width="0.9"
          stroke-linejoin="round"
        />
      </g>

      <!-- Right Face Relief (Deeper Shadow) -->
      <g transform="translate(47.5, 40.6) skewY(-26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="0.8"
          fill="rgba(11, 14, 23, 0.34)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <polyline
          points="10.2,12.5 -10.2,12.5 -10.2,-12.5"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-opacity="0.5"
          stroke-width="0.8"
        />
        <path
          d="M -11.2,-6.5 L -5.5,-13.5 M 11.2,-6.5 L 5.5,-13.5 M -11.2,6.5 L -5.5,13.5 M 11.2,6.5 L 5.5,13.5"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.35"
          stroke-linecap="round"
        />
        <polygon
          points="0,-11.8 9.8,0 0,11.8 -9.8,0"
          :fill="visuals.carvedRightFill"
          stroke="#0B0E17"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
        <polygon
          points="0,-8 6.6,0 0,8 -6.6,0"
          fill="rgba(11, 14, 23, 0.44)"
          stroke="#0B0E17"
          stroke-width="2.1"
          stroke-linejoin="round"
        />
        <polygon
          points="0,-4.4 3.6,0 0,4.4 -3.6,0"
          :fill="visuals.carvedRightFill"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <path
          d="M -11.2,-2.2 L -9,-1 L -10,1.6 M 11.2,3 L 9,2 M -3,13.5 L -2,11 L -4,9.6"
          stroke="#0B0E17"
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
          stroke-width="1.1"
        />
        <path
          d="M -10.8,-12.8 L -5.2,-12.8 L -10.8,-8 Z M 10.8,-12.8 L 5.2,-12.8 L 10.8,-8 Z M -10.8,12.8 L -5.2,12.8 L -10.8,8 Z M 10.8,12.8 L 5.2,12.8 L 10.8,8 Z"
          fill="rgba(11, 14, 23, 0.55)"
          stroke="#0B0E17"
          stroke-width="0.9"
          stroke-linejoin="round"
        />
      </g>
    </template>

    <!-- WORLD 2: Ember Forge — Fractured Basalt & Recessed Molten Forge-Rings -->
    <template v-else-if="worldId === 'ember-forge'">
      <!-- Left Face: Dark Chiseled Stone Seam + Concentric Molten Rings -->
      <g transform="translate(16.5, 40.6) skewY(26.1)">
        <!-- Chiseled corner basalt fracture lines -->
        <path
          d="M -14,-8 L -8.5,-6.5 M 14,-7.5 L 9,-6 M -14,9 L -8.5,6.8 M 14,8.5 L 9,6.5"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.35"
          stroke-linecap="round"
        />
        <!-- Dark chiseled stone lock seams (top & bottom, unlit stone grooves) -->
        <line x1="0" y1="-16.5" x2="0" y2="-8.5" stroke="#0B0E17" stroke-width="2.8" />
        <line x1="0" y1="8.5" x2="0" y2="16.5" stroke="#0B0E17" stroke-width="2.8" />
        <!-- Outer carved basalt ring groove -->
        <ellipse
          cx="0"
          cy="0"
          rx="9.8"
          ry="11.6"
          fill="rgba(11, 14, 23, 0.32)"
          stroke="#0B0E17"
          stroke-width="2.6"
        />
        <ellipse
          cx="0"
          cy="0"
          rx="9.8"
          ry="11.6"
          fill="none"
          stroke="#A8601F"
          stroke-width="1"
          stroke-opacity="0.72"
        />
        <!-- Mid molten ring -->
        <ellipse
          cx="0"
          cy="0"
          rx="6.2"
          ry="7.4"
          :fill="visuals.carvedLeftFill"
          stroke="#0B0E17"
          stroke-width="2.2"
        />
        <ellipse
          cx="0"
          cy="0"
          rx="6.2"
          ry="7.4"
          fill="none"
          stroke="#B46924"
          stroke-width="0.9"
          stroke-opacity="0.65"
        />
        <!-- Center recessed basalt boss -->
        <ellipse
          cx="0"
          cy="0"
          rx="2.6"
          ry="3.2"
          fill="rgba(11, 14, 23, 0.45)"
          stroke="#0B0E17"
          stroke-width="1.2"
        />
        <path
          d="M 0,-9.2 L 0,-6.8 M 0,6.8 L 0,9.2 M -8,0 L -5.6,0 M 5.6,0 L 8,0"
          stroke="#0B0E17"
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
          stroke-width="1.4"
        />
        <path
          d="M -14,-1.5 L -11.4,0.6 L -13.2,3.4 M 14,2 L 11.6,-0.4 L 13.4,-3.6 M -5,-16 L -3.2,-13.6 M 5,16 L 3.4,13.8"
          stroke="#0B0E17"
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
          stroke-width="1.1"
        />
      </g>

      <!-- Right Face: Pure Dark Fractured Volcanic Basalt Plates (No Amber Glow) -->
      <g transform="translate(47.5, 40.6) skewY(-26.1)">
        <path
          d="M -14,-5.5 L -9,-7.6 L -5,-8.5 L -1,-9.4 L 4,-11.5 L 9,-8.6 L 14,-6 M -14,6.5 L -9,7.4 L -4,8.5 L 1,9.6 L 6,11 L 10,8 L 14,5 M -5,-8.5 L -6.6,-4 L -7.2,0.5 L -5.4,4.4 L -4,8.5 M 4,-11.5 L 5.6,-6 L 7,-1.5 L 5.6,4 L 6,11 M -7.2,0.5 L -1,-0.8 L 3,0.4 L 7,-1.5"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.55"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M -4.2,-7.8 L 3.4,-10.5 M -6.2,0.6 L -3.3,7.8 M -6,1.2 L 5.8,-0.6"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-opacity="0.32"
          stroke-width="0.7"
          stroke-linecap="round"
        />
      </g>
    </template>

    <!-- WORLD 3: Astral Observatory — Unlit Engraved Obsidian Celestial Reliefs -->
    <template v-else-if="worldId === 'astral-observatory'">
      <!-- Left Face: Unlit Engraved 4-Point Compass Star & Celestial Ring -->
      <g transform="translate(16.5, 40.6) skewY(26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="1"
          fill="rgba(11, 14, 23, 0.24)"
          stroke="#0B0E17"
          stroke-width="1.4"
        />
        <polyline
          points="-10.2,12.5 10.2,12.5 10.2,-12.5"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-width="0.8"
        />
        <!-- Engraved celestial ring -->
        <ellipse
          cx="0"
          cy="0"
          rx="9.2"
          ry="10.8"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.55"
        />
        <path
          d="M 0,-13.5 L 0,-8.5 M 0,8.5 L 0,13.5 M -11.2,0 L -7.5,0 M 7.5,0 L 11.2,0"
          stroke="#0B0E17"
          stroke-width="1.25"
        />
        <!-- Carved 4-Point Compass Star (unlit engraved stone) -->
        <polygon
          points="0,-7.4 1.2,-1.2 6.2,0 1.2,1.2 0,7.4 -1.2,1.2 -6.2,0 -1.2,-1.2"
          fill="rgba(11, 14, 23, 0.34)"
          stroke="#0B0E17"
          stroke-width="1.4"
          stroke-linejoin="round"
        />
        <circle
          cx="0"
          cy="0"
          r="2.1"
          fill="rgba(11, 14, 23, 0.5)"
          stroke="#0B0E17"
          stroke-width="1"
        />
        <path
          d="M 5.4,-6.6 L 6.4,-5.4 M -5.4,6.6 L -6.4,5.4 M -5.4,-6.6 L -6.4,-5.4 M 5.4,6.6 L 6.4,5.4"
          stroke="#0B0E17"
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
          stroke-width="1.1"
        />
        <path
          d="M -11.2,-4 L -8,-2.4 L -9,0.4 L -6.8,2 M 11.2,5 L 8,3.6 L 9,1 M -4,13.5 L -3,10.4 L -5.4,8.4"
          stroke="#0B0E17"
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
          stroke-width="1"
        />
      </g>

      <!-- Right Face: Unlit Engraved Orbital Astrolabe Rings -->
      <g transform="translate(47.5, 40.6) skewY(-26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="1"
          fill="rgba(11, 14, 23, 0.34)"
          stroke="#0B0E17"
          stroke-width="1.4"
        />
        <ellipse cx="0" cy="0" rx="9" ry="10.6" fill="none" stroke="#0B0E17" stroke-width="1.45" />
        <ellipse cx="0" cy="0" rx="5.2" ry="6.4" fill="none" stroke="#0B0E17" stroke-width="1.35" />
        <!-- Engraved central star & orbital nodes -->
        <ellipse cx="0" cy="0" rx="7.2" ry="8.6" stroke="#0B0E17" fill="none" stroke-width="0.7" />
        <path
          d="M 0,-13 L 0,-10.8 M 0,10.8 L 0,13 M -11,0 L -9.4,0 M 9.4,0 L 11,0"
          stroke="#0B0E17"
          fill="none"
          stroke-width="0.8"
        />
        <polygon
          points="0,-3.8 1.1,-1.1 3.1,0 1.1,1.1 0,3.8 -1.1,1.1 -3.1,0 -1.1,-1.1"
          fill="rgba(11, 14, 23, 0.45)"
          stroke="#0B0E17"
          stroke-width="0.95"
        />
        <circle
          cx="6.4"
          cy="-7.2"
          r="1.4"
          fill="rgba(11, 14, 23, 0.4)"
          stroke="#0B0E17"
          stroke-width="0.95"
        />
        <circle
          cx="-6.4"
          cy="7.2"
          r="1.3"
          fill="rgba(11, 14, 23, 0.4)"
          stroke="#0B0E17"
          stroke-width="0.95"
        />
        <path
          d="M -11.2,3.6 L -8,2.2 L -7,5 L -9,7.6 M 11.2,-5 L 8.4,-3.4 L 9.4,-0.8 L 7,0.4 M 2,-13.5 L 3.4,-9.6 L 1,-7.4 L 2.6,-4 L 0.4,-1 M 3,13.5 L 1.6,9.6 L 4,7.4"
          stroke="#0B0E17"
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
          stroke-width="1"
        />
      </g>
    </template>

    <!-- WORLD 4: Sunken Jade — Bold Carved Greek-Key Labyrinth Spiral -->
    <template v-else-if="worldId === 'sunken-jade'">
      <!-- Left Face Spiral -->
      <g transform="translate(16.5, 40.6) skewY(26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="0.8"
          fill="rgba(11, 14, 23, 0.24)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <path
          d="M -8.4,-10.4 L 8.4,-10.4 L 8.4,10.4 L -8.4,10.4 L -8.4,-5.8 L 4.6,-5.8 L 4.6,5.8 L -4.2,5.8 L -4.2,-1.6 L 1.2,-1.6 L 1.2,1.8"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-width="4.2"
          stroke-linecap="square"
          stroke-linejoin="miter"
        />
        <path
          d="M -8.4,-10.4 L 8.4,-10.4 L 8.4,10.4 L -8.4,10.4 L -8.4,-5.8 L 4.6,-5.8 L 4.6,5.8 L -4.2,5.8 L -4.2,-1.6 L 1.2,-1.6 L 1.2,1.8"
          fill="none"
          stroke="#0B0E17"
          stroke-width="2.7"
          stroke-linecap="square"
          stroke-linejoin="miter"
        />
        <path
          d="M -11.2,-13.5 L -11.2,-5.4 L -9.6,-8.2 L -8.6,-6 L -6.6,-10.4 L -5,-9 L -3.6,-13.5 Z M 3.6,-13.5 L 5,-9.4 L 6.2,-11 L 7.6,-6.6 L 9,-10 L 10.2,-8.4 L 11.2,-4.6 L 11.2,-13.5 Z M -11.2,13.5 L -11.2,10 Q -9.4,9 -8,11 Q -6.8,8.6 -5,10.8 Q -3.4,9.6 -2.2,13.5 Z M 4.6,13.5 Q 5,10.4 7,10.8 Q 8.6,8.8 10,10.4 Q 11,10 11.2,11 L 11.2,13.5 Z"
          fill="#5E9A3C"
          stroke="#0B0E17"
          stroke-width="1"
          stroke-linejoin="round"
        />
      </g>

      <!-- Right Face Spiral (Mirrored, Shadowed) -->
      <g transform="translate(47.5, 40.6) skewY(-26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="0.8"
          fill="rgba(11, 14, 23, 0.34)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <path
          d="M 8.4,-10.4 L -8.4,-10.4 L -8.4,10.4 L 8.4,10.4 L 8.4,-5.8 L -4.6,-5.8 L -4.6,5.8 L 4.2,5.8 L 4.2,-1.6 L -1.2,-1.6 L -1.2,1.8"
          fill="none"
          :stroke="visuals.stoneBevelLight"
          stroke-opacity="0.45"
          stroke-width="3"
          stroke-linecap="square"
          stroke-linejoin="miter"
        />
        <path
          d="M 8.4,-10.4 L -8.4,-10.4 L -8.4,10.4 L 8.4,10.4 L 8.4,-5.8 L -4.6,-5.8 L -4.6,5.8 L 4.2,5.8 L 4.2,-1.6 L -1.2,-1.6 L -1.2,1.8"
          fill="none"
          stroke="#0B0E17"
          stroke-width="2.7"
          stroke-linecap="square"
          stroke-linejoin="miter"
        />
        <path
          d="M 11.2,-13.5 L 11.2,-5.4 L 9.6,-8.2 L 8.6,-6 L 6.6,-10.4 L 5,-9 L 3.6,-13.5 Z M -3.6,-13.5 L -5,-9.4 L -6.2,-11 L -7.6,-6.6 L -9,-10 L -10.2,-8.4 L -11.2,-4.6 L -11.2,-13.5 Z M 11.2,13.5 L 11.2,10 Q 9.4,9 8,11 Q 6.8,8.6 5,10.8 Q 3.4,9.6 2.2,13.5 Z M -4.6,13.5 Q -5,10.4 -7,10.8 Q -8.6,8.8 -10,10.4 Q -11,10 -11.2,11 L -11.2,13.5 Z"
          fill="#3F6B34"
          stroke="#0B0E17"
          stroke-width="1"
          stroke-linejoin="round"
        />
      </g>
    </template>

    <!-- WORLD 5: Echo Caverns — Concentric Sound-Ripple Arcs rimmed in Electric Coral -->
    <template v-else-if="worldId === 'echo-caverns'">
      <!-- Left Face: Acoustic Ripple Monolith Relief -->
      <g transform="translate(16.5, 40.6) skewY(26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="1"
          fill="rgba(11, 14, 23, 0.28)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <!-- Striated crystal limestone horizontal seams -->
        <path
          d="M -11,-8 L 11,-8 M -11,8 L 11,8"
          stroke="#0B0E17"
          stroke-width="0.9"
          stroke-opacity="0.65"
        />
        <!-- Concentric acoustic ripple arcs -->
        <path
          d="M -7.5,-9.5 Q 0,-12 7.5,-9.5 M -7.5,9.5 Q 0,12 7.5,9.5 M -9,-5.2 Q -10.5,0 -9,5.2 M 9,-5.2 Q 10.5,0 9,5.2"
          fill="none"
          stroke="#0B0E17"
          stroke-width="2.1"
          stroke-linecap="round"
        />
        <path
          d="M -7.5,-9.5 Q 0,-12 7.5,-9.5 M -7.5,9.5 Q 0,12 7.5,9.5 M -9,-5.2 Q -10.5,0 -9,5.2 M 9,-5.2 Q 10.5,0 9,5.2"
          fill="none"
          stroke="#FB7185"
          stroke-width="0.85"
          stroke-opacity="0.72"
          stroke-linecap="round"
        />
        <ellipse
          cx="0"
          cy="0"
          rx="6.2"
          ry="7.4"
          fill="rgba(11, 14, 23, 0.34)"
          stroke="#0B0E17"
          stroke-width="1.6"
        />
        <ellipse
          cx="0"
          cy="0"
          rx="3.2"
          ry="4"
          fill="none"
          stroke="#2DD4BF"
          stroke-width="0.95"
          stroke-opacity="0.78"
        />
        <circle cx="0" cy="0" r="1.4" fill="#FB7185" stroke="#0B0E17" stroke-width="0.8" />
      </g>
      <!-- Right Face: Shadowed Acoustic Resonance Relief -->
      <g transform="translate(47.5, 40.6) skewY(-26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="1"
          fill="rgba(11, 14, 23, 0.38)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <path
          d="M -7.5,-9.5 Q 0,-12 7.5,-9.5 M -7.5,9.5 Q 0,12 7.5,9.5"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.9"
          stroke-linecap="round"
        />
        <path
          d="M -7.5,-9.5 Q 0,-12 7.5,-9.5 M -7.5,9.5 Q 0,12 7.5,9.5"
          fill="none"
          stroke="#FB7185"
          stroke-width="0.7"
          stroke-opacity="0.48"
          stroke-linecap="round"
        />
        <ellipse
          cx="0"
          cy="0"
          rx="6.2"
          ry="7.4"
          fill="rgba(11, 14, 23, 0.42)"
          stroke="#0B0E17"
          stroke-width="1.5"
        />
        <ellipse
          cx="0"
          cy="0"
          rx="3"
          ry="3.8"
          fill="none"
          stroke="#2DD4BF"
          stroke-width="0.8"
          stroke-opacity="0.45"
        />
      </g>
    </template>

    <!-- WORLD 6: Runestone Citadel — Nested Procedure Sigils & Fine Gold Hairline Channels -->
    <template v-else-if="worldId === 'runestone-citadel'">
      <!-- Left Face: Gilded Nested Procedure Sigil -->
      <g transform="translate(16.5, 40.6) skewY(26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="0.6"
          fill="rgba(11, 14, 23, 0.26)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <!-- Fine gilded frame inlay -->
        <rect
          x="-9.4"
          y="-11.4"
          width="18.8"
          height="22.8"
          fill="none"
          stroke="#FBBF24"
          stroke-width="0.85"
          stroke-opacity="0.72"
        />
        <!-- Outer carved procedure shield-sigil -->
        <polygon
          points="0,-9.2 7.4,-4.5 6.2,5.5 0,9.8 -6.2,5.5 -7.4,-4.5"
          :fill="visuals.carvedLeftFill"
          stroke="#0B0E17"
          stroke-width="1.45"
          stroke-linejoin="round"
        />
        <!-- Inner nested sigil -->
        <polygon
          points="0,-5.4 4.2,-2.6 3.4,3.2 0,5.6 -3.4,3.2 -4.2,-2.6"
          fill="rgba(11, 14, 23, 0.36)"
          stroke="#FBBF24"
          stroke-width="0.95"
          stroke-linejoin="round"
        />
        <circle cx="0" cy="0.2" r="1.4" fill="#E0F2FE" stroke="#0B0E17" stroke-width="0.7" />
      </g>
      <!-- Right Face: Shadowed Gilded Procedure Sigil -->
      <g transform="translate(47.5, 40.6) skewY(-26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="0.6"
          fill="rgba(11, 14, 23, 0.38)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <rect
          x="-9.4"
          y="-11.4"
          width="18.8"
          height="22.8"
          fill="none"
          stroke="#FBBF24"
          stroke-width="0.75"
          stroke-opacity="0.48"
        />
        <polygon
          points="0,-9.2 7.4,-4.5 6.2,5.5 0,9.8 -6.2,5.5 -7.4,-4.5"
          :fill="visuals.carvedRightFill"
          stroke="#0B0E17"
          stroke-width="1.45"
          stroke-linejoin="round"
        />
        <polygon
          points="0,-5.4 4.2,-2.6 3.4,3.2 0,5.6 -3.4,3.2 -4.2,-2.6"
          fill="rgba(11, 14, 23, 0.45)"
          stroke="#FBBF24"
          stroke-width="0.8"
          stroke-opacity="0.6"
          stroke-linejoin="round"
        />
      </g>
    </template>

    <!-- WORLD 7: The Master's Sanctum — Self-Similar Recursive Spiral Reliefs in Iridescent Violet -->
    <template v-else>
      <!-- Left Face: Recursive Nested Diamond Spiral -->
      <g transform="translate(16.5, 40.6) skewY(26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="0.8"
          fill="rgba(11, 14, 23, 0.34)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <!-- Recursive self-similar diamond frames -->
        <polygon
          points="0,-11.2 9.2,0 0,11.2 -9.2,0"
          fill="none"
          stroke="#A78BFA"
          stroke-width="1.05"
          stroke-opacity="0.72"
          stroke-linejoin="round"
        />
        <polygon
          points="0,-7.4 6,0 0,7.4 -6,0"
          fill="rgba(11, 14, 23, 0.4)"
          stroke="#0B0E17"
          stroke-width="1.4"
          stroke-linejoin="round"
        />
        <polygon
          points="0,-7.4 6,0 0,7.4 -6,0"
          fill="none"
          stroke="#E0F2FE"
          stroke-width="0.75"
          stroke-opacity="0.75"
          stroke-linejoin="round"
        />
        <polygon
          points="0,-3.6 3,0 0,3.6 -3,0"
          fill="#A78BFA"
          fill-opacity="0.35"
          stroke="#E0F2FE"
          stroke-width="0.85"
          stroke-linejoin="round"
        />
        <!-- Starlight corner pinpoints -->
        <circle cx="-7.8" cy="-9.5" r="0.75" fill="#E0F2FE" />
        <circle cx="7.8" cy="9.5" r="0.75" fill="#E0F2FE" />
      </g>
      <!-- Right Face: Shadowed Recursive Relief -->
      <g transform="translate(47.5, 40.6) skewY(-26.1)">
        <rect
          x="-11.2"
          y="-13.5"
          width="22.4"
          height="27"
          rx="0.8"
          fill="rgba(11, 14, 23, 0.46)"
          stroke="#0B0E17"
          stroke-width="1.45"
        />
        <polygon
          points="0,-11.2 9.2,0 0,11.2 -9.2,0"
          fill="none"
          stroke="#A78BFA"
          stroke-width="0.9"
          stroke-opacity="0.48"
          stroke-linejoin="round"
        />
        <polygon
          points="0,-6.6 5.4,0 0,6.6 -5.4,0"
          fill="rgba(11, 14, 23, 0.5)"
          stroke="#E0F2FE"
          stroke-width="0.65"
          stroke-opacity="0.5"
          stroke-linejoin="round"
        />
        <circle cx="0" cy="0" r="1.2" fill="#A78BFA" fill-opacity="0.7" />
      </g>
    </template>
  </g>

  <!-- ========================================================= -->
  <!-- TOP FACE (H1 Carved Monolith: 64×32 Isometric Diamond)    -->
  <!-- ========================================================= -->
  <g v-else>
    <!-- WORLD 1: Abyssal Sanctum — Recessed Nested Octagon/Diamond Boss -->
    <template v-if="worldId === 'abyssal-sanctum'">
      <polygon
        points="32,4.4 55.6,16 32,27.6 8.4,16"
        fill="rgba(11, 14, 23, 0.26)"
        stroke="#0B0E17"
        stroke-width="1.45"
        stroke-linejoin="round"
      />
      <polyline
        points="10,16 32,26.8 54,16"
        fill="none"
        :stroke="visuals.stoneBevelLight"
        stroke-width="0.9"
      />
      <path
        d="M 22,9.3 L 32,7.2 L 42,9.3 M 22,22.7 L 32,24.8 L 42,22.7 M 15.5,12.5 L 18.8,16 L 15.5,19.5 M 48.5,12.5 L 45.2,16 L 48.5,19.5"
        fill="none"
        stroke="#0B0E17"
        stroke-width="1.25"
        stroke-linejoin="round"
      />
      <polygon
        points="32,8.2 48,16 32,23.8 16,16"
        :fill="visuals.carvedTopFill"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="27.6,11.4 36.4,11.4 42.6,16 36.4,20.6 27.6,20.6 21.4,16"
        fill="rgba(11, 14, 23, 0.36)"
        stroke="#0B0E17"
        stroke-width="1.25"
        stroke-linejoin="round"
      />
      <polygon
        points="29.6,13.8 34.4,13.8 36.6,16 34.4,18.2 29.6,18.2 27.4,16"
        :fill="visuals.carvedTopFill"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <path
        d="M 32,5.8 L 27.6,8.8 L 36.4,8.8 Z M 32,26.2 L 27.6,23.2 L 36.4,23.2 Z M 10.6,16 L 15.4,12.6 L 15.4,19.4 Z M 53.4,16 L 48.6,12.6 L 48.6,19.4 Z"
        fill="rgba(11, 14, 23, 0.5)"
        stroke="#0B0E17"
        stroke-width="0.9"
        stroke-linejoin="round"
      />
      <polyline
        points="28.6,13.9 29.6,13.8 34.4,13.8 35.4,13.9"
        fill="none"
        :stroke="visuals.stoneTopHighlight"
        stroke-opacity="0.65"
        stroke-width="0.85"
      />
    </template>

    <!-- WORLD 2: Ember Forge — Carved Basalt Concentric Molten Forge-Rings -->
    <template v-else-if="worldId === 'ember-forge'">
      <path
        d="M 16,8.2 L 22,11.2 M 48,8.2 L 42,11.2 M 16,23.8 L 22,20.8 M 48,23.8 L 42,20.8"
        fill="none"
        stroke="#0B0E17"
        stroke-width="1.45"
        stroke-linecap="round"
      />
      <path
        d="M 32,4.6 L 32,7.6 M 32,24.4 L 32,27.4 M 9.6,16 L 14.4,16 M 49.6,16 L 54.4,16"
        stroke="#0B0E17"
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
        stroke-width="2.2"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="16.2"
        ry="8"
        fill="rgba(11, 14, 23, 0.34)"
        stroke="#0B0E17"
        stroke-width="2.4"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="16.2"
        ry="8"
        fill="none"
        stroke="#A8601F"
        stroke-width="1.05"
        stroke-opacity="0.74"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="10.8"
        ry="5.4"
        :fill="visuals.carvedTopFill"
        stroke="#0B0E17"
        stroke-width="2.2"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="10.8"
        ry="5.4"
        fill="none"
        stroke="#B46924"
        stroke-width="0.95"
        stroke-opacity="0.68"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="5"
        ry="2.5"
        fill="rgba(11, 14, 23, 0.45)"
        stroke="#0B0E17"
        stroke-width="1.25"
      />
      <ellipse cx="32" cy="16" rx="5" ry="2.5" fill="none" stroke="#B46924" stroke-width="0.9" />
      <ellipse
        cx="32"
        cy="16"
        rx="16.2"
        ry="8"
        fill="none"
        stroke="#B46924"
        stroke-opacity="0.25"
        stroke-width="3.4"
      />
      <path
        d="M 12,13 L 18,15.4 L 15,19 M 52,13 L 46,15.8 L 49,19.4 M 30,5.2 L 33,9 L 29.5,11.4 M 20,22 L 24.6,20 L 22.2,16.8 L 24,14 M 44,10 L 41,12 L 41.8,14.6 M 32,27 L 32.6,24.4"
        fill="none"
        stroke="#0B0E17"
        stroke-width="1.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <!-- WORLD 3: Astral Observatory — Unlit Engraved Crescent Moon & Star Astrolabe -->
    <template v-else-if="worldId === 'astral-observatory'">
      <polygon
        points="32,4.4 55.2,16 32,27.6 8.8,16"
        fill="rgba(11, 14, 23, 0.24)"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polyline
        points="10.5,16 32,26.6 53.5,16"
        fill="none"
        :stroke="visuals.stoneBevelLight"
        stroke-width="0.8"
      />
      <path
        d="M 28.5,7.2 L 32,5.6 L 35.5,7.2 M 28.5,24.8 L 32,26.4 L 35.5,24.8"
        fill="none"
        stroke="#0B0E17"
        stroke-width="1.2"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="14.5"
        ry="7.3"
        fill="rgba(11, 14, 23, 0.3)"
        stroke="#0B0E17"
        stroke-width="1.5"
      />
      <!-- Unlit Carved Crescent Moon (Isometric 2:1 Projection with Inner Bevel) -->
      <path
        d="M 34.4,11.8 A 9.4,4.8 0 1,0 36.2,19.4 A 7.2,3.7 0 1,1 34.4,11.8 Z"
        :fill="visuals.carvedTopFill"
        stroke="#0B0E17"
        stroke-width="1.25"
        stroke-linejoin="round"
      />
      <path
        d="M 25.4,15.8 A 7.2,3.7 0 0,0 35.2,19.1"
        fill="none"
        :stroke="visuals.stoneTopHighlight"
        stroke-opacity="0.55"
        stroke-width="0.7"
        stroke-linecap="round"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="14.5"
        ry="7.3"
        fill="none"
        :stroke="visuals.stoneBevelLight"
        stroke-opacity="0.65"
        stroke-width="0.7"
      />
      <!-- Delicate cardinal corner chevrons outside the medallion ring -->
      <path
        d="M 32,5.8 L 30.2,7.2 L 33.8,7.2 Z M 32,26.2 L 30.2,24.8 L 33.8,24.8 Z M 11.4,16 L 14.4,14.6 L 14.4,17.4 Z M 52.6,16 L 49.6,14.6 L 49.6,17.4 Z"
        fill="rgba(11, 14, 23, 0.36)"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linejoin="round"
      />
      <path
        d="M 9.6,14 L 13,15.2 L 12.2,17.8 M 54.4,18 L 51,16.8 L 52,14.4 M 24,26 L 26,23.4"
        stroke="#0B0E17"
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
        stroke-width="1"
      />
      <!-- Unlit Carved 4-Point Astral Star (Small, nestled inside crescent hollow) -->
      <polygon
        points="35.8,12.2 36.8,14.2 39.8,14.9 36.8,15.6 35.8,17.6 34.8,15.6 31.8,14.9 34.8,14.2"
        :fill="visuals.carvedTopFill"
        stroke="#0B0E17"
        stroke-width="1.05"
        stroke-linejoin="round"
      />
    </template>

    <!-- WORLD 4: Sunken Jade — Bold Temple Greek-Key Labyrinth Spiral -->
    <template v-else-if="worldId === 'sunken-jade'">
      <polygon
        points="32,4.4 55.4,16 32,27.6 8.6,16"
        fill="rgba(11, 14, 23, 0.22)"
        stroke="#0B0E17"
        stroke-width="1.45"
        stroke-linejoin="round"
      />
      <path
        d="M 32.0,3.2 L 57.5,16.0 L 32.0,28.8 L 6.5,16.0 L 26.8,5.9 L 47.0,16.0 L 32.0,23.5 L 17.0,16.0 L 26.8,11.1 L 36.5,16.0 L 31.2,18.6"
        fill="none"
        :stroke="visuals.stoneBevelLight"
        stroke-width="3.1"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M 32.0,3.2 L 57.5,16.0 L 32.0,28.8 L 6.5,16.0 L 26.8,5.9 L 47.0,16.0 L 32.0,23.5 L 17.0,16.0 L 26.8,11.1 L 36.5,16.0 L 31.2,18.6"
        fill="none"
        stroke="#0B0E17"
        stroke-width="1.95"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M 9,16 L 14,12.6 L 17,14.4 L 15,16.6 L 17.6,18.4 L 14,19.8 Z M 55,16 L 50,12.6 L 47,14.4 L 49,16.6 L 46.4,18.4 L 50,19.8 Z M 32,4.6 L 37,7.4 L 33.6,9.2 L 32,7.6 L 30.4,9.2 L 27,7.4 Z M 22,24 L 26,23.4 L 24.4,26 Z"
        fill="#5E9A3C"
        stroke="#0B0E17"
        stroke-width="1"
        stroke-linejoin="round"
      />
    </template>

    <!-- WORLD 5: Echo Caverns — Concentric Sound-Ripple Arcs on Limestone Top -->
    <template v-else-if="worldId === 'echo-caverns'">
      <polygon
        points="32,4.4 55.4,16 32,27.6 8.6,16"
        fill="rgba(11, 14, 23, 0.24)"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <ellipse cx="32" cy="16" rx="16.4" ry="8.1" fill="none" stroke="#0B0E17" stroke-width="2.1" />
      <ellipse
        cx="32"
        cy="16"
        rx="16.4"
        ry="8.1"
        fill="none"
        stroke="#FB7185"
        stroke-width="0.9"
        stroke-opacity="0.72"
        stroke-dasharray="8 3"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="10.4"
        ry="5.2"
        fill="rgba(11, 14, 23, 0.3)"
        stroke="#0B0E17"
        stroke-width="1.7"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="10.4"
        ry="5.2"
        fill="none"
        stroke="#2DD4BF"
        stroke-width="0.85"
        stroke-opacity="0.72"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="4.2"
        ry="2.1"
        fill="#FB7185"
        fill-opacity="0.45"
        stroke="#0B0E17"
        stroke-width="1.1"
      />
    </template>

    <!-- WORLD 6: Runestone Citadel — Nested Gilded Procedure Sigil Top -->
    <template v-else-if="worldId === 'runestone-citadel'">
      <polygon
        points="32,4.2 55.6,16 32,27.8 8.4,16"
        fill="rgba(11, 14, 23, 0.24)"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,5.6 52.8,16 32,26.4 11.2,16"
        fill="none"
        stroke="#FBBF24"
        stroke-width="0.9"
        stroke-opacity="0.78"
        stroke-linejoin="round"
      />
      <polygon
        points="32,9.2 45.6,16 32,22.8 18.4,16"
        :fill="visuals.carvedTopFill"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polygon
        points="32,12 40,16 32,20 24,16"
        fill="rgba(11, 14, 23, 0.34)"
        stroke="#FBBF24"
        stroke-width="0.9"
        stroke-linejoin="round"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="2.4"
        ry="1.2"
        fill="#E0F2FE"
        stroke="#0B0E17"
        stroke-width="0.7"
      />
    </template>

    <!-- WORLD 7: The Master's Sanctum — Recursive Starlit Obsidian Top -->
    <template v-else>
      <polygon
        points="32,4.2 55.6,16 32,27.8 8.4,16"
        fill="rgba(11, 14, 23, 0.32)"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,6.2 51.6,16 32,25.8 12.4,16"
        fill="none"
        stroke="#A78BFA"
        stroke-width="1"
        stroke-opacity="0.78"
        stroke-linejoin="round"
      />
      <polygon
        points="32,9.8 44.4,16 32,22.2 19.6,16"
        fill="rgba(11, 14, 23, 0.42)"
        stroke="#E0F2FE"
        stroke-width="0.85"
        stroke-opacity="0.8"
        stroke-linejoin="round"
      />
      <polygon
        points="32,12.8 38.4,16 32,19.2 25.6,16"
        fill="#A78BFA"
        fill-opacity="0.4"
        stroke="#E0F2FE"
        stroke-width="0.85"
        stroke-linejoin="round"
      />
      <circle cx="21" cy="12" r="0.7" fill="#E0F2FE" />
      <circle cx="43" cy="20" r="0.7" fill="#E0F2FE" />
    </template>
  </g>
</template>
