<script setup lang="ts">
import type { WorldId } from "#shared/schemas/world.zod";
import type { WorldTileVisuals } from "./tileVisuals";
import { useId } from "vue";

const { worldId, visuals, isLit } = defineProps<{
  worldId: WorldId;
  visuals: WorldTileVisuals;
  isLit: boolean;
}>();

const haloId = useId();
</script>

<template>
  <!-- World-Reactive Faceted Crystal Beacon on 3-Tiered Carved Stone Pedestal -->
  <div class="goal-indicator" :class="{ lit: isLit }">
    <svg viewBox="0 0 48 60" class="w-12 h-[60px] overflow-visible pointer-events-none">
      <defs>
        <radialGradient :id="haloId" cx="50%" cy="50%" r="50%">
          <stop offset="0%" :stop-color="visuals.crystalLitHighlight" stop-opacity="0.52" />
          <stop offset="48%" :stop-color="visuals.crystalLit" stop-opacity="0.24" />
          <stop offset="100%" :stop-color="visuals.crystalLit" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Soft Radial Glow Halo behind Lit Crystal -->
      <ellipse
        v-if="isLit"
        cx="24"
        cy="20"
        rx="18"
        ry="20"
        :fill="`url(#${haloId})`"
        class="goal-halo"
      />

      <!-- ========================================================= -->
      <!-- TIER 1: Wide Stepped Pedestal Base                        -->
      <!-- ========================================================= -->
      <polygon
        points="24,41.5 38,48.5 24,55.5 10,48.5"
        :fill="visuals.pedestalTop"
        stroke="#0B0E17"
        stroke-width="1.45"
        stroke-linejoin="round"
      />
      <polygon
        points="10,48.5 24,55.5 24,59 10,52"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.45"
        stroke-linejoin="round"
      />
      <polygon
        points="38,48.5 24,55.5 24,59 38,52"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.45"
        stroke-linejoin="round"
      />

      <!-- ========================================================= -->
      <!-- TIER 2: Carved Middle Shaft (World-Specific Masonry)      -->
      <!-- ========================================================= -->
      <polygon
        points="14,38.5 24,43.5 24,52.2 14,47.2"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="34,38.5 24,43.5 24,52.2 34,47.2"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />

      <!-- World 1 Shaft: Recessed V-Chevron Relief + Lit Mint Lightning Veins -->
      <template v-if="worldId === 'abyssal-sanctum'">
        <path
          d="M15.6 41.2 L19 44.2 L22.4 44.6 M32.4 41.2 L29 44.2 L25.6 44.6"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.1"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <g v-if="isLit" class="goal-veins">
          <path
            d="M19 41.5 L17.5 44.5 L20 46.8 L18 50.5 L14.5 52.8 L12.5 55.2 M17.5 44.5 L14.8 46 M29 41.5 L30.5 44.5 L28 46.8 L30 50.5 L33.5 52.8 L35.5 55.2 M30.5 44.5 L33.2 46"
            fill="none"
            stroke="#8CE5C6"
            stroke-width="1.35"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M19 41.5 L17.5 44.5 L20 46.8 L18 50.5 M29 41.5 L30.5 44.5 L28 46.8 L30 50.5"
            fill="none"
            stroke="#CCFBAE"
            stroke-width="0.7"
            stroke-linecap="round"
          />
        </g>
      </template>

      <!-- World 2 Shaft: Stepped Brazier Collar Grooves -->
      <template v-else-if="worldId === 'ember-forge'">
        <path
          d="M14.5 43.2 L24 47.9 L33.5 43.2"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.25"
          stroke-linejoin="round"
        />
        <path
          v-if="isLit"
          d="M15.5 40.5 L24 44.8 L32.5 40.5"
          fill="none"
          stroke="#F59E0B"
          stroke-width="1.15"
          stroke-opacity="0.85"
        />
      </template>

      <!-- World 3 Shaft: Wider Chiseled Corner Pilasters & Recessed Panels -->
      <template v-else-if="worldId === 'astral-observatory'">
        <polygon
          points="15.4,40.4 22.2,43.8 22.2,49.8 15.4,46.4"
          fill="rgba(11, 14, 23, 0.24)"
          stroke="#0B0E17"
          stroke-width="1"
          stroke-linejoin="round"
        />
        <polygon
          points="32.6,40.4 25.8,43.8 25.8,49.8 32.6,46.4"
          fill="rgba(11, 14, 23, 0.32)"
          stroke="#0B0E17"
          stroke-width="1"
          stroke-linejoin="round"
        />
        <path
          d="M16.5 42.5 L21.2 46.5 M31.5 42.5 L26.8 46.5"
          fill="none"
          stroke="#0B0E17"
          stroke-width="0.9"
          stroke-linecap="round"
        />
      </template>

      <!-- World 4 Shaft: Greek-Key Spiral + Lit Ancient Gold Circuit Veins -->
      <template v-else-if="worldId === 'sunken-jade'">
        <path
          d="M15.8 41.4 L22 44.5 L22 49.4 L16.4 46.6 L16.4 43.4 L19.8 45.1"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.05"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M32.2 41.4 L26 44.5 L26 49.4 L31.6 46.6 L31.6 43.4 L28.2 45.1"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.05"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <g v-if="isLit" class="goal-veins">
          <path
            d="M19 41 L19 45.2 L16.5 47.4 L16.5 52.2 L13.8 54.6 M29 41 L29 45.2 L31.5 47.4 L31.5 52.2 L34.2 54.6"
            fill="none"
            stroke="#E9C46A"
            stroke-width="1.3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </g>
      </template>

      <!-- World 5 Shaft: Striated Limestone + Lit Electric-Coral Acoustic Veins -->
      <template v-else-if="worldId === 'echo-caverns'">
        <path
          d="M15.2 43.2 L23 47.1 M32.8 43.2 L25 47.1"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.05"
          stroke-linecap="round"
        />
        <g v-if="isLit" class="goal-veins">
          <path
            d="M18.5 41.2 Q16.5 45 19.5 48.2 L16 52.5 M29.5 41.2 Q31.5 45 28.5 48.2 L32 52.5"
            fill="none"
            stroke="#FB7185"
            stroke-width="1.35"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </g>
      </template>

      <!-- World 6 Shaft: Gilded Alabaster Bands + Prismatic-Cyan Veins -->
      <template v-else-if="worldId === 'runestone-citadel'">
        <path
          d="M14.5 42.5 L24 47.2 L33.5 42.5 M14.5 45.8 L24 50.5 L33.5 45.8"
          fill="none"
          stroke="#FBBF24"
          stroke-width="0.95"
          stroke-opacity="0.72"
          stroke-linejoin="round"
        />
        <g v-if="isLit" class="goal-veins">
          <path
            d="M19 41.5 L19 49.5 L15.5 52.8 M29 41.5 L29 49.5 L32.5 52.8"
            fill="none"
            stroke="#E0F2FE"
            stroke-width="1.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </g>
      </template>

      <!-- World 7 Shaft: Starlit Obsidian Channels + Iridescent Violet Veins -->
      <template v-else>
        <path
          d="M19 41.2 L19 49.4 M29 41.2 L29 49.4"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linecap="round"
        />
        <g v-if="isLit" class="goal-veins">
          <path
            d="M19 41.2 L19 49.4 L15.2 53 M29 41.2 L29 49.4 L32.8 53"
            fill="none"
            stroke="#A78BFA"
            stroke-width="1.3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </g>
      </template>

      <!-- ========================================================= -->
      <!-- TIER 3: Flared Socket Capital & Pedestal Glow Ring        -->
      <!-- ========================================================= -->
      <polygon
        points="24,29.5 35.5,35.2 24,41 12.5,35.2"
        :fill="visuals.pedestalTop"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="12.5,35.2 24,41 24,43.8 12.5,38"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="35.5,35.2 24,41 24,43.8 35.5,38"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />

      <!-- World 2 Flared Brazier Collar Cup -->
      <g v-if="worldId === 'ember-forge'">
        <polygon
          points="13.5,31 24,36.2 24,39 14.5,34.4"
          :fill="visuals.pedestalLeft"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <polygon
          points="34.5,31 24,36.2 24,39 33.5,34.4"
          :fill="visuals.pedestalRight"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <polygon
          points="24,26.8 34.5,31.4 24,36.2 13.5,31.4"
          :fill="isLit ? '#78350F' : visuals.pedestalTop"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
      </g>

      <!-- Socket Recess Ring -->
      <ellipse
        cx="24"
        cy="34.5"
        rx="6.4"
        ry="3.1"
        fill="rgba(11, 14, 23, 0.5)"
        :stroke="isLit ? visuals.crystalLit : 'rgba(11, 14, 23, 0.7)'"
        stroke-width="1.15"
        class="goal-ring-svg"
      />

      <!-- World 4 Sculpted Large Overlapping Lotus Petal Cup -->
      <g v-if="worldId === 'sunken-jade'">
        <path
          d="M13.5 27 Q16.5 25.5 20.5 32.5 L19 36.5 L14.5 34 Z"
          :fill="isLit ? '#10B981' : '#2F5C4E'"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <path
          d="M34.5 27 Q31.5 25.5 27.5 32.5 L29 36.5 L33.5 34 Z"
          :fill="isLit ? '#059669' : '#19342C'"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <path
          d="M17.2 25.2 Q20.5 26 23.2 33.2 L20.8 37.2 L16.2 34.6 Z"
          :fill="isLit ? '#34D399' : '#3D6E5F'"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <path
          d="M30.8 25.2 Q27.5 26 24.8 33.2 L27.2 37.2 L31.8 34.6 Z"
          :fill="isLit ? '#10B981' : '#264B40'"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <path
          d="M24 25.5 Q27.5 29.5 26.8 36.8 L24 38 L21.2 36.8 Q20.5 29.5 24 25.5 Z"
          :fill="isLit ? '#6EE7B7' : '#4A7D6B'"
          stroke="#0B0E17"
          stroke-width="1.25"
          stroke-linejoin="round"
        />
      </g>

      <!-- ========================================================= -->
      <!-- FACETED HEXAGONAL CRYSTAL SPIRE                           -->
      <!-- ========================================================= -->
      <!-- Base Outer Crystal Body -->
      <polygon
        points="24,6 30.2,13.5 30.2,28.5 24,35 17.8,28.5 17.8,13.5"
        :fill="isLit ? visuals.crystalLit : visuals.crystalUnlit"
        stroke="#0B0E17"
        stroke-width="1.65"
        stroke-linejoin="round"
      />
      <!-- Left Shadow Prism Facet -->
      <polygon
        points="17.8,13.5 24,14.8 24,35 17.8,28.5"
        :fill="isLit ? visuals.crystalLitShadow : visuals.crystalUnlitShadow"
      />
      <!-- Top-Left Crown Facet -->
      <polygon
        points="24,6 24,14.8 17.8,13.5"
        :fill="isLit ? visuals.crystalLit : visuals.crystalUnlit"
        opacity="0.92"
      />
      <!-- Top-Right Bright Crown Facet -->
      <polygon
        points="24,6 30.2,13.5 24,14.8"
        :fill="isLit ? visuals.crystalLitHighlight : visuals.crystalUnlitHighlight"
        opacity="0.88"
      />
      <!-- Inner Luminous Core Prism Facet -->
      <polygon
        points="24,10.2 27.4,15.5 27,26.8 24,32 21.4,26.8 21,15.5"
        :fill="isLit ? visuals.crystalLitHighlight : visuals.crystalUnlitHighlight"
        :opacity="isLit ? 0.85 : 0.35"
      />
      <!-- Crisp Internal Hand-Inked Facet Ridges -->
      <path
        d="M24 6 L24 35 M17.8 13.5 L24 14.8 L30.2 13.5 M17.8 28.5 L24 30.2 L30.2 28.5"
        fill="none"
        stroke="#0B0E17"
        stroke-width="0.9"
        stroke-opacity="0.58"
        stroke-linejoin="round"
      />
      <!-- Specular Rim Catchlight when Lit -->
      <polyline
        v-if="isLit"
        points="24,7.4 28.8,13.5 28.8,27.2"
        fill="none"
        stroke="#FFFFFF"
        stroke-opacity="0.65"
        stroke-width="0.9"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <!-- World 7 Iridescent Violet Crown Halo when Lit -->
      <ellipse
        v-if="worldId === 'masters-sanctum' && isLit"
        cx="24"
        cy="11"
        rx="10.5"
        ry="3.6"
        fill="none"
        stroke="#A78BFA"
        stroke-width="1.3"
        stroke-dasharray="4 2"
        class="goal-ring-svg"
      />
      <!-- Crisp 4-Point Sparkle near Crown when Lit -->
      <polygon
        v-if="isLit"
        points="29.5,5.5 30.4,8 32.8,8.8 30.4,9.6 29.5,12 28.6,9.6 26.2,8.8 28.6,8"
        :fill="visuals.crystalLitHighlight"
        stroke="#0B0E17"
        stroke-width="0.7"
        stroke-linejoin="round"
      />
    </svg>
  </div>
</template>

<style scoped>
.goal-indicator {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -82%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.goal-ring-svg,
.goal-halo {
  animation: goal-pulse 2.2s ease-in-out infinite;
}

@keyframes goal-pulse {
  0%,
  100% {
    opacity: 0.72;
  }
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .goal-ring-svg,
  .goal-halo {
    animation: none !important;
  }
}
</style>
