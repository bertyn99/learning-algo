<script setup lang="ts">
import type { WorldTileVisuals } from './tileVisuals'

const { visuals } = defineProps<{
  visuals: WorldTileVisuals
}>()
</script>

<template>
  <!-- Cracked Stone Slab Fractures (World-Reactive Fissure Glow) -->
  <svg viewBox="0 0 64 32" class="absolute inset-0 w-16 h-8 pointer-events-none overflow-visible">
    <polygon
      points="32,4 56,16 32,28 8,16"
      :fill="visuals.crackGlow"
      :stroke="visuals.crackStroke"
      stroke-opacity="0.48"
      stroke-width="1"
      stroke-dasharray="3 2"
    />
    <path
      d="M18 14 L29 17 L34 11 L45 17 M29 17 L26 24 M34 11 L38 22"
      fill="none"
      stroke="#0B0E17"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <path
      d="M18 14 L29 17 L34 11 L45 17 M29 17 L26 24 M34 11 L38 22"
      fill="none"
      :stroke="visuals.crackStroke"
      stroke-width="1.15"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>
