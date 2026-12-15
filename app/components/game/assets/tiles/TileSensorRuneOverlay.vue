<script setup lang="ts">
import type { RuneGlyph } from '#shared/schemas/world.zod'

const { rune, color } = defineProps<{
  rune: RuneGlyph
  color: string
}>()
</script>

<template>
  <!-- CVD-Safe Floor Sensor Rune (for IF_RUNE condition) -->
  <svg viewBox="0 0 64 32" class="absolute inset-0 w-16 h-8 pointer-events-none overflow-visible">
    <polygon
      points="32,5.5 52,16 32,26.5 12,16"
      fill="#0E111B"
      fill-opacity="0.72"
      :stroke="color"
      stroke-width="1.3"
    />
    <!-- Corner Chevrons -->
    <path
      d="M 28,5.2 L 32,3.2 L 36,5.2 M 28,26.8 L 32,28.8 L 36,26.8 M 10.5,14 L 7,16 L 10.5,18 M 53.5,14 L 57,16 L 53.5,18"
      fill="none"
      :stroke="color"
      stroke-width="1.15"
      stroke-linecap="round"
      stroke-linejoin="round"
      opacity="0.85"
    />
    <!-- Circle ○ -->
    <g v-if="rune === 'circle'">
      <ellipse
        cx="32"
        cy="16"
        rx="7.5"
        ry="4.2"
        :fill="`${color}33`"
        stroke="#0B0E17"
        stroke-width="2.4"
      />
      <ellipse
        cx="32"
        cy="16"
        rx="7.5"
        ry="4.2"
        fill="none"
        :stroke="color"
        stroke-width="1.6"
      />
      <circle cx="32" cy="16" r="1.6" :fill="color" />
    </g>
    <!-- Triangle △ -->
    <g v-else-if="rune === 'triangle'">
      <polygon
        points="32,9.5 40,20.5 24,20.5"
        :fill="`${color}33`"
        stroke="#0B0E17"
        stroke-width="2.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,9.5 40,20.5 24,20.5"
        fill="none"
        :stroke="color"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
    </g>
    <!-- Diamond ◇ -->
    <g v-else-if="rune === 'diamond'">
      <polygon
        points="32,9.5 42,16 32,22.5 22,16"
        :fill="`${color}33`"
        stroke="#0B0E17"
        stroke-width="2.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,9.5 42,16 32,22.5 22,16"
        fill="none"
        :stroke="color"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
    </g>
    <!-- Hexagon ⬡ -->
    <g v-else-if="rune === 'hexagon'">
      <polygon
        points="32,9.5 39.5,12.8 39.5,19.2 32,22.5 24.5,19.2 24.5,12.8"
        :fill="`${color}33`"
        stroke="#0B0E17"
        stroke-width="2.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,9.5 39.5,12.8 39.5,19.2 32,22.5 24.5,19.2 24.5,12.8"
        fill="none"
        :stroke="color"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
    </g>
  </svg>
</template>
