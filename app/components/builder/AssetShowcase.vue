<script setup lang="ts">
import type { RobotMood } from "#shared/ports/stage.port";
import type { Command, Direction, Tile, TileType } from "#shared/schemas/level.zod";
import type { RuneGlyph, WorldId } from "#shared/schemas/world.zod";
import { computed, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import IsometricRobot from "~/components/game/assets/IsometricRobot.vue";
import IsometricTile from "~/components/game/assets/IsometricTile.vue";
import RuneMedallion from "~/components/game/RuneMedallion.vue";
import { useLocalize } from "~/composables/useLocalize";
import { getWorldTheme, WORLD_LIST } from "~/data/worlds";

type AssetCategory = "tile" | "robot" | "medallion" | "matrix";

const { locale } = useI18n();
const { localize } = useLocalize();
const isEn = computed(() => locale.value.startsWith("en"));

// Global inspection controls
const activeCategory = shallowRef<AssetCategory>("tile");
const selectedWorldId = shallowRef<WorldId>("abyssal-sanctum");
const zoomLevel = shallowRef<number>(2);
const showCheckerboardPair = shallowRef<boolean>(true);

const currentTheme = computed(() => getWorldTheme(selectedWorldId.value));

// --- Tile Inspector State ---
const tileType = shallowRef<TileType>("ground");
const tileHeight = shallowRef<number>(1);
const tileTone = shallowRef<"light" | "dark">("light");
const tileIsGoal = shallowRef<boolean>(false);
const tileIsLit = shallowRef<boolean>(false);
const tileIsEclipse = shallowRef<boolean>(false);
const tileIsOptional = shallowRef<boolean>(false);
const tileProbeMode = shallowRef<boolean>(false);
const tileCutaway = shallowRef<boolean>(false);
const tileIsActive = shallowRef<boolean>(false);
const tileIsSelected = shallowRef<boolean>(false);
const tileInteractiveOn = shallowRef<boolean>(true);
const tileShowVoidGrid = shallowRef<boolean>(true);
const tileSensorRune = shallowRef<RuneGlyph | undefined>(undefined);
const tileLinkRune = shallowRef<RuneGlyph | undefined>(undefined);
const tileStartDir = shallowRef<Direction | null>(null);

function makeTile(partial: Partial<Tile> & Pick<Tile, "x" | "y" | "type" | "height">): Tile {
  return {
    floor: partial.height >= 2 ? 1 : 0,
    strictGate: false,
    probeMode: false,
    ...partial,
  };
}

const inspectedTile = computed<Tile>(() =>
  makeTile({
    x: tileTone.value === "light" ? 0 : 1,
    y: 0,
    floor: tileHeight.value >= 2 ? 1 : 0,
    type: tileType.value,
    height: tileHeight.value,
    probeMode: tileProbeMode.value,
    cutaway: tileCutaway.value || undefined,
    threshold:
      tileType.value === "threshold_gate"
        ? { slot: "A", minVar: 3, minShards: 3, matchShards: true }
        : undefined,
    sensorRune: tileSensorRune.value,
    linkRune: tileLinkRune.value,
  }),
);

const pairTile = computed<Tile>(() => ({
  ...inspectedTile.value,
  x: tileTone.value === "light" ? 1 : 0,
}));

// --- Robot Inspector State ---
const robotDir = shallowRef<Direction>("E");
const robotAction = shallowRef<Command | null>(null);
const robotMood = shallowRef<RobotMood>("idle");

// --- Medallion Inspector State ---
type MedallionFamily = "sequence" | "loop" | "condition" | "variable" | "voice" | "procedure";
const medallionFamily = shallowRef<MedallionFamily>("sequence");
const medallionIterations = shallowRef<number>(3);
const medallionSize = shallowRef<"sm" | "md">("md");
const medallionShowCount = shallowRef<boolean>(true);

const tileTypeOptions: { id: TileType; labelFr: string; labelEn: string }[] = [
  { id: "ground", labelFr: "Sol", labelEn: "Ground" },
  { id: "switch", labelFr: "Interrupteur", labelEn: "Switch" },
  { id: "door", labelFr: "Porte", labelEn: "Gate" },
  { id: "threshold_gate", labelFr: "Porte Seuil", labelEn: "Threshold" },
  { id: "whisper_gate", labelFr: "Porte Murmure", labelEn: "Whisper" },
  { id: "teleport", labelFr: "Portail", labelEn: "Portal" },
  { id: "cracked", labelFr: "Fragile", labelEn: "Cracked" },
  { id: "shard", labelFr: "Éclat", labelEn: "Shard" },
  { id: "echo_monolith", labelFr: "Monolithe", labelEn: "Monolith" },
  { id: "exit", labelFr: "Sortie", labelEn: "Exit" },
  { id: "void", labelFr: "Vide", labelEn: "Void" },
];

const runeOptions: { id: RuneGlyph; symbol: string; label: string }[] = [
  { id: "circle", symbol: "○", label: "Circle" },
  { id: "triangle", symbol: "△", label: "Triangle" },
  { id: "diamond", symbol: "◇", label: "Diamond" },
  { id: "hexagon", symbol: "⬡", label: "Hexagon" },
];

const directionOptions: Direction[] = ["N", "E", "S", "W"];
const actionOptions: { id: Command | null; label: string }[] = [
  { id: null, label: "None" },
  { id: "MOVE", label: "MOVE" },
  { id: "TURN_L", label: "TURN_L" },
  { id: "TURN_R", label: "TURN_R" },
  { id: "JUMP", label: "JUMP" },
  { id: "LIGHT", label: "LIGHT" },
];
const moodOptions: RobotMood[] = ["idle", "win", "bonk", "dizzy", "confused"];

const medallionFamilies: { id: MedallionFamily; label: string }[] = [
  { id: "sequence", label: "Sequence" },
  { id: "loop", label: "Loop" },
  { id: "condition", label: "Condition" },
  { id: "variable", label: "Variable" },
  { id: "voice", label: "Echo / Voice" },
  { id: "procedure", label: "Procedure" },
];

function triggerRobotAction(action: Command | null) {
  robotAction.value = null;
  requestAnimationFrame(() => {
    robotAction.value = action;
  });
}

interface MatrixTileEntry {
  labelFr: string;
  labelEn: string;
  tile: Tile;
  isGoal?: boolean;
  isEclipseGoal?: boolean;
  isOptionalGoal?: boolean;
  isLit?: boolean;
  isInteractiveOn?: boolean;
}

const matrixTiles: MatrixTileEntry[] = [
  {
    labelFr: "Sol Clair",
    labelEn: "Light Ground",
    tile: makeTile({ x: 0, y: 0, type: "ground", height: 0 }),
  },
  {
    labelFr: "Sol Sombre",
    labelEn: "Dark Ground",
    tile: makeTile({ x: 1, y: 0, type: "ground", height: 0 }),
  },
  {
    labelFr: "Bloc Sculpté H1",
    labelEn: "Carved Block H1",
    tile: makeTile({ x: 0, y: 0, type: "ground", height: 1 }),
  },
  {
    labelFr: "Monolithe H2",
    labelEn: "Stepped H2",
    tile: makeTile({ x: 1, y: 0, type: "ground", height: 2 }),
  },
  {
    labelFr: "Balise Éteinte",
    labelEn: "Goal (Unlit)",
    tile: makeTile({ x: 0, y: 0, type: "ground", height: 0 }),
    isGoal: true,
    isLit: false,
  },
  {
    labelFr: "Balise Allumée",
    labelEn: "Goal (Lit)",
    tile: makeTile({ x: 0, y: 0, type: "ground", height: 0 }),
    isGoal: true,
    isLit: true,
  },
  {
    labelFr: "Lampe Éclipse",
    labelEn: "Eclipse Lamp",
    tile: makeTile({ x: 1, y: 0, type: "ground", height: 0 }),
    isGoal: true,
    isEclipseGoal: true,
    isLit: true,
  },
  {
    labelFr: "Balise Bonus ★",
    labelEn: "Bonus Goal ★",
    tile: makeTile({ x: 0, y: 0, type: "ground", height: 0 }),
    isGoal: true,
    isOptionalGoal: true,
    isLit: true,
  },
  {
    labelFr: "Interrupteur Off",
    labelEn: "Switch Off",
    tile: makeTile({ x: 0, y: 0, type: "switch", height: 0, linkRune: "diamond" }),
    isInteractiveOn: false,
  },
  {
    labelFr: "Interrupteur On",
    labelEn: "Switch On",
    tile: makeTile({ x: 0, y: 0, type: "switch", height: 0, linkRune: "diamond" }),
    isInteractiveOn: true,
  },
  {
    labelFr: "Porte Fermée",
    labelEn: "Gate Closed",
    tile: makeTile({ x: 1, y: 0, type: "door", height: 0, linkRune: "diamond" }),
    isInteractiveOn: false,
  },
  {
    labelFr: "Porte Ouverte",
    labelEn: "Gate Open",
    tile: makeTile({ x: 1, y: 0, type: "door", height: 0, linkRune: "diamond" }),
    isInteractiveOn: true,
  },
  {
    labelFr: "Porte Seuil",
    labelEn: "Threshold Gate",
    tile: makeTile({
      x: 0,
      y: 0,
      type: "threshold_gate",
      height: 0,
      threshold: { slot: "A", minVar: 3, minShards: 3, matchShards: true },
    }),
    isInteractiveOn: false,
  },
  {
    labelFr: "Porte Murmure",
    labelEn: "Whisper Gate",
    tile: makeTile({ x: 1, y: 0, type: "whisper_gate", height: 0 }),
    isInteractiveOn: false,
  },
  {
    labelFr: "Portail Astral",
    labelEn: "Astral Portal",
    tile: makeTile({ x: 0, y: 0, type: "teleport", height: 0, linkRune: "triangle" }),
  },
  {
    labelFr: "Dalle Fragile",
    labelEn: "Cracked Slab",
    tile: makeTile({ x: 1, y: 0, type: "cracked", height: 0 }),
    isInteractiveOn: true,
  },
  {
    labelFr: "Éclat de Jade",
    labelEn: "Jade Shard",
    tile: makeTile({ x: 0, y: 0, type: "shard", height: 0 }),
    isInteractiveOn: true,
  },
  {
    labelFr: "Monolithe Écho",
    labelEn: "Echo Monolith",
    tile: makeTile({ x: 1, y: 0, type: "echo_monolith", height: 0 }),
  },
  {
    labelFr: "Monolithe Sonde",
    labelEn: "Probe Monolith",
    tile: makeTile({ x: 0, y: 0, type: "echo_monolith", height: 0, probeMode: true }),
  },
  {
    labelFr: "Arche Étage 2",
    labelEn: "Cutaway Arch F1",
    tile: makeTile({ x: 1, y: 0, type: "ground", height: 2, floor: 1, cutaway: true }),
  },
  {
    labelFr: "Sortie",
    labelEn: "Exit Portal",
    tile: makeTile({ x: 0, y: 0, type: "exit", height: 0 }),
  },
  {
    labelFr: "Rune Capteur ○",
    labelEn: "Sensor ○",
    tile: makeTile({ x: 0, y: 0, type: "ground", height: 0, sensorRune: "circle" }),
  },
  {
    labelFr: "Rune Capteur △",
    labelEn: "Sensor △",
    tile: makeTile({ x: 1, y: 0, type: "ground", height: 0, sensorRune: "triangle" }),
  },
  {
    labelFr: "Rune Capteur ◇",
    labelEn: "Sensor ◇",
    tile: makeTile({ x: 0, y: 0, type: "ground", height: 0, sensorRune: "diamond" }),
  },
  {
    labelFr: "Rune Capteur ⬡",
    labelEn: "Sensor ⬡",
    tile: makeTile({ x: 1, y: 0, type: "ground", height: 0, sensorRune: "hexagon" }),
  },
];

function inspectMatrixItem(item: MatrixTileEntry) {
  tileType.value = item.tile.type;
  tileHeight.value = item.tile.height || 0;
  tileTone.value = (item.tile.x + item.tile.y) % 2 === 0 ? "light" : "dark";
  tileIsGoal.value = Boolean(item.isGoal);
  tileIsEclipse.value = Boolean(item.isEclipseGoal);
  tileIsOptional.value = Boolean(item.isOptionalGoal);
  tileProbeMode.value = Boolean(item.tile.probeMode);
  tileCutaway.value = Boolean(item.tile.cutaway);
  tileIsLit.value = Boolean(item.isLit);
  tileInteractiveOn.value = item.isInteractiveOn ?? true;
  tileSensorRune.value = item.tile.sensorRune;
  tileLinkRune.value = item.tile.linkRune;
  tileIsActive.value = false;
  tileIsSelected.value = false;
  tileStartDir.value = null;
  activeCategory.value = "tile";
}
</script>

<template>
  <main class="relative z-10 flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
    <!-- Left: Isolated Stage Canvas -->
    <section class="flex-[1.3] flex flex-col p-4 lg:p-6 min-h-0 gap-3">
      <!-- Category Tabs + Zoom Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1 p-1 rounded-lg bg-[#181D2E] border-2 border-[#252E4C]">
          <button
            v-for="cat in [
              { id: 'tile', labelFr: 'Tuile 3D', labelEn: '3D Tile', icon: 'i-ph-cube-bold' },
              { id: 'robot', labelFr: 'Robot', labelEn: 'Robot', icon: 'i-ph-robot-bold' },
              {
                id: 'medallion',
                labelFr: 'Médaillons',
                labelEn: 'Medallions',
                icon: 'i-ph-diamond-bold',
              },
              {
                id: 'matrix',
                labelFr: 'Catalogue',
                labelEn: 'All Assets',
                icon: 'i-ph-squares-four-bold',
              },
            ] as const"
            :key="cat.id"
            type="button"
            class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-display font-bold uppercase tracking-wider transition-all cursor-pointer"
            :class="
              activeCategory === cat.id
                ? 'bg-[#252E4C] text-mint-300 border border-mint-300/60'
                : 'text-stone-400 hover:text-stone-200 border border-transparent'
            "
            @click="activeCategory = cat.id"
          >
            <UIcon :name="cat.icon" class="w-3.5 h-3.5" />
            <span>{{ isEn ? cat.labelEn : cat.labelFr }}</span>
          </button>
        </div>

        <div
          v-if="activeCategory !== 'matrix'"
          class="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#181D2E] border-2 border-[#252E4C]"
        >
          <span class="text-[10px] font-mono uppercase text-stone-400 mr-1">Zoom</span>
          <button
            v-for="z in [1, 1.5, 2, 3]"
            :key="z"
            type="button"
            class="px-2 py-0.5 rounded-md text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer"
            :class="
              zoomLevel === z ? 'bg-mint-300 text-[#0E111B]' : 'text-stone-300 hover:bg-[#252E4C]'
            "
            @click="zoomLevel = z"
          >
            {{ z }}×
          </button>
        </div>
      </div>

      <!-- Canvas Frame -->
      <div
        class="flex-1 min-h-0 rounded-lg border-2 border-[#252E4C] bg-[#0E111B]/95 relative custom-scrollbar flex items-center justify-center p-6"
        :class="activeCategory === 'matrix' ? 'overflow-auto' : 'overflow-hidden'"
      >
        <!-- Subtle dot-matrix background -->
        <div
          class="absolute inset-0 pointer-events-none"
          :style="{
            backgroundImage: `radial-gradient(${currentTheme.accentColor}24 1px, transparent 1px)`,
            backgroundSize: '20px 20px',
          }"
        />

        <!-- Single Tile Sandbox -->
        <div
          v-if="activeCategory === 'tile'"
          class="relative z-10 flex items-center justify-center transition-transform duration-200"
          :style="{ transform: `scale(${zoomLevel})` }"
        >
          <div class="relative flex items-center gap-6">
            <div class="relative w-16 h-16 flex items-center justify-center">
              <IsometricTile
                :tile="inspectedTile"
                :theme="currentTheme"
                :is-goal="tileIsGoal"
                :is-eclipse-goal="tileIsEclipse"
                :is-optional-goal="tileIsOptional"
                :is-lit="tileIsLit"
                :is-active="tileIsActive"
                :is-selected="tileIsSelected"
                :is-interactive-on="tileInteractiveOn"
                :show-void-grid="tileShowVoidGrid"
                :start-dir="tileStartDir"
              />
            </div>
            <!-- Optional side-by-side light/dark pair -->
            <div
              v-if="showCheckerboardPair"
              class="relative w-16 h-16 flex items-center justify-center"
            >
              <IsometricTile
                :tile="pairTile"
                :theme="currentTheme"
                :is-goal="tileIsGoal"
                :is-eclipse-goal="tileIsEclipse"
                :is-optional-goal="tileIsOptional"
                :is-lit="tileIsLit"
                :is-active="false"
                :is-selected="false"
                :is-interactive-on="tileInteractiveOn"
                :show-void-grid="tileShowVoidGrid"
              />
            </div>
          </div>
        </div>

        <!-- Robot Sandbox -->
        <div
          v-else-if="activeCategory === 'robot'"
          class="relative z-10 flex flex-col items-center justify-center transition-transform duration-200"
          :style="{ transform: `scale(${zoomLevel})` }"
        >
          <div class="relative w-16 h-16 flex items-center justify-center">
            <IsometricTile
              :tile="makeTile({ x: 0, y: 0, type: 'ground', height: 0 })"
              :theme="currentTheme"
              :is-active="true"
            />
            <div class="absolute left-1/2 top-1/2">
              <IsometricRobot
                :dir="robotDir"
                :active-action="robotAction"
                :robot-mood="robotMood"
                :accent-color="currentTheme.accentColor"
              />
            </div>
          </div>
        </div>

        <!-- Medallion Sandbox -->
        <div
          v-else-if="activeCategory === 'medallion'"
          class="relative z-10 flex items-center justify-center gap-6 transition-transform duration-200"
          :style="{ transform: `scale(${zoomLevel})` }"
        >
          <div
            class="p-4 rounded-lg bg-[#181D2E] border-2 border-[#252E4C] flex flex-col items-center gap-2"
          >
            <RuneMedallion
              :family="medallionFamily"
              :iterations="medallionIterations"
              :size="medallionSize"
              :show-count="medallionShowCount"
            />
            <span class="text-[10px] font-mono uppercase text-stone-400">
              {{ medallionFamily }} ({{ medallionSize }})
            </span>
          </div>
        </div>

        <!-- Full Asset Matrix -->
        <div
          v-else
          class="relative z-10 w-full grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 self-start"
        >
          <button
            v-for="item in matrixTiles"
            :key="item.labelEn"
            type="button"
            class="group flex flex-col items-center justify-between p-3 rounded-lg bg-[#181D2E]/90 border-2 border-[#252E4C] hover:border-mint-300/80 hover:bg-[#1E253A]/95 transition-all min-h-[156px] cursor-pointer text-left"
            @click="inspectMatrixItem(item)"
          >
            <div class="flex-1 flex items-center justify-center pt-5 pb-4">
              <div
                class="relative w-16 h-10 flex items-center justify-center scale-110 transition-transform group-hover:scale-120"
              >
                <IsometricTile
                  :tile="item.tile"
                  :theme="currentTheme"
                  :is-goal="item.isGoal"
                  :is-eclipse-goal="item.isEclipseGoal"
                  :is-optional-goal="item.isOptionalGoal"
                  :is-lit="item.isLit"
                  :is-interactive-on="item.isInteractiveOn ?? true"
                />
              </div>
            </div>
            <span
              class="text-[10px] font-mono font-bold text-stone-300 group-hover:text-mint-300 text-center mt-2 transition-colors"
            >
              {{ isEn ? item.labelEn : item.labelFr }}
            </span>
          </button>
        </div>
      </div>
    </section>

    <!-- Right: Asset State & Props Controls -->
    <aside
      class="flex-1 border-t lg:border-t-0 lg:border-l border-[#252E4C] bg-[#141928]/90 backdrop-blur-md overflow-y-auto p-4 space-y-4 custom-scrollbar"
    >
      <!-- World Theme Selector -->
      <div class="p-3 rounded-lg bg-[#181D2E] border-2 border-[#252E4C] space-y-2.5">
        <div class="flex items-center justify-between">
          <span
            class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-stone-400"
          >
            {{ isEn ? "World Palette" : "Palette du Monde" }}
          </span>
          <span class="text-[10px] font-mono" :style="{ color: currentTheme.accentColor }">
            {{ currentTheme.accentColor }}
          </span>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="world in WORLD_LIST"
            :key="world.id"
            type="button"
            class="flex items-center gap-2 p-2 rounded-md border-2 text-left transition-all cursor-pointer"
            :class="
              selectedWorldId === world.id
                ? 'bg-[#252E4C] border-mint-300 text-stone-100'
                : 'bg-[#0E111B]/80 border-[#252E4C] text-stone-300 hover:border-[#3E4C6E]'
            "
            @click="selectedWorldId = world.id"
          >
            <span
              class="w-3 h-3 rounded-full shrink-0"
              :style="{ backgroundColor: world.accentColor }"
            />
            <span class="text-xs font-semibold truncate">{{ localize(world.name) }}</span>
          </button>
        </div>
      </div>

      <!-- Tile Controls -->
      <div
        v-if="activeCategory === 'tile'"
        class="p-3 rounded-lg bg-[#181D2E] border-2 border-[#252E4C] space-y-3"
      >
        <span
          class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-stone-400 block"
        >
          {{ isEn ? "Tile Properties" : "Propriétés de la Tuile" }}
        </span>

        <!-- Tile Type -->
        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="opt in tileTypeOptions"
            :key="opt.id"
            type="button"
            class="px-2 py-1.5 rounded-md border text-[11px] font-mono font-bold transition-all cursor-pointer"
            :class="
              tileType === opt.id
                ? 'bg-mint-300/15 border-mint-300 text-mint-200'
                : 'bg-[#0E111B] border-[#252E4C] text-stone-300 hover:border-[#3E4C6E]'
            "
            @click="tileType = opt.id"
          >
            {{ isEn ? opt.labelEn : opt.labelFr }}
          </button>
        </div>

        <!-- Height & Tone -->
        <div class="grid grid-cols-2 gap-2">
          <div class="space-y-1">
            <span class="text-[10px] text-stone-400 uppercase block">
              {{ isEn ? "Height" : "Hauteur" }} ({{ tileHeight }})
            </span>
            <div class="flex items-center gap-1">
              <button
                v-for="h in [0, 1, 2, 3, 4]"
                :key="h"
                type="button"
                class="flex-1 py-1 rounded-md border text-xs font-mono font-bold cursor-pointer"
                :class="
                  tileHeight === h
                    ? 'bg-[#252E4C] border-mint-300 text-mint-300'
                    : 'bg-[#0E111B] border-[#252E4C] text-stone-400'
                "
                @click="tileHeight = h"
              >
                {{ h }}
              </button>
            </div>
          </div>

          <div class="space-y-1">
            <span class="text-[10px] text-stone-400 uppercase block">
              {{ isEn ? "Slate Tone" : "Ton Ardoise" }}
            </span>
            <div class="flex items-center gap-1">
              <button
                v-for="tone in ['light', 'dark'] as const"
                :key="tone"
                type="button"
                class="flex-1 py-1 rounded-md border text-xs font-mono font-bold uppercase cursor-pointer"
                :class="
                  tileTone === tone
                    ? 'bg-[#252E4C] border-mint-300 text-mint-300'
                    : 'bg-[#0E111B] border-[#252E4C] text-stone-400'
                "
                @click="tileTone = tone"
              >
                {{ tone }}
              </button>
            </div>
          </div>
        </div>

        <!-- State Toggles -->
        <div class="grid grid-cols-2 gap-1.5">
          <button
            v-for="toggle in [
              {
                labelFr: 'Balise',
                labelEn: 'Goal Crystal',
                val: tileIsGoal,
                set: (v: boolean) => (tileIsGoal = v),
              },
              {
                labelFr: 'Allumée',
                labelEn: 'Lit State',
                val: tileIsLit,
                set: (v: boolean) => (tileIsLit = v),
              },
              {
                labelFr: 'Éclipse',
                labelEn: 'Eclipse Lamp',
                val: tileIsEclipse,
                set: (v: boolean) => (tileIsEclipse = v),
              },
              {
                labelFr: 'Bonus ★',
                labelEn: 'Bonus Goal',
                val: tileIsOptional,
                set: (v: boolean) => (tileIsOptional = v),
              },
              {
                labelFr: 'Mode Sonde',
                labelEn: 'Probe Mode',
                val: tileProbeMode,
                set: (v: boolean) => (tileProbeMode = v),
              },
              {
                labelFr: 'Arche Cutaway',
                labelEn: 'Cutaway Arch',
                val: tileCutaway,
                set: (v: boolean) => (tileCutaway = v),
              },
              {
                labelFr: 'Interactif ON',
                labelEn: 'Interactive ON',
                val: tileInteractiveOn,
                set: (v: boolean) => (tileInteractiveOn = v),
              },
              {
                labelFr: 'Paire Clair/Sombre',
                labelEn: 'Light/Dark Pair',
                val: showCheckerboardPair,
                set: (v: boolean) => (showCheckerboardPair = v),
              },
              {
                labelFr: 'Robot dessus',
                labelEn: 'Active Tile',
                val: tileIsActive,
                set: (v: boolean) => (tileIsActive = v),
              },
              {
                labelFr: 'Sélectionnée',
                labelEn: 'Selected',
                val: tileIsSelected,
                set: (v: boolean) => (tileIsSelected = v),
              },
            ]"
            :key="toggle.labelEn"
            type="button"
            class="flex items-center justify-between px-2.5 py-1.5 rounded-md border text-[11px] font-mono cursor-pointer"
            :class="
              toggle.val
                ? 'bg-mint-300/15 border-mint-300 text-mint-200'
                : 'bg-[#0E111B] border-[#252E4C] text-stone-400'
            "
            @click="toggle.set(!toggle.val)"
          >
            <span>{{ isEn ? toggle.labelEn : toggle.labelFr }}</span>
            <span>{{ toggle.val ? "ON" : "OFF" }}</span>
          </button>
        </div>

        <!-- Runes -->
        <div class="grid grid-cols-2 gap-2">
          <label class="flex flex-col gap-1">
            <span class="text-[10px] text-stone-400 uppercase">Sensor Rune</span>
            <select
              v-model="tileSensorRune"
              class="bg-[#0E111B] border border-[#252E4C] rounded-md px-2 py-1 text-xs text-stone-100"
            >
              <option :value="undefined">None</option>
              <option v-for="r in runeOptions" :key="r.id" :value="r.id">
                {{ r.symbol }} {{ r.label }}
              </option>
            </select>
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-[10px] text-stone-400 uppercase">Link Rune</span>
            <select
              v-model="tileLinkRune"
              class="bg-[#0E111B] border border-[#252E4C] rounded-md px-2 py-1 text-xs text-stone-100"
            >
              <option :value="undefined">None</option>
              <option v-for="r in runeOptions" :key="r.id" :value="r.id">
                {{ r.symbol }} {{ r.label }}
              </option>
            </select>
          </label>
        </div>
      </div>

      <!-- Robot Controls -->
      <div
        v-else-if="activeCategory === 'robot'"
        class="p-3 rounded-lg bg-[#181D2E] border-2 border-[#252E4C] space-y-3"
      >
        <span
          class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-stone-400 block"
        >
          {{ isEn ? "Robot Rig & Animations" : "Robot & Animations" }}
        </span>

        <div class="space-y-1">
          <span class="text-[10px] text-stone-400 uppercase block">Direction</span>
          <div class="grid grid-cols-4 gap-1.5">
            <button
              v-for="d in directionOptions"
              :key="d"
              type="button"
              class="py-1.5 rounded-md border text-xs font-mono font-bold cursor-pointer"
              :class="
                robotDir === d
                  ? 'bg-mint-300/15 border-mint-300 text-mint-200'
                  : 'bg-[#0E111B] border-[#252E4C] text-stone-300'
              "
              @click="robotDir = d"
            >
              {{ d }}
            </button>
          </div>
        </div>

        <div class="space-y-1">
          <span class="text-[10px] text-stone-400 uppercase block">Mood</span>
          <div class="grid grid-cols-3 gap-1.5">
            <button
              v-for="m in moodOptions"
              :key="m"
              type="button"
              class="py-1.5 rounded-md border text-xs font-mono font-bold uppercase cursor-pointer"
              :class="
                robotMood === m
                  ? 'bg-violet-400/20 border-violet-400 text-violet-200'
                  : 'bg-[#0E111B] border-[#252E4C] text-stone-300'
              "
              @click="robotMood = m"
            >
              {{ m }}
            </button>
          </div>
        </div>

        <div class="space-y-1">
          <span class="text-[10px] text-stone-400 uppercase block">
            {{ isEn ? "Trigger Action" : "Déclencher Action" }}
          </span>
          <div class="grid grid-cols-3 gap-1.5">
            <button
              v-for="act in actionOptions"
              :key="String(act.id)"
              type="button"
              class="py-1.5 rounded-md border text-[11px] font-mono font-bold cursor-pointer"
              :class="
                robotAction === act.id
                  ? 'bg-mint-300/15 border-mint-300 text-mint-200'
                  : 'bg-[#0E111B] border-[#252E4C] text-stone-300'
              "
              @click="triggerRobotAction(act.id)"
            >
              {{ act.label }}
            </button>
          </div>
        </div>
      </div>

      <!-- Medallion Controls -->
      <div
        v-else-if="activeCategory === 'medallion'"
        class="p-3 rounded-lg bg-[#181D2E] border-2 border-[#252E4C] space-y-3"
      >
        <span
          class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-stone-400 block"
        >
          {{ isEn ? "Rune Medallion Props" : "Médaillons Runiques" }}
        </span>

        <div class="grid grid-cols-2 gap-1.5">
          <button
            v-for="fam in medallionFamilies"
            :key="fam.id"
            type="button"
            class="py-1.5 rounded-md border text-xs font-mono font-bold cursor-pointer"
            :class="
              medallionFamily === fam.id
                ? 'bg-mint-300/15 border-mint-300 text-mint-200'
                : 'bg-[#0E111B] border-[#252E4C] text-stone-300'
            "
            @click="medallionFamily = fam.id"
          >
            {{ fam.label }}
          </button>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <label class="flex flex-col gap-1">
            <span class="text-[10px] text-stone-400 uppercase">Iterations (1-9)</span>
            <input
              v-model.number="medallionIterations"
              type="number"
              min="1"
              max="9"
              class="bg-[#0E111B] border border-[#252E4C] rounded-md px-2 py-1 text-xs text-stone-100 font-mono"
            />
          </label>
          <div class="space-y-1">
            <span class="text-[10px] text-stone-400 uppercase block">Size</span>
            <div class="flex gap-1.5">
              <button
                v-for="sz in ['sm', 'md'] as const"
                :key="sz"
                type="button"
                class="flex-1 py-1 rounded-md border text-xs font-mono font-bold uppercase cursor-pointer"
                :class="
                  medallionSize === sz
                    ? 'bg-[#252E4C] border-mint-300 text-mint-300'
                    : 'bg-[#0E111B] border-[#252E4C] text-stone-400'
                "
                @click="medallionSize = sz"
              >
                {{ sz }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Matrix Legend -->
      <div v-else class="p-3 rounded-lg bg-[#181D2E] border-2 border-[#252E4C] space-y-2">
        <span
          class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-stone-400 block"
        >
          {{ isEn ? "Asset Catalog" : "Catalogue des Assets" }}
        </span>
        <p class="text-xs text-stone-300 leading-relaxed">
          {{
            isEn
              ? "Switch worlds above to inspect all tile variants, heights, gates, portals, switches, and sensor runes side by side."
              : "Changez de monde ci-dessus pour inspecter toutes les variantes de tuiles, hauteurs, portes, portails et runes côte à côte."
          }}
        </p>
      </div>
    </aside>
  </main>
</template>
