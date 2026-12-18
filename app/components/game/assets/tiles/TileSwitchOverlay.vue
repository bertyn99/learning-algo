<script setup lang="ts">
import type { WorldId } from "#shared/schemas/world.zod";
import type { WorldTileVisuals } from "./tileVisuals";
import { computed, useId } from "vue";

const { worldId, visuals, isActive } = defineProps<{
  worldId: WorldId;
  visuals: WorldTileVisuals;
  isActive: boolean;
}>();

const stateColor = computed(() => (isActive ? visuals.switchActive : visuals.switchDormant));
const glowGradientId = `switch-glow-${useId()}`;
const runeOpacity = computed(() => (isActive ? 0.98 : 0.72));
</script>

<template>
  <!-- Carved Stone Switch Pressure Plate (World-Reactive 3D Plinth) -->
  <svg viewBox="0 0 64 32" class="absolute inset-0 w-16 h-8 pointer-events-none overflow-visible">
    <defs>
      <radialGradient :id="glowGradientId" cx="50%" cy="50%" r="50%">
        <stop offset="0%" :stop-color="stateColor" stop-opacity="0.5" />
        <stop offset="60%" :stop-color="stateColor" stop-opacity="0.14" />
        <stop offset="100%" :stop-color="stateColor" stop-opacity="0" />
      </radialGradient>
    </defs>

    <!-- Active radial aura -->
    <ellipse v-if="isActive" cx="32" cy="12.5" rx="24" ry="12" :fill="`url(#${glowGradientId})`" />

    <!-- WORLD 1, 2 & 6: Flush-Inlaid Floor Conduit Channels (Back NW/NE behind plinth, Front SW/SE to slab rim) -->
    <g
      v-if="
        worldId === 'abyssal-sanctum' ||
        worldId === 'ember-forge' ||
        worldId === 'runestone-citadel'
      "
    >
      <!-- Back conduits (NW & NE) -->
      <path
        d="M 16,8 L 24,12 M 48,8 L 40,12"
        fill="none"
        stroke="#0B0E17"
        stroke-width="2.4"
        stroke-linecap="butt"
      />
      <path
        d="M 16,8 L 24,12 M 48,8 L 40,12"
        fill="none"
        :stroke="worldId === 'runestone-citadel' && isActive ? '#E0F2FE' : stateColor"
        stroke-width="1.2"
        stroke-linecap="butt"
        :opacity="isActive ? 0.95 : 0.48"
      />
      <!-- Front conduits (SW & SE, including slight lip over slab front edge) -->
      <path
        d="M 16,26 L 16,24 L 23.5,20.25 M 48,26 L 48,24 L 40.5,20.25"
        fill="none"
        stroke="#0B0E17"
        stroke-width="2.4"
        stroke-linecap="butt"
        stroke-linejoin="round"
      />
      <path
        d="M 16,26 L 16,24 L 23.5,20.25 M 48,26 L 48,24 L 40.5,20.25"
        fill="none"
        :stroke="worldId === 'runestone-citadel' && isActive ? '#E0F2FE' : stateColor"
        stroke-width="1.2"
        stroke-linecap="butt"
        stroke-linejoin="round"
        :opacity="isActive ? 0.95 : 0.48"
      />
    </g>

    <!-- WORLD 1: ABYSSAL SANCTUM — Rune Pressure Switch -->
    <template v-if="worldId === 'abyssal-sanctum'">
      <!-- Subtle slab corner cracks -->
      <path
        d="M 8,16 L 11,14.8 M 56,16 L 53,17.2 M 32,29 L 30.2,27.5"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.9"
        stroke-linecap="round"
        opacity="0.55"
      />
      <!-- Wide Low-Profile 3D Beveled Plinth -->
      <polygon
        points="12,13 32,23 32,26 12,16"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polygon
        points="32,23 52,13 52,16 32,26"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polygon
        points="32,3 52,13 32,23 12,13"
        :fill="visuals.pedestalTop"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <!-- Conduits climbing the sloped plinth walls -->
      <path
        d="M 22.5,18.2 L 22.5,21.2 M 41.5,18.2 L 41.5,21.2"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.25"
        stroke-linecap="butt"
        :opacity="isActive ? 0.95 : 0.5"
      />
      <!-- Inner recessed plate -->
      <polygon
        points="32,6 46,13 32,20 18,13"
        :fill="visuals.switchPlinth"
        stroke="#0B0E17"
        stroke-width="1.1"
        stroke-linejoin="round"
      />
      <!-- Crisp Square Spiral Rune -->
      <path
        d="M 32,9.2 L 38.4,12.4 L 32,15.6 L 26.8,13 L 32,10.4 L 35.2,12 L 32,13.6"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.15"
        stroke-linecap="round"
        stroke-linejoin="round"
        :opacity="runeOpacity"
      />
    </template>

    <!-- WORLD 2: EMBER FORGE — Loop-Rune Switch -->
    <template v-else-if="worldId === 'ember-forge'">
      <!-- Stepped Basalt Base -->
      <polygon
        points="11,14.5 32,25 32,27.2 11,16.7"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,25 53,14.5 53,16.7 32,27.2"
        fill="#1A100D"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,4 53,14.5 32,25 11,14.5"
        :fill="visuals.switchPlinth"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <!-- Upper Basalt Pressure Cap -->
      <polygon
        points="14.5,12.5 32,21.25 32,24 14.5,15.25"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,21.25 49.5,12.5 49.5,15.25 32,24"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,3.75 49.5,12.5 32,21.25 14.5,12.5"
        :fill="visuals.pedestalTop"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <!-- Conduit notches climbing the basalt plinth -->
      <path
        d="M 22.5,19.2 L 22.5,22.2 M 41.5,19.2 L 41.5,22.2"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.25"
        stroke-linecap="butt"
        :opacity="isActive ? 0.95 : 0.5"
      />
      <!-- Sleek Loop-Rune: 2 Chasing Curved Arrows -->
      <path
        d="M 23.8,11.6 A 9.4,4.7 0 0 1 40.4,10.8 M 38.4,9.6 L 40.8,11 L 38,11.8"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.15"
        stroke-linecap="round"
        stroke-linejoin="round"
        :opacity="runeOpacity"
      />
      <path
        d="M 40.2,13.4 A 9.4,4.7 0 0 1 23.6,14.2 M 25.6,15.4 L 23.2,14 L 26,13.2"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.15"
        stroke-linecap="round"
        stroke-linejoin="round"
        :opacity="runeOpacity"
      />
    </template>

    <!-- WORLD 3: ASTRAL OBSERVATORY — Astral Rune Switch -->
    <template v-else-if="worldId === 'astral-observatory'">
      <!-- Subtle slab corner cracks -->
      <path
        d="M 6,16 L 9.2,14.6 M 58,16 L 54.8,17.4"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.9"
        stroke-linecap="round"
        opacity="0.55"
      />
      <!-- Lower Wide Obsidian Step -->
      <polygon
        points="10,14 32,25 32,27.5 10,16.5"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,25 54,14 54,16.5 32,27.5"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,3 54,14 32,25 10,14"
        :fill="visuals.switchPlinth"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <!-- Upper Dark Obsidian Platform -->
      <polygon
        points="14.5,11.8 32,20.5 32,23.2 14.5,14.5"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,20.5 49.5,11.8 49.5,14.5 32,23.2"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,3 49.5,11.8 32,20.5 14.5,11.8"
        :fill="visuals.switchPlinth"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <!-- Frosted back rim highlight -->
      <polyline
        points="15.5,11.6 32,3.4 48.5,11.6"
        fill="none"
        stroke="#8B8FA8"
        stroke-width="0.9"
        stroke-opacity="0.4"
      />
      <!-- Delicate Concentric Astrolabe Ring -->
      <ellipse
        cx="32"
        cy="11.8"
        rx="10.4"
        ry="5.2"
        fill="none"
        :stroke="stateColor"
        stroke-width="1"
        :opacity="runeOpacity"
      />
      <ellipse
        cx="32"
        cy="11.8"
        rx="4.6"
        ry="2.3"
        fill="none"
        :stroke="isActive ? '#C084FC' : stateColor"
        stroke-width="0.95"
        :opacity="runeOpacity"
      />
      <!-- 4 Radial Spokes along isometric axes -->
      <path
        d="M 24.6,8.1 L 28.8,10.2 M 39.4,8.1 L 35.2,10.2 M 24.6,15.5 L 28.8,13.4 M 39.4,15.5 L 35.2,13.4"
        fill="none"
        :stroke="stateColor"
        stroke-width="0.95"
        stroke-linecap="round"
        :opacity="runeOpacity"
      />
      <!-- 4 Hollow Orbital Nodes -->
      <circle
        cx="32"
        cy="8.1"
        r="1.15"
        :fill="visuals.switchPlinth"
        :stroke="isActive ? '#C084FC' : stateColor"
        stroke-width="0.9"
        :opacity="runeOpacity"
      />
      <circle
        cx="32"
        cy="15.5"
        r="1.15"
        :fill="visuals.switchPlinth"
        :stroke="isActive ? '#C084FC' : stateColor"
        stroke-width="0.9"
        :opacity="runeOpacity"
      />
      <circle
        cx="24.5"
        cy="11.8"
        r="1.15"
        :fill="visuals.switchPlinth"
        :stroke="stateColor"
        stroke-width="0.9"
        :opacity="runeOpacity"
      />
      <circle
        cx="39.5"
        cy="11.8"
        r="1.15"
        :fill="visuals.switchPlinth"
        :stroke="stateColor"
        stroke-width="0.9"
        :opacity="runeOpacity"
      />
    </template>

    <!-- WORLD 4: SUNKEN JADE — Spiral-Rune Switch -->
    <template v-else-if="worldId === 'sunken-jade'">
      <!-- Outer slab moss corner tufts -->
      <path
        d="M 29,2.2 L 32,0.7 L 35,2.2 L 32,3.4 Z M 4.5,14.8 L 8,13.4 L 9.5,15.8 L 6,17 Z M 54.5,15.8 L 56,13.4 L 59.5,14.8 L 58,17 Z"
        fill="#4D7C4F"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linejoin="round"
      />
      <!-- Lower Stepped Jade Base -->
      <polygon
        points="11,14 32,24.5 32,27.5 11,17"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,24.5 53,14 53,17 32,27.5"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,3.5 53,14 32,24.5 11,14"
        :fill="visuals.switchPlinth"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <!-- Carved block seams on stepped base -->
      <path
        d="M 18,17.5 L 18,20.5 M 46,17.5 L 46,20.5"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.9"
        opacity="0.7"
      />
      <!-- Upper Beveled Jade Cap -->
      <polygon
        points="15,11.2 32,19.7 32,22.8 15,14.3"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,19.7 49,11.2 49,14.3 32,22.8"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <polygon
        points="32,2.7 49,11.2 32,19.7 15,11.2"
        :fill="visuals.pedestalTop"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <!-- Glowing Side Conduit Channels -->
      <path
        d="M 16,13.4 L 21.5,16.1 L 21.5,19.2 M 26.8,19.6 L 32,22.2 L 37.2,19.6 M 42.5,19.2 L 42.5,16.1 L 48,13.4"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.2"
        stroke-linecap="round"
        stroke-linejoin="round"
        :opacity="isActive ? 0.95 : 0.48"
      />
      <!-- Moss tufts on plinth corners -->
      <path
        d="M 11.5,14 L 15,12.2 L 16.2,14.2 Z M 48.5,12.2 L 52.5,14 L 47.8,14.2 Z"
        fill="#4D7C4F"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linejoin="round"
      />
      <!-- Curved Isometric Spiral Rune -->
      <path
        d="M 32,6.4 Q 42.5,6.4 42.5,11.2 Q 42.5,15.8 32,15.8 Q 23.2,15.8 23.2,11.2 Q 23.2,8 32,8 Q 38.2,8 38.2,11.2 Q 38.2,13.6 32,13.6 Q 28.4,13.6 28.4,11.4 Q 28.4,10.2 32,10.2"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.2"
        stroke-linecap="round"
        :opacity="runeOpacity"
      />
    </template>

    <!-- WORLD 5: ECHO CAVERNS — Acoustic Ripple Switch -->
    <template v-else-if="worldId === 'echo-caverns'">
      <polygon
        points="12,13 32,23 32,26 12,16"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polygon
        points="32,23 52,13 52,16 32,26"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polygon
        points="32,3 52,13 32,23 12,13"
        :fill="visuals.pedestalTop"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <ellipse
        cx="32"
        cy="13"
        rx="11"
        ry="5.5"
        :fill="visuals.switchPlinth"
        stroke="#0B0E17"
        stroke-width="1.15"
      />
      <ellipse
        cx="32"
        cy="13"
        rx="8.6"
        ry="4.3"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.15"
        stroke-dasharray="5 2"
        :opacity="runeOpacity"
      />
      <ellipse
        cx="32"
        cy="13"
        rx="4.4"
        ry="2.2"
        fill="none"
        :stroke="isActive ? '#2DD4BF' : stateColor"
        stroke-width="1.05"
        :opacity="runeOpacity"
      />
      <circle cx="32" cy="13" r="1.4" :fill="stateColor" :opacity="runeOpacity" />
    </template>

    <!-- WORLD 6: RUNESTONE CITADEL — Gilded Nested Procedure Switch -->
    <template v-else-if="worldId === 'runestone-citadel'">
      <polygon
        points="12,13 32,23 32,26 12,16"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polygon
        points="32,23 52,13 52,16 32,26"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polygon
        points="32,3 52,13 32,23 12,13"
        :fill="visuals.pedestalTop"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,5.6 47.4,13 32,20.4 16.6,13"
        :fill="visuals.switchPlinth"
        stroke="#FBBF24"
        stroke-width="0.9"
        stroke-opacity="0.7"
        stroke-linejoin="round"
      />
      <!-- Nested Procedure Diamond Sigil -->
      <polygon
        points="32,8.4 41.2,13 32,17.6 22.8,13"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.2"
        stroke-linejoin="round"
        :opacity="runeOpacity"
      />
      <polygon
        points="32,10.8 36.4,13 32,15.2 27.6,13"
        fill="none"
        :stroke="isActive ? '#E0F2FE' : stateColor"
        stroke-width="1"
        stroke-linejoin="round"
        :opacity="runeOpacity"
      />
    </template>

    <!-- WORLD 7: THE MASTER'S SANCTUM — Recursive Starlight Obsidian Switch -->
    <template v-else>
      <polygon
        points="12,13 32,23 32,26 12,16"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polygon
        points="32,23 52,13 52,16 32,26"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <polygon
        points="32,3 52,13 32,23 12,13"
        :fill="visuals.switchPlinth"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,6.4 45.2,13 32,19.6 18.8,13"
        fill="none"
        :stroke="stateColor"
        stroke-width="1.15"
        stroke-linejoin="round"
        :opacity="runeOpacity"
      />
      <polygon
        points="32,9.4 39.2,13 32,16.6 24.8,13"
        fill="none"
        :stroke="isActive ? '#E0F2FE' : stateColor"
        stroke-width="1.05"
        stroke-linejoin="round"
        :opacity="runeOpacity"
      />
      <circle cx="32" cy="13" r="1.4" :fill="isActive ? '#E0F2FE' : stateColor" />
    </template>
  </svg>
</template>
