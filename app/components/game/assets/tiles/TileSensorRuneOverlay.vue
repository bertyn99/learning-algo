<script setup lang="ts">
import type { RuneGlyph, WorldId } from '#shared/schemas/world.zod'
import type { WorldTileVisuals } from './tileVisuals'
import { computed, useId } from 'vue'

const { worldId, visuals, rune, color } = defineProps<{
  worldId: WorldId
  visuals: WorldTileVisuals
  rune: RuneGlyph
  color: string
}>()

const glowId = `sensor-glow-${useId()}`

const chevronColor = computed<string>(() => {
  if (worldId === 'ember-forge')
    return visuals.gatePrimary
  if (worldId === 'astral-observatory')
    return visuals.crystalLit
  if (worldId === 'sunken-jade')
    return visuals.gateSecondary
  return visuals.crystalLit
})

const frameSecondaryColor = computed<string>(() => {
  if (worldId === 'ember-forge')
    return visuals.gateSecondary
  if (worldId === 'astral-observatory')
    return visuals.gatePrimary
  if (worldId === 'sunken-jade')
    return visuals.gatePrimary
  return visuals.gateSecondary
})
</script>

<template>
  <!-- World-Specific Sensor Prism Tile (CVD-Safe Floor Sensor Rune for IF_RUNE) -->
  <svg viewBox="0 0 64 32" class="absolute inset-0 w-16 h-8 pointer-events-none overflow-visible">
    <defs>
      <radialGradient :id="glowId" cx="50%" cy="50%" r="50%">
        <stop offset="0%" :stop-color="color" stop-opacity="0.48" />
        <stop offset="60%" :stop-color="color" stop-opacity="0.14" />
        <stop offset="100%" :stop-color="color" stop-opacity="0" />
      </radialGradient>
    </defs>

    <!-- Soft prism aura -->
    <ellipse cx="32" cy="16" rx="22" ry="11" :fill="`url(#${glowId})`" />

    <!-- WORLD 1: ABYSSAL SANCTUM — Carved Slate Prism Socket -->
    <g v-if="worldId === 'abyssal-sanctum'">
      <!-- Subtle diagonal slate seam grooves -->
      <path
        d="M 16,8 L 22,11 M 48,8 L 42,11 M 16,24 L 22,21 M 48,24 L 42,21"
        fill="none"
        stroke="#0B0E17"
        stroke-width="1.1"
        stroke-linecap="round"
        opacity="0.7"
      />
      <!-- Recessed dark slate diamond socket -->
      <polygon
        points="32,6 52,16 32,26 12,16"
        fill="#14192B"
        fill-opacity="0.88"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <!-- Dual-tone prism rim -->
      <polygon
        points="32,7.2 49.6,16 32,24.8 14.4,16"
        fill="none"
        :stroke="frameSecondaryColor"
        stroke-width="0.95"
        stroke-opacity="0.55"
        stroke-linejoin="round"
      />
    </g>

    <!-- WORLD 2: EMBER FORGE — Sandstone Quadrants & Dark Basalt Center Well -->
    <g v-else-if="worldId === 'ember-forge'">
      <!-- 4 Sandstone Corner Quadrants -->
      <polygon
        points="32,1.5 41.5,6.25 32,11 22.5,6.25"
        fill="#6E4B3A"
        stroke="#0B0E17"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <polygon
        points="32,21 41.5,25.75 32,30.5 22.5,25.75"
        fill="#6E4B3A"
        stroke="#0B0E17"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <polygon
        points="3,16 12.5,11.25 22,16 12.5,20.75"
        fill="#6E4B3A"
        stroke="#0B0E17"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <polygon
        points="42,16 51.5,11.25 61,16 51.5,20.75"
        fill="#6E4B3A"
        stroke="#0B0E17"
        stroke-width="1.2"
        stroke-linejoin="round"
      />
      <!-- Dark basalt center well -->
      <polygon
        points="32,6.8 50.4,16 32,25.2 13.6,16"
        :fill="visuals.switchPlinth"
        stroke="#0B0E17"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,8.4 47.2,16 32,23.6 16.8,16"
        fill="none"
        :stroke="chevronColor"
        stroke-width="0.85"
        stroke-opacity="0.5"
        stroke-linejoin="round"
      />
    </g>

    <!-- WORLD 3: ASTRAL OBSERVATORY — Concentric Astral Ring Socket -->
    <g v-else-if="worldId === 'astral-observatory'">
      <!-- Dark obsidian center socket -->
      <polygon
        points="32,5.8 52.4,16 32,26.2 11.6,16"
        :fill="visuals.switchPlinth"
        fill-opacity="0.9"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <!-- Concentric astral outer ring -->
      <ellipse
        cx="32"
        cy="16"
        rx="14.2"
        ry="7.1"
        fill="none"
        :stroke="frameSecondaryColor"
        stroke-width="1.05"
        stroke-opacity="0.72"
      />
      <!-- Subtle cardinal ring ticks -->
      <path
        d="M 32,7.8 L 32,9.4 M 32,22.6 L 32,24.2 M 16.2,16 L 18.6,16 M 45.4,16 L 47.8,16"
        fill="none"
        :stroke="chevronColor"
        stroke-width="0.95"
        stroke-linecap="round"
        opacity="0.75"
      />
    </g>

    <!-- WORLD 4: SUNKEN JADE — Segmented Mossy Jade & Gold Nested Diamond -->
    <g v-else>
      <!-- Diagonal carved stone grooves -->
      <path
        d="M 16,8 L 22,11 M 48,8 L 42,11 M 16,24 L 22,21 M 48,24 L 42,21"
        fill="none"
        stroke="#0B0E17"
        stroke-width="1.2"
        stroke-linecap="round"
      />
      <!-- Moss tufts on outer slab corners -->
      <path
        d="M 29.5,2.2 L 32,0.8 L 34.5,2.2 L 32,3.4 Z M 4.8,14.8 L 7.8,13.6 L 9,15.8 L 6,16.8 Z M 55,15.8 L 56.2,13.6 L 59.2,14.8 L 58,16.8 Z"
        fill="#4D7C4F"
        stroke="#0B0E17"
        stroke-width="0.85"
        stroke-linejoin="round"
      />
      <!-- Dark jade center diamond well -->
      <polygon
        points="32,6 52,16 32,26 12,16"
        :fill="visuals.switchPlinth"
        fill-opacity="0.92"
        stroke="#0B0E17"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
      <!-- Outer emerald & inner ancient gold nested frame -->
      <polygon
        points="32,7.4 49.2,16 32,24.6 14.8,16"
        fill="none"
        :stroke="frameSecondaryColor"
        stroke-width="0.95"
        stroke-opacity="0.75"
        stroke-linejoin="round"
      />
      <polygon
        points="32,9 46,16 32,23 18,16"
        fill="none"
        :stroke="chevronColor"
        stroke-width="0.85"
        stroke-opacity="0.6"
        stroke-linejoin="round"
      />
    </g>

    <!-- 4 World-Tinted Corner Chevrons -->
    <path
      d="M 28.5,5.4 L 32,3.4 L 35.5,5.4 M 28.5,26.6 L 32,28.6 L 35.5,26.6 M 10.6,14.2 L 7.2,16 L 10.6,17.8 M 53.4,14.2 L 56.8,16 L 53.4,17.8"
      fill="none"
      :stroke="chevronColor"
      stroke-width="1.2"
      stroke-linecap="round"
      stroke-linejoin="round"
      opacity="0.88"
    />

    <!-- CVD-SAFE SENSOR RUNE GLYPH (Circle, Triangle, Diamond, Hexagon) -->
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
        points="32,9.8 40,20.2 24,20.2"
        :fill="`${color}33`"
        stroke="#0B0E17"
        stroke-width="2.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,9.8 40,20.2 24,20.2"
        fill="none"
        :stroke="color"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
    </g>
    <!-- Diamond ◇ -->
    <g v-else-if="rune === 'diamond'">
      <polygon
        points="32,9.8 42,16 32,22.2 22,16"
        :fill="`${color}33`"
        stroke="#0B0E17"
        stroke-width="2.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,9.8 42,16 32,22.2 22,16"
        fill="none"
        :stroke="color"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
    </g>
    <!-- Hexagon ⬡ -->
    <g v-else-if="rune === 'hexagon'">
      <polygon
        points="32,9.8 39.5,12.9 39.5,19.1 32,22.2 24.5,19.1 24.5,12.9"
        :fill="`${color}33`"
        stroke="#0B0E17"
        stroke-width="2.4"
        stroke-linejoin="round"
      />
      <polygon
        points="32,9.8 39.5,12.9 39.5,19.1 32,22.2 24.5,19.1 24.5,12.9"
        fill="none"
        :stroke="color"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
    </g>
  </svg>
</template>
