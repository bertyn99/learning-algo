<script setup lang="ts">
import type { Direction, Tile } from '#shared/schemas/level.zod'
import type { RuneGlyph, WorldId, WorldTheme } from '#shared/schemas/world.zod'
import { computed } from 'vue'
import { LEGACY_COLOR_TO_RUNE } from '#shared/schemas/level.zod'

const props = withDefaults(defineProps<{
  tile: Tile
  theme: Pick<WorldTheme, 'accentColor' | 'tilePalette'> & Partial<Pick<WorldTheme, 'id' | 'secondaryColor'>>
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

const worldId = computed<WorldId>(() => props.theme.id ?? 'abyssal-sanctum')

// D1 Bioluminescent Monolith Ruins proportions
const HEIGHT_STEP = 20
const BASE_THICKNESS = 28

const RUNE_COLORS: Record<RuneGlyph, string> = {
  circle: '#F87171',
  triangle: '#38BDF8',
  diamond: '#34D399',
  hexagon: '#FBBF24',
}

const totalDepth = computed(() => BASE_THICKNESS + (props.tile.height || 0) * HEIGHT_STEP)
const svgHeight = computed(() => 32 + totalDepth.value + 2)
const topOffsetY = computed(() => (props.tile.height || 0) * HEIGHT_STEP)

// 2-tone alternating light/dark slate checkerboard (D1 palette)
const isLightTile = computed(() => (props.tile.x + props.tile.y) % 2 === 0)

// Deterministic per-tile hash for carved slate motifs & hairline stone cracks (SSR-safe)
const tileHash = computed(() => {
  const raw = props.tile.x * 37 + props.tile.y * 17 + (props.tile.height || 0) * 13
  return ((raw % 10) + 10) % 10
})

const effectiveSensorRune = computed<RuneGlyph | undefined>(() => {
  if (props.tile.sensorRune)
    return props.tile.sensorRune
  if (props.tile.color) {
    return LEGACY_COLOR_TO_RUNE[props.tile.color]
  }
  return undefined
})

const hasCarvedMotif = computed(() => {
  if (props.tile.type !== 'ground' || effectiveSensorRune.value || props.isGoal)
    return false
  return (props.tile.height || 0) >= 1 || tileHash.value === 0 || tileHash.value === 4 || tileHash.value === 7
})

const hasStoneCrack = computed(() => {
  if (props.tile.type !== 'ground' || hasCarvedMotif.value || effectiveSensorRune.value || props.isGoal)
    return false
  return tileHash.value === 2 || tileHash.value === 6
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

const topFillColor = computed<string>(() => {
  const p = props.theme.tilePalette

  if (props.isLit)
    return p.litFrom

  if (props.isGoal)
    return p.goalFrom

  if (props.tile.type === 'door') {
    return props.isInteractiveOn ? p.litFrom : p.topTo
  }

  return isLightTile.value ? p.topFrom : p.topTo
})

const leftFaceFill = computed<string>(() => {
  const p = props.theme.tilePalette
  return isLightTile.value ? p.topTo : p.leftFace
})

const rightFaceFill = computed<string>(() => {
  const p = props.theme.tilePalette
  return isLightTile.value ? p.leftFace : p.rightFace
})

interface WorldTileVisuals {
  pedestalTop: string
  pedestalLeft: string
  pedestalRight: string
  crystalUnlit: string
  crystalUnlitShadow: string
  crystalUnlitHighlight: string
  crystalLit: string
  crystalLitShadow: string
  crystalLitHighlight: string
  switchPlinth: string
  switchActive: string
  switchDormant: string
  gatePillarDark: string
  gatePillarLight: string
  gateFieldFill: string
  gatePrimary: string
  gateSecondary: string
  teleportBase: string
  teleportOuter: string
  teleportInner: string
  teleportCore: string
  crackGlow: string
  crackStroke: string
}

const WORLD_VISUALS: Record<WorldId, WorldTileVisuals> = {
  'abyssal-sanctum': {
    pedestalTop: '#3E4C6E',
    pedestalLeft: '#252E4C',
    pedestalRight: '#161C2E',
    crystalUnlit: '#4C3B73',
    crystalUnlitShadow: '#2B2046',
    crystalUnlitHighlight: '#8B8FA8',
    crystalLit: '#8CE5C6',
    crystalLitShadow: '#38B891',
    crystalLitHighlight: '#CCFBAE',
    switchPlinth: '#252E4C',
    switchActive: '#8CE5C6',
    switchDormant: '#F59E0B',
    gatePillarDark: '#252E4C',
    gatePillarLight: '#3E4C6E',
    gateFieldFill: 'rgba(140, 229, 198, 0.22)',
    gatePrimary: '#8CE5C6',
    gateSecondary: '#C084FC',
    teleportBase: 'rgba(23, 29, 49, 0.78)',
    teleportOuter: '#C084FC',
    teleportInner: '#8CE5C6',
    teleportCore: '#CCFBAE',
    crackGlow: 'rgba(140, 229, 198, 0.12)',
    crackStroke: '#8CE5C6',
  },
  'ember-forge': {
    pedestalTop: '#6E4B3A',
    pedestalLeft: '#38251E',
    pedestalRight: '#241713',
    crystalUnlit: '#6E4B3A',
    crystalUnlitShadow: '#38251E',
    crystalUnlitHighlight: '#9A6B52',
    crystalLit: '#F59E0B',
    crystalLitShadow: '#D97706',
    crystalLitHighlight: '#FDE047',
    switchPlinth: '#38251E',
    switchActive: '#FDE047',
    switchDormant: '#B45309',
    gatePillarDark: '#241713',
    gatePillarLight: '#6E4B3A',
    gateFieldFill: 'rgba(245, 158, 11, 0.26)',
    gatePrimary: '#F59E0B',
    gateSecondary: '#FDE047',
    teleportBase: 'rgba(36, 23, 19, 0.8)',
    teleportOuter: '#F59E0B',
    teleportInner: '#FDE047',
    teleportCore: '#FEF08A',
    crackGlow: 'rgba(245, 158, 11, 0.2)',
    crackStroke: '#FDE047',
  },
  'astral-observatory': {
    pedestalTop: '#8B8FA8',
    pedestalLeft: '#4C3B73',
    pedestalRight: '#2B2046',
    crystalUnlit: '#4C3B73',
    crystalUnlitShadow: '#2B2046',
    crystalUnlitHighlight: '#A78BFA',
    crystalLit: '#C084FC',
    crystalLitShadow: '#7E22CE',
    crystalLitHighlight: '#38BDF8',
    switchPlinth: '#2B2046',
    switchActive: '#38BDF8',
    switchDormant: '#7E22CE',
    gatePillarDark: '#4C3B73',
    gatePillarLight: '#8B8FA8',
    gateFieldFill: 'rgba(192, 132, 252, 0.24)',
    gatePrimary: '#C084FC',
    gateSecondary: '#38BDF8',
    teleportBase: 'rgba(43, 32, 70, 0.78)',
    teleportOuter: '#C084FC',
    teleportInner: '#38BDF8',
    teleportCore: '#E9D5FF',
    crackGlow: 'rgba(56, 189, 248, 0.16)',
    crackStroke: '#38BDF8',
  },
  'sunken-jade': {
    pedestalTop: '#2F5C4E',
    pedestalLeft: '#19342C',
    pedestalRight: '#0B1613',
    crystalUnlit: '#2F5C4E',
    crystalUnlitShadow: '#19342C',
    crystalUnlitHighlight: '#4D7C4F',
    crystalLit: '#34D399',
    crystalLitShadow: '#059669',
    crystalLitHighlight: '#A7F3D0',
    switchPlinth: '#19342C',
    switchActive: '#34D399',
    switchDormant: '#2F5C4E',
    gatePillarDark: '#19342C',
    gatePillarLight: '#2F5C4E',
    gateFieldFill: 'rgba(52, 211, 153, 0.24)',
    gatePrimary: '#34D399',
    gateSecondary: '#E9C46A',
    teleportBase: 'rgba(11, 22, 19, 0.8)',
    teleportOuter: '#E9C46A',
    teleportInner: '#34D399',
    teleportCore: '#A7F3D0',
    crackGlow: 'rgba(233, 196, 106, 0.16)',
    crackStroke: '#E9C46A',
  },
}

const wv = computed<WorldTileVisuals>(() => WORLD_VISUALS[worldId.value])

const hasMossTufts = computed(() => {
  return worldId.value === 'sunken-jade'
    && (props.tile.type === 'ground' || props.tile.type === 'cracked')
    && (tileHash.value % 2 === 0 || (props.tile.height || 0) >= 1)
})

const hasMarbleTrim = computed(() => {
  return worldId.value === 'astral-observatory'
    && props.tile.type === 'ground'
    && isLightTile.value
    && !props.isGoal
    && !effectiveSensorRune.value
})

// Horizontal tier seam Y offsets for stepped monoliths (height > 0)
const tierSeams = computed<number[]>(() => {
  const h = props.tile.height || 0
  if (h <= 0)
    return []
  const seams: number[] = []
  for (let i = 1; i <= h; i++) {
    seams.push(i * HEIGHT_STEP)
  }
  return seams
})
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

  <!-- Solid 3D Isometric Monolith Block (D1 Carved Slate Style) -->
  <div
    v-else
    class="relative block-3d pointer-events-none"
    :class="[
      tile.type === 'cracked' && !isInteractiveOn ? 'type-cracked-broken' : '',
      isActive ? 'is-active-tile' : '',
    ]"
  >
    <!-- Unified Hand-Inked 3D Monolith SVG (Top + Chunky Left & Right Faces) -->
    <svg
      :viewBox="`0 0 64 ${svgHeight}`"
      :style="{
        width: '64px',
        height: `${svgHeight}px`,
        transform: `translateY(-${topOffsetY}px)`,
      }"
      class="absolute top-0 left-0 pointer-events-none overflow-visible"
    >
      <!-- Left Vertical Face (Mid-tone shadow) -->
      <polygon
        :points="`1,16 32,31.2 32,${31.2 + totalDepth} 1,${16 + totalDepth}`"
        :fill="leftFaceFill"
        stroke="#0B0E17"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
      <!-- Subtle dark tint on dark-tile left face for crisp 2-tone contrast -->
      <polygon
        v-if="!isLightTile"
        :points="`1,16 32,31.2 32,${31.2 + totalDepth} 1,${16 + totalDepth}`"
        fill="rgba(11, 14, 23, 0.16)"
      />

      <!-- Right Vertical Face (Deepest shadow) -->
      <polygon
        :points="`63,16 32,31.2 32,${31.2 + totalDepth} 63,${16 + totalDepth}`"
        :fill="rightFaceFill"
        stroke="#0B0E17"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
      <polygon
        v-if="!isLightTile"
        :points="`63,16 32,31.2 32,${31.2 + totalDepth} 63,${16 + totalDepth}`"
        fill="rgba(11, 14, 23, 0.24)"
      />

      <!-- Stepped Monolith horizontal stone seam lines (when height > 0) -->
      <g v-for="seamY in tierSeams" :key="seamY">
        <line
          x1="1.5"
          :y1="16 + seamY"
          x2="32"
          :y2="31.2 + seamY"
          stroke="#0B0E17"
          stroke-width="1.4"
        />
        <line
          x1="32"
          :y1="31.2 + seamY"
          x2="62.5"
          :y2="16 + seamY"
          stroke="#0B0E17"
          stroke-width="1.4"
        />
        <line
          x1="2.5"
          :y1="17.3 + seamY"
          x2="31"
          :y2="32 + seamY"
          stroke="rgba(255, 255, 255, 0.08)"
          stroke-width="0.9"
        />
      </g>

      <!-- World-Specific Carved Monolith Side Motifs -->
      <g v-if="hasCarvedMotif" opacity="0.86">
        <!-- Left & Right outer carved panel frames -->
        <polygon
          points="5,22 28,33.2 28,53 5,41.8"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
        <polygon
          points="59,22 36,33.2 36,53 59,41.8"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
        />

        <!-- World 1: Abyssal Sanctum Diamond Rosette -->
        <template v-if="worldId === 'abyssal-sanctum'">
          <path
            d="M 11,25 Q 16.5,31.5 22,30.2 M 11,44.6 Q 16.5,43 22,50 M 5.5,31.5 Q 11.5,36 5.5,37.5 M 27.5,42.5 Q 21.5,41 27.5,47.5"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.15"
            stroke-linecap="round"
          />
          <polygon
            points="16.5,33.5 21.5,38.5 16.5,43 11.5,38"
            fill="rgba(11, 14, 23, 0.34)"
            stroke="#0B0E17"
            stroke-width="1.1"
            stroke-linejoin="round"
          />
          <path
            d="M 53,25 Q 47.5,31.5 42,30.2 M 53,44.6 Q 47.5,43 42,50 M 58.5,31.5 Q 52.5,36 58.5,37.5 M 36.5,42.5 Q 42.5,41 36.5,47.5"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.15"
            stroke-linecap="round"
          />
          <polygon
            points="47.5,33.5 52.5,38 47.5,43 42.5,38.5"
            fill="rgba(11, 14, 23, 0.38)"
            stroke="#0B0E17"
            stroke-width="1.1"
            stroke-linejoin="round"
          />
        </template>

        <!-- World 2: Ember Forge Concentric Molten Loop Rings -->
        <template v-else-if="worldId === 'ember-forge'">
          <ellipse
            cx="16.5"
            cy="37.5"
            rx="7"
            ry="9"
            transform="skewY(25) translate(0, -7.5)"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.3"
          />
          <ellipse
            cx="16.5"
            cy="37.5"
            rx="4"
            ry="5"
            fill="none"
            stroke="#F59E0B"
            stroke-width="1"
            stroke-opacity="0.72"
          />
          <ellipse
            cx="47.5"
            cy="37.5"
            rx="7"
            ry="9"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.3"
          />
          <ellipse
            cx="47.5"
            cy="37.5"
            rx="4"
            ry="5"
            fill="none"
            stroke="#F59E0B"
            stroke-width="1"
            stroke-opacity="0.65"
          />
        </template>

        <!-- World 3: Astral Observatory Crescent & Star Astrolabe -->
        <template v-else-if="worldId === 'astral-observatory'">
          <circle
            cx="16.5"
            cy="37.5"
            r="6.2"
            fill="rgba(11, 14, 23, 0.28)"
            stroke="#0B0E17"
            stroke-width="1.2"
          />
          <path
            d="M 15.5,33.5 A 4,4 0 1,0 19.5,40.5 A 3,3 0 1,1 15.5,33.5 Z"
            fill="#C084FC"
            fill-opacity="0.45"
            stroke="#0B0E17"
            stroke-width="0.9"
          />
          <circle
            cx="47.5"
            cy="37.5"
            r="6.2"
            fill="rgba(11, 14, 23, 0.34)"
            stroke="#0B0E17"
            stroke-width="1.2"
          />
          <polygon
            points="47.5,33 49,36.2 52,37.5 49,38.8 47.5,42 46,38.8 43,37.5 46,36.2"
            fill="#38BDF8"
            fill-opacity="0.45"
            stroke="#0B0E17"
            stroke-width="0.8"
          />
        </template>

        <!-- World 4: Sunken Jade Labyrinth Spiral -->
        <template v-else>
          <path
            d="M 9,28 L 24,35.5 L 24,47 L 10,40 L 10,32.5 L 20,37.5 L 20,42.5 L 14,39.5"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M 55,28 L 40,35.5 L 40,47 L 54,40 L 54,32.5 L 44,37.5 L 44,42.5 L 50,39.5"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </template>
      </g>

      <!-- Top Face Diamond (Matte Cel-Shaded Slate) -->
      <polygon
        points="32,0.8 63,16 32,31.2 1,16"
        :fill="topFillColor"
        stroke="#0B0E17"
        stroke-width="1.8"
        stroke-linejoin="round"
      />

      <!-- Top Face Upper-Edge Rim Highlight (subtle cel-shaded light catch) -->
      <polyline
        points="3.2,16 32,2.1 60.8,16"
        fill="none"
        :stroke="isLit ? 'rgba(140, 229, 198, 0.65)' : 'rgba(255, 255, 255, 0.14)'"
        stroke-width="1.1"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- Active / Selected inner bevel highlight -->
      <polygon
        v-if="isSelected || isActive || isLit"
        points="32,3.4 57.5,16 32,28.6 6.5,16"
        fill="none"
        :stroke="isSelected ? '#E6ECF5' : (isLit ? '#8CE5C6' : theme.accentColor)"
        :stroke-width="isSelected ? 1.8 : 1.2"
        stroke-opacity="0.85"
      />

      <!-- World 3 Frosted Marble Trim on light tiles -->
      <polygon
        v-if="hasMarbleTrim"
        points="32,2.6 59.5,16 32,29.4 4.5,16"
        fill="none"
        stroke="#8B8FA8"
        stroke-width="1.5"
        stroke-linejoin="round"
        opacity="0.82"
      />

      <!-- World-Specific Carved Block Top Motif -->
      <g v-if="hasCarvedMotif">
        <polygon
          points="32,4.4 55,16 32,27.6 9,16"
          fill="none"
          stroke="#0B0E17"
          stroke-width="1.35"
          stroke-linejoin="round"
          opacity="0.85"
        />
        <!-- World 1: Abyssal Sanctum Rosette -->
        <template v-if="worldId === 'abyssal-sanctum'">
          <path
            d="M 22.5,9.2 Q 32,12.6 41.5,9.2"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.25"
            stroke-linecap="round"
          />
          <path
            d="M 22.5,22.8 Q 32,19.4 41.5,22.8"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.25"
            stroke-linecap="round"
          />
          <path
            d="M 16.5,12.2 Q 23.2,16 16.5,19.8"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.25"
            stroke-linecap="round"
          />
          <path
            d="M 47.5,12.2 Q 40.8,16 47.5,19.8"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.25"
            stroke-linecap="round"
          />
          <polygon
            points="32,11.8 40.5,16 32,20.2 23.5,16"
            fill="rgba(11, 14, 23, 0.32)"
            stroke="#0B0E17"
            stroke-width="1.25"
            stroke-linejoin="round"
          />
        </template>

        <!-- World 2: Ember Forge Concentric Loop-Rune -->
        <template v-else-if="worldId === 'ember-forge'">
          <ellipse
            cx="32"
            cy="16"
            rx="15"
            ry="7.5"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.4"
          />
          <ellipse
            cx="32"
            cy="16"
            rx="10.5"
            ry="5.2"
            fill="none"
            stroke="#F59E0B"
            stroke-width="1.15"
            stroke-opacity="0.78"
          />
          <ellipse
            cx="32"
            cy="16"
            rx="5"
            ry="2.5"
            fill="rgba(11, 14, 23, 0.35)"
            stroke="#0B0E17"
            stroke-width="1.2"
          />
        </template>

        <!-- World 3: Astral Observatory Crescent & Astrolabe -->
        <template v-else-if="worldId === 'astral-observatory'">
          <ellipse
            cx="32"
            cy="16"
            rx="13.5"
            ry="6.8"
            fill="rgba(11, 14, 23, 0.25)"
            stroke="#0B0E17"
            stroke-width="1.25"
          />
          <path
            d="M 29,12.2 A 5.5,3.4 0 1,0 35,19.8 A 4.2,2.6 0 1,1 29,12.2 Z"
            fill="#C084FC"
            fill-opacity="0.48"
            stroke="#0B0E17"
            stroke-width="1"
          />
          <polygon
            points="36.5,13.2 37.5,15.2 39.8,16 37.5,16.8 36.5,18.8 35.5,16.8 33.2,16 35.5,15.2"
            fill="#38BDF8"
            fill-opacity="0.75"
          />
        </template>

        <!-- World 4: Sunken Jade Labyrinth Spiral -->
        <template v-else>
          <path
            d="M 20,16 L 32,10 L 44,16 L 32,22 L 24.5,18.2 L 32,14.2 L 36.8,16.5 L 32,18.8"
            fill="none"
            stroke="#0B0E17"
            stroke-width="1.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </template>
      </g>

      <!-- World 4 Overhanging Moss Tufts -->
      <g v-if="hasMossTufts">
        <path
          d="M 4,15 Q 7,12 10,14 Q 12,17 9,19 Q 6,19.5 4,17 Z"
          fill="#4D7C4F"
          stroke="#0B0E17"
          stroke-width="1"
          stroke-linejoin="round"
        />
        <path
          d="M 52,13 Q 56,11.5 60,15 Q 58,18.5 54,18 Q 51,16.5 52,13 Z"
          fill="#4D7C4F"
          stroke="#0B0E17"
          stroke-width="1"
          stroke-linejoin="round"
        />
        <path
          d="M 28,28.5 Q 32,26.5 36,28.5 Q 35,33 32,33.8 Q 29,32.5 28,28.5 Z"
          fill="#3F6A41"
          stroke="#0B0E17"
          stroke-width="1"
          stroke-linejoin="round"
        />
      </g>

      <!-- Subtle hand-inked weathered stone crack on select plain tiles -->
      <path
        v-else-if="hasStoneCrack"
        d="M 42,10.5 L 38.5,13 L 40,15.5 M 18,19 L 21.5,18"
        fill="none"
        stroke="#0B0E17"
        stroke-width="1.15"
        stroke-linecap="round"
        stroke-linejoin="round"
        opacity="0.72"
      />

      <!-- CVD-Safe Floor Sensor Rune (for IF_RUNE condition) -->
      <template v-if="effectiveSensorRune">
        <polygon
          points="32,5.5 52,16 32,26.5 12,16"
          fill="#0E111B"
          fill-opacity="0.72"
          :stroke="sensorRuneColor"
          stroke-width="1.3"
        />
        <!-- Corner Chevrons -->
        <path
          d="M 28,5.2 L 32,3.2 L 36,5.2 M 28,26.8 L 32,28.8 L 36,26.8 M 10.5,14 L 7,16 L 10.5,18 M 53.5,14 L 57,16 L 53.5,18"
          fill="none"
          :stroke="sensorRuneColor"
          stroke-width="1.15"
          stroke-linecap="round"
          stroke-linejoin="round"
          opacity="0.85"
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

      <!-- Cracked Stone Slab Fractures (World-Reactive Fissure Glow) -->
      <template v-if="tile.type === 'cracked'">
        <polygon
          points="32,4 56,16 32,28 8,16"
          :fill="wv.crackGlow"
          :stroke="wv.crackStroke"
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
          :stroke="wv.crackStroke"
          stroke-width="1.15"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </template>

      <!-- Carved Stone Switch Pressure Plate (World-Reactive Rune Switch) -->
      <template v-if="tile.type === 'switch'">
        <!-- 4 Floor Conduit Grooves -->
        <path
          d="M 32,2 L 32,7 M 32,25 L 32,30 M 6,16 L 13,16 M 51,16 L 58,16"
          fill="none"
          :stroke="isInteractiveOn ? wv.switchActive : wv.switchDormant"
          stroke-width="1.5"
          stroke-linecap="round"
          :opacity="isInteractiveOn ? 0.95 : 0.45"
        />
        <polygon
          points="32,6.5 51,16 32,25.5 13,16"
          :fill="wv.switchPlinth"
          stroke="#0B0E17"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <polygon
          points="32,9.5 45,16 32,22.5 19,16"
          :fill="isInteractiveOn ? wv.switchActive : wv.switchDormant"
          fill-opacity="0.28"
          stroke="#0B0E17"
          stroke-width="1.2"
          stroke-linejoin="round"
          :class="isInteractiveOn ? 'switch-active-glow' : 'switch-dormant-glow'"
        />
        <!-- World-specific switch glyph -->
        <ellipse
          v-if="worldId === 'ember-forge' || worldId === 'astral-observatory'"
          cx="32"
          cy="16"
          rx="6.2"
          ry="3.2"
          fill="none"
          :stroke="isInteractiveOn ? wv.switchActive : wv.switchDormant"
          stroke-width="1.4"
        />
        <path
          v-else-if="worldId === 'sunken-jade'"
          d="M 27.5,16 Q 32,12.5 36.5,16 Q 32,19.5 29.5,16 Q 32,14.5 33.8,16"
          fill="none"
          :stroke="isInteractiveOn ? wv.switchActive : wv.switchDormant"
          stroke-width="1.35"
          stroke-linecap="round"
        />
        <polygon
          v-else
          points="32,12.2 39,16 32,19.8 25,16"
          :fill="isInteractiveOn ? wv.switchActive : wv.switchDormant"
          fill-opacity="0.88"
        />
      </template>

      <!-- World-Reactive Teleporter Portal Pad -->
      <template v-if="tile.type === 'teleport'">
        <ellipse
          cx="32"
          cy="16"
          rx="15.5"
          ry="7.8"
          :fill="wv.teleportBase"
          stroke="#0B0E17"
          stroke-width="1.8"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="14"
          ry="7"
          fill="none"
          :stroke="wv.teleportOuter"
          stroke-width="1.25"
        />
        <ellipse
          cx="32"
          cy="16"
          rx="9.5"
          ry="4.8"
          fill="none"
          :stroke="wv.teleportInner"
          stroke-width="1.35"
          stroke-dasharray="4 2"
          class="teleport-ring"
        />
        <ellipse cx="32" cy="16" rx="4" ry="2" :fill="wv.teleportCore" />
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

      <!-- Open Gate Sockets (World-Reactive) -->
      <g v-if="tile.type === 'door' && isInteractiveOn">
        <ellipse
          cx="14"
          cy="16"
          rx="2.6"
          ry="1.5"
          :fill="wv.gatePrimary"
          stroke="#0B0E17"
          stroke-width="0.9"
        />
        <ellipse
          cx="50"
          cy="16"
          rx="2.6"
          ry="1.5"
          :fill="wv.gatePrimary"
          stroke="#0B0E17"
          stroke-width="0.9"
        />
        <line
          x1="18"
          y1="16"
          x2="46"
          y2="16"
          :stroke="wv.gatePrimary"
          stroke-width="1.2"
          stroke-dasharray="2 3"
          stroke-opacity="0.7"
        />
      </g>

      <!-- Start Pad Indicator (for Builder mode) -->
      <polygon
        v-if="startDir"
        points="32,5 54,16 32,27 10,16"
        fill="rgba(140, 229, 198, 0.16)"
        stroke="#8CE5C6"
        stroke-width="1.3"
        stroke-dasharray="3 2"
      />
    </svg>

    <!-- Top Face Interactive Hitbox (clipped to isometric diamond) -->
    <div
      class="face top"
      :class="interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'"
      :style="{ transform: `translateY(-${topOffsetY}px)` }"
      @click.stop="interactive && emit('select', tile)"
    />

    <!-- Unclipped Floating 3D Overlays (Goal Crystal, Barrier Gate, Teleport Beam) -->
    <div
      class="absolute top-0 left-0 w-16 h-8 pointer-events-none overflow-visible"
      :style="{ transform: `translateY(-${topOffsetY}px)` }"
    >
      <!-- Teleporter Soft Astral Column -->
      <div
        v-if="tile.type === 'teleport'"
        class="teleport-beam absolute left-1/2 -top-6 -translate-x-1/2 w-6 h-8 pointer-events-none rounded-full bg-gradient-to-t from-violet-400/40 via-mint-300/15 to-transparent blur-[1.5px]"
      />

      <!-- Closed World-Reactive Barrier Gate -->
      <svg
        v-if="tile.type === 'door' && !isInteractiveOn"
        viewBox="0 0 64 48"
        class="absolute -top-6 left-0 w-16 h-12 pointer-events-none overflow-visible"
      >
        <!-- Left & Right Carved Stone Pillars -->
        <path
          d="M11 13 L16 11 L17 31 L11 33 Z"
          :fill="wv.gatePillarDark"
          stroke="#0B0E17"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
        <path
          d="M47 11 L53 13 L53 33 L47 31 Z"
          :fill="wv.gatePillarLight"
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
        <circle cx="14" cy="14" r="1.4" :fill="wv.gatePrimary" />
        <circle cx="50" cy="14" r="1.4" :fill="wv.gatePrimary" />
        <!-- Barrier Veil -->
        <polygon
          points="17,15 47,15 47,30 17,30"
          :fill="wv.gateFieldFill"
          :stroke="wv.gatePrimary"
          stroke-width="1.1"
        />
        <line
          x1="17"
          y1="20"
          x2="47"
          y2="20"
          :stroke="wv.gateSecondary"
          stroke-width="1.2"
          stroke-dasharray="4 2"
        />
        <line
          x1="17"
          y1="25"
          x2="47"
          y2="25"
          :stroke="wv.gatePrimary"
          stroke-width="1.2"
        />
        <polygon
          points="32,18 36,22.5 32,27 28,22.5"
          :fill="wv.gatePillarDark"
          :stroke="wv.gateSecondary"
          stroke-width="1.2"
        />
      </svg>

      <!-- World-Reactive Crystal Goal on Stepped Stone Pedestal -->
      <div v-if="isGoal" class="goal-indicator" :class="{ lit: isLit }">
        <svg viewBox="0 0 36 44" class="w-9 h-11 -mt-4 overflow-visible pointer-events-none">
          <!-- Stepped Stone Pedestal Base -->
          <polygon
            points="18,24 28,29 18,34 8,29"
            :fill="wv.pedestalTop"
            stroke="#0B0E17"
            stroke-width="1.4"
            stroke-linejoin="round"
          />
          <polygon
            points="8,29 18,34 18,38 8,33"
            :fill="wv.pedestalLeft"
            stroke="#0B0E17"
            stroke-width="1.4"
            stroke-linejoin="round"
          />
          <polygon
            points="28,29 18,34 18,38 28,33"
            :fill="wv.pedestalRight"
            stroke="#0B0E17"
            stroke-width="1.4"
            stroke-linejoin="round"
          />
          <!-- Lit Pedestal Energy Veins -->
          <path
            v-if="isLit"
            d="M14 32 L14 35.5 M22 32 L22 35.5"
            fill="none"
            :stroke="worldId === 'sunken-jade' ? '#E9C46A' : wv.crystalLit"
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
            :stroke="isLit ? wv.crystalLit : wv.crystalUnlitHighlight"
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
            :fill="isLit ? wv.crystalLit : wv.crystalUnlit"
            stroke="#0B0E17"
            stroke-width="1.7"
            stroke-linejoin="round"
          />
          <!-- Left shadow facet -->
          <polygon
            points="18,5 18,28 11.5,17"
            :fill="isLit ? wv.crystalLitShadow : wv.crystalUnlitShadow"
          />
          <!-- Inner highlight -->
          <polygon
            points="18,8.5 22,17 18,23.5"
            :fill="isLit ? wv.crystalLitHighlight : wv.crystalUnlitHighlight"
            opacity="0.78"
          />
          <!-- Lit crown spark -->
          <circle
            v-if="isLit"
            cx="18"
            cy="2.5"
            r="2.2"
            :fill="wv.crystalLit"
            stroke="#0B0E17"
            stroke-width="1"
          />
        </svg>
      </div>
    </div>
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

.face.top {
  position: absolute;
  top: 0;
  left: 0;
  width: 64px;
  height: 32px;
  clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
}

.type-cracked-broken {
  opacity: 0.2;
  transform: translateY(8px) scale(0.88);
  filter: grayscale(1);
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
