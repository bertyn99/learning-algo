<script setup lang="ts">
import type { Direction, Tile } from '#shared/schemas/level.zod'
import type { RuneGlyph, WorldTheme } from '#shared/schemas/world.zod'
import { computed } from 'vue'
import { LEGACY_COLOR_TO_RUNE } from '#shared/schemas/level.zod'

const props = withDefaults(defineProps<{
  tile: Tile
  theme: Pick<WorldTheme, 'accentColor' | 'tilePalette'>
  isGoal?: boolean
  isLit?: boolean
  isActive?: boolean
  isSelected?: boolean
  isInteractiveOn?: boolean
  showVoidGrid?: boolean
  interactive?: boolean
  startDir?: Direction | null
}>(), {
  isGoal: false,
  isLit: false,
  isActive: false,
  isSelected: false,
  isInteractiveOn: true,
  showVoidGrid: false,
  interactive: false,
  startDir: null,
})

const emit = defineEmits<{
  (e: 'select', tile: Tile): void
}>()

const HEIGHT_STEP = 16

const RUNE_COLORS: Record<RuneGlyph, string> = {
  circle: '#F87171',
  triangle: '#38BDF8',
  diamond: '#34D399',
  hexagon: '#FBBF24',
}

const effectiveSensorRune = computed<RuneGlyph | undefined>(() => {
  if (props.tile.sensorRune)
    return props.tile.sensorRune
  if (props.tile.color) {
    return LEGACY_COLOR_TO_RUNE[props.tile.color]
  }
  return undefined
})

const sensorRuneColor = computed<string>(() => {
  if (effectiveSensorRune.value)
    return RUNE_COLORS[effectiveSensorRune.value]
  return props.tile.color || '#F87171'
})

const linkRuneColor = computed<string>(() => {
  if (props.tile.linkRune)
    return RUNE_COLORS[props.tile.linkRune]
  return props.theme.accentColor
})

const showLinkRune = computed(() => {
  return Boolean(
    props.tile.linkRune
    && (props.tile.type === 'switch' || props.tile.type === 'door' || props.tile.type === 'teleport'),
  )
})

const topStyle = computed(() => {
  const p = props.theme.tilePalette

  if (props.isLit) {
    return {
      background: `linear-gradient(135deg, ${p.litFrom} 0%, ${p.litTo} 100%)`,
      borderColor: '#8CE5C6',
      boxShadow: 'inset 0 0 10px rgba(140, 229, 198, 0.32)',
    }
  }

  if (props.isGoal) {
    return {
      background: `linear-gradient(135deg, ${p.goalFrom} 0%, ${p.goalTo} 100%)`,
      borderColor: 'rgba(251, 191, 36, 0.55)',
    }
  }

  if (props.tile.type === 'door') {
    return props.isInteractiveOn
      ? {
          background: 'linear-gradient(135deg, #164C3F 0%, #1D755D 100%)',
          borderColor: 'rgba(140, 229, 198, 0.5)',
        }
      : {
          background: 'linear-gradient(135deg, #2B2046 0%, #3E2A5C 100%)',
          borderColor: 'rgba(192, 132, 252, 0.55)',
        }
  }

  return {
    background: `linear-gradient(135deg, ${p.topFrom} 0%, ${p.topTo} 100%)`,
    borderColor: props.isActive ? props.theme.accentColor : p.topBorder,
  }
})

const leftFaceStyle = computed(() => ({
  background: props.theme.tilePalette.leftFace,
}))

const rightFaceStyle = computed(() => ({
  background: props.theme.tilePalette.rightFace,
}))
</script>

<template>
  <!-- Void tile (visible and clickable in builder mode) -->
  <div
    v-if="tile.type === 'void'"
    class="relative w-16 h-8"
    :class="interactive && showVoidGrid ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'"
    style="clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)"
    @click.stop="interactive && emit('select', tile)"
  >
    <svg
      v-if="showVoidGrid"
      viewBox="0 0 64 32"
      class="w-16 h-8 opacity-55 hover:opacity-95 transition-opacity"
    >
      <polygon
        points="32,1 63,16 32,31 1,16"
        :fill="isSelected ? 'rgba(140, 229, 198, 0.2)' : 'rgba(24, 29, 46, 0.45)'"
        :stroke="isSelected ? '#E6ECF5' : theme.accentColor"
        :stroke-width="isSelected ? 1.8 : 1"
        stroke-dasharray="3 3"
      />
    </svg>
  </div>

  <!-- Solid 3D Isometric Monolith Block -->
  <div
    v-else
    class="relative block-3d pointer-events-none"
    :class="[
      tile.type === 'cracked' && !isInteractiveOn ? 'type-cracked-broken' : '',
      isActive ? 'is-active-tile' : '',
    ]"
  >
    <!-- Top Face (exact diamond hitbox for builder clicks) -->
    <div
      class="face top"
      :class="interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'"
      :style="{ ...topStyle, transform: `translateY(-${tile.height * HEIGHT_STEP}px)` }"
      @click.stop="interactive && emit('select', tile)"
    >
      <!-- Hand-inked Monolith Stone & Carved Runes SVG -->
      <svg
        viewBox="0 0 64 32"
        class="absolute inset-0 w-full h-full pointer-events-none"
      >
        <!-- Hand-inked outer stone rim -->
        <polygon
          points="32,0.8 63,16 32,31.2 1,16"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.6"
        />

        <!-- Inner carved stone bevel -->
        <polygon
          points="32,3.2 57.5,16 32,28.8 6.5,16"
          fill="none"
          :stroke="isSelected ? '#E6ECF5' : (isActive ? theme.accentColor : 'rgba(140, 229, 198, 0.14)')"
          :stroke-width="isSelected ? 1.8 : 0.9"
        />

        <!-- Subtle bioluminescent stone veins on ground tiles -->
        <template v-if="tile.type === 'ground' && !effectiveSensorRune && !isGoal">
          <path
            d="M20 16 L32 10 L44 16 M32 22 L32 27"
            fill="none"
            :stroke="theme.accentColor"
            stroke-opacity="0.22"
            stroke-width="1"
            stroke-linecap="round"
          />
          <polygon
            points="32,14 35,16 32,18 29,16"
            :fill="theme.accentColor"
            fill-opacity="0.28"
          />
        </template>

        <!-- CVD-Safe Floor Sensor Rune (for IF_RUNE condition) -->
        <template v-if="effectiveSensorRune">
          <polygon
            points="32,5.5 52,16 32,26.5 12,16"
            fill="#0E111B"
            fill-opacity="0.72"
            :stroke="sensorRuneColor"
            stroke-width="1.3"
          />
          <!-- Circle ○ -->
          <g v-if="effectiveSensorRune === 'circle'">
            <ellipse
              cx="32"
              cy="16"
              rx="7.5"
              ry="4.2"
              :fill="`${sensorRuneColor}33`"
              stroke="#0B0E17"
              stroke-width="2.4"
            />
            <ellipse
              cx="32"
              cy="16"
              rx="7.5"
              ry="4.2"
              fill="none"
              :stroke="sensorRuneColor"
              stroke-width="1.6"
            />
            <circle cx="32" cy="16" r="1.6" :fill="sensorRuneColor" />
          </g>
          <!-- Triangle △ -->
          <g v-else-if="effectiveSensorRune === 'triangle'">
            <polygon
              points="32,9.5 40,20.5 24,20.5"
              :fill="`${sensorRuneColor}33`"
              stroke="#0B0E17"
              stroke-width="2.4"
              stroke-linejoin="round"
            />
            <polygon
              points="32,9.5 40,20.5 24,20.5"
              fill="none"
              :stroke="sensorRuneColor"
              stroke-width="1.6"
              stroke-linejoin="round"
            />
          </g>
          <!-- Diamond ◇ -->
          <g v-else-if="effectiveSensorRune === 'diamond'">
            <polygon
              points="32,9.5 42,16 32,22.5 22,16"
              :fill="`${sensorRuneColor}33`"
              stroke="#0B0E17"
              stroke-width="2.4"
              stroke-linejoin="round"
            />
            <polygon
              points="32,9.5 42,16 32,22.5 22,16"
              fill="none"
              :stroke="sensorRuneColor"
              stroke-width="1.6"
              stroke-linejoin="round"
            />
          </g>
          <!-- Hexagon ⬡ -->
          <g v-else-if="effectiveSensorRune === 'hexagon'">
            <polygon
              points="32,9.5 39.5,12.8 39.5,19.2 32,22.5 24.5,19.2 24.5,12.8"
              :fill="`${sensorRuneColor}33`"
              stroke="#0B0E17"
              stroke-width="2.4"
              stroke-linejoin="round"
            />
            <polygon
              points="32,9.5 39.5,12.8 39.5,19.2 32,22.5 24.5,19.2 24.5,12.8"
              fill="none"
              :stroke="sensorRuneColor"
              stroke-width="1.6"
              stroke-linejoin="round"
            />
          </g>
        </template>

        <!-- Cracked Stone Slab Fractures -->
        <template v-if="tile.type === 'cracked'">
          <polygon
            points="32,4 56,16 32,28 8,16"
            fill="rgba(245, 158, 11, 0.08)"
            stroke="rgba(251, 191, 36, 0.45)"
            stroke-width="1"
            stroke-dasharray="3 2"
          />
          <path
            d="M18 14 L29 17 L34 11 L45 17 M29 17 L26 24 M34 11 L38 22"
            fill="none"
            stroke="#0B0E17"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M18 14 L29 17 L34 11 L45 17 M29 17 L26 24 M34 11 L38 22"
            fill="none"
            stroke="#FDE68A"
            stroke-width="1.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </template>

        <!-- Carved Stone Switch Pressure Plate (Active = Mint/Emerald, Inactive = Dormant Amber/Coral) -->
        <template v-if="tile.type === 'switch'">
          <ellipse
            cx="32"
            cy="16"
            rx="13.5"
            ry="6.8"
            fill="#181D2E"
            stroke="#0B0E17"
            stroke-width="1.8"
          />
          <ellipse
            cx="32"
            cy="15.2"
            rx="8.5"
            ry="4.2"
            :fill="isInteractiveOn ? '#8CE5C6' : '#F59E0B'"
            stroke="#0B0E17"
            stroke-width="1.1"
            :class="isInteractiveOn ? 'switch-active-glow' : 'switch-dormant-glow'"
          />
          <ellipse
            cx="32"
            cy="14.7"
            rx="4"
            ry="1.9"
            :fill="isInteractiveOn ? '#CCFBAE' : '#FDE68A'"
            fill-opacity="0.85"
          />
        </template>

        <!-- Astral Teleporter Ring SVG -->
        <template v-if="tile.type === 'teleport'">
          <ellipse
            cx="32"
            cy="16"
            rx="15.5"
            ry="7.8"
            fill="rgba(43, 32, 70, 0.72)"
            stroke="#0B0E17"
            stroke-width="1.8"
          />
          <ellipse
            cx="32"
            cy="16"
            rx="14"
            ry="7"
            fill="none"
            stroke="#C084FC"
            stroke-width="1.2"
          />
          <ellipse
            cx="32"
            cy="16"
            rx="9.5"
            ry="4.8"
            fill="none"
            stroke="#38BDF8"
            stroke-width="1.3"
            stroke-dasharray="4 2"
            class="teleport-ring"
          />
          <ellipse cx="32" cy="16" rx="4" ry="2" fill="#E9D5FF" />
        </template>

        <!-- Corner Link Rune Glyph on linked switch / door / teleport tiles -->
        <g v-if="showLinkRune" transform="translate(49, 16)">
          <circle
            cx="0"
            cy="0"
            r="4.8"
            fill="#0E111B"
            stroke="#0B0E17"
            stroke-width="1.2"
          />
          <circle
            v-if="tile.linkRune === 'circle'"
            cx="0"
            cy="0"
            r="2.4"
            fill="none"
            :stroke="linkRuneColor"
            stroke-width="1.2"
          />
          <polygon
            v-else-if="tile.linkRune === 'triangle'"
            points="0,-2.6 2.5,2 -2.5,2"
            fill="none"
            :stroke="linkRuneColor"
            stroke-width="1.2"
            stroke-linejoin="round"
          />
          <polygon
            v-else-if="tile.linkRune === 'diamond'"
            points="0,-2.8 2.8,0 0,2.8 -2.8,0"
            fill="none"
            :stroke="linkRuneColor"
            stroke-width="1.2"
            stroke-linejoin="round"
          />
          <polygon
            v-else-if="tile.linkRune === 'hexagon'"
            points="0,-2.7 2.4,-1.3 2.4,1.3 0,2.7 -2.4,1.3 -2.4,-1.3"
            fill="none"
            :stroke="linkRuneColor"
            stroke-width="1.2"
            stroke-linejoin="round"
          />
        </g>
      </svg>

      <!-- Teleporter Soft Astral Column -->
      <div
        v-if="tile.type === 'teleport'"
        class="teleport-beam absolute left-1/2 -top-6 -translate-x-1/2 w-6 h-8 pointer-events-none rounded-full bg-gradient-to-t from-violet-400/40 via-mint-300/15 to-transparent blur-[1.5px]"
      />

      <!-- Closed Arcane Monolith Barrier Gate -->
      <svg
        v-if="tile.type === 'door' && !isInteractiveOn"
        viewBox="0 0 64 48"
        class="absolute -top-6 left-0 w-16 h-12 pointer-events-none overflow-visible"
      >
        <!-- Left & Right Carved Stone Pillars -->
        <path
          d="M11 13 L16 11 L17 31 L11 33 Z"
          fill="#252E4C"
          stroke="#0B0E17"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
        <path
          d="M47 11 L53 13 L53 33 L47 31 Z"
          fill="#3E4C6E"
          stroke="#0B0E17"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
        <!-- Pillar cap rune gems -->
        <circle cx="14" cy="14" r="1.4" fill="#C084FC" />
        <circle cx="50" cy="14" r="1.4" fill="#C084FC" />
        <!-- Arcane Barrier Veil -->
        <polygon
          points="17,15 47,15 47,30 17,30"
          fill="rgba(192, 132, 252, 0.24)"
          stroke="#C084FC"
          stroke-width="1.1"
        />
        <line
          x1="17"
          y1="20"
          x2="47"
          y2="20"
          stroke="#E9D5FF"
          stroke-width="1.2"
          stroke-dasharray="4 2"
        />
        <line
          x1="17"
          y1="25"
          x2="47"
          y2="25"
          stroke="#A855F7"
          stroke-width="1.2"
        />
        <!-- Center Seal Diamond -->
        <polygon
          points="32,18 36,22.5 32,27 28,22.5"
          fill="#2B2046"
          stroke="#C084FC"
          stroke-width="1.2"
        />
      </svg>

      <!-- Open Gate Sockets -->
      <svg
        v-if="tile.type === 'door' && isInteractiveOn"
        viewBox="0 0 64 32"
        class="absolute inset-0 w-full h-full pointer-events-none"
      >
        <ellipse
          cx="14"
          cy="16"
          rx="2.6"
          ry="1.5"
          fill="#8CE5C6"
          stroke="#0B0E17"
          stroke-width="0.9"
        />
        <ellipse
          cx="50"
          cy="16"
          rx="2.6"
          ry="1.5"
          fill="#8CE5C6"
          stroke="#0B0E17"
          stroke-width="0.9"
        />
        <line
          x1="18"
          y1="16"
          x2="46"
          y2="16"
          stroke="#8CE5C6"
          stroke-width="1.2"
          stroke-dasharray="2 3"
          stroke-opacity="0.7"
        />
      </svg>

      <!-- Carved Crystal Spire / Lantern Goal Beacon -->
      <div v-if="isGoal" class="goal-indicator" :class="{ lit: isLit }">
        <svg viewBox="0 0 36 40" class="w-9 h-10 -mt-3 overflow-visible pointer-events-none">
          <!-- Base ring on tile -->
          <ellipse
            cx="18"
            cy="28"
            rx="10"
            ry="5"
            fill="#181D2E"
            stroke="#0B0E17"
            stroke-width="1.5"
          />
          <ellipse
            cx="18"
            cy="28"
            rx="7"
            ry="3.2"
            fill="none"
            :stroke="isLit ? '#8CE5C6' : '#FBBF24'"
            stroke-width="1.4"
            class="goal-ring-svg"
          />
          <!-- Crystal Spire Body (Hand-inked cel-shaded) -->
          <polygon
            points="18,7 24,18 18,28 12,18"
            :fill="isLit ? '#8CE5C6' : '#F59E0B'"
            stroke="#0B0E17"
            stroke-width="1.7"
            stroke-linejoin="round"
          />
          <!-- Left shadow facet -->
          <polygon
            points="18,7 18,28 12,18"
            :fill="isLit ? '#38B891' : '#D97706'"
          />
          <!-- Inner highlight -->
          <polygon
            points="18,10 21.5,18 18,24"
            :fill="isLit ? '#CCFBAE' : '#FDE68A'"
            opacity="0.75"
          />
          <!-- Lit crown spark -->
          <circle
            v-if="isLit"
            cx="18"
            cy="4"
            r="2.2"
            fill="#8CE5C6"
            stroke="#0B0E17"
            stroke-width="1"
          />
        </svg>
      </div>

      <!-- Start Pad Indicator (for Builder mode) -->
      <svg
        v-if="startDir"
        viewBox="0 0 64 32"
        class="absolute inset-0 w-full h-full pointer-events-none"
      >
        <polygon
          points="32,5 54,16 32,27 10,16"
          fill="rgba(140, 229, 198, 0.16)"
          stroke="#8CE5C6"
          stroke-width="1.3"
          stroke-dasharray="3 2"
        />
      </svg>
    </div>

    <!-- Side Faces (for height > 0) -->
    <div
      v-for="h in tile.height"
      :key="h"
      class="side-faces"
      :style="{ transform: `translateY(-${h * HEIGHT_STEP}px)` }"
    >
      <div class="face left" :style="leftFaceStyle" />
      <div class="face right" :style="rightFaceStyle" />
    </div>

    <!-- Base Side Faces -->
    <div class="face left" :style="leftFaceStyle" />
    <div class="face right" :style="rightFaceStyle" />
  </div>
</template>

<style scoped>
.block-3d {
  position: relative;
  width: 64px;
  height: 32px;
  transition:
    transform 0.25s ease,
    filter 0.2s ease;
}

.block-3d:hover {
  filter: brightness(1.08);
}

.face {
  position: absolute;
  width: 64px;
  height: 32px;
  transition: all 0.25s ease;
}

.face.top {
  clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
  border: 1px solid #0b0e17;
  box-shadow: inset 0 0 8px rgba(11, 14, 23, 0.45);
}

.face.left {
  width: 32px;
  height: 16px;
  top: 24px;
  left: 0;
  transform: skewY(26.5deg);
  border-left: 1.5px solid #0b0e17;
  border-right: 1px solid #0b0e17;
  border-bottom: 1.5px solid #0b0e17;
}

.face.right {
  width: 32px;
  height: 16px;
  top: 24px;
  left: 32px;
  transform: skewY(-26.5deg);
  border-right: 1.5px solid #0b0e17;
  border-bottom: 1.5px solid #0b0e17;
}

.is-active-tile .face.top {
  box-shadow: inset 0 0 12px rgba(140, 229, 198, 0.35);
}

.type-cracked-broken .face.top {
  opacity: 0.14;
  transform: translateY(10px) rotateX(20deg) scale(0.8);
  filter: grayscale(1);
}

.type-cracked-broken .side-faces,
.type-cracked-broken .face.left,
.type-cracked-broken .face.right {
  opacity: 0.2;
}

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

.switch-active-glow {
  filter: drop-shadow(0 0 4px rgba(140, 229, 198, 0.7));
}

.switch-dormant-glow {
  opacity: 0.85;
}

.teleport-beam {
  animation: beam-pulse 2.4s ease-in-out infinite;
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
  .goal-ring-svg,
  .teleport-beam {
    animation: none !important;
  }
}
</style>
