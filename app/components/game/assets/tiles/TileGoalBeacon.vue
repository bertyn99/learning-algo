<script setup lang="ts">
import type { WorldId } from '#shared/schemas/world.zod'
import type { WorldTileVisuals } from './tileVisuals'

const { worldId, visuals, isLit } = defineProps<{
  worldId: WorldId
  visuals: WorldTileVisuals
  isLit: boolean
}>()
</script>

<template>
  <!-- World-Reactive Crystal Goal on Stepped Stone Pedestal -->
  <div class="goal-indicator" :class="{ lit: isLit }">
    <svg viewBox="0 0 36 44" class="w-9 h-11 -mt-4 overflow-visible pointer-events-none">
      <!-- Stepped Stone Pedestal Base -->
      <polygon
        points="18,24 28,29 18,34 8,29"
        :fill="visuals.pedestalTop"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="8,29 18,34 18,38 8,33"
        :fill="visuals.pedestalLeft"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="28,29 18,34 18,38 28,33"
        :fill="visuals.pedestalRight"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <!-- Lit Pedestal Energy Veins -->
      <path
        v-if="isLit"
        d="M14 32 L14 35.5 M22 32 L22 35.5"
        fill="none"
        :stroke="worldId === 'sunken-jade' ? '#E9C46A' : visuals.crystalLit"
        stroke-width="1.2"
        stroke-linecap="round"
      />
      <!-- Pedestal Glow Ring -->
      <ellipse
        cx="18"
        cy="28"
        rx="6.5"
        ry="3"
        fill="none"
        :stroke="isLit ? visuals.crystalLit : visuals.crystalUnlitHighlight"
        stroke-width="1.3"
        class="goal-ring-svg"
      />
      <!-- World 4 Lotus Petal Cup -->
      <path
        v-if="worldId === 'sunken-jade'"
        d="M10.5 23 L14.5 26.5 L18 23.5 L21.5 26.5 L25.5 23 L22 28.5 L14 28.5 Z"
        :fill="isLit ? '#34D399' : '#2F5C4E'"
        stroke="#0B0E17"
        stroke-width="1.1"
        stroke-linejoin="round"
      />
      <!-- Crystal Spire Body (Hand-inked cel-shaded) -->
      <polygon
        points="18,5 24.5,17 18,28 11.5,17"
        :fill="isLit ? visuals.crystalLit : visuals.crystalUnlit"
        stroke="#0B0E17"
        stroke-width="1.7"
        stroke-linejoin="round"
      />
      <!-- Left shadow facet -->
      <polygon
        points="18,5 18,28 11.5,17"
        :fill="isLit ? visuals.crystalLitShadow : visuals.crystalUnlitShadow"
      />
      <!-- Inner highlight -->
      <polygon
        points="18,8.5 22,17 18,23.5"
        :fill="isLit ? visuals.crystalLitHighlight : visuals.crystalUnlitHighlight"
        opacity="0.78"
      />
      <!-- Lit crown spark -->
      <circle
        v-if="isLit"
        cx="18"
        cy="2.5"
        r="2.2"
        :fill="visuals.crystalLit"
        stroke="#0B0E17"
        stroke-width="1"
      />
    </svg>
  </div>
</template>

<style scoped>
.goal-indicator {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.goal-ring-svg {
  animation: goal-pulse 2.2s ease-in-out infinite;
}

@keyframes goal-pulse {
  0%,
  100% {
    opacity: 0.7;
  }
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .goal-ring-svg {
    animation: none !important;
  }
}
</style>
