<script setup lang="ts">
import type { WorldTileVisuals } from './tileVisuals'

const { visuals } = defineProps<{
  visuals: WorldTileVisuals
}>()
</script>

<template>
  <!-- World-Reactive Teleporter Portal Pad & Astral Column -->
  <div class="absolute inset-0 pointer-events-none overflow-visible">
    <svg viewBox="0 0 64 32" class="absolute inset-0 w-16 h-8 pointer-events-none overflow-visible">
      <ellipse
        cx="32"
        cy="16"
        rx="15.5"
        ry="7.8"
        :fill="visuals.teleportBase"
        stroke="#0B0E17"
        stroke-width="1.8"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="14"
        ry="7"
        fill="none"
        :stroke="visuals.teleportOuter"
        stroke-width="1.25"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="9.5"
        ry="4.8"
        fill="none"
        :stroke="visuals.teleportInner"
        stroke-width="1.35"
        stroke-dasharray="4 2"
        class="teleport-ring"
      />
      <ellipse cx="32" cy="16" rx="4" ry="2" :fill="visuals.teleportCore" />
    </svg>

    <div
      class="teleport-beam absolute left-1/2 -top-6 -translate-x-1/2 w-6 h-8 pointer-events-none rounded-full bg-gradient-to-t from-violet-400/40 via-mint-300/15 to-transparent blur-[1.5px]"
    />
  </div>
</template>

<style scoped>
.teleport-beam {
  animation: beam-pulse 2.4s ease-in-out infinite;
}

@keyframes beam-pulse {
  0%,
  100% {
    opacity: 0.55;
    transform: translateX(-50%) scaleY(0.95);
  }
  50% {
    opacity: 0.9;
    transform: translateX(-50%) scaleY(1.06);
  }
}

@media (prefers-reduced-motion: reduce) {
  .teleport-beam {
    animation: none !important;
  }
}
</style>
