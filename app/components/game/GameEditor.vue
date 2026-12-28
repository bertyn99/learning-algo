<script setup lang="ts">
import type { SortableEvent } from "sortablejs";
import type { Command, PaletteToken, ProgramBlock } from "#shared/schemas/level.zod";

type PrimitiveCommand = Exclude<Command, "P1">;
import { useEventListener } from "@vueuse/core";
import { computed, shallowRef, watch } from "vue";
import { VueDraggable } from "vue-draggable-plus";
import {
  createProgramBlock,
  findBlockById,
  hasDirectRecursionWithoutGuard,
} from "#shared/engine/ast";
import { MAX_DEPTH, MAX_STEPS } from "#shared/engine/vm";
import { useSafeI18n } from "~/composables/useLocalize";
import { useGameStore } from "~/stores/game";
import ProgramBlockComponent from "./ProgramBlock.vue";
import RuneMedallion from "./RuneMedallion.vue";

type RuneFamily = "sequence" | "loop" | "condition" | "procedure";

const props = withDefaults(
  defineProps<{
    layout?: "vertical" | "horizontal";
  }>(),
  {
    layout: "vertical",
  },
);

const isHorizontal = computed(() => props.layout === "horizontal");
const store = useGameStore();

const FR_FALLBACK: Record<string, string> = {
  "editor.mainProgram": "Programme Principal",
  "editor.proc1": "Procédure P1",
  "editor.toolbox": "Boîte à outils",
  "editor.emptyHint": "Glissez des blocs ici pour programmer le robot",
  "editor.limitReached": "Limite atteinte",
  "editor.limitDesc": "Nombre maximum d'instructions atteint pour ce niveau.",
  "editor.undo": "Annuler",
  "editor.redo": "Rétablir",
  "editor.clear": "Effacer",
  "editor.proc1Hint": "Glissez des blocs ici pour définir P1",
  "editor.targetSlot": "Cible",
  "editor.tapToInsert": "Touchez un bloc ci-dessous pour l’ajouter ici",
  "editor.recursionWarning": "P1 s’appelle elle-même sans condition : risque de boucle infinie.",
  "editor.stepBudget": "Budget : {maxSteps} étapes · prof. {maxDepth}",
  "editor.blocks.MOVE": "Avancer",
  "editor.blocks.TURN_L": "Gauche",
  "editor.blocks.TURN_R": "Droite",
  "editor.blocks.JUMP": "Sauter",
  "editor.blocks.LIGHT": "Allumer",
  "editor.blocks.LOOP": "Répéter",
  "editor.blocks.LOOP_VAR": "Répéter [A]",
  "editor.blocks.WHILE": "Tant que",
  "editor.blocks.IF_RUNE": "Si Rune",
  "editor.blocks.IF_ELSE": "Si / Sinon",
  "editor.blocks.IF_COMPARE": "Si [A] ≥",
  "editor.blocks.IF_WORD": "Si [E] =",
  "editor.blocks.VAR_SET": "[A] =",
  "editor.blocks.VAR_CHANGE": "[A] +=",
  "editor.blocks.VAR_READ": "Lire → [A]",
  "editor.blocks.VAR_DIV2": "[A] ÷ 2",
  "editor.blocks.INPUT_ASK": "Demander",
  "editor.blocks.INPUT_LISTEN": "Écouter",
  "editor.blocks.OUTPUT_SAY": "Dire",
  "editor.blocks.PROC_1": "Procédure P1",
  "editor.blocks.PROC_1_ARG": "P1(n)",
};

const { t: tLabel } = useSafeI18n(FR_FALLBACK);

const level = computed(() => store.currentLevel);

const program = computed<ProgramBlock[]>({
  get: () => store.program,
  set: (value) => store.setProgram(value),
});

const proc1 = computed<ProgramBlock[]>({
  get: () => store.proc1,
  set: (value) => store.setProc1(value),
});

const activeBlockId = computed<string | null>(() => store.activeBlockId ?? null);

const isDragging = shallowRef(false);
const draggedIndex = shallowRef<number | null>(null);
const focusedRoot = shallowRef<"main" | "proc1">("main");
const focusedContainerId = shallowRef<string | null>(null);

function updateNestedChildren(
  list: ProgramBlock[],
  index: number,
  val: ProgramBlock[],
): ProgramBlock[] {
  const next = [...list];
  const current = next[index];
  if (
    current &&
    (current.type === "LOOP" || current.type === "IF_ELSE" || current.type === "WHILE")
  ) {
    next[index] = { ...current, children: val };
  }
  return next;
}

function updateBlockChildren(index: number, val: ProgramBlock[]) {
  program.value = updateNestedChildren(program.value, index, val);
}

function updateBlockItem(index: number, val: ProgramBlock) {
  const next = [...program.value];
  next[index] = val;
  program.value = next;
}

function updateProc1Children(index: number, val: ProgramBlock[]) {
  proc1.value = updateNestedChildren(proc1.value, index, val);
}

function updateProc1Item(index: number, val: ProgramBlock) {
  const next = [...proc1.value];
  next[index] = val;
  proc1.value = next;
}

const commandConfig = computed<
  Record<PrimitiveCommand, { label: string; icon: string; color: string; neon: string }>
>(() => ({
  MOVE: {
    label: tLabel("editor.blocks.MOVE"),
    icon: "i-ph-arrow-up-bold",
    color: "mint",
    neon: "border-rune-mint",
  },
  TURN_L: {
    label: tLabel("editor.blocks.TURN_L"),
    icon: "i-ph-arrow-counter-clockwise-bold",
    color: "mint",
    neon: "border-rune-mint",
  },
  TURN_R: {
    label: tLabel("editor.blocks.TURN_R"),
    icon: "i-ph-arrow-clockwise-bold",
    color: "mint",
    neon: "border-rune-mint",
  },
  JUMP: {
    label: tLabel("editor.blocks.JUMP"),
    icon: "i-ph-unite-bold",
    color: "mint",
    neon: "border-rune-mint",
  },
  LIGHT: {
    label: tLabel("editor.blocks.LIGHT"),
    icon: "i-ph-lightbulb-fill",
    color: "mint",
    neon: "border-rune-mint",
  },
}));

const availableBlocks = computed<PaletteToken[]>(() => {
  if (!level.value) return [];
  return level.value.availableBlocks.filter((token) => token !== "BOOL_OPS");
});

const showProc1 = computed(
  () =>
    availableBlocks.value.includes("PROC_1") ||
    availableBlocks.value.includes("PROC_1_ARG") ||
    store.proc1.length > 0,
);

const hasUncheckedRecursion = computed(() => hasDirectRecursionWithoutGuard(store.proc1));

const isRunning = computed(() => store.status === "RUNNING");
const commandCount = computed(() => store.programLength);
const maxCommands = computed(() => level.value?.maxCommands ?? 0);
const canAddMore = computed(() => commandCount.value < maxCommands.value);

function hasContainerBlock(blocks: readonly ProgramBlock[]): boolean {
  return blocks.some((b) => {
    if (b.type === "LOOP" || b.type === "WHILE") {
      return true;
    }
    if (b.type === "IF_ELSE") {
      return true;
    }
    return false;
  });
}

const showTargetBadge = computed(
  () => showProc1.value || hasContainerBlock(program.value) || hasContainerBlock(proc1.value),
);

const isMainRootFocused = computed(
  () => focusedRoot.value === "main" && focusedContainerId.value === null,
);

const isProc1RootFocused = computed(
  () => focusedRoot.value === "proc1" && focusedContainerId.value === null,
);

watch(
  () => store.currentLevelId,
  () => {
    focusedRoot.value = "main";
    focusedContainerId.value = null;
  },
);

watch(
  [() => store.program, () => store.proc1, showProc1],
  () => {
    if (focusedRoot.value === "proc1" && !showProc1.value) {
      focusedRoot.value = "main";
      focusedContainerId.value = null;
      return;
    }
    if (focusedContainerId.value) {
      const targetTree = focusedRoot.value === "proc1" ? store.proc1 : store.program;
      if (!findBlockById(targetTree, focusedContainerId.value)) {
        focusedContainerId.value = null;
      }
    }
  },
  { deep: true },
);

function showLimitToast() {
  try {
    const toast = useToast();
    toast.add({
      title: tLabel("editor.limitReached"),
      description: tLabel("editor.limitDesc"),
      color: "warning",
      icon: "i-ph-warning-circle",
    });
  } catch {
    // Toast is unavailable in standalone unit tests
  }
}

function onAddMain(evt: SortableEvent) {
  if (store.programLength > maxCommands.value && evt.newIndex !== undefined) {
    showLimitToast();
    if (!store.revertLastHistoryEntry()) {
      const next = [...program.value];
      next.splice(evt.newIndex, 1);
      program.value = next;
    }
  }
}

function onAddProc1(evt: SortableEvent) {
  if (store.programLength > maxCommands.value && evt.newIndex !== undefined) {
    showLimitToast();
    if (!store.revertLastHistoryEntry()) {
      const next = [...proc1.value];
      next.splice(evt.newIndex, 1);
      proc1.value = next;
    }
  }
}

function onDragStart(evt: SortableEvent) {
  isDragging.value = true;
  draggedIndex.value = evt.oldIndex ?? null;
}

function onDragEnd() {
  isDragging.value = false;
  draggedIndex.value = null;
}

function removeBlock(id: string) {
  if (focusedContainerId.value === id) {
    focusedContainerId.value = null;
  }
  store.removeCommand(id);
}

function focusRoot(root: "main" | "proc1") {
  focusedRoot.value = root;
  focusedContainerId.value = null;
}

function focusContainer(root: "main" | "proc1", id: string, toggle = true) {
  if (toggle && focusedRoot.value === root && focusedContainerId.value === id) {
    focusedContainerId.value = null;
  } else {
    focusedRoot.value = root;
    focusedContainerId.value = id;
  }
}

function ensureContainerFocus(root: "main" | "proc1", id: string) {
  focusContainer(root, id, false);
}

function cloneBlock(token: PaletteToken): ProgramBlock {
  return createProgramBlock(token);
}

function addBlock(token: PaletteToken) {
  if (!canAddMore.value) {
    showLimitToast();
    return;
  }
  const inserted = store.insertBlock(token, {
    root: focusedRoot.value,
    containerId: focusedContainerId.value,
  });
  if (!inserted) {
    showLimitToast();
  }
}

function handleEditorKeydown(event: KeyboardEvent) {
  if (isRunning.value || (!event.ctrlKey && !event.metaKey) || event.altKey) {
    return;
  }

  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable)
  ) {
    return;
  }

  const key = event.key.toLowerCase();
  if (key === "z" && !event.shiftKey) {
    event.preventDefault();
    store.undo();
  } else if ((key === "z" && event.shiftKey) || (key === "y" && !event.shiftKey)) {
    event.preventDefault();
    store.redo();
  }
}

useEventListener(
  typeof window !== "undefined" ? window : undefined,
  "keydown",
  handleEditorKeydown,
);

function getToolboxIcon(entry: PaletteToken): string {
  switch (entry) {
    case "MOVE":
    case "TURN_L":
    case "TURN_R":
    case "JUMP":
    case "LIGHT":
      return commandConfig.value[entry].icon;
    case "LOOP":
    case "LOOP_VAR":
    case "WHILE":
      return "i-ph-repeat-bold";
    case "IF_RUNE":
    case "IF_ELSE":
    case "IF_COMPARE":
    case "IF_WORD":
    case "BOOL_OPS":
      return "i-ph-git-fork-bold";
    case "VAR_SET":
    case "VAR_CHANGE":
      return "i-ph-sliders-horizontal-bold";
    case "VAR_READ":
      return "i-ph-scan-bold";
    case "VAR_DIV2":
      return "i-ph-divide-bold";
    case "INPUT_ASK":
      return "i-ph-keyboard-bold";
    case "INPUT_LISTEN":
      return "i-ph-microphone-bold";
    case "OUTPUT_SAY":
      return "i-ph-speaker-high-bold";
    case "PROC_1":
    case "PROC_1_ARG":
      return "i-ph-function-bold";
  }
}

function getToolboxFamily(entry: PaletteToken): RuneFamily {
  if (entry === "LOOP" || entry === "LOOP_VAR" || entry === "WHILE") return "loop";
  if (entry === "IF_RUNE" || entry === "IF_ELSE" || entry === "IF_COMPARE" || entry === "IF_WORD") {
    return "condition";
  }
  if (entry === "PROC_1" || entry === "PROC_1_ARG") return "procedure";
  return "sequence";
}

function getToolboxLabel(entry: PaletteToken): string {
  return tLabel(`editor.blocks.${entry}`);
}

function getToolboxSurfaceClass(entry: PaletteToken): string {
  if (entry === "LOOP" || entry === "LOOP_VAR" || entry === "WHILE") {
    return "bg-[#181D2E] border-rune-amber";
  }
  if (entry === "IF_RUNE" || entry === "IF_ELSE" || entry === "IF_COMPARE" || entry === "IF_WORD") {
    return "bg-[#181D2E] border-rune-violet";
  }
  if (entry === "PROC_1" || entry === "PROC_1_ARG") {
    return "bg-[#181D2E] border-rune-emerald";
  }
  if (
    entry === "VAR_SET" ||
    entry === "VAR_CHANGE" ||
    entry === "VAR_READ" ||
    entry === "VAR_DIV2"
  ) {
    return "bg-[#181D2E] border-emerald-400/70";
  }
  if (entry === "INPUT_ASK" || entry === "INPUT_LISTEN" || entry === "OUTPUT_SAY") {
    return "bg-[#181D2E] border-sky-400/70";
  }
  return "bg-[#181D2E] border-rune-mint";
}
</script>

<template>
  <div v-if="level" class="flex flex-col gap-2 h-full min-h-0">
    <!-- Zone Programme Principal Toolbar -->
    <div class="flex flex-wrap items-center justify-end gap-2">
      <!-- Right: grouped tools + counter -->
      <div class="flex items-center gap-2">
        <div
          class="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0E111B]/60 border border-[#252E4C]/80"
          role="toolbar"
          aria-label="Editor history"
        >
          <button
            type="button"
            data-testid="editor-undo"
            :aria-label="tLabel('editor.undo')"
            :title="`${tLabel('editor.undo')} (Ctrl+Z)`"
            :disabled="isRunning || !store.canUndo"
            class="editor-tool-btn min-w-[28px] min-h-[26px] max-sm:min-h-9 max-sm:min-w-9 px-1.5 rounded-md text-stone-200 hover:text-mint-200 hover:bg-[#181D2E] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer transition-colors"
            @click="store.undo()"
          >
            <UIcon name="i-ph-arrow-u-up-left-bold" class="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid="editor-redo"
            :aria-label="tLabel('editor.redo')"
            :title="`${tLabel('editor.redo')} (Ctrl+Y)`"
            :disabled="isRunning || !store.canRedo"
            class="editor-tool-btn min-w-[28px] min-h-[26px] max-sm:min-h-9 max-sm:min-w-9 px-1.5 rounded-md text-stone-200 hover:text-mint-200 hover:bg-[#181D2E] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer transition-colors"
            @click="store.redo()"
          >
            <UIcon name="i-ph-arrow-u-up-right-bold" class="w-3.5 h-3.5" />
          </button>
          <div class="w-px h-4 bg-[#252E4C] mx-0.5" />
          <button
            type="button"
            data-testid="editor-clear"
            :aria-label="tLabel('editor.clear')"
            :title="tLabel('editor.clear')"
            :disabled="isRunning || commandCount === 0"
            class="editor-tool-btn min-w-[28px] min-h-[26px] max-sm:min-h-9 max-sm:min-w-9 px-1.5 rounded-md text-stone-300 hover:text-red-300 hover:bg-[#181D2E] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer transition-colors"
            @click="store.clearProgram()"
          >
            <UIcon name="i-ph-trash-bold" class="w-3.5 h-3.5" />
          </button>
        </div>

        <div class="flex items-center gap-1.5">
          <span
            v-if="level.parCommands"
            data-testid="par-commands-badge"
            class="px-1.5 py-0.5 rounded-md bg-[#0E111B] border border-[#252E4C] text-[9px] font-mono font-bold text-stone-400 uppercase tracking-wider tabular-nums"
          >
            Par {{ level.parCommands }}
          </span>
          <div
            class="px-2 py-0.5 rounded-md bg-[#0E111B] border text-xs font-mono font-bold tabular-nums transition-colors"
            :class="
              canAddMore ? 'border-mint-300/30 text-mint-300' : 'border-amber-400/40 text-amber-400'
            "
          >
            {{ commandCount }}<span class="text-stone-500 font-normal">/</span>{{ maxCommands }}
          </div>
        </div>
      </div>
    </div>

    <!-- Main Programme & Docked PROC 1 Workspace -->
    <div
      class="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5"
      :class="
        isHorizontal
          ? showProc1
            ? 'grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-2.5'
            : 'grid grid-cols-1 gap-2.5'
          : 'flex flex-col gap-2.5'
      "
    >
      <div
        data-testid="main-panel"
        class="stone-well p-2 overflow-y-auto custom-scrollbar relative transition-colors duration-150"
        :class="[
          isHorizontal ? 'min-h-[60px] max-h-[112px]' : 'flex-1 min-h-[72px] sm:min-h-[120px]',
          isDragging ? 'border-mint-300/60' : '',
          isMainRootFocused && showTargetBadge ? 'ring-1 ring-mint-300/45' : '',
        ]"
        @click="focusRoot('main')"
      >
        <VueDraggable
          v-model="program"
          group="program"
          :animation="200"
          handle=".drag-handle"
          class="min-h-full"
          :class="
            isHorizontal
              ? 'flex flex-wrap items-start gap-2'
              : 'flex flex-wrap items-start gap-2 lg:flex-col lg:items-stretch'
          "
          @add="onAddMain"
          @start="onDragStart"
          @end="onDragEnd"
        >
          <ProgramBlockComponent
            v-for="(block, index) in program"
            :key="block.id"
            :block="block"
            :index="index"
            :is-dragging="isDragging"
            :dragged-index="draggedIndex"
            :current-command-index="store.currentCommandIndex"
            :active-block-id="activeBlockId"
            :focused-container-id="focusedRoot === 'main' ? focusedContainerId : null"
            :max-commands="maxCommands"
            :command-config="commandConfig"
            @remove="removeBlock"
            @update:children="updateBlockChildren(index, $event)"
            @update:block="updateBlockItem(index, $event)"
            @focus-container="focusContainer('main', $event)"
            @ensure-focus-container="ensureContainerFocus('main', $event)"
          />

          <div
            v-if="program.length === 0"
            class="flex-1 flex items-center justify-center py-4 text-stone-400"
          >
            <p class="text-[11px] font-mono tracking-wide text-center text-stone-400 px-3">
              {{ tLabel("editor.emptyHint") }}
            </p>
          </div>
        </VueDraggable>
      </div>

      <!-- Docked Procedure P1 (PROC 1) Slot -->
      <section
        v-if="showProc1"
        data-testid="proc1-panel"
        class="p-2.5 rounded-lg border-2 bg-[#0C1815]/90 transition-colors duration-150 flex flex-col gap-2"
        :class="
          isProc1RootFocused
            ? 'border-emerald-400/75 ring-1 ring-emerald-400/50'
            : 'border-emerald-500/35'
        "
        @click="focusRoot('proc1')"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            data-testid="proc1-header"
            class="flex items-center gap-2 text-[11px] font-display font-bold uppercase tracking-[0.16em] text-emerald-300 cursor-pointer max-sm:min-h-11 max-sm:px-2"
            @click.stop="focusRoot('proc1')"
          >
            <RuneMedallion family="procedure" size="sm" />
            <span>{{ tLabel("editor.proc1") }}</span>
            <span
              v-if="isProc1RootFocused"
              class="px-1.5 py-0.5 rounded-md bg-emerald-400/20 border border-emerald-400/60 font-mono text-[9px] text-emerald-200 tracking-wider"
            >
              {{ tLabel("editor.targetSlot") }}
            </span>
          </button>

          <span
            data-testid="step-budget-pill"
            class="px-2 py-0.5 rounded-md bg-[#0E111B] border border-emerald-500/30 font-mono text-[10px] text-emerald-200/90 tabular-nums"
          >
            {{ tLabel("editor.stepBudget", { maxSteps: MAX_STEPS, maxDepth: MAX_DEPTH }) }}
          </span>
        </div>

        <div
          v-if="hasUncheckedRecursion"
          data-testid="recursion-warning"
          class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-500/10 border border-amber-400/45 text-amber-200 text-[11px] font-mono"
        >
          <UIcon name="i-ph-warning-bold" class="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>{{ tLabel("editor.recursionWarning") }}</span>
        </div>

        <VueDraggable
          v-model="proc1"
          group="program"
          :animation="200"
          handle=".drag-handle"
          class="min-h-[60px] p-2 rounded-lg bg-[#0E111B] border-2 border-[#252E4C] border-l-2 border-l-emerald-400/80"
          :class="
            isHorizontal
              ? 'max-h-[112px] overflow-y-auto flex flex-wrap items-start gap-2'
              : 'flex flex-col gap-2'
          "
          @add="onAddProc1"
          @start="onDragStart"
          @end="onDragEnd"
        >
          <ProgramBlockComponent
            v-for="(block, index) in proc1"
            :key="block.id"
            :block="block"
            :index="index"
            :is-dragging="isDragging"
            :dragged-index="draggedIndex"
            :active-block-id="activeBlockId"
            :focused-container-id="focusedRoot === 'proc1' ? focusedContainerId : null"
            :max-commands="maxCommands"
            :command-config="commandConfig"
            @remove="removeBlock"
            @update:children="updateProc1Children(index, $event)"
            @update:block="updateProc1Item(index, $event)"
            @focus-container="focusContainer('proc1', $event)"
            @ensure-focus-container="ensureContainerFocus('proc1', $event)"
          />

          <p
            v-if="proc1.length === 0"
            class="text-[11px] font-mono text-emerald-200/60 text-center py-3"
          >
            {{ tLabel("editor.proc1Hint") }}
          </p>
        </VueDraggable>
      </section>
    </div>

    <!-- Decorative divider -->
    <div class="flex items-center gap-2 py-0.5" aria-hidden="true">
      <div class="flex-1 h-px bg-gradient-to-r from-transparent via-[#252E4C] to-[#252E4C]" />
      <UIcon name="i-ph-diamond-fill" class="w-2 h-2 text-stone-600 shrink-0" />
      <div class="flex-1 h-px bg-gradient-to-l from-transparent via-[#252E4C] to-[#252E4C]" />
    </div>

    <!-- Toolbox - Available Algorithmic Runes -->
    <div>
      <div class="flex items-center justify-between gap-2 mb-2 px-0.5">
        <h3
          class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-[var(--world-accent,#8ce5c6)] flex items-center gap-1.5"
        >
          <span
            class="flex items-center justify-center w-4 h-4 rounded bg-[var(--world-accent,#8ce5c6)]/10 border border-[var(--world-accent,#8ce5c6)]/20"
          >
            <UIcon name="i-ph-stack-fill" class="w-2.5 h-2.5" />
          </span>
          {{ tLabel("editor.toolbox") }}
        </h3>
        <span class="text-[9px] font-mono font-bold text-stone-500 tabular-nums">
          {{ availableBlocks.length }}
        </span>
      </div>

      <div class="p-2 rounded-lg bg-[#0E111B]/40 border border-[#252E4C]/50">
        <VueDraggable
          :model-value="availableBlocks"
          :group="{ name: 'program', pull: 'clone', put: false }"
          :sort="false"
          :clone="cloneBlock"
          class="flex flex-wrap gap-1.5"
        >
          <button
            v-for="(command, idx) in availableBlocks"
            :key="command"
            type="button"
            :data-tour="`toolbox-${command}`"
            :disabled="!canAddMore"
            class="stone-chip toolbox-rune-btn flex flex-col items-center justify-center gap-1 px-2.5 py-2 min-h-[44px] min-w-[72px] rounded-md font-mono font-bold uppercase text-[9px] tracking-wider relative max-sm:min-h-[40px] max-sm:min-w-[64px] max-sm:px-2 max-sm:py-1.5 max-sm:text-[8px] max-sm:tracking-normal"
            :class="[
              getToolboxSurfaceClass(command),
              !canAddMore
                ? 'opacity-40 cursor-not-allowed grayscale'
                : 'hover:brightness-110 group cursor-pointer',
            ]"
            :style="{ '--stagger-index': idx }"
            @click="addBlock(command)"
          >
            <div class="flex items-center gap-1">
              <RuneMedallion
                :family="getToolboxFamily(command)"
                class="toolbox-medallion"
                size="sm"
              />
              <UIcon :name="getToolboxIcon(command)" class="w-3.5 h-3.5 text-stone-100" />
            </div>
            <span
              class="text-stone-200 group-hover:text-white transition-colors leading-tight text-center"
            >
              {{ getToolboxLabel(command) }}
            </span>
          </button>
        </VueDraggable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.toolbox-rune-btn,
.editor-tool-btn {
  transition:
    transform 160ms var(--ease-out),
    opacity 150ms ease,
    border-color 150ms ease,
    color 150ms ease,
    background-color 150ms ease;
}

.toolbox-rune-btn:not(:disabled):active,
.editor-tool-btn:not(:disabled):active {
  transform: scale(0.97);
}

.toolbox-rune-btn .toolbox-medallion {
  transition: transform 150ms var(--ease-out);
}

/* Staggered entrance for toolbox runes */
@starting-style {
  .toolbox-rune-btn {
    opacity: 0;
    transform: translateY(6px) scale(0.96);
  }
}

.toolbox-rune-btn {
  animation: toolbox-rune-enter 280ms var(--ease-out) both;
  animation-delay: calc(var(--stagger-index, 0) * 30ms);
}

@keyframes toolbox-rune-enter {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (hover: hover) and (pointer: fine) {
  .toolbox-rune-btn:not(:disabled):hover {
    transform: translateY(-2px);
  }

  .toolbox-rune-btn:not(:disabled):hover .toolbox-medallion {
    transform: scale(1.06);
  }

  .toolbox-rune-btn:not(:disabled):hover :deep(.rune-medallion__glow) {
    opacity: 0.6;
  }

  .toolbox-rune-btn:not(:disabled):active {
    transform: scale(0.97);
  }
}

@media (prefers-reduced-motion: reduce) {
  .toolbox-rune-btn,
  .editor-tool-btn,
  .toolbox-rune-btn .toolbox-medallion {
    transition:
      opacity 150ms ease,
      color 150ms ease,
      border-color 150ms ease,
      background-color 150ms ease;
    animation: none;
  }

  .toolbox-rune-btn:not(:disabled):hover,
  .toolbox-rune-btn:not(:disabled):active,
  .editor-tool-btn:not(:disabled):active,
  .toolbox-rune-btn:not(:disabled):hover .toolbox-medallion {
    transform: none;
  }

  @starting-style {
    .toolbox-rune-btn {
      opacity: 0;
      transform: none;
    }
  }
}
</style>
