<script setup lang="ts">
import type { WorldId } from '#shared/schemas/world.zod'
import type { WorldTileVisuals } from './tileVisuals'
import { computed } from 'vue'

const { worldId, visuals, isActive } = defineProps<{
  worldId: WorldId
  visuals: WorldTileVisuals
  isActive: boolean
}>()

const stateColor = computed(() => (isActive ? visuals.switchActive : visuals.switchDormant))
</script>

<template>
  <!-- Carved Stone Switch Pressure Plate (World-Reactive Rune Switch) -->
  <svg viewBox="0 0 64 32" class="absolute inset-0 w-16 h-8 pointer-events-none overflow-visible">
    <!-- 4 Floor Conduit Grooves -->
    <path
      d="M 32,2 L 32,7 M 32,25 L 32,30 M 6,16 L 13,16 M 51,16 L 58,16"
      fill="none"
      :stroke="stateColor"
      stroke-width="1.5"
      stroke-linecap="round"
      :opacity="isActive ? 0.95 : 0.45"
    />
    <polygon
      points="32,6.5 51,16 32,25.5 13,16"
      :fill="visuals.switchPlinth"
      stroke="#0B0E17"
      stroke-width="1.6"
      stroke-linejoin="round"
    />
    <polygon
      points="32,9.5 45,16 32,22.5 19,16"
      :fill="stateColor"
      fill-opacity="0.28"
      stroke="#0B0E17"
      stroke-width="1.2"
      stroke-linejoin="round"
      :class="isActive ? 'switch-active-glow' : 'switch-dormant-glow'"
    />
    <!-- World-specific switch glyph -->
    <ellipse
      v-if="worldId === 'ember-forge' || worldId === 'astral-observatory'"
      cx="32"
      cy="16"
      rx="6.2"
      ry="3.2"
      fill="none"
      :stroke="stateColor"
      stroke-width="1.4"
    />
    <path
      v-else-if="worldId === 'sunken-jade'"
      d="M 27.5,16 Q 32,12.5 36.5,16 Q 32,19.5 29.5,16 Q 32,14.5 33.8,16"
      fill="none"
      :stroke="stateColor"
      stroke-width="1.35"
      stroke-linecap="round"
    />
    <polygon
      v-else
      points="32,12.2 39,16 32,19.8 25,16"
      :fill="stateColor"
      fill-opacity="0.88"
    />
  </svg>
</template>

<style scoped>
.switch-active-glow {
  filter: drop-shadow(0 0 4px rgba(140, 229, 198, 0.7));
}

.switch-dormant-glow {
  opacity: 0.85;
}
</style>
