<script setup lang="ts">
import type { StageEvents, StageProps } from '#shared/ports/stage.port'
import type { Tile } from '#shared/schemas/level.zod'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import IsometricRobot from '~/components/game/assets/IsometricRobot.vue'
import IsometricTile from '~/components/game/assets/IsometricTile.vue'
import TileGoalBeacon from '~/components/game/assets/tiles/TileGoalBeacon.vue'
import { getWorldTileVisuals } from '~/components/game/assets/tiles/tileVisuals'
import { useSafeI18n } from '~/composables/useLocalize'
import { getWorldTheme } from '~/data/worlds'

const props = withDefaults(defineProps<StageProps>(), {
  level: undefined,
  interactiveState: () => ({}),
  activeAction: null,
  robotMood: 'idle',
  stepDurationMs: 300,
  interactive: false,
  showVoidGrid: false,
  selectedTilePos: null,
  fullBleed: false,
  hideWorldBadge: false,
  zoom: 1,
})

const emit = defineEmits<StageEvents>()

const { t } = useSafeI18n()

const level = computed(() => props.level)

const theme = computed(() => getWorldTheme(level.value?.worldId))
const worldVisuals = computed(() => getWorldTileVisuals(theme.value.id))

const worldName = computed(() => {
  const key = `worlds.${theme.value.id}.name`
  const translated = t(key)
  return translated === key
    ? theme.value.name
    : translated
})

// Constants for isometric rendering (D1 Bioluminescent Monolith proportions)
const TILE_WIDTH = 64
const TILE_HEIGHT = 32
const HEIGHT_STEP = 20
const BASE_THICKNESS = 28

const viewportRef = ref<HTMLElement | null>(null)
const containerWidth = ref(0)
const containerHeight = ref(0)
let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  if (!viewportRef.value)
    return

  const updateSize = () => {
    if (!viewportRef.value)
      return
    containerWidth.value = viewportRef.value.clientWidth
    containerHeight.value = viewportRef.value.clientHeight
  }

  updateSize()

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) {
        containerWidth.value = entry.contentRect.width
        containerHeight.value = entry.contentRect.height
      }
    })
    resizeObserver.observe(viewportRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

function getIsoPos(x: number, y: number, z = 0) {
  const isoX = (x - y) * (TILE_WIDTH / 2)
  const isoY = (x + y) * (TILE_HEIGHT / 2) - (z * HEIGHT_STEP)
  return { isoX, isoY }
}

function isGoalCell(x: number, y: number): boolean {
  if (!level.value)
    return false
  return level.value.goals.some(goal => goal.x === x && goal.y === y)
}

function isGoalLit(x: number, y: number): boolean {
  if (!level.value)
    return false
  return props.litGoals.some(goal => goal.x === x && goal.y === y)
}

function getTileState(tile: Tile): boolean {
  if (tile.type === 'switch') {
    return tile.targetId
      ? Boolean(props.interactiveState[tile.targetId])
      : false
  }
  if (tile.type === 'door') {
    return tile.id
      ? Boolean(props.interactiveState[tile.id])
      : (tile.state ?? false)
  }
  if (tile.type === 'cracked') {
    return tile.id
      ? props.interactiveState[tile.id] !== false
      : (tile.state ?? true)
  }
  return true
}

function isStartCell(x: number, y: number): boolean {
  if (!props.showVoidGrid || !level.value)
    return false
  return level.value.start.x === x && level.value.start.y === y
}

function isSelectedCell(x: number, y: number): boolean {
  if (!props.selectedTilePos)
    return false
  return props.selectedTilePos.x === x && props.selectedTilePos.y === y
}

const sortedTiles = computed(() => {
  if (!level.value)
    return []
  return [...level.value.layout].sort((a, b) => {
    if (a.y !== b.y)
      return a.y - b.y
    return a.x - b.x
  })
})

const maxTileHeight = computed(() => {
  if (!level.value || level.value.layout.length === 0)
    return 0
  return level.value.layout.reduce((max, tile) => Math.max(max, tile.height || 0), 0)
})

const fitScale = computed(() => {
  const size = level.value?.gridSize || 5
  const sceneWidth = size * TILE_WIDTH + 28
  const sceneHeight = size * TILE_HEIGHT + maxTileHeight.value * HEIGHT_STEP + BASE_THICKNESS + 56

  if (containerWidth.value <= 0 || containerHeight.value <= 0) {
    return Math.min(1, Math.max(0.48, 340 / sceneWidth))
  }

  const availW = Math.max(120, containerWidth.value - 24)
  const availH = Math.max(120, containerHeight.value - 24)
  return Math.min(1.65, Math.max(0.42, Math.min(availW / sceneWidth, availH / sceneHeight)))
})

const stepAnimMs = computed(() => {
  return Math.min(260, Math.round(props.stepDurationMs * 0.75))
})

const rootStyle = computed(() => ({
  '--step-duration': `${stepAnimMs.value}ms`,
}))

function handleTileSelect(tile: Tile): void {
  // StageEvents contract mandates kebab-case 'tile-click'
  // eslint-disable-next-line vue/custom-event-name-casing
  emit('tile-click', tile)
}

function getTileStyle(tile: Tile) {
  const { isoX, isoY } = getIsoPos(tile.x, tile.y, 0)
  return {
    transform: `translate(${isoX}px, ${isoY}px)`,
    zIndex: Math.round((tile.x + tile.y) * 10 + tile.height),
  }
}

const goalTiles = computed(() =>
  sortedTiles.value.filter(tile => isGoalCell(tile.x, tile.y)),
)

function getGoalBeaconStyle(tile: Tile) {
  const { isoX, isoY } = getIsoPos(tile.x, tile.y, tile.height || 0)
  return {
    transform: `translate(${isoX}px, ${isoY}px)`,
    zIndex: Math.round((tile.x + tile.y) * 10 + (tile.height || 0) + 8),
  }
}

const robotStyle = computed(() => {
  if (!level.value)
    return {}

  const currentTile = level.value.layout.find(t => t.x === props.robot.x && t.y === props.robot.y)
  const height = currentTile?.height || 0

  const { isoX, isoY } = getIsoPos(props.robot.x, props.robot.y, height)
  const goalBackOffsetY = isGoalCell(props.robot.x, props.robot.y)
    ? -6
    : 0

  return {
    transform: `translate(${isoX + TILE_WIDTH / 2}px, ${isoY + TILE_HEIGHT / 2 + goalBackOffsetY}px)`,
    zIndex: Math.round((props.robot.x + props.robot.y) * 10 + height + 5),
    transition: `transform ${stepAnimMs.value}ms var(--ease-in-out)`,
  }
})

const gridSceneStyle = computed(() => {
  if (!level.value)
    return {}
  const size = level.value.gridSize || 5
  const midpointY = (size * TILE_HEIGHT + BASE_THICKNESS - maxTileHeight.value * HEIGHT_STEP - 8) / 2
  const zoomFactor = props.zoom && props.zoom > 0
    ? props.zoom
    : 1
  return {
    transform: `scale(${fitScale.value * zoomFactor}) translate(-${TILE_WIDTH / 2}px, -${midpointY}px)`,
    transformOrigin: 'center center',
  }
})

const stoneGridStyle = computed(() => ({
  backgroundImage: `radial-gradient(${theme.value.accentColor}22 1px, transparent 1px)`,
  backgroundSize: '24px 24px',
  maskImage: 'radial-gradient(circle at 50% 50%, black 35%, transparent 82%)',
}))
</script>

<template>
  <div
    v-if="level"
    ref="viewportRef"
    :style="rootStyle"
    class="relative w-full h-full bg-[#0E111B]/90 overflow-hidden"
    :class="props.fullBleed
      ? ''
      : 'rounded-lg shadow-[inset_0_0_60px_rgba(7,9,15,0.85)] border-2 border-[#252E4C]'"
  >
    <!-- Subtle Monolith Stone Radial Atmosphere -->
    <div
      class="absolute inset-0 pointer-events-none"
      :style="{
        background: `radial-gradient(circle at 50% 45%, ${theme.accentColor}12 0%, rgba(14, 17, 27, 0.92) 72%)`,
      }"
    />

    <!-- Carved Stone Dot Matrix -->
    <div class="absolute inset-0 pointer-events-none" :style="stoneGridStyle" />

    <!-- World Badge (hidden in full-bleed mode or when Top Bar displays the biome) -->
    <div
      v-if="!props.fullBleed && !props.hideWorldBadge"
      class="absolute top-3 left-3 z-30 flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#181D2E]/90 border-2 pointer-events-none"
      :style="{ borderColor: `${theme.accentColor}44` }"
    >
      <span
        class="w-2 h-2 rounded-full"
        :style="{ backgroundColor: theme.accentColor }"
      />
      <span class="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-100">
        {{ worldName }}
      </span>
    </div>

    <!-- Scene container -->
    <div class="absolute inset-0 flex items-center justify-center overflow-hidden">
      <div class="relative transition-transform duration-300 ease-out" :style="gridSceneStyle">
        <!-- Tiles -->
        <div
          v-for="tile in sortedTiles"
          :key="`${tile.x}-${tile.y}`"
          class="absolute tile-container pointer-events-none"
          :style="getTileStyle(tile)"
        >
          <IsometricTile
            :tile="tile"
            :theme="theme"
            :is-goal="isGoalCell(tile.x, tile.y)"
            :is-lit="isGoalLit(tile.x, tile.y)"
            :is-active="robot.x === tile.x && robot.y === tile.y"
            :is-selected="isSelectedCell(tile.x, tile.y)"
            :is-interactive-on="getTileState(tile)"
            :show-void-grid="showVoidGrid"
            :interactive="interactive"
            :start-dir="isStartCell(tile.x, tile.y) ? level.start.dir : null"
            :hide-goal-beacon="true"
            @select="handleTileSelect"
          />
        </div>

        <!-- Robot -->
        <div class="absolute pointer-events-none robot-container" :style="robotStyle">
          <IsometricRobot
            :dir="robot.dir"
            :active-action="props.activeAction"
            :robot-mood="props.robotMood"
            :accent-color="theme.accentColor"
          />
        </div>

        <!-- Foreground Crystal Goal Beacons (layered above the robot on the same tile) -->
        <div
          v-for="tile in goalTiles"
          :key="`beacon-${tile.x}-${tile.y}`"
          class="absolute goal-beacon-container pointer-events-none"
          :style="getGoalBeaconStyle(tile)"
        >
          <TileGoalBeacon
            :world-id="theme.id"
            :visuals="worldVisuals"
            :is-lit="isGoalLit(tile.x, tile.y)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tile-container,
.goal-beacon-container {
  width: 64px;
  height: 32px;
}
</style>
