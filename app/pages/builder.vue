<script setup lang="ts">
import type { LevelValidationReport } from "#shared/engine/levelValidator";
import type { Level, LocalizedText, PaletteToken, Tile } from "#shared/schemas/level.zod";
import type { RuneGlyph } from "#shared/schemas/world.zod";
import type { BuilderTool } from "~/composables/game/useLevelBuilder";
import { useEventListener } from "@vueuse/core";
import { computed, onBeforeUnmount, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import AdminLevelPanel from "~/components/builder/AdminLevelPanel.vue";
import AssetShowcase from "~/components/builder/AssetShowcase.vue";
import { useLevelBuilder } from "~/composables/game/useLevelBuilder";
import { useLocalize } from "~/composables/useLocalize";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { getWorldTheme, WORLD_LIST } from "~/data/worlds";

definePageMeta({ layout: "workspace" });

const router = useRouter();
useRobotsRule("noindex, nofollow");
const toast = useToast();
const { locale, setLocale, t } = useI18n();
const { localize } = useLocalize();

const builder = useLevelBuilder();
const {
  level,
  selectedTool,
  selectedRune,
  selectedTilePos,
  selectedTile,
  setWorld,
  loadLevel,
  resizeGrid,
  applyToolToTile,
  toggleAvailableBlock,
  validateLevel,
  validateRules,
  exportJson,
  importJson,
} = builder;

const { data: adminStatus } = await useFetch<{ enabled: boolean }>("/api/admin/builder-status", {
  default: () => ({ enabled: false }),
});
const isAdminBuilderEnabled = computed(() => adminStatus.value?.enabled === true);
const campaignLevels = shallowRef<Level[]>([]);
const validationReport = shallowRef<LevelValidationReport | null>(null);

function handleSelectCampaignLevel(targetLevel: Level) {
  loadLevel(targetLevel);
  validationReport.value = validateRules();
}

function handleValidateRules() {
  validationReport.value = validateRules();
}

watch(
  isAdminBuilderEnabled,
  async (enabled, _prev, onCleanup) => {
    if (!enabled) return;
    let active = true;
    onCleanup(() => {
      active = false;
    });
    if (campaignLevels.value.length === 0) {
      try {
        const mod = await import("~/data/levels.json");
        if (!active) return;
        campaignLevels.value = mod.default as unknown as Level[];
      } catch (err) {
        console.error("[Algorune] Failed to load admin campaign levels:", err);
        return;
      }
    }
    if (active && campaignLevels.value.length > 0 && !validationReport.value) {
      handleSelectCampaignLevel(campaignLevels.value[0] as Level);
    }
  },
  { immediate: true },
);

const currentTheme = computed(() => getWorldTheme(level.worldId));
const builderMode = shallowRef<"level" | "assets">("level");
const showJsonModal = shallowRef(false);
const jsonBuffer = shallowRef("");
const overlayStack = useOverlayStack();

watch(showJsonModal, (isOpen) => {
  if (isOpen) {
    overlayStack.push("builder-json-modal", () => {
      showJsonModal.value = false;
    });
  } else {
    overlayStack.pop("builder-json-modal");
  }
});

useEventListener(
  typeof window !== "undefined" ? window : undefined,
  "keydown",
  overlayStack.handleKeydown,
);

onBeforeUnmount(() => {
  overlayStack.pop("builder-json-modal");
});

function toggleLocale() {
  setLocale(locale.value.startsWith("en") ? "fr" : "en");
}

const tileTools = computed<{ id: BuilderTool; label: string; icon: string }[]>(() => {
  const isEn = locale.value.startsWith("en");
  return [
    {
      id: "select",
      label: isEn ? "Inspect" : "Inspecter",
      icon: "i-ph-cursor-click-bold",
    },
    {
      id: "ground",
      label: isEn ? "Stone" : "Sol",
      icon: "i-ph-square-fill",
    },
    {
      id: "void",
      label: isEn ? "Void" : "Vide",
      icon: "i-ph-prohibit-bold",
    },
    {
      id: "start",
      label: isEn ? "Start" : "Départ",
      icon: "i-ph-robot-fill",
    },
    {
      id: "goal",
      label: isEn ? "Beacon" : "Balise",
      icon: "i-ph-lightbulb-filament-fill",
    },
    {
      id: "height_up",
      label: isEn ? "Height +" : "Hauteur +",
      icon: "i-ph-arrow-up-bold",
    },
    {
      id: "height_down",
      label: isEn ? "Height -" : "Hauteur -",
      icon: "i-ph-arrow-down-bold",
    },
    {
      id: "rune",
      label: isEn ? "Sensor Rune" : "Rune Sol",
      icon: "i-ph-diamond-bold",
    },
    {
      id: "switch",
      label: isEn ? "Switch" : "Interrupteur",
      icon: "i-ph-toggle-left-fill",
    },
    {
      id: "door",
      label: isEn ? "Gate" : "Porte",
      icon: "i-ph-door-fill",
    },
    {
      id: "teleport",
      label: isEn ? "Portal" : "Portail",
      icon: "i-ph-spiral-bold",
    },
    {
      id: "cracked",
      label: isEn ? "Cracked" : "Fragile",
      icon: "i-ph-warning-octagon-bold",
    },
    {
      id: "shard",
      label: isEn ? "Shard" : "Éclat",
      icon: "i-ph-sparkle-fill",
    },
    {
      id: "echo_monolith",
      label: isEn ? "Monolith" : "Monolithe",
      icon: "i-ph-waveform-bold",
    },
    {
      id: "exit",
      label: isEn ? "Exit" : "Sortie",
      icon: "i-ph-sign-out-bold",
    },
  ];
});

const runeOptions: {
  id: RuneGlyph;
  symbol: string;
  labelFr: string;
  labelEn: string;
  legacyColor: string;
  hex: string;
}[] = [
  {
    id: "circle",
    symbol: "○",
    labelFr: "Cercle",
    labelEn: "Circle",
    legacyColor: "red",
    hex: "#F87171",
  },
  {
    id: "triangle",
    symbol: "△",
    labelFr: "Triangle",
    labelEn: "Triangle",
    legacyColor: "blue",
    hex: "#38BDF8",
  },
  {
    id: "diamond",
    symbol: "◇",
    labelFr: "Diamant",
    labelEn: "Diamond",
    legacyColor: "green",
    hex: "#34D399",
  },
  {
    id: "hexagon",
    symbol: "⬡",
    labelFr: "Hexagone",
    labelEn: "Hexagon",
    legacyColor: "yellow",
    hex: "#FBBF24",
  },
];

const blockOptions = computed<{ id: PaletteToken; label: string }[]>(() => {
  const isEn = locale.value.startsWith("en");
  return [
    { id: "MOVE", label: isEn ? "Move" : "Avancer" },
    { id: "TURN_L", label: isEn ? "Turn Left" : "Gauche" },
    { id: "TURN_R", label: isEn ? "Turn Right" : "Droite" },
    { id: "JUMP", label: isEn ? "Jump" : "Sauter" },
    { id: "LIGHT", label: isEn ? "Light" : "Allumer" },
    { id: "LOOP", label: isEn ? "Repeat" : "Répéter" },
    { id: "WHILE", label: isEn ? "While" : "Tant que" },
    { id: "IF_RUNE", label: isEn ? "If Rune" : "Si Rune" },
    { id: "IF_ELSE", label: isEn ? "If / Else" : "Si / Sinon" },
    { id: "VAR_SET", label: "[A] =" },
    { id: "VAR_CHANGE", label: "[A] +=" },
    { id: "VAR_READ", label: isEn ? "Read → [A]" : "Lire → [A]" },
    { id: "INPUT_ASK", label: isEn ? "Ask" : "Demander" },
    { id: "INPUT_LISTEN", label: isEn ? "Listen" : "Écouter" },
    { id: "OUTPUT_SAY", label: isEn ? "Say" : "Dire" },
    { id: "PROC_1", label: "P1" },
    { id: "PROC_1_ARG", label: "P1(n)" },
  ];
});

// Safe editable wrappers for LocalizedText (supports both string and { fr, en })
const titleText = computed<string>({
  get: () => localize(level.title),
  set: (val: string) => {
    const raw = level.title as string | { fr: string; en: string };
    if (typeof raw === "object" && raw !== null) {
      const langKey = locale.value.startsWith("en") ? "en" : "fr";
      (level as { title: string | { fr: string; en: string } }).title = { ...raw, [langKey]: val };
    } else {
      (level as { title: string | { fr: string; en: string } }).title = val;
    }
  },
});

const descriptionText = computed<string>({
  get: () => localize(level.description),
  set: (val: string) => {
    const raw = level.description as string | { fr: string; en: string };
    if (typeof raw === "object" && raw !== null) {
      const langKey = locale.value.startsWith("en") ? "en" : "fr";
      (level as { description: string | { fr: string; en: string } }).description = {
        ...raw,
        [langKey]: val,
      };
    } else {
      (level as { description: string | { fr: string; en: string } }).description = val;
    }
  },
});

function selectSensorRuneOption(opt: (typeof runeOptions)[number]) {
  selectedRune.value = opt.id;
}

function handleBuilderTileClick(clickedTile: Tile) {
  applyToolToTile(clickedTile);
}

function getWorldName(world: { id: string; name: LocalizedText }): string {
  const key = `worlds.${world.id}.name`;
  const translated = t(key);
  return translated === key ? localize(world.name) : translated;
}

function isBlockEnabled(blockId: PaletteToken): boolean {
  return level.availableBlocks.includes(blockId);
}

function handleToggleBlock(blockId: PaletteToken) {
  toggleAvailableBlock(blockId);
}

function handleTestLevel() {
  const { valid, errors } = validateLevel();
  if (!valid) {
    toast.add({
      title: locale.value.startsWith("en") ? "Incomplete level" : "Niveau incomplet",
      description: errors[0],
      color: "error",
      icon: "i-ph-warning",
    });
    return;
  }

  if (import.meta.client) {
    localStorage.setItem("logicbot_custom_level", JSON.stringify(level));
  }
  router.push("/play?custom=1");
}

function openExportModal() {
  jsonBuffer.value = exportJson();
  showJsonModal.value = true;
}

function handleImportJson() {
  const res = importJson(jsonBuffer.value);
  if (!res.ok) {
    toast.add({
      title: "Erreur JSON",
      description: res.error || "Format invalide",
      color: "error",
      icon: "i-ph-warning",
    });
    return;
  }
  showJsonModal.value = false;
  toast.add({
    title: locale.value.startsWith("en") ? "Level imported" : "Niveau importé",
    description: locale.value.startsWith("en")
      ? "Loaded into the builder."
      : "Le niveau a été chargé dans l’éditeur.",
    color: "success",
    icon: "i-ph-check-circle",
  });
}

async function copyJson() {
  if (import.meta.client && navigator.clipboard) {
    await navigator.clipboard.writeText(jsonBuffer.value);
    toast.add({
      title: locale.value.startsWith("en") ? "Copied!" : "Copié !",
      description: locale.value.startsWith("en")
        ? "Level JSON copied to clipboard."
        : "Le JSON du niveau est dans votre presse-papiers.",
      color: "success",
      icon: "i-ph-clipboard-text",
    });
  }
}

const inspectorTile = computed(() => selectedTile.value as Tile | undefined);

useHead({
  title: () => `${t("builder.title")} - Algorune`,
});
</script>

<template>
  <div
    class="h-dvh w-full bg-[#0E111B] text-stone-100 flex flex-col overflow-hidden select-none safe-area-inset"
  >
    <!-- Subtle Monolith Atmospheric Radial Backdrop -->
    <div
      class="fixed inset-0 pointer-events-none z-0"
      style="
        background: radial-gradient(
          ellipse 75% 60% at 35% 45%,
          rgba(37, 46, 76, 0.35),
          rgba(14, 17, 27, 0.96) 72%
        );
      "
    />

    <!-- Top Bar -->
    <header
      class="relative z-20 h-12 flex items-center justify-between gap-2 px-4 bg-[#181D2E]/95 backdrop-blur-md border-b border-[#252E4C] overflow-x-auto"
    >
      <div class="flex items-center gap-3 shrink-0">
        <NuxtLink
          to="/play"
          class="flex items-center gap-1.5 text-stone-300 hover:text-mint-300 transition-colors font-display font-bold uppercase tracking-wider text-xs max-sm:min-h-11 max-sm:min-w-11 max-sm:px-2"
        >
          <UIcon name="i-ph-caret-left-bold" class="w-3.5 h-3.5" />
          <span class="max-sm:hidden">{{ t("common.play") }}</span>
        </NuxtLink>

        <div class="h-4 w-px bg-[#252E4C]" />

        <div class="flex items-center gap-2">
          <UIcon name="i-ph-cube-transparent-bold" class="text-mint-300 w-5 h-5" />
          <h1
            class="text-sm md:text-base font-display font-bold tracking-[0.12em] uppercase text-stone-100 hidden sm:block"
          >
            {{ t("builder.title") }}
          </h1>
        </div>

        <!-- Mode Switcher: Level Builder vs Asset Sandbox -->
        <div class="flex items-center gap-1 p-0.5 rounded-lg bg-[#0E111B] border border-[#252E4C]">
          <button
            type="button"
            class="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-display font-bold uppercase tracking-wider transition-colors cursor-pointer max-sm:min-h-11 max-sm:min-w-11 max-sm:px-3"
            :class="
              builderMode === 'level'
                ? 'bg-[#252E4C] text-mint-300'
                : 'text-stone-400 hover:text-stone-200'
            "
            @click="builderMode = 'level'"
          >
            <UIcon name="i-ph-map-trifold-bold" class="w-3.5 h-3.5" />
            <span class="max-[420px]:hidden">{{
              locale.startsWith("en") ? "Level Builder" : "Éditeur Niveau"
            }}</span>
          </button>
          <button
            type="button"
            class="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-display font-bold uppercase tracking-wider transition-colors cursor-pointer max-sm:min-h-11 max-sm:min-w-11 max-sm:px-3"
            :class="
              builderMode === 'assets'
                ? 'bg-[#252E4C] text-mint-300'
                : 'text-stone-400 hover:text-stone-200'
            "
            @click="builderMode = 'assets'"
          >
            <UIcon name="i-ph-shapes-bold" class="w-3.5 h-3.5" />
            <span class="max-[420px]:hidden">{{
              locale.startsWith("en") ? "Assets" : "Assets"
            }}</span>
          </button>
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <UButton
          icon="i-ph-translate-bold"
          variant="outline"
          color="neutral"
          size="xs"
          class="border-[#252E4C] bg-[#0E111B] text-stone-200 hover:border-mint-300 font-mono font-bold text-xs cursor-pointer max-sm:min-h-11 max-sm:min-w-11 max-sm:px-2"
          @click="toggleLocale"
        >
          <span class="max-sm:hidden">{{ t("common.langToggle") }}</span>
        </UButton>
        <UButton
          v-if="builderMode === 'level'"
          icon="i-ph-code-bold"
          variant="outline"
          color="neutral"
          size="xs"
          class="border-[#252E4C] bg-[#0E111B] text-stone-200 hover:border-violet-400 font-mono font-bold uppercase tracking-wider cursor-pointer max-sm:min-h-11 max-sm:min-w-11 max-sm:px-2"
          @click="openExportModal"
        >
          <span class="max-sm:hidden">JSON</span>
        </UButton>
        <UButton
          v-if="builderMode === 'level'"
          icon="i-ph-play-fill"
          size="xs"
          class="font-display font-bold uppercase tracking-wider bg-mint-300 hover:bg-mint-200 text-[#0E111B] cursor-pointer max-sm:min-h-11 max-sm:min-w-11 max-sm:px-2"
          @click="handleTestLevel"
        >
          <span class="max-sm:hidden">{{ t("builder.test") }}</span>
        </UButton>
      </div>
    </header>

    <!-- Main Builder Workspace -->
    <AssetShowcase v-if="builderMode === 'assets'" />
    <main v-else class="relative z-10 flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
      <!-- Left: Interactive Isometric Viewport -->
      <section class="flex-[1.2] flex flex-col items-center justify-center p-4 lg:p-6 min-h-0">
        <div class="w-full h-full max-w-[680px] max-h-full aspect-square relative">
          <div
            class="w-full h-full border border-[#252E4C] rounded-3xl bg-[#181D2E]/85 p-3 sm:p-4 flex items-center justify-center relative overflow-hidden"
          >
            <LogicBotStage
              :level="level"
              :robot="level.start"
              :lit-lamp-ids="[]"
              :interactive="true"
              :show-void-grid="true"
              :selected-tile-pos="selectedTilePos"
              @tile-click="handleBuilderTileClick"
            />
          </div>
        </div>
      </section>

      <!-- Right: Tools, World Theme, Inspector & Settings -->
      <aside
        class="flex-1 border-t lg:border-t-0 lg:border-l border-[#252E4C] bg-[#141928]/90 backdrop-blur-md overflow-y-auto p-4 space-y-4 custom-scrollbar"
      >
        <!-- Env-gated Admin Campaign Level Selector & Rule Validator -->
        <AdminLevelPanel
          v-if="isAdminBuilderEnabled"
          :levels="campaignLevels"
          :current-level-id="level.id"
          :report="validationReport"
          @select-level="handleSelectCampaignLevel"
          @validate="handleValidateRules"
        />

        <!-- World Theme Selector -->
        <div class="p-3 rounded-xl bg-[#181D2E] border border-[#252E4C] space-y-2.5">
          <div class="flex items-center justify-between">
            <span
              class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-stone-400"
            >
              {{ locale.startsWith("en") ? "Sanctum Biome" : "Sanctuaire / Biome" }}
            </span>
            <span class="text-[10px] font-mono text-mint-300">{{
              localize(currentTheme.subtitle)
            }}</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="world in WORLD_LIST"
              :key="world.id"
              type="button"
              class="flex items-center gap-2 p-2 rounded-lg border text-left transition-all focus:outline-none cursor-pointer max-sm:min-h-11"
              :class="
                level.worldId === world.id
                  ? 'bg-[#252E4C] border-mint-300 text-stone-100'
                  : 'bg-[#0E111B]/80 border-[#252E4C] text-stone-300 hover:border-[#3E4C6E]'
              "
              @click="setWorld(world.id)"
            >
              <span
                class="w-3 h-3 rounded-full shrink-0"
                :style="{ backgroundColor: world.accentColor }"
              />
              <span class="text-xs font-semibold truncate">{{ getWorldName(world) }}</span>
            </button>
          </div>
        </div>

        <!-- Tile & Terrain Tools -->
        <div class="p-3 rounded-xl bg-[#181D2E] border border-[#252E4C] space-y-2.5">
          <div class="flex items-center justify-between">
            <span
              class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-stone-400"
            >
              {{ locale.startsWith("en") ? "Carving Tools" : "Outils de Construction" }}
            </span>
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] font-mono text-stone-400">
                {{ locale.startsWith("en") ? "Grid:" : "Grille:" }}
              </span>
              <UButton
                icon="i-ph-minus-bold"
                size="xs"
                variant="ghost"
                color="neutral"
                class="max-sm:min-h-11 max-sm:min-w-11"
                @click="resizeGrid(level.topology.gridWidth - 1)"
              />
              <span class="text-xs font-mono font-bold text-stone-100 tabular-nums"
                >{{ level.topology.gridWidth }}x{{ level.topology.gridHeight }}</span
              >
              <UButton
                icon="i-ph-plus-bold"
                size="xs"
                variant="ghost"
                color="neutral"
                class="max-sm:min-h-11 max-sm:min-w-11"
                @click="resizeGrid(level.topology.gridWidth + 1)"
              />
            </div>
          </div>

          <div class="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
            <button
              v-for="tool in tileTools"
              :key="tool.id"
              type="button"
              class="flex flex-col items-center justify-center gap-1 p-2 rounded-lg border transition-all focus:outline-none cursor-pointer max-sm:min-h-11 max-sm:min-w-[64px]"
              :class="
                selectedTool === tool.id
                  ? 'bg-mint-300/15 border-mint-300 text-mint-200'
                  : 'bg-[#0E111B]/80 border-[#252E4C] text-stone-300 hover:border-[#3E4C6E]'
              "
              @click="selectedTool = tool.id"
            >
              <UIcon :name="tool.icon" class="w-4 h-4" />
              <span class="text-[10px] font-bold uppercase tracking-tight">{{ tool.label }}</span>
            </button>
          </div>

          <!-- Sensor Rune sub-palette when rune tool is active -->
          <div
            v-if="selectedTool === 'rune'"
            class="flex flex-wrap items-center gap-2 pt-2 border-t border-[#252E4C]"
          >
            <span class="text-[10px] font-bold uppercase text-stone-400"
              >{{ t("builder.runes") }} :</span
            >
            <button
              v-for="r in runeOptions"
              :key="r.id"
              type="button"
              class="px-2.5 py-1 rounded-md text-[11px] font-mono font-bold border transition-all cursor-pointer flex items-center gap-1 max-sm:min-h-11 max-sm:min-w-11 max-sm:px-3"
              :class="
                selectedRune === r.id
                  ? 'border-mint-300 text-white scale-105'
                  : 'border-[#252E4C] text-stone-300 opacity-75'
              "
              :style="{ backgroundColor: `${r.hex}28` }"
              @click="selectSensorRuneOption(r)"
            >
              <span>{{ r.symbol }}</span>
              <span>{{ locale.startsWith("en") ? r.labelEn : r.labelFr }}</span>
            </button>
          </div>
        </div>

        <!-- Selected Tile Inspector -->
        <div
          v-if="inspectorTile"
          class="p-3 rounded-xl bg-[#181D2E] border border-[#252E4C] space-y-2.5"
        >
          <div class="flex items-center justify-between">
            <span
              class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-stone-400"
            >
              {{ locale.startsWith("en") ? "Tile Inspector" : "Inspecteur Tuile" }} ({{
                inspectorTile.x
              }}, {{ inspectorTile.y }})
            </span>
            <span
              class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#0E111B] border border-[#252E4C] text-mint-300"
            >
              {{ inspectorTile.type }}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-2 text-xs">
            <label class="flex flex-col gap-1">
              <span class="text-[10px] text-stone-400 uppercase">
                {{ locale.startsWith("en") ? "Height (0-4)" : "Hauteur (0-4)" }}
              </span>
              <input
                v-model.number="inspectorTile.height"
                type="number"
                min="0"
                max="4"
                class="bg-[#0E111B] border border-[#252E4C] rounded px-2 py-1 text-stone-100 font-mono max-sm:min-h-11 max-sm:text-base"
              />
            </label>

            <label class="flex flex-col gap-1">
              <span class="text-[10px] text-stone-400 uppercase">
                {{ locale.startsWith("en") ? "Sensor Rune" : "Rune Capteur" }}
              </span>
              <select
                v-model="inspectorTile.sensorRune"
                class="bg-[#0E111B] border border-[#252E4C] rounded px-2 py-1 text-stone-100 max-sm:min-h-11 max-sm:text-base"
              >
                <option :value="undefined">
                  {{ locale.startsWith("en") ? "None" : "Aucune" }}
                </option>
                <option v-for="r in runeOptions" :key="r.id" :value="r.id">
                  {{ r.symbol }} {{ locale.startsWith("en") ? r.labelEn : r.labelFr }}
                </option>
              </select>
            </label>

            <label
              v-if="['switch', 'door', 'teleport'].includes(inspectorTile.type)"
              class="flex flex-col gap-1"
            >
              <span class="text-[10px] text-stone-400 uppercase">
                {{ locale.startsWith("en") ? "Link Rune" : "Rune Lien" }}
              </span>
              <select
                v-model="inspectorTile.linkRune"
                class="bg-[#0E111B] border border-[#252E4C] rounded px-2 py-1 text-stone-100 max-sm:min-h-11 max-sm:text-base"
              >
                <option :value="undefined">
                  {{ locale.startsWith("en") ? "None" : "Aucune" }}
                </option>
                <option v-for="r in runeOptions" :key="r.id" :value="r.id">
                  {{ r.symbol }} {{ locale.startsWith("en") ? r.labelEn : r.labelFr }}
                </option>
              </select>
            </label>

            <label
              v-if="['switch', 'door', 'teleport', 'cracked'].includes(inspectorTile.type)"
              class="flex flex-col gap-1"
            >
              <span class="text-[10px] text-stone-400 uppercase">ID</span>
              <input
                v-model="inspectorTile.id"
                type="text"
                placeholder="ex: door_1"
                class="bg-[#0E111B] border border-[#252E4C] rounded px-2 py-1 text-stone-100 font-mono max-sm:min-h-11 max-sm:text-base"
              />
            </label>

            <label
              v-if="['switch', 'teleport'].includes(inspectorTile.type)"
              class="flex flex-col gap-1"
            >
              <span class="text-[10px] text-stone-400 uppercase">Target ID</span>
              <input
                v-model="inspectorTile.targetId"
                type="text"
                placeholder="ex: door_1"
                class="bg-[#0E111B] border border-[#252E4C] rounded px-2 py-1 text-stone-100 font-mono max-sm:min-h-11 max-sm:text-base"
              />
            </label>

            <label
              v-if="inspectorTile.type !== 'void'"
              class="flex items-center gap-2 pt-2 cursor-pointer"
            >
              <input v-model="inspectorTile.decorative" type="checkbox" class="accent-mint-300" />
              <span class="text-[10px] text-stone-300 uppercase">
                {{
                  locale.startsWith("en")
                    ? "Decorative (non-walkable)"
                    : "Décoratif (non marchable)"
                }}
              </span>
            </label>

            <label
              v-if="inspectorTile.floor === 1 && inspectorTile.type !== 'void'"
              class="flex items-center gap-2 pt-2 cursor-pointer"
            >
              <input v-model="inspectorTile.cutaway" type="checkbox" class="accent-sky-400" />
              <span class="text-[10px] text-stone-300 uppercase">
                {{ locale.startsWith("en") ? "Cutaway Arch" : "Arche Cutaway" }}
              </span>
            </label>
          </div>
        </div>

        <!-- Level Metadata & Rules -->
        <div class="p-3 rounded-xl bg-[#181D2E] border border-[#252E4C] space-y-2.5">
          <span
            class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-stone-400 block"
          >
            {{ t("builder.settings") }}
          </span>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label class="sm:col-span-2 flex flex-col gap-1">
              <span class="text-[10px] text-stone-400 uppercase">
                {{ locale.startsWith("en") ? "Title" : "Titre" }}
              </span>
              <input
                v-model="titleText"
                type="text"
                class="bg-[#0E111B] border border-[#252E4C] rounded px-2.5 py-1.5 text-xs text-stone-100 max-sm:min-h-11 max-sm:text-base"
              />
            </label>
            <label class="flex flex-col gap-1">
              <span class="text-[10px] text-stone-400 uppercase">Max Blocs</span>
              <input
                v-model.number="level.maxCommands"
                type="number"
                min="1"
                max="50"
                class="bg-[#0E111B] border border-[#252E4C] rounded px-2.5 py-1.5 text-xs text-stone-100 font-mono max-sm:min-h-11 max-sm:text-base"
              />
            </label>
          </div>

          <label class="flex flex-col gap-1">
            <span class="text-[10px] text-stone-400 uppercase">Description</span>
            <input
              v-model="descriptionText"
              type="text"
              class="bg-[#0E111B] border border-[#252E4C] rounded px-2.5 py-1.5 text-xs text-stone-100 max-sm:min-h-11 max-sm:text-base"
            />
          </label>

          <div class="space-y-1.5 pt-1">
            <span class="text-[10px] text-stone-400 uppercase block">
              {{ locale.startsWith("en") ? "Allowed Runes" : "Runes autorisées" }}
            </span>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="b in blockOptions"
                :key="b.id"
                type="button"
                class="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold border transition-all cursor-pointer max-sm:min-h-11 max-sm:min-w-11 max-sm:px-3"
                :class="
                  isBlockEnabled(b.id)
                    ? 'bg-violet-400/20 border-violet-400 text-violet-200'
                    : 'bg-[#0E111B] border-[#252E4C] text-stone-400'
                "
                @click="handleToggleBlock(b.id)"
              >
                {{ b.label }}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </main>

    <!-- JSON Export / Import Modal -->
    <UModal
      v-model:open="showJsonModal"
      :title="`${t('builder.exportJson')} / ${t('builder.importJson')}`"
      :ui="{
        overlay: 'bg-[#070A12]/80 backdrop-blur-sm',
        content: 'bg-[#181D2E] ring-1 ring-[#252E4C] text-stone-100',
        header: 'border-b border-[#252E4C]',
        title: 'text-stone-100 font-display font-bold tracking-wide',
        close: 'text-stone-300 hover:text-mint-300',
      }"
    >
      <template #body>
        <div class="space-y-3">
          <textarea
            v-model="jsonBuffer"
            rows="14"
            class="w-full bg-[#0E111B] border border-[#252E4C] rounded-lg p-3 font-mono text-xs text-stone-100 focus:outline-none focus:border-mint-300 max-sm:text-base"
          />
          <div class="flex justify-end gap-2">
            <UButton
              variant="outline"
              color="neutral"
              size="sm"
              class="border-[#252E4C] bg-[#0E111B] text-stone-200 hover:border-mint-300 cursor-pointer max-sm:min-h-11"
              @click="copyJson"
            >
              {{ locale.startsWith("en") ? "Copy" : "Copier" }}
            </UButton>
            <UButton
              color="primary"
              size="sm"
              class="cursor-pointer max-sm:min-h-11"
              @click="handleImportJson"
            >
              {{ t("builder.importJson") }}
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
