<script setup lang="ts">
import type { WorldId } from '#shared/schemas/world.zod'
import type { WorldTileVisuals } from './tileVisuals'

const { worldId, visuals, isOpen } = defineProps<{
  worldId: WorldId
  visuals: WorldTileVisuals
  isOpen: boolean
}>()
</script>

<template>
  <!-- Open Gate Sockets (World-Reactive) -->
  <svg
    v-if="isOpen"
    viewBox="0 0 64 32"
    class="absolute inset-0 w-16 h-8 pointer-events-none overflow-visible"
  >
    <ellipse
      cx="14"
      cy="16"
      rx="2.6"
      ry="1.5"
      :fill="visuals.gatePrimary"
      stroke="#0B0E17"
      stroke-width="0.9"
    />
    <ellipse
      cx="50"
      cy="16"
      rx="2.6"
      ry="1.5"
      :fill="visuals.gatePrimary"
      stroke="#0B0E17"
      stroke-width="0.9"
    />
    <line
      x1="18"
      y1="16"
      x2="46"
      y2="16"
      :stroke="visuals.gatePrimary"
      stroke-width="1.2"
      stroke-dasharray="2 3"
      stroke-opacity="0.7"
    />
  </svg>

  <!-- Closed World-Reactive Barrier Gate -->
  <svg
    v-else
    viewBox="0 0 64 48"
    class="absolute -top-6 left-0 w-16 h-12 pointer-events-none overflow-visible"
  >
    <!-- Left & Right Carved Stone Pillars -->
    <path
      d="M11 13 L16 11 L17 31 L11 33 Z"
      :fill="visuals.gatePillarDark"
      stroke="#0B0E17"
      stroke-width="1.5"
      stroke-linejoin="round"
    />
    <path
      d="M47 11 L53 13 L53 33 L47 31 Z"
      :fill="visuals.gatePillarLight"
      stroke="#0B0E17"
      stroke-width="1.5"
      stroke-linejoin="round"
    />
    <!-- World 4 Tangled Jungle Vines on Pillars -->
    <path
      v-if="worldId === 'sunken-jade'"
      d="M11 18 Q17 20 12 24 Q17 27 12 30 M52 16 Q47 20 52 25 Q47 28 52 31"
      fill="none"
      stroke="#4D7C4F"
      stroke-width="1.6"
      stroke-linecap="round"
    />
    <circle cx="14" cy="14" r="1.4" :fill="visuals.gatePrimary" />
    <circle cx="50" cy="14" r="1.4" :fill="visuals.gatePrimary" />
    <!-- Barrier Veil -->
    <polygon
      points="17,15 47,15 47,30 17,30"
      :fill="visuals.gateFieldFill"
      :stroke="visuals.gatePrimary"
      stroke-width="1.1"
    />
    <line
      x1="17"
      y1="20"
      x2="47"
      y2="20"
      :stroke="visuals.gateSecondary"
      stroke-width="1.2"
      stroke-dasharray="4 2"
    />
    <line
      x1="17"
      y1="25"
      x2="47"
      y2="25"
      :stroke="visuals.gatePrimary"
      stroke-width="1.2"
    />
    <polygon
      points="32,18 36,22.5 32,27 28,22.5"
      :fill="visuals.gatePillarDark"
      :stroke="visuals.gateSecondary"
      stroke-width="1.2"
    />
  </svg>
</template>
