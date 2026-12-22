<script setup lang="ts">
import type { CameraRotation } from "#shared/engine/isoCamera";
import type { StageEvents, StageProps } from "#shared/ports/stage.port";
import type { Floor, Tile } from "#shared/schemas/level.zod";
import { rotateDirection, rotateGridCoords, stepCameraRotation } from "#shared/engine/isoCamera";
import { getTileStateKey } from "#shared/engine/tiles";
import { onClickOutside, onKeyStroke, useDebounceFn, useResizeObserver } from "@vueuse/core";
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
  highlightGlyph: null,
  oracleState: null,
  cosmeticAccent: null,
  showCrown: false,
  ghostRobot: null,
  ghostLitLampIds: () => [],
  veiledFeatures: () => [],
  revealedTileKeys: () => [],
});

const emit = defineEmits<StageEvents>();

const { t } = useSafeI18n({
  "oracle.verifying": "Vérification Oracle",
  "oracle.echo": "Écho {current}/{total}",
  "oracle.passed": "Oracle validé",
  "oracle.failed": "Écho {failed} échoué",
  "controls.cameraOverview": "Vue d’ensemble",
  "controls.cameraFollow": "Suivre le robot",
  "controls.zoomIn": "Zoom avant",
  "controls.zoomOut": "Zoom arrière",
  "controls.zoomReset": "Réinitialiser le zoom (glisser pour ajuster)",
});
const { localize } = useLocalize();

const level = computed(() => props.level);
const cameraRotation = shallowRef<CameraRotation>(0);

// Zoom: local state is the live source of truth during gestures (pinch/wheel) so
// tracking patches only the scene transform; 'update:zoom' keeps parents (zoom
// pill, buttons) in sync while the prop stays the external source of truth.
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.5;
const localZoom = shallowRef(props.zoom && props.zoom > 0 ? props.zoom : 1);
const pinchActive = shallowRef(false);
const zoomScrubActive = shallowRef(false);
const isZoomGestureActive = computed(() => pinchActive.value || zoomScrubActive.value);
const effectiveZoom = computed(() => (localZoom.value > 0 ? localZoom.value : 1));
const displayZoomPercent = computed(() => Math.round(clampZoom(effectiveZoom.value) * 100));
const canZoomOut = computed(() => effectiveZoom.value > MIN_ZOOM + 0.001);
const canZoomIn = computed(() => effectiveZoom.value < MAX_ZOOM - 0.001);
const isLargeBoard = computed(() => {
  const topo = level.value?.topology;
  if (!topo) return false;
  return topo.gridWidth >= 14 || topo.gridHeight >= 10;
});
const manualCameraMode = shallowRef<"auto" | "overview" | "follow">("auto");
const isFollowCamActive = computed(() => {
  if (!level.value) return false;
  if (manualCameraMode.value === "overview") return false;
  if (manualCameraMode.value === "follow") return true;
  // Auto mode: follow the Sprite Bot when executing on large boards
  return isLargeBoard.value && props.activeAction !== null;
});

function toggleCameraFollow(): void {
  if (isFollowCamActive.value) {
    manualCameraMode.value = "overview";
    localZoom.value = 1;
    emit("update:zoom", 1);
  } else {
    manualCameraMode.value = "follow";
    if (localZoom.value < 1.35) {
      const next = isLargeBoard.value ? 1.65 : 1.35;
      localZoom.value = next;
      emit("update:zoom", next);
    }
  }
}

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
    manualCameraMode.value = "auto";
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
const containerWidth = shallowRef(0);
const containerHeight = shallowRef(0);

useResizeObserver(viewportRef, (entries) => {
  const entry = entries[0];
  if (entry) {
    containerWidth.value = entry.contentRect.width;
    containerHeight.value = entry.contentRect.height;
  }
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

function isTileRevealed(tile: Tile): boolean {
  const keys = props.revealedTileKeys ?? [];
  if (keys.length === 0) return false;
  return keys.includes(getTileStateKey(tile)) || keys.includes(`${tile.x},${tile.y},${tile.floor}`);
}

const isActiveTileValueVeiled = computed(() => {
  const tile = activeValuedTile.value;
  if (!tile) return false;
  return (props.veiledFeatures ?? []).includes("tile_values") && !isTileRevealed(tile);
});

const effectiveLitLampIds = computed(() => {
  const ghostIds = props.ghostLitLampIds ?? [];
  if (ghostIds.length === 0) return props.litLampIds;
  return Array.from(new Set([...props.litLampIds, ...ghostIds]));
});

const rotatedGhostDir = computed(() =>
  props.ghostRobot ? rotateDirection(props.ghostRobot.dir, cameraRotation.value) : "E",
);

const ghostRobotStyle = computed(() => {
  if (!level.value || !props.ghostRobot) return {};
  const currentTile = level.value.layout.find(
    (t) =>
      t.x === props.ghostRobot!.x &&
      t.y === props.ghostRobot!.y &&
      t.floor === props.ghostRobot!.floor,
  );
  const height = currentTile?.height ?? props.ghostRobot.floor * 2;
  const { rx, ry } = getRotatedGridPos(props.ghostRobot.x, props.ghostRobot.y);
  const { isoX, isoY } = getIsoPos(rx, ry, height);
  return {
    transform: `translate(${isoX + TILE_WIDTH / 2}px, ${isoY + TILE_HEIGHT / 2 - 4}px)`,
    zIndex: Math.round((rx + ry) * 100 + props.ghostRobot.floor * 20 + height * 4 + 3),
    transition: "transform 160ms var(--ease-in-out)",
  };
});

function isGoalLit(x: number, y: number, floor: Floor = 0): boolean {
  if (!level.value) return false;
  const lamp = level.value.goals.find(
    (goal) => goal.x === x && goal.y === y && goal.floor === floor,
  );
  return lamp ? effectiveLitLampIds.value.includes(lamp.id) : false;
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

const sceneBounds = computed(() => {
  if (!level.value || level.value.layout.length === 0) {
    const w = level.value?.topology.gridWidth ?? 5;
    const h = level.value?.topology.gridHeight ?? 5;
    const span = (w + h) / 2;
    const sceneWidth = span * TILE_WIDTH + 28;
    const sceneHeight =
      span * TILE_HEIGHT + maxTileHeight.value * HEIGHT_STEP + BASE_THICKNESS + 56;
    return {
      minX: -sceneWidth / 2,
      minY: -sceneHeight / 2,
      width: sceneWidth,
      height: sceneHeight,
      centerX: 0,
      centerY: 0,
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const tile of level.value.layout) {
    const { rx, ry } = getRotatedGridPos(tile.x, tile.y);
    const { isoX, isoY } = getIsoPos(rx, ry, 0);
    const h = tile.height || 0;
    const hasGoal = isGoalCell(tile.x, tile.y, tile.floor);
    minX = Math.min(minX, isoX);
    maxX = Math.max(maxX, isoX + TILE_WIDTH);
    minY = Math.min(minY, isoY - h * HEIGHT_STEP - (hasGoal ? 28 : 0));
    maxY = Math.max(maxY, isoY + TILE_HEIGHT + BASE_THICKNESS);
  }

  // Include robot silhouette headroom at start position
  const start = level.value.start;
  const startTile = level.value.layout.find(
    (t) => t.x === start.x && t.y === start.y && t.floor === start.floor,
  );
  const { rx: srx, ry: sry } = getRotatedGridPos(start.x, start.y);
  const { isoX: sIsoX, isoY: sIsoY } = getIsoPos(srx, sry, startTile?.height ?? start.floor * 2);
  const anchorX = sIsoX + TILE_WIDTH / 2;
  const anchorY = sIsoY + TILE_HEIGHT / 2;
  minX = Math.min(minX, anchorX - 34);
  maxX = Math.max(maxX, anchorX + 34);
  minY = Math.min(minY, anchorY - 48);
  maxY = Math.max(maxY, anchorY + 24);

  const padX = 28;
  const padY = 24;
  const width = Math.max(TILE_WIDTH + padX, maxX - minX + padX);
  const height = Math.max(TILE_HEIGHT + padY, maxY - minY + padY);
  return {
    minX,
    minY,
    width,
    height,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
});

const fitScale = computed(() => {
  const { width: sceneWidth, height: sceneHeight } = sceneBounds.value;

  if (containerWidth.value <= 0 || containerHeight.value <= 0) {
    return Math.min(1, Math.max(0.16, 340 / sceneWidth));
  }

  const availW = Math.max(120, containerWidth.value - 24);
  const availH = Math.max(120, containerHeight.value - 24);
  return Math.min(1.85, Math.max(0.14, Math.min(availW / sceneWidth, availH / sceneHeight)));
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
    // Keep cutaway bridge decks crisp; arch walls handle translucency inside IsometricTile.vue
    opacity: 1,
  };
}

const goalTiles = computed(() =>
  sortedTiles.value.filter((tile) => isGoalCell(tile.x, tile.y, tile.floor)),
);

const activeValuedTile = computed(() => {
  if (!level.value) return null;
  const t = level.value.layout.find(
    (tile) =>
      tile.x === props.robot.x &&
      tile.y === props.robot.y &&
      tile.floor === props.robot.floor &&
      tile.tileValue !== undefined,
  );
  return t ?? null;
});

function getTileValueOverlayStyle(tile: Tile) {
  const { rx, ry } = getRotatedGridPos(tile.x, tile.y);
  const { isoX, isoY } = getIsoPos(rx, ry, tile.height || 0);
  return {
    transform: `translate(${isoX + TILE_WIDTH / 2}px, ${isoY + TILE_HEIGHT - 2}px) translate(-50%, -10%)`,
    zIndex: 9000,
  };
}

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

const ZOOM_STEP = 0.25;
const ZOOM_PRESETS = [0.75, 1, 1.25, 1.5, 2, 2.5] as const;
const ZOOM_SCRUB_SENSITIVITY = 0.01;
const ZOOM_TAP_THRESHOLD_PX = 4;

const zoomMenuOpen = shallowRef(false);
const zoomControlRef = ref<HTMLElement | null>(null);
const isZoomed = computed(() => Math.abs(displayZoomPercent.value - 100) >= 1);

function toggleZoomMenu(): void {
  zoomMenuOpen.value = !zoomMenuOpen.value;
}

function selectZoomPreset(preset: number): void {
  setZoom(preset);
  zoomMenuOpen.value = false;
}

onClickOutside(zoomControlRef, () => {
  zoomMenuOpen.value = false;
});

onKeyStroke("Escape", () => {
  if (zoomMenuOpen.value) {
    zoomMenuOpen.value = false;
  }
});

function setZoom(nextRaw: number): void {
  const settled = Math.round(clampZoom(nextRaw) * 100) / 100;
  if (Math.abs(settled - localZoom.value) < 0.001) return;
  localZoom.value = settled;
  emit("update:zoom", settled);
}

function zoomInStep(): void {
  setZoom(effectiveZoom.value + ZOOM_STEP);
}

function zoomOutStep(): void {
  setZoom(effectiveZoom.value - ZOOM_STEP);
}

function resetZoom(): void {
  setZoom(1);
}

let scrubPointerId: number | null = null;
let scrubStartX = 0;
let scrubStartZoom = 1;
let scrubMoved = false;

function handleZoomScrubStart(event: PointerEvent): void {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  event.stopPropagation();
  scrubPointerId = event.pointerId;
  scrubStartX = event.clientX;
  scrubStartZoom = effectiveZoom.value;
  scrubMoved = false;
  zoomScrubActive.value = true;
  const target = event.currentTarget as HTMLElement | null;
  if (target && typeof target.setPointerCapture === "function") {
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // pointer already released
    }
  }
}

function handleZoomScrubMove(event: PointerEvent): void {
  if (scrubPointerId !== event.pointerId || !zoomScrubActive.value) return;
  event.stopPropagation();
  const dx = event.clientX - scrubStartX;
  if (Math.abs(dx) >= ZOOM_TAP_THRESHOLD_PX) {
    scrubMoved = true;
  }
  if (!scrubMoved) return;
  // Track phase: 1:1 with pointer delta + rubber-banding at min/max bounds, no transition
  localZoom.value = rubberBandZoom(scrubStartZoom + dx * ZOOM_SCRUB_SENSITIVITY);
}

function handleZoomScrubEnd(event: PointerEvent): void {
  if (scrubPointerId !== event.pointerId) return;
  event.stopPropagation();
  const target = event.currentTarget as HTMLElement | null;
  if (
    target &&
    typeof target.hasPointerCapture === "function" &&
    target.hasPointerCapture(event.pointerId)
  ) {
    target.releasePointerCapture(event.pointerId);
  }
  scrubPointerId = null;
  zoomScrubActive.value = false;
  // Tap resets to 100%; drag settles inside bounds so transition animates any rubber-band snap-back
  if (!scrubMoved) {
    resetZoom();
    return;
  }
  const settled = Math.round(clampZoom(localZoom.value) * 100) / 100;
  localZoom.value = settled;
  emit("update:zoom", settled);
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

const syncZoomDebounced = useDebounceFn((value: number) => {
  emit("update:zoom", value);
}, 120);

function handleWheel(event: WheelEvent): void {
  const base = effectiveZoom.value;
  const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
  const next = Math.round(clampZoom(base * Math.exp(-delta * 0.0015)) * 100) / 100;
  if (next === base) return;
  localZoom.value = next;
  // Batch the parent sync so a momentum flick doesn't re-render the page per event.
  void syncZoomDebounced(next);
}

onBeforeUnmount(() => {
  activePointers.clear();
});

const gridSceneStyle = computed(() => {
  if (!level.value) return {};
  const { centerX, centerY } = sceneBounds.value;
  let focusX = centerX;
  let focusY = centerY;
  if (isFollowCamActive.value) {
    const curTile = level.value.layout.find(
      (t) => t.x === props.robot.x && t.y === props.robot.y && t.floor === props.robot.floor,
    );
    const { rx, ry } = getRotatedGridPos(props.robot.x, props.robot.y);
    const { isoX, isoY } = getIsoPos(rx, ry, curTile?.height ?? props.robot.floor * 2);
    focusX = isoX + TILE_WIDTH / 2;
    focusY = isoY + TILE_HEIGHT / 2;
  }
  const zoomFactor =
    isFollowCamActive.value && manualCameraMode.value === "auto"
      ? Math.max(effectiveZoom.value, 1.5)
      : effectiveZoom.value;
  // Use unary minus instead of `-${val}` so negative rotated coords never emit invalid `--` CSS
  return {
    transform: `scale(${fitScale.value * zoomFactor}) translate(${-focusX}px, ${-focusY}px)`,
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
        :class="
          isZoomGestureActive
            ? ''
            : 'transition-transform duration-300 ease-out motion-reduce:transition-none'
        "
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
            :highlight-glyph="props.highlightGlyph"
            :veiled-features="props.veiledFeatures"
            :is-revealed="isTileRevealed(tile)"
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
            :accent-color="props.cosmeticAccent || theme.accentColor"
            :show-crown="Boolean(props.showCrown)"
          />
        </div>

        <!-- Ghost Sprite Bot (Reverse / Black-Box Echo Replay overlay) -->
        <div
          v-if="props.ghostRobot"
          data-testid="ghost-robot"
          class="absolute pointer-events-none opacity-65 saturate-150 drop-shadow-[0_0_14px_rgba(167,139,250,0.85)]"
          :style="ghostRobotStyle"
        >
          <IsometricRobot
            :dir="rotatedGhostDir"
            :active-action="null"
            robot-mood="idle"
            accent-color="#A78BFA"
            :show-crown="false"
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

        <!-- Active Tile Numeric Value Overlay (never occluded by robot or foreground tiles) -->
        <div
          v-if="activeValuedTile"
          data-testid="active-tile-value-badge"
          class="absolute pointer-events-none px-1.5 py-0.5 rounded bg-[#0B0E17]/95 border text-[10px] font-mono font-bold leading-none shadow-lg"
          :class="
            isActiveTileValueVeiled
              ? 'border-violet-400/80 text-violet-200'
              : 'border-emerald-400/80 text-emerald-200'
          "
          :style="getTileValueOverlayStyle(activeValuedTile)"
        >
          {{ isActiveTileValueVeiled ? "?" : activeValuedTile.tileValue }}
        </div>
      </div>
    </div>

    <!-- Oracle 4x Trial Sequence Overlay -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 scale-95 -translate-y-1"
      enter-to-class="opacity-100 scale-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 scale-100 translate-y-0"
      leave-to-class="opacity-0 scale-95 -translate-y-1"
    >
      <div
        v-if="props.oracleState?.running && props.oracleState.total > 0"
        data-testid="oracle-overlay"
        role="status"
        aria-live="polite"
        class="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-[#0E111B]/95 border-2 shadow-2xl backdrop-blur-md"
        :class="
          props.oracleState.passed === false
            ? 'border-rose-400/70 text-rose-200'
            : props.oracleState.passed === true
              ? 'border-mint-300/80 text-mint-200'
              : 'border-amber-300/65 text-amber-100'
        "
      >
        <UIcon
          :name="
            props.oracleState.passed === false
              ? 'i-ph-x-circle-bold'
              : props.oracleState.passed === true
                ? 'i-ph-seal-check-bold'
                : 'i-ph-sparkle-bold'
          "
          class="w-4 h-4 shrink-0"
          :class="props.oracleState.passed === undefined ? 'animate-pulse text-amber-300' : ''"
        />
        <div class="flex flex-col leading-tight">
          <span class="text-[10px] font-mono font-bold uppercase tracking-widest opacity-80">
            {{
              props.oracleState.passed === false
                ? t("oracle.failed", {
                    failed: props.oracleState.failedCaseIndex ?? props.oracleState.caseIndex,
                  })
                : props.oracleState.passed === true
                  ? t("oracle.passed")
                  : t("oracle.verifying")
            }}
          </span>
          <div class="flex items-center gap-1.5 mt-0.5">
            <span
              v-for="n in props.oracleState.total"
              :key="n"
              class="inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-mono font-bold border transition-colors"
              :class="
                props.oracleState.failedCaseIndex === n
                  ? 'bg-rose-400/20 border-rose-400 text-rose-200'
                  : n <= props.oracleState.caseIndex
                    ? 'bg-mint-300/20 border-mint-300 text-mint-200'
                    : 'bg-[#181D2E] border-[#3E4C6E] text-stone-500'
              "
            >
              {{
                props.oracleState.failedCaseIndex === n
                  ? "✕"
                  : n <= props.oracleState.caseIndex
                    ? "✓"
                    : n
              }}
            </span>
            <span
              v-if="props.oracleState.earnedBigO && props.oracleState.passed"
              class="ml-1 px-1.5 py-0.5 rounded bg-mint-300/20 border border-mint-300/70 text-[10px] font-mono font-bold text-mint-200"
            >
              {{ props.oracleState.earnedBigO }}
            </span>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Camera Rotation & Zoom Controls (compact ↺ 🔍 ↻ pill) -->
    <div
      v-if="containerWidth === 0 || containerWidth >= 220"
      data-testid="camera-rotate-pill"
      class="absolute z-20 flex items-center gap-0.5 px-1 py-1 rounded-md bg-[#0E111B]/90 border border-[#252E4C] shadow-lg backdrop-blur-sm"
      :class="
        props.fullBleed ? 'bottom-[96px] right-3 sm:bottom-[88px] sm:right-4' : 'bottom-3 right-3'
      "
      @pointerdown.stop
    >
      <button
        type="button"
        data-testid="camera-rotate-left-btn"
        :aria-label="`${t('controls.rotateLeft')} (${cameraRotation * 90}°)`"
        :title="`${t('controls.rotateLeft')} (${cameraRotation * 90}°)`"
        class="w-7 h-7 rounded-sm flex items-center justify-center text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E] active:scale-95 transition-[color,background-color,transform] cursor-pointer max-sm:w-10 max-sm:h-10"
        @click="rotateCameraLeft"
      >
        <UIcon name="i-ph-arrow-counter-clockwise-bold" class="w-3.5 h-3.5" />
      </button>

      <!-- Center Compact Zoom Loupe Trigger + Origin-Aware Presets Popover -->
      <div ref="zoomControlRef" class="relative" data-testid="camera-zoom-controls">
        <button
          type="button"
          data-testid="camera-zoom-toggle-btn"
          :aria-expanded="zoomMenuOpen"
          aria-haspopup="true"
          :aria-label="`${t('controls.zoomReset')} (${displayZoomPercent}%)`"
          :title="`${displayZoomPercent}% · ${cameraRotation * 90}°`"
          class="relative w-7 h-7 rounded-sm flex items-center justify-center active:scale-95 transition-[color,background-color,transform] cursor-pointer max-sm:w-10 max-sm:h-10"
          :class="
            zoomMenuOpen || isZoomed || cameraRotation !== 0
              ? 'text-[var(--world-accent)] bg-[var(--world-accent)]/15'
              : 'text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E]'
          "
          @click="toggleZoomMenu"
        >
          <UIcon name="i-ph-magnifying-glass-bold" class="w-3.5 h-3.5" />
          <span
            v-if="isZoomed || cameraRotation !== 0"
            class="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-[var(--world-accent)]"
            aria-hidden="true"
          />
        </button>

        <Transition
          enter-active-class="transition duration-150 ease-out motion-reduce:transition-none"
          enter-from-class="opacity-0 scale-95 translate-y-1"
          enter-to-class="opacity-100 scale-100 translate-y-0"
          leave-active-class="transition duration-100 ease-in motion-reduce:transition-none"
          leave-from-class="opacity-100 scale-100 translate-y-0"
          leave-to-class="opacity-0 scale-95 translate-y-1"
        >
          <div
            v-if="zoomMenuOpen"
            data-testid="camera-zoom-popover"
            role="menu"
            class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 origin-bottom w-[148px] p-1.5 rounded-lg bg-[#0E111B]/95 border border-[#252E4C] shadow-2xl backdrop-blur-md space-y-1.5"
          >
            <!-- Preset Zoom Values -->
            <div class="grid grid-cols-3 gap-1">
              <button
                v-for="preset in ZOOM_PRESETS"
                :key="preset"
                type="button"
                role="menuitem"
                :data-testid="`camera-zoom-preset-${Math.round(preset * 100)}`"
                class="h-6 rounded text-[10px] font-mono font-bold tabular-nums active:scale-95 transition-[color,background-color,transform] cursor-pointer max-sm:min-h-9"
                :class="
                  Math.abs(effectiveZoom - preset) < 0.02
                    ? 'bg-[var(--world-accent)]/20 text-[var(--world-accent)] ring-1 ring-[var(--world-accent)]/50'
                    : 'text-stone-300 hover:bg-[#181D2E] hover:text-stone-100'
                "
                @click="selectZoomPreset(preset)"
              >
                {{ Math.round(preset * 100) }}%
              </button>
            </div>

            <!-- Inline Step & 1:1 Drag-Scrub Handle -->
            <div class="flex items-center justify-between gap-1 pt-1 border-t border-[#252E4C]">
              <button
                type="button"
                data-testid="camera-zoom-out-btn"
                :disabled="!canZoomOut"
                :aria-label="t('controls.zoomOut')"
                :title="t('controls.zoomOut')"
                class="w-6 h-6 rounded-sm flex items-center justify-center text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E] active:scale-95 disabled:opacity-35 disabled:pointer-events-none transition-[color,background-color,transform,opacity] cursor-pointer max-sm:w-9 max-sm:h-9"
                @click="zoomOutStep"
              >
                <UIcon name="i-ph-minus-bold" class="w-3 h-3" />
              </button>
              <button
                type="button"
                data-testid="camera-zoom-reset-btn"
                :aria-label="t('controls.zoomReset')"
                :title="t('controls.zoomReset')"
                class="flex-1 h-6 rounded-sm flex flex-col items-center justify-center text-[10px] font-mono font-bold tabular-nums touch-none select-none cursor-ew-resize transition-[color,background-color,box-shadow] max-sm:h-9"
                :class="
                  zoomScrubActive
                    ? 'text-[var(--world-accent)] bg-[var(--world-accent)]/15 ring-1 ring-[var(--world-accent)]/60'
                    : displayZoomPercent === 100
                      ? 'text-stone-400 hover:text-stone-200 hover:bg-[#181D2E]'
                      : 'text-[var(--world-accent)] hover:bg-[#181D2E]'
                "
                @pointerdown="handleZoomScrubStart"
                @pointermove="handleZoomScrubMove"
                @pointerup="handleZoomScrubEnd"
                @pointercancel="handleZoomScrubEnd"
                @lostpointercapture="handleZoomScrubEnd"
              >
                <span class="leading-none">{{ displayZoomPercent }}%</span>
                <span
                  class="mt-0.5 w-4 h-[2px] rounded-full transition-colors"
                  :class="zoomScrubActive ? 'bg-[var(--world-accent)]' : 'bg-stone-600'"
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                data-testid="camera-zoom-in-btn"
                :disabled="!canZoomIn"
                :aria-label="t('controls.zoomIn')"
                :title="t('controls.zoomIn')"
                class="w-6 h-6 rounded-sm flex items-center justify-center text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E] active:scale-95 disabled:opacity-35 disabled:pointer-events-none transition-[color,background-color,transform,opacity] cursor-pointer max-sm:w-9 max-sm:h-9"
                @click="zoomInStep"
              >
                <UIcon name="i-ph-plus-bold" class="w-3 h-3" />
              </button>
            </div>

            <!-- Compact Angle Reset (shown only when rotated) -->
            <button
              v-if="cameraRotation !== 0"
              type="button"
              data-testid="camera-rotate-reset-btn"
              :aria-label="t('controls.rotateReset')"
              class="w-full h-6 rounded text-[10px] font-mono font-bold tabular-nums text-[var(--world-accent)] bg-[var(--world-accent)]/10 hover:bg-[var(--world-accent)]/20 active:scale-95 transition-[color,background-color,transform] cursor-pointer border-t border-[#252E4C]"
              @click="resetCameraRotation"
            >
              {{ cameraRotation * 90 }}° → 0°
            </button>
          </div>
        </Transition>
      </div>

      <button
        type="button"
        data-testid="camera-rotate-right-btn"
        :aria-label="`${t('controls.rotateRight')} (${cameraRotation * 90}°)`"
        :title="`${t('controls.rotateRight')} (${cameraRotation * 90}°)`"
        class="w-7 h-7 rounded-sm flex items-center justify-center text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E] active:scale-95 transition-[color,background-color,transform] cursor-pointer max-sm:w-10 max-sm:h-10"
        @click="rotateCameraRight"
      >
        <UIcon name="i-ph-arrow-clockwise-bold" class="w-3.5 h-3.5" />
      </button>

      <template v-if="isLargeBoard || isFollowCamActive">
        <span class="w-px h-4 bg-[#252E4C] mx-0.5" aria-hidden="true" />
        <button
          type="button"
          data-testid="camera-follow-toggle-btn"
          :aria-pressed="isFollowCamActive"
          :aria-label="
            isFollowCamActive ? t('controls.cameraOverview') : t('controls.cameraFollow')
          "
          :title="isFollowCamActive ? t('controls.cameraOverview') : t('controls.cameraFollow')"
          class="w-7 h-7 rounded-sm flex items-center justify-center active:scale-95 transition-[color,background-color,transform] cursor-pointer max-sm:w-10 max-sm:h-10"
          :class="
            isFollowCamActive
              ? 'text-[var(--world-accent)] bg-[var(--world-accent)]/15'
              : 'text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E]'
          "
          @click="toggleCameraFollow"
        >
          <UIcon
            :name="isFollowCamActive ? 'i-ph-corners-out-bold' : 'i-ph-crosshair-simple-bold'"
            class="w-3.5 h-3.5"
          />
        </button>
      </template>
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
