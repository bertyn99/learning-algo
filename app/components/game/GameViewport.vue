<script setup lang="ts">
import type { CameraRotation } from "#shared/engine/isoCamera";
import type { StageEvents, StageProps } from "#shared/ports/stage.port";
import type { Floor, Tile } from "#shared/schemas/level.zod";
import { rotateDirection, rotateGridCoords, stepCameraRotation } from "#shared/engine/isoCamera";
import { getTileStateKey } from "#shared/engine/tiles";
import { computed, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import IsometricRobot from "~/components/game/assets/IsometricRobot.vue";
import IsometricTile from "~/components/game/assets/IsometricTile.vue";
import TileGoalBeacon from "~/components/game/assets/tiles/TileGoalBeacon.vue";
import { getWorldTileVisuals } from "~/components/game/assets/tiles/tileVisuals";
import { useLocalize, useSafeI18n } from "~/composables/useLocalize";
import { getWorldTheme } from "~/data/worlds";

const props = withDefaults(defineProps<StageProps>(), {
  level: undefined,
  interactiveState: () => ({}),
  vars: () => ({ A: 0, B: 0, E: "" }),
  shardsCollected: 0,
  spokenBubble: null,
  activeAction: null,
  robotMood: "idle",
  stepDurationMs: 300,
  interactive: false,
  showVoidGrid: false,
  selectedTilePos: null,
  fullBleed: false,
  hideWorldBadge: false,
  zoom: 1,
});

const emit = defineEmits<StageEvents>();

const { t } = useSafeI18n();
const { localize } = useLocalize();

const level = computed(() => props.level);
const cameraRotation = shallowRef<CameraRotation>(0);

// Zoom: local state is the live source of truth during gestures (pinch/wheel) so
// tracking patches only the scene transform; 'update:zoom' keeps parents (zoom
// pill, buttons) in sync while the prop stays the external source of truth.
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 1.5;
const localZoom = shallowRef(props.zoom && props.zoom > 0 ? props.zoom : 1);
const pinchActive = shallowRef(false);
const effectiveZoom = computed(() => (localZoom.value > 0 ? localZoom.value : 1));

watch(
  () => props.zoom,
  (z) => {
    if (z && z > 0 && Math.abs(z - localZoom.value) > 0.001) {
      localZoom.value = z;
    }
  },
);

watch(
  () => level.value?.id,
  () => {
    cameraRotation.value = 0;
    localZoom.value = props.zoom && props.zoom > 0 ? props.zoom : 1;
  },
);

function rotateCameraLeft(): void {
  cameraRotation.value = stepCameraRotation(cameraRotation.value, -1);
}

function rotateCameraRight(): void {
  cameraRotation.value = stepCameraRotation(cameraRotation.value, 1);
}

function resetCameraRotation(): void {
  cameraRotation.value = 0;
}

const rotatedRobotDir = computed(() => rotateDirection(props.robot.dir, cameraRotation.value));
const rotatedStartDir = computed(() =>
  level.value ? rotateDirection(level.value.start.dir, cameraRotation.value) : null,
);

function getRotatedGridPos(x: number, y: number) {
  const w = level.value?.topology.gridWidth ?? 1;
  const h = level.value?.topology.gridHeight ?? 1;
  return rotateGridCoords(x, y, w, h, cameraRotation.value);
}

const theme = computed(() => getWorldTheme(level.value?.worldId));
const worldVisuals = computed(() => getWorldTileVisuals(theme.value.id));

const worldName = computed(() => {
  const key = `worlds.${theme.value.id}.name`;
  const translated = t(key);
  return translated === key ? localize(theme.value.name) : translated;
});

// Constants for isometric rendering (D1 Bioluminescent Monolith proportions)
const TILE_WIDTH = 64;
const TILE_HEIGHT = 32;
const HEIGHT_STEP = 20;
const BASE_THICKNESS = 14;

const viewportRef = ref<HTMLElement | null>(null);
const containerWidth = ref(0);
const containerHeight = ref(0);
let resizeObserver: ResizeObserver | null = null;

watch(
  viewportRef,
  (el, _prev, onCleanup) => {
    resizeObserver?.disconnect();
    resizeObserver = null;

    if (!el) {
      return;
    }

    containerWidth.value = el.clientWidth;
    containerHeight.value = el.clientHeight;

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          containerWidth.value = entry.contentRect.width;
          containerHeight.value = entry.contentRect.height;
        }
      });
      resizeObserver.observe(el);
    }

    onCleanup(() => {
      resizeObserver?.disconnect();
      resizeObserver = null;
    });
  },
  { flush: "post" },
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});

function getIsoPos(x: number, y: number, z = 0) {
  const isoX = (x - y) * (TILE_WIDTH / 2);
  const isoY = (x + y) * (TILE_HEIGHT / 2) - z * HEIGHT_STEP;
  return { isoX, isoY };
}

function getGoalAt(x: number, y: number, floor: Floor = 0) {
  return level.value?.goals.find((goal) => goal.x === x && goal.y === y && goal.floor === floor);
}

function isGoalCell(x: number, y: number, floor: Floor = 0): boolean {
  return Boolean(getGoalAt(x, y, floor));
}

function isOptionalGoalCell(x: number, y: number, floor: Floor = 0): boolean {
  return Boolean(getGoalAt(x, y, floor)?.optional);
}

function isEclipseGoalCell(x: number, y: number, floor: Floor = 0): boolean {
  const goal = getGoalAt(x, y, floor);
  return goal !== undefined && goal.targetLit === false;
}

function getDynamicSensorWord(tile: Tile): string | undefined {
  const key = getTileStateKey(tile);
  return props.dynamicSensorWords?.[key];
}

function isGoalLit(x: number, y: number, floor: Floor = 0): boolean {
  if (!level.value) return false;
  const lamp = level.value.goals.find(
    (goal) => goal.x === x && goal.y === y && goal.floor === floor,
  );
  return lamp ? props.litLampIds.includes(lamp.id) : false;
}

function getTileState(tile: Tile): boolean {
  const key = getTileStateKey(tile);
  if (tile.type === "switch") {
    return tile.targetId ? Boolean(props.interactiveState[tile.targetId]) : false;
  }
  if (tile.type === "door" || tile.type === "whisper_gate") {
    return key in props.interactiveState
      ? Boolean(props.interactiveState[key])
      : (tile.state ?? false);
  }
  if (tile.type === "cracked" || tile.type === "shard") {
    return key in props.interactiveState
      ? props.interactiveState[key] !== false
      : (tile.state ?? true);
  }
  if (tile.type === "threshold_gate" && tile.threshold) {
    const val = props.vars[tile.threshold.slot];
    return (
      val >= tile.threshold.minVar &&
      props.shardsCollected >= tile.threshold.minShards &&
      (!tile.threshold.matchShards || val === props.shardsCollected)
    );
  }
  return true;
}

function isStartCell(x: number, y: number, floor: Floor = 0): boolean {
  if (!props.showVoidGrid || !level.value) return false;
  return (
    level.value.start.x === x && level.value.start.y === y && level.value.start.floor === floor
  );
}

function isSelectedCell(x: number, y: number, floor: Floor = 0): boolean {
  if (!props.selectedTilePos) return false;
  return (
    props.selectedTilePos.x === x &&
    props.selectedTilePos.y === y &&
    props.selectedTilePos.floor === floor
  );
}

const sortedTiles = computed(() => {
  if (!level.value) return [];
  const w = level.value.topology.gridWidth;
  const h = level.value.topology.gridHeight;
  const rot = cameraRotation.value;
  return [...level.value.layout].sort((a, b) => {
    const ra = rotateGridCoords(a.x, a.y, w, h, rot);
    const rb = rotateGridCoords(b.x, b.y, w, h, rot);
    const depthDiff = ra.rx + ra.ry - (rb.rx + rb.ry);
    if (depthDiff !== 0) return depthDiff;
    if (a.floor !== b.floor) return a.floor - b.floor;
    return a.height - b.height;
  });
});

const maxTileHeight = computed(() => {
  if (!level.value || level.value.layout.length === 0) return 0;
  return level.value.layout.reduce((max, tile) => Math.max(max, tile.height || 0), 0);
});

const gridSpan = computed(() => {
  const w = level.value?.topology.gridWidth ?? 5;
  const h = level.value?.topology.gridHeight ?? 5;
  return (w + h) / 2;
});

const fitScale = computed(() => {
  const span = gridSpan.value;
  const sceneWidth = span * TILE_WIDTH + 28;
  const sceneHeight = span * TILE_HEIGHT + maxTileHeight.value * HEIGHT_STEP + BASE_THICKNESS + 56;

  if (containerWidth.value <= 0 || containerHeight.value <= 0) {
    return Math.min(1, Math.max(0.16, 340 / sceneWidth));
  }

  const availW = Math.max(120, containerWidth.value - 24);
  const availH = Math.max(120, containerHeight.value - 24);
  return Math.min(1.65, Math.max(0.14, Math.min(availW / sceneWidth, availH / sceneHeight)));
});

const stepAnimMs = computed(() => {
  return Math.min(260, Math.round(props.stepDurationMs * 0.75));
});

const rootStyle = computed(() => ({
  "--step-duration": `${stepAnimMs.value}ms`,
}));

function handleTileSelect(tile: Tile): void {
  // StageEvents contract mandates kebab-case 'tile-click'
  // eslint-disable-next-line vue/custom-event-name-casing
  emit("tile-click", tile);
}

function getTileStyle(tile: Tile) {
  const { rx, ry } = getRotatedGridPos(tile.x, tile.y);
  const { isoX, isoY } = getIsoPos(rx, ry, 0);
  return {
    transform: `translate(${isoX}px, ${isoY}px)`,
    zIndex: Math.round((rx + ry) * 100 + tile.floor * 20 + tile.height * 4),
    opacity: tile.cutaway ? 0.55 : 1,
  };
}

const goalTiles = computed(() =>
  sortedTiles.value.filter((tile) => isGoalCell(tile.x, tile.y, tile.floor)),
);

function getGoalBeaconStyle(tile: Tile) {
  const { rx, ry } = getRotatedGridPos(tile.x, tile.y);
  const { isoX, isoY } = getIsoPos(rx, ry, tile.height || 0);
  return {
    transform: `translate(${isoX}px, ${isoY}px)`,
    zIndex: Math.round((rx + ry) * 100 + tile.floor * 20 + (tile.height || 0) * 4 + 3),
  };
}

const robotStyle = computed(() => {
  if (!level.value) return {};

  const currentTile = level.value.layout.find(
    (t) => t.x === props.robot.x && t.y === props.robot.y && t.floor === props.robot.floor,
  );
  const height = currentTile?.height ?? props.robot.floor * 2;

  const { rx, ry } = getRotatedGridPos(props.robot.x, props.robot.y);
  const { isoX, isoY } = getIsoPos(rx, ry, height);
  const goalBackOffsetY = isGoalCell(props.robot.x, props.robot.y, props.robot.floor) ? -6 : 0;

  return {
    transform: `translate(${isoX + TILE_WIDTH / 2}px, ${isoY + TILE_HEIGHT / 2 + goalBackOffsetY}px)`,
    zIndex: Math.round((rx + ry) * 100 + props.robot.floor * 20 + height * 4 + 2),
    transition: `transform ${stepAnimMs.value}ms var(--ease-in-out)`,
  };
});

function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

// Rubber-band: past the bounds the stage only yields 35% of the overflow and
// snaps back on release, so the gesture resists instead of hitting a hard wall.
function rubberBandZoom(raw: number): number {
  if (raw < MIN_ZOOM) return MIN_ZOOM - (MIN_ZOOM - raw) * 0.35;
  if (raw > MAX_ZOOM) return MAX_ZOOM + (raw - MAX_ZOOM) * 0.35;
  return raw;
}

const activePointers = new Map<number, { x: number; y: number }>();
let pinchStartDistance = 0;
let pinchStartZoom = 1;

function pointerSpread(): number {
  const pts = [...activePointers.values()];
  const a = pts[0];
  const b = pts[1];
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function rebasePinch(): void {
  pinchStartDistance = pointerSpread();
  pinchStartZoom = effectiveZoom.value;
}

function handlePointerDown(event: PointerEvent): void {
  if (event.pointerType === "mouse") return; // mouse zooms via wheel
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (activePointers.size === 2) {
    pinchActive.value = true;
    const el = viewportRef.value;
    if (el) {
      for (const id of activePointers.keys()) {
        try {
          el.setPointerCapture(id);
        } catch {
          // pointer already released; moves still bubble to the viewport
        }
      }
    }
    rebasePinch();
  } else if (pinchActive.value) {
    // a third finger joined: re-baseline so the remaining pair stays 1:1
    rebasePinch();
  }
}

function handlePointerMove(event: PointerEvent): void {
  if (!activePointers.has(event.pointerId)) return;
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (!pinchActive.value || pinchStartDistance <= 0) return;
  const spread = pointerSpread();
  if (spread <= 0) return;
  // Track phase: 1:1 with finger distance, no transition (scene div class).
  localZoom.value = rubberBandZoom(pinchStartZoom * (spread / pinchStartDistance));
}

function handlePointerEnd(event: PointerEvent): void {
  if (!activePointers.has(event.pointerId)) return;
  activePointers.delete(event.pointerId);
  const el = viewportRef.value;
  if (el && typeof el.hasPointerCapture === "function" && el.hasPointerCapture(event.pointerId)) {
    el.releasePointerCapture(event.pointerId);
  }
  if (!pinchActive.value) return;
  if (activePointers.size >= 2) {
    rebasePinch();
    return;
  }
  // Release phase: settle inside the bounds; the re-enabled transition
  // animates any rubber-band snap-back.
  pinchActive.value = false;
  pinchStartDistance = 0;
  const settled = Math.round(clampZoom(localZoom.value) * 100) / 100;
  localZoom.value = settled;
  emit("update:zoom", settled);
}

let wheelEmitTimer: ReturnType<typeof setTimeout> | null = null;

function handleWheel(event: WheelEvent): void {
  const base = effectiveZoom.value;
  const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
  const next = Math.round(clampZoom(base * Math.exp(-delta * 0.0015)) * 100) / 100;
  if (next === base) return;
  localZoom.value = next;
  // Batch the parent sync so a momentum flick doesn't re-render the page per event.
  if (wheelEmitTimer) clearTimeout(wheelEmitTimer);
  wheelEmitTimer = setTimeout(() => {
    wheelEmitTimer = null;
    emit("update:zoom", localZoom.value);
  }, 120);
}

onBeforeUnmount(() => {
  if (wheelEmitTimer) clearTimeout(wheelEmitTimer);
  activePointers.clear();
});

const gridSceneStyle = computed(() => {
  if (!level.value) return {};
  const w = level.value.topology.gridWidth;
  const h = level.value.topology.gridHeight;
  const { rw, rh } = rotateGridCoords(0, 0, w, h, cameraRotation.value);
  const span = gridSpan.value;
  const centerX = ((rw - rh) * TILE_WIDTH) / 4 + TILE_WIDTH / 2;
  const midpointY =
    (span * TILE_HEIGHT + BASE_THICKNESS - maxTileHeight.value * HEIGHT_STEP - 8) / 2;
  const zoomFactor = effectiveZoom.value;
  return {
    transform: `scale(${fitScale.value * zoomFactor}) translate(-${centerX}px, -${midpointY}px)`,
    transformOrigin: "center center",
  };
});

const stoneGridStyle = computed(() => ({
  backgroundImage: `radial-gradient(${theme.value.accentColor}22 1px, transparent 1px)`,
  backgroundSize: "24px 24px",
  maskImage: "radial-gradient(circle at 50% 50%, black 35%, transparent 82%)",
}));
</script>

<template>
  <div
    v-if="level"
    ref="viewportRef"
    :style="rootStyle"
    class="relative w-full h-full bg-[#0E111B]/90 overflow-hidden touch-none"
    :class="
      props.fullBleed
        ? ''
        : 'rounded-lg shadow-[inset_0_0_60px_rgba(7,9,15,0.85)] border-2 border-[#252E4C]'
    "
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="handlePointerEnd"
    @pointercancel="handlePointerEnd"
    @lostpointercapture="handlePointerEnd"
    @wheel.prevent="handleWheel"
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
      <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: theme.accentColor }" />
      <span class="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-100">
        {{ worldName }}
      </span>
    </div>

    <!-- Scene container -->
    <div class="absolute inset-0 flex items-center justify-center overflow-hidden">
      <div
        class="relative"
        :class="pinchActive ? '' : 'transition-transform duration-300 ease-out'"
        :style="gridSceneStyle"
      >
        <!-- Tiles -->
        <div
          v-for="tile in sortedTiles"
          :key="`${tile.x}-${tile.y}-${tile.floor}`"
          class="absolute tile-container pointer-events-none"
          :style="getTileStyle(tile)"
        >
          <IsometricTile
            :tile="tile"
            :theme="theme"
            :is-goal="isGoalCell(tile.x, tile.y, tile.floor)"
            :is-optional-goal="isOptionalGoalCell(tile.x, tile.y, tile.floor)"
            :is-eclipse-goal="isEclipseGoalCell(tile.x, tile.y, tile.floor)"
            :is-lit="isGoalLit(tile.x, tile.y, tile.floor)"
            :is-active="robot.x === tile.x && robot.y === tile.y && robot.floor === tile.floor"
            :is-selected="isSelectedCell(tile.x, tile.y, tile.floor)"
            :is-interactive-on="getTileState(tile)"
            :dynamic-sensor-word="getDynamicSensorWord(tile)"
            :show-void-grid="showVoidGrid"
            :interactive="interactive"
            :start-dir="isStartCell(tile.x, tile.y, tile.floor) ? rotatedStartDir : null"
            :hide-goal-beacon="true"
            @select="handleTileSelect"
          />
        </div>

        <!-- Robot -->
        <div class="absolute pointer-events-none robot-container" :style="robotStyle">
          <div
            v-if="props.spokenBubble"
            role="status"
            aria-live="polite"
            class="absolute -top-12 left-1/2 -translate-x-1/2 z-[9999] px-2.5 py-1 rounded-full bg-slate-900/95 border border-cyan-400/70 text-cyan-200 text-xs font-mono font-bold whitespace-nowrap shadow-lg"
          >
            {{ props.spokenBubble }}
          </div>
          <IsometricRobot
            :dir="rotatedRobotDir"
            :active-action="props.activeAction"
            :robot-mood="props.robotMood"
            :accent-color="theme.accentColor"
          />
        </div>

        <!-- Foreground Crystal Goal Beacons (layered above the robot on the same tile) -->
        <div
          v-for="tile in goalTiles"
          :key="`beacon-${tile.x}-${tile.y}-${tile.floor}`"
          class="absolute goal-beacon-container pointer-events-none"
          :style="getGoalBeaconStyle(tile)"
        >
          <TileGoalBeacon
            :world-id="theme.id"
            :visuals="worldVisuals"
            :is-lit="isGoalLit(tile.x, tile.y, tile.floor)"
          />
        </div>
      </div>
    </div>

    <!-- Camera Rotation Controls (4 isometric angles) -->
    <div
      v-if="containerWidth === 0 || containerWidth >= 220"
      data-testid="camera-rotate-pill"
      class="absolute z-20 flex items-center gap-1 px-1.5 py-1 rounded-md bg-[#0E111B]/90 border border-[#252E4C] shadow-lg"
      :class="
        props.fullBleed ? 'bottom-[96px] right-3 sm:bottom-[88px] sm:right-4' : 'bottom-3 right-3'
      "
    >
      <button
        type="button"
        data-testid="camera-rotate-left-btn"
        :aria-label="t('controls.rotateLeft')"
        :title="t('controls.rotateLeft')"
        class="w-6 h-6 rounded-sm flex items-center justify-center text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E] transition-colors cursor-pointer max-sm:w-11 max-sm:h-11"
        @click="rotateCameraLeft"
      >
        <UIcon name="i-ph-arrow-counter-clockwise-bold" class="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-testid="camera-rotate-reset-btn"
        :aria-label="t('controls.rotateReset')"
        :title="t('controls.rotateReset')"
        class="px-1 text-[10px] font-mono font-bold tabular-nums cursor-pointer transition-colors max-sm:min-h-11 max-sm:min-w-11 max-sm:px-2"
        :class="
          cameraRotation === 0
            ? 'text-stone-400 hover:text-stone-200'
            : 'text-[var(--world-accent)] hover:opacity-80'
        "
        @click="resetCameraRotation"
      >
        {{ cameraRotation * 90 }}°
      </button>
      <button
        type="button"
        data-testid="camera-rotate-right-btn"
        :aria-label="t('controls.rotateRight')"
        :title="t('controls.rotateRight')"
        class="w-6 h-6 rounded-sm flex items-center justify-center text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E] transition-colors cursor-pointer max-sm:w-11 max-sm:h-11"
        @click="rotateCameraRight"
      >
        <UIcon name="i-ph-arrow-clockwise-bold" class="w-3.5 h-3.5" />
      </button>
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
