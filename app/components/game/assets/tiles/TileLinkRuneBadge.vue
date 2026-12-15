<script setup lang="ts">
import type { RuneGlyph } from '#shared/schemas/world.zod'

const { rune, color } = defineProps<{
  rune: RuneGlyph
  color: string
}>()
</script>

<template>
  <!-- Corner Link Rune Glyph on linked switch / door / teleport tiles -->
  <svg viewBox="0 0 64 32" class="absolute inset-0 w-16 h-8 pointer-events-none overflow-visible">
    <g transform="translate(49, 16)">
      <circle
        cx="0"
        cy="0"
        r="4.8"
        fill="#0E111B"
        stroke="#0B0E17"
        stroke-width="1.2"
      />
      <circle
        v-if="rune === 'circle'"
        cx="0"
        cy="0"
        r="2.4"
        fill="none"
        :stroke="color"
        stroke-width="1.2"
      />
      <polygon
        v-else-if="rune === 'triangle'"
        points="0,-2.6 2.5,2 -2.5,2"
        fill="none"
        :stroke="color"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <polygon
        v-else-if="rune === 'diamond'"
        points="0,-2.8 2.8,0 0,2.8 -2.8,0"
        fill="none"
        :stroke="color"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <polygon
        v-else-if="rune === 'hexagon'"
        points="0,-2.7 2.4,-1.3 2.4,1.3 0,2.7 -2.4,1.3 -2.4,-1.3"
        fill="none"
        :stroke="color"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
    </g>
  </svg>
</template>
