<script setup lang="ts">
import type { WorldId } from "#shared/schemas/world.zod";
import type { WorldTileVisuals } from "./tileVisuals";
import { useId } from "vue";

const { worldId, visuals } = defineProps<{
  worldId: WorldId;
  visuals: WorldTileVisuals;
}>();

const beamGradId = useId();
const haloGradId = useId();
</script>

<template>
  <!-- World-Reactive Teleporter Portal Pad -->
  <svg
    viewBox="0 0 64 48"
    class="absolute -top-4 left-0 w-16 h-12 pointer-events-none overflow-visible"
  >
    <defs>
      <linearGradient :id="beamGradId" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" :stop-color="visuals.teleportInner" stop-opacity="0.4" />
        <stop offset="55%" :stop-color="visuals.teleportOuter" stop-opacity="0.18" />
        <stop offset="100%" :stop-color="visuals.teleportOuter" stop-opacity="0" />
      </linearGradient>
      <radialGradient :id="haloGradId" cx="50%" cy="50%" r="50%">
        <stop offset="55%" :stop-color="visuals.teleportOuter" stop-opacity="0.38" />
        <stop offset="100%" :stop-color="visuals.teleportOuter" stop-opacity="0" />
      </radialGradient>
    </defs>

    <!-- All ground pad rings shifted by +16 in Y (center = 32, 32) -->
    <g transform="translate(0, 16)">
      <!-- Subtle Outer Ambient Halo -->
      <ellipse cx="32" cy="16" rx="20" ry="10" :fill="`url(#${haloGradId})`" />

      <!-- Sunken Pad Base -->
      <ellipse
        cx="32"
        cy="16"
        rx="16.5"
        ry="8.3"
        :fill="visuals.teleportBase"
        stroke="#0B0E17"
        stroke-width="1.4"
      />

      <!-- World 1: Abyssal Sanctum — Violet/Mint Concentric Rings -->
      <template v-if="worldId === 'abyssal-sanctum'">
        <ellipse
          cx="32"
          cy="16"
          rx="15"
          ry="7.5"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="1.3"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="10.6"
          ry="5.3"
          fill="none"
          :stroke="visuals.teleportInner"
          stroke-width="1.1"
          stroke-dasharray="5 2.5"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="5.6"
          ry="2.8"
          fill="none"
          :stroke="visuals.teleportInner"
          stroke-width="1"
        />
        <ellipse cx="32" cy="16" rx="2" ry="1" :fill="visuals.teleportCore" />
      </template>

      <!-- World 2: Ember Forge — Crisp Solar Sundial + Double Inner Rings + Ember Sparks -->
      <template v-else-if="worldId === 'ember-forge'">
        <ellipse
          cx="32"
          cy="16"
          rx="15"
          ry="7.5"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="0.95"
        />
        <!-- Crisp Delicate Cardinal Sun-Ray Ticks -->
        <path
          d="M32 6.6 L32 8.2 M30 6.9 L30.3 8.3 M34 6.9 L33.7 8.3
             M32 25.4 L32 23.8 M30 25.1 L30.3 23.7 M34 25.1 L33.7 23.7
             M14.2 16 L17 16 M15.1 14.8 L17.3 15.3 M15.1 17.2 L17.3 16.7
             M49.8 16 L47 16 M48.9 14.8 L46.7 15.3 M48.9 17.2 L46.7 16.7"
          stroke="#FDE047"
          stroke-width="0.7"
          stroke-linecap="round"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="11"
          ry="5.5"
          fill="none"
          :stroke="visuals.teleportInner"
          stroke-width="0.95"
          stroke-dasharray="5 2"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="7.2"
          ry="3.6"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="0.8"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="4.4"
          ry="2.2"
          fill="none"
          :stroke="visuals.teleportCore"
          stroke-width="0.9"
        />
        <ellipse cx="32" cy="16" rx="1.8" ry="0.9" :fill="visuals.teleportCore" />
        <!-- Tiny Ember Sparks -->
        <circle cx="21" cy="11" r="0.55" fill="#FDE047" />
        <circle cx="44" cy="12" r="0.55" fill="#F59E0B" />
        <circle cx="38" cy="21" r="0.5" fill="#FDE047" />
      </template>

      <!-- World 3: Astral Observatory — Thin Crosshair Astrolabe + Diagonal Ticks + 4-Point Stars -->
      <template v-else-if="worldId === 'astral-observatory'">
        <ellipse
          cx="32"
          cy="16"
          rx="14.5"
          ry="7.25"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="0.9"
        />
        <!-- 4 Diagonal Ticks on Outer Violet Ring -->
        <path
          d="M21 10.5 L22.5 11.4 M43 10.5 L41.5 11.4 M21 21.5 L22.5 20.6 M43 21.5 L41.5 20.6"
          stroke="#C084FC"
          stroke-width="0.8"
          stroke-linecap="round"
        />
        <!-- Razor-Thin Extended Crosshairs -->
        <path
          d="M14.5 16 L24.5 16 M39.5 16 L49.5 16 M32 7.2 L32 12.2 M32 19.8 L32 24.8"
          stroke="#38BDF8"
          stroke-width="0.75"
          stroke-linecap="round"
          stroke-opacity="0.9"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="9.6"
          ry="4.8"
          fill="none"
          :stroke="visuals.teleportInner"
          stroke-width="0.9"
          stroke-dasharray="4 2"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="4.8"
          ry="2.4"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="0.85"
        />
        <ellipse cx="32" cy="16" rx="1.7" ry="0.85" :fill="visuals.teleportCore" />
        <!-- 4 Cardinal 4-Point Star Glints -->
        <path
          d="M32 4.6 L32.45 5.4 L33.25 5.85 L32.45 6.3 L32 7.1 L31.55 6.3 L30.75 5.85 L31.55 5.4 Z
             M32 24.9 L32.45 25.7 L33.25 26.15 L32.45 26.6 L32 27.4 L31.55 26.6 L30.75 26.15 L31.55 25.7 Z
             M12.5 14.8 L12.95 15.6 L13.75 16.05 L12.95 16.5 L12.5 17.3 L12.05 16.5 L11.25 16.05 L12.05 15.6 Z
             M51.5 14.8 L51.95 15.6 L52.75 16.05 L51.95 16.5 L51.5 17.3 L51.05 16.5 L50.25 16.05 L51.05 15.6 Z"
          fill="#C084FC"
        />
      </template>

      <!-- World 4: Sunken Jade — Gold Rim + 8 Emerald Spiral Glyphs + Corner Inlays -->
      <template v-else-if="worldId === 'sunken-jade'">
        <ellipse
          cx="32"
          cy="16"
          rx="14.8"
          ry="7.4"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="1.05"
        />
        <path
          d="M32 4.8 L34.2 6.6 L29.8 6.6 Z M32 27.2 L34.2 25.4 L29.8 25.4 Z
             M10.5 16 L13.8 14.6 L13.8 17.4 Z M53.5 16 L50.2 14.6 L50.2 17.4 Z"
          fill="none"
          stroke="#19342C"
          stroke-width="1"
          stroke-linejoin="round"
        />
        <!-- 8 Legible Emerald Spiral-Glyph Nodes Along Track -->
        <g fill="none" :stroke="visuals.teleportInner" stroke-width="0.9" stroke-linecap="round">
          <path d="M31.2 10.1 L32.8 10.1 L32.8 11 L31.8 11" />
          <path d="M31.2 21.1 L32.8 21.1 L32.8 22 L31.8 22" />
          <path d="M20.2 15.5 L21.6 15.5 L21.6 16.5 L20.6 16.5" />
          <path d="M42.4 15.5 L43.8 15.5 L43.8 16.5 L42.8 16.5" />
          <path d="M23.5 11.7 L24.8 11.7 L24.8 12.6" />
          <path d="M39.2 11.7 L40.5 11.7 L40.5 12.6" />
          <path d="M23.5 19.6 L24.8 19.6 L24.8 20.5" />
          <path d="M39.2 19.6 L40.5 19.6 L40.5 20.5" />
        </g>
        <ellipse
          cx="32"
          cy="16"
          rx="5.6"
          ry="2.8"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="1"
        />
        <ellipse cx="32" cy="16" rx="1.6" ry="0.8" :fill="visuals.teleportCore" />
      </template>

      <!-- World 5: Echo Caverns — Concentric Coral & Teal Harmonic Ripple Rings + Cardinal Ticks -->
      <template v-else-if="worldId === 'echo-caverns'">
        <ellipse
          cx="32"
          cy="16"
          rx="15"
          ry="7.5"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="1.2"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="11.2"
          ry="5.6"
          fill="none"
          :stroke="visuals.teleportInner"
          stroke-width="1"
          stroke-dasharray="6 2.5"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="7.2"
          ry="3.6"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="0.95"
        />
        <!-- 4 Cardinal Acoustic Resonance Ticks -->
        <path
          d="M32 6.2 L32 8.4 M32 23.6 L32 25.8 M13.8 16 L17.2 16 M46.8 16 L50.2 16"
          stroke="#2DD4BF"
          stroke-width="1.05"
          stroke-linecap="round"
        />
        <ellipse cx="32" cy="16" rx="2.4" ry="1.2" :fill="visuals.teleportCore" />
      </template>

      <!-- World 6: Runestone Citadel — Astrolabe-Gold & Prismatic-Cyan Rings + Nested Diamond Markers -->
      <template v-else-if="worldId === 'runestone-citadel'">
        <ellipse
          cx="32"
          cy="16"
          rx="15"
          ry="7.5"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="1.15"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="10.4"
          ry="5.2"
          fill="none"
          :stroke="visuals.teleportInner"
          stroke-width="1"
          stroke-dasharray="4 2"
        />
        <polygon
          points="32,11.6 40.8,16 32,20.4 23.2,16"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="0.95"
          stroke-linejoin="round"
        />
        <!-- 4 Nested Diamond Cardinal Anchors -->
        <path
          d="M32 5.4 L33.6 6.8 L32 8.2 L30.4 6.8 Z
             M32 23.8 L33.6 25.2 L32 26.6 L30.4 25.2 Z
             M12.6 16 L14.4 15 L16.2 16 L14.4 17 Z
             M47.8 16 L49.6 15 L51.4 16 L49.6 17 Z"
          :fill="visuals.teleportOuter"
          stroke="#0B0E17"
          stroke-width="0.55"
        />
        <ellipse cx="32" cy="16" rx="2.2" ry="1.1" :fill="visuals.teleportCore" />
      </template>

      <!-- World 7: The Master's Sanctum — Recursive Star Rings in Violet & Starlight + Void Anchors -->
      <template v-else>
        <ellipse
          cx="32"
          cy="16"
          rx="15.2"
          ry="7.6"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="1.15"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="10.8"
          ry="5.4"
          fill="none"
          :stroke="visuals.teleportInner"
          stroke-width="0.95"
          stroke-dasharray="5 2"
        />
        <polygon
          points="32,10.2 43.6,16 32,21.8 20.4,16"
          fill="none"
          :stroke="visuals.teleportOuter"
          stroke-width="0.9"
          stroke-linejoin="round"
        />
        <polygon
          points="32,12.8 38.4,16 32,19.2 25.6,16"
          fill="none"
          :stroke="visuals.teleportInner"
          stroke-width="0.9"
          stroke-linejoin="round"
        />
        <!-- 4 Diamond Void Anchors -->
        <path
          d="M32 4.8 L33.4 6.4 L32 8 L30.6 6.4 Z
             M32 24 L33.4 25.6 L32 27.2 L30.6 25.6 Z
             M11.6 16 L13.6 14.9 L15.6 16 L13.6 17.1 Z
             M48.4 16 L50.4 14.9 L52.4 16 L50.4 17.1 Z"
          :fill="visuals.teleportInner"
          stroke="#0B0E17"
          stroke-width="0.55"
        />
        <ellipse cx="32" cy="16" rx="1.8" ry="0.9" :fill="visuals.teleportCore" />
      </template>
    </g>

    <!-- Vertical Aura Column & 4 Staggered Floating Runes (World 1 only, matching catalog) -->
    <template v-if="worldId === 'abyssal-sanctum'">
      <polygon points="20,31 44,31 41,7 23,7" :fill="`url(#${beamGradId})`" class="teleport-beam" />
      <g class="teleport-runes" fill="none" stroke-linecap="round">
        <!-- 2 Violet Runes -->
        <path
          d="M19 21 L19 15.5 M19 18 L21.2 17 M45 20 L45 14.5 M43.4 16.8 L46.2 16.8"
          :stroke="visuals.teleportOuter"
          stroke-width="1"
        />
        <!-- 2 Mint Runes -->
        <path
          d="M27 14 L27 9 M25.8 11.5 L28.2 10.5 M37 15.5 L37 10.5 M35.8 13 L38.2 14"
          :stroke="visuals.teleportInner"
          stroke-width="0.95"
        />
      </g>
    </template>
  </svg>
</template>

<style scoped>
.teleport-beam {
  animation: beam-pulse 2.4s ease-in-out infinite;
}

.teleport-runes {
  animation: rune-float 2.8s ease-in-out infinite;
}

@keyframes beam-pulse {
  0%,
  100% {
    opacity: 0.6;
  }
  50% {
    opacity: 0.95;
  }
}

@keyframes rune-float {
  0%,
  100% {
    transform: translateY(0px);
    opacity: 0.72;
  }
  50% {
    transform: translateY(-2px);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .teleport-beam,
  .teleport-runes {
    animation: none !important;
  }
}
</style>
