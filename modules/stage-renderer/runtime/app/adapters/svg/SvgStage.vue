<script setup lang="ts">
import type { StageEvents, StageProps } from "#shared/ports/stage.port";
import GameViewport from "~/components/game/GameViewport.vue";

const props = withDefaults(defineProps<StageProps>(), {
  level: undefined,
  interactiveState: () => ({}),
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
  scarfColor: null,
  eyeColor: null,
  showCrown: false,
  ghostRobot: null,
  ghostLitLampIds: () => [],
  veiledFeatures: () => [],
  revealedTileKeys: () => [],
});

const emit = defineEmits<StageEvents>();

function handleTileClick(tile: StageEvents["tile-click"][0]): void {
  // StageEvents contract mandates kebab-case 'tile-click'
  // eslint-disable-next-line vue/custom-event-name-casing
  emit("tile-click", tile);
}

function handleZoomUpdate(zoom: number): void {
  emit("update:zoom", zoom);
}
</script>

<template>
  <GameViewport v-bind="props" @tile-click="handleTileClick" @update:zoom="handleZoomUpdate" />
</template>
