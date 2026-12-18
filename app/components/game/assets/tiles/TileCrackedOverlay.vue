<script setup lang="ts">
import type { WorldId } from "#shared/schemas/world.zod";
import type { WorldTileVisuals } from "./tileVisuals";
import { computed, useId } from "vue";

const { worldId, visuals } = defineProps<{
  worldId: WorldId;
  visuals: WorldTileVisuals;
}>();

const coreGlowId = useId();

const outerCrackColor = computed(() => {
  if (worldId === "ember-forge") return "#F59E0B";
  return visuals.crackStroke;
});
</script>

<template>
  <!-- Cracked Stone Slab Fractures (Perimeter Notches, Side Cuts & Deep Fissure Glow) -->
  <svg viewBox="0 0 64 38" class="absolute inset-0 w-16 h-9.5 pointer-events-none overflow-visible">
    <defs>
      <radialGradient :id="coreGlowId" cx="50%" cy="50%" r="50%">
        <stop
          offset="0%"
          :stop-color="visuals.crackStroke"
          :stop-opacity="worldId === 'ember-forge' ? 0.85 : 0.65"
        />
        <stop
          offset="50%"
          :stop-color="outerCrackColor"
          :stop-opacity="worldId === 'astral-observatory' ? 0.08 : 0.25"
        />
        <stop offset="100%" :stop-color="outerCrackColor" stop-opacity="0" />
      </radialGradient>
    </defs>

    <!-- Deep Central Chasm Aura (tight on W3, wider magma glow on W2) -->
    <ellipse
      cx="32"
      cy="16"
      :rx="worldId === 'astral-observatory' ? 8 : 13"
      :ry="worldId === 'astral-observatory' ? 4.2 : 6.8"
      :fill="`url(#${coreGlowId})`"
    />

    <!-- Deep Dark Chasm Trenches Splitting Slab Out to Perimeter & Front Side Faces -->
    <path
      d="M8 14.5 L24 16 L32 12.6 L40 16 L56 14.5
         M32 2.2 L29.8 11 L32 16 L34.2 22 L32 30.8
         M24 16 L18 24.4 L18 29.5
         M40 16 L46 24.4 L46 29.5"
      fill="none"
      stroke="#0B0E17"
      stroke-width="2.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    />

    <!-- Central Jagged Pit Cavity -->
    <polygon
      points="32,12 37.5,15.5 34.8,19.4 29.2,19.4 26.5,15.5"
      fill="#0B0E17"
      stroke="#0B0E17"
      stroke-width="1.2"
      stroke-linejoin="round"
    />

    <!-- World 2: Molten Magma Fissures Spilling Into Side Faces -->
    <template v-if="worldId === 'ember-forge'">
      <path
        d="M12 14.8 L25 16 L32 13 L39 16 L52 14.8
           M32 5 L30 11.5 L32 16 L34 21.5 L32 29
           M25 16 L18 24.4 L18 28.5
           M39 16 L46 24.4 L46 28.5"
        fill="none"
        stroke="#F59E0B"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M20 15.5 L27 16 L32 13.8 L37 16 L44 15.5
           M32 9 L30.8 13 L32 16 L33.2 20 L32 26
           M27 16 L20 23.2 M37 16 L44 23.2"
        fill="none"
        stroke="#FDE047"
        stroke-width="0.95"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <polygon points="32,13.6 35,16 32,18.4 29,16" fill="#FEF9C3" />
    </template>

    <!-- World 3: Localized Prism-Cyan Starlight Strictly in Central Junction -->
    <template v-else-if="worldId === 'astral-observatory'">
      <path
        d="M27.5 15.8 L32 14 L36.5 15.8 M32 12.5 L32 19.5"
        fill="none"
        :stroke="visuals.crackStroke"
        stroke-width="1.1"
        stroke-linecap="round"
      />
      <polygon
        points="32,14.2 34.4,16 32,17.8 29.6,16"
        :fill="visuals.crackStroke"
        fill-opacity="0.9"
      />
    </template>

    <!-- Worlds 1 & 4: Deep Pit Glow Seeping into Inner Crevices -->
    <template v-else>
      <path
        d="M21 15.4 L27 16 L32 13.6 L37 16 L43 15.4
           M32 9.5 L30.8 13 L32 16 L33.2 19.5 L32 23.5"
        fill="none"
        :stroke="visuals.crackStroke"
        stroke-width="1"
        :stroke-opacity="worldId === 'sunken-jade' ? 0.68 : 0.78"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <polygon
        points="32,14.2 34.4,16 32,17.8 29.6,16"
        :fill="visuals.crackStroke"
        :fill-opacity="worldId === 'sunken-jade' ? 0.72 : 0.85"
      />
    </template>

    <!-- Secondary Hairline Stone Cracks -->
    <path
      d="M20 9.5 L25.5 12 M44 9.5 L38.5 12 M25 22 L28.5 19.5 M39 22 L35.5 19.5"
      fill="none"
      stroke="#0B0E17"
      stroke-width="0.95"
      stroke-linecap="round"
      stroke-opacity="0.75"
    />

    <!-- World 4 Moss Tufts Along Broken Edges -->
    <g v-if="worldId === 'sunken-jade'">
      <polygon points="16,13 20,12 19,14.5" fill="#4D7C4F" stroke="#0B0E17" stroke-width="0.6" />
      <polygon points="44,18.5 48,17.5 47,20" fill="#4D7C4F" stroke="#0B0E17" stroke-width="0.6" />
      <polygon
        points="27,24.5 30.5,24 29.5,26.5"
        fill="#4D7C4F"
        stroke="#0B0E17"
        stroke-width="0.6"
      />
    </g>
  </svg>
</template>
