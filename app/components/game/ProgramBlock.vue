<script setup lang="ts">
import type { SortableEvent } from "sortablejs";
import type { BlockType, Command, ProgramBlock } from "#shared/schemas/level.zod";
import type { RuneGlyph } from "#shared/schemas/world.zod";
import { computed } from "vue";
import { VueDraggable } from "vue-draggable-plus";
import { LEGACY_COLOR_TO_RUNE } from "#shared/schemas/level.zod";
import { useSafeI18n } from "~/composables/useLocalize";
import { useGameStore } from "~/stores/game";
import RuneMedallion from "./RuneMedallion.vue";

export interface CommandConfigItem {
  label: string;
  icon: string;
  color: string;
  neon: string;
  bgGradient?: string;
}

const props = defineProps<{
  block: ProgramBlock;
  index: number;
  isDragging?: boolean;
  draggedIndex?: number | null;
  currentCommandIndex?: number;
  activeBlockId?: string | null;
  focusedContainerId?: string | null;
  maxCommands?: number;
  commandConfig: Record<Command, CommandConfigItem>;
}>();

const emit = defineEmits<{
  (e: "remove", id: string): void;
  (e: "update:children", children: ProgramBlock[]): void;
  (e: "update:block", block: ProgramBlock): void;
  (e: "focus-container", id: string): void;
  (e: "ensure-focus-container", id: string): void;
}>();

const store = useGameStore();

const { t } = useSafeI18n({
  "editor.limitReached": "Limite atteinte",
  "toasts.limitReachedDesc": "Tu ne peux utiliser que {limit} commandes maximum !",
  "editor.targetSlot": "Cible",
  "editor.runes.circle": "Cercle",
  "editor.runes.triangle": "Triangle",
  "editor.runes.diamond": "Diamant",
  "editor.runes.hexagon": "Hexagone",
  "editor.decreaseLoop": "Réduire les répétitions",
  "editor.increaseLoop": "Augmenter les répétitions",
});

const RUNE_ORDER: RuneGlyph[] = ["circle", "triangle", "diamond", "hexagon"];

const RUNE_META: Record<RuneGlyph, { symbol: string; activeClass: string; inactiveClass: string }> =
  {
    circle: {
      symbol: "○",
      activeClass:
        "text-red-200 border-red-400 bg-red-500/25 shadow-[0_0_8px_rgba(248,113,113,0.35)]",
      inactiveClass:
        "text-stone-400 border-[#252E4C] bg-[#0E111B]/80 hover:border-red-400/50 hover:text-red-200",
    },
    triangle: {
      symbol: "△",
      activeClass:
        "text-sky-200 border-sky-400 bg-sky-500/25 shadow-[0_0_8px_rgba(56,189,248,0.35)]",
      inactiveClass:
        "text-stone-400 border-[#252E4C] bg-[#0E111B]/80 hover:border-sky-400/50 hover:text-sky-200",
    },
    diamond: {
      symbol: "◇",
      activeClass:
        "text-emerald-200 border-emerald-400 bg-emerald-500/25 shadow-[0_0_8px_rgba(52,211,153,0.35)]",
      inactiveClass:
        "text-stone-400 border-[#252E4C] bg-[#0E111B]/80 hover:border-emerald-400/50 hover:text-emerald-200",
    },
    hexagon: {
      symbol: "⬡",
      activeClass:
        "text-amber-200 border-amber-400 bg-amber-500/25 shadow-[0_0_8px_rgba(251,191,36,0.35)]",
      inactiveClass:
        "text-stone-400 border-[#252E4C] bg-[#0E111B]/80 hover:border-amber-400/50 hover:text-amber-200",
    },
  };

const children = computed({
  get: () => props.block.children || [],
  set: (value) => emit("update:children", value),
});

const isIfRune = computed(() => {
  const blockType: string = props.block.type;
  return blockType === "IF_RUNE" || blockType === "IF_COLOR";
});

const isContainer = computed(() => props.block.type === "LOOP" || isIfRune.value);

const isFocusedContainer = computed(
  () => isContainer.value && props.focusedContainerId === props.block.id,
);

const isActive = computed(() => {
  if (props.activeBlockId !== undefined && props.activeBlockId !== null) {
    return props.activeBlockId === props.block.id;
  }
  return props.currentCommandIndex === props.index;
});

const clampedIterations = computed(() => Math.max(1, Math.min(9, props.block.iterations ?? 2)));

const resolvedRune = computed<RuneGlyph>(() => {
  if (props.block.conditionRune) return props.block.conditionRune;
  if (props.block.conditionColor && props.block.conditionColor in LEGACY_COLOR_TO_RUNE) {
    return LEGACY_COLOR_TO_RUNE[props.block.conditionColor] ?? "circle";
  }
  return "circle";
});

const commandMedallionFamily = computed<"sequence" | "procedure">(() =>
  props.block.command === "P1" ? "procedure" : "sequence",
);

const blockSurfaceClass = computed(() => {
  if (props.block.command && props.commandConfig[props.block.command]) {
    const cfg = props.commandConfig[props.block.command];
    return `bg-[#181D2E] ${cfg.neon}`;
  }
  if (props.block.type === "LOOP") {
    return "bg-[#181D2E] border-rune-amber";
  }
  return "bg-[#181D2E] border-rune-violet";
});

function showLimitToast(limit: number) {
  try {
    const toast = useToast();
    toast.add({
      title: t("editor.limitReached"),
      description: t("toasts.limitReachedDesc", { limit }),
      color: "warning",
      icon: "i-ph-warning-circle",
    });
  } catch {
    // Toast is unavailable in standalone unit tests
  }
}

function onAdd(evt: SortableEvent) {
  const limit = props.maxCommands ?? store.currentLevel?.maxCommands;
  if (limit !== undefined && store.programLength > limit && evt.newIndex !== undefined) {
    if (!store.revertLastHistoryEntry()) {
      const trimmed = [...children.value];
      trimmed.splice(evt.newIndex, 1);
      children.value = trimmed;
    }
    showLimitToast(limit);
  }
}

function selectRune(rune: RuneGlyph) {
  const updated: ProgramBlock = {
    ...props.block,
    type: "IF_RUNE" as BlockType,
    conditionRune: rune,
  };
  emit("update:block", updated);
}

function adjustIterations(delta: number) {
  const current = clampedIterations.value;
  const next = Math.max(1, Math.min(9, current + delta));
  const updated: ProgramBlock = { ...props.block, iterations: next };
  emit("update:block", updated);
}

function handleContainerFocus() {
  if (isContainer.value) {
    // eslint-disable-next-line vue/custom-event-name-casing
    emit("focus-container", props.block.id);
  }
}

function handleContainerEnsureFocus() {
  if (isContainer.value) {
    // eslint-disable-next-line vue/custom-event-name-casing
    emit("ensure-focus-container", props.block.id);
  }
}

function forwardFocusContainer(id: string) {
  // eslint-disable-next-line vue/custom-event-name-casing
  emit("focus-container", id);
}

function forwardEnsureFocusContainer(id: string) {
  // eslint-disable-next-line vue/custom-event-name-casing
  emit("ensure-focus-container", id);
}

function updateChildChildren(childIdx: number, val: ProgramBlock[]) {
  const next = [...children.value];
  const current = next[childIdx];
  if (current) {
    next[childIdx] = { ...current, children: val };
    children.value = next;
  }
}

function updateChildBlock(childIdx: number, val: ProgramBlock) {
  const next = [...children.value];
  next[childIdx] = val;
  children.value = next;
}
</script>

<template>
  <div
    class="stone-chip program-block-card flex flex-col p-2 rounded-md cursor-move group relative min-h-[40px] min-w-0"
    :data-focused-container="isFocusedContainer ? 'true' : undefined"
    :class="[
      blockSurfaceClass,
      isDragging && draggedIndex === index ? 'opacity-50 scale-95' : 'hover:brightness-110',
      isActive
        ? 'ring-2 ring-mint-300 shadow-[0_0_16px_rgba(140,229,198,0.35)] scale-[1.02] z-20'
        : '',
      !isActive && isFocusedContainer && block.type === 'LOOP'
        ? 'ring-2 ring-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.32)] z-10'
        : '',
      !isActive && isFocusedContainer && isIfRune
        ? 'ring-2 ring-violet-400 shadow-[0_0_16px_rgba(192,132,252,0.32)] z-10'
        : '',
    ]"
  >
    <!-- Step number badge -->
    <div
      class="absolute -top-1.5 -left-1.5 w-4 h-4 bg-[#181D2E] border border-[#0B0E17] rounded-full flex items-center justify-center font-mono text-[8px] font-bold text-stone-100 shadow z-10"
    >
      {{ index + 1 }}
    </div>

    <!-- Drag handle -->
    <div
      class="absolute top-1.5 right-1.5 drag-handle cursor-grab active:cursor-grabbing text-stone-400 hover:text-mint-300 p-0.5 transition-colors z-10"
    >
      <UIcon name="i-ph-dots-six-vertical-bold" class="w-3.5 h-3.5" />
    </div>

    <!-- Delete button -->
    <button
      type="button"
      aria-label="Remove block"
      class="program-block-delete absolute -top-1.5 -right-1.5 w-5 h-5 sm:w-4 sm:h-4 bg-red-600/95 hover:bg-red-500 border border-[#0B0E17] text-white rounded-full flex items-center justify-center opacity-80 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 shadow z-30 cursor-pointer"
      @click.stop="emit('remove', block.id)"
    >
      <UIcon name="i-ph-x-bold" class="w-2.5 h-2.5" />
    </button>

    <!-- Block Content -->
    <div class="flex flex-col flex-1 pl-1 min-w-0">
      <!-- Standard / Procedure Call Command -->
      <template v-if="block.type === 'COMMAND' && block.command && commandConfig[block.command]">
        <div class="flex items-center gap-2 py-0.5 pr-5">
          <RuneMedallion :family="commandMedallionFamily" :active="isActive" size="sm" />
          <UIcon
            :name="commandConfig[block.command].icon"
            class="w-4 h-4 text-stone-100 shrink-0"
          />
          <span
            class="font-mono font-bold uppercase text-[10px] tracking-wider text-stone-100 leading-none truncate"
          >
            {{ commandConfig[block.command].label }}
          </span>
        </div>
      </template>

      <!-- LOOP Container Block -->
      <template v-else-if="block.type === 'LOOP'">
        <div
          class="flex flex-wrap items-center justify-between gap-2 mb-1.5 py-0.5 pr-5 cursor-pointer"
          @click.stop="handleContainerFocus"
        >
          <div class="flex items-center gap-1.5 min-w-0">
            <RuneMedallion
              family="loop"
              :iterations="clampedIterations"
              :active="isActive"
              size="sm"
            />
            <span class="font-mono font-bold uppercase text-[10px] tracking-wider text-amber-200">
              REPEAT {{ clampedIterations }}x
            </span>
            <span
              v-if="isFocusedContainer"
              class="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/60 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-200"
            >
              {{ t("editor.targetSlot") }}
            </span>
          </div>

          <div class="flex items-center gap-1.5">
            <!-- Glowing pip bar mirroring iterations (1..9) -->
            <div
              class="flex items-center gap-0.5 px-1.5 py-1 rounded bg-[#0E111B]/80 border border-[#0B0E17]"
              aria-hidden="true"
            >
              <span
                v-for="pip in clampedIterations"
                :key="pip"
                data-testid="loop-pip"
                class="loop-ember-pip w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(245,158,11,0.85)]"
              />
            </div>

            <!-- Touch-friendly - / + iteration steppers -->
            <div class="flex items-center gap-1">
              <button
                type="button"
                data-testid="loop-dec"
                :aria-label="t('editor.decreaseLoop')"
                :disabled="clampedIterations <= 1"
                class="block-control-btn min-w-[36px] min-h-[36px] sm:min-w-[24px] sm:min-h-[24px] rounded bg-[#0E111B]/90 border border-amber-500/45 text-amber-200 hover:border-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono font-bold leading-none flex items-center justify-center cursor-pointer"
                @click.stop="adjustIterations(-1)"
              >
                -
              </button>
              <button
                type="button"
                data-testid="loop-inc"
                :aria-label="t('editor.increaseLoop')"
                :disabled="clampedIterations >= 9"
                class="block-control-btn min-w-[36px] min-h-[36px] sm:min-w-[24px] sm:min-h-[24px] rounded bg-[#0E111B]/90 border border-amber-500/45 text-amber-200 hover:border-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono font-bold leading-none flex items-center justify-center cursor-pointer"
                @click.stop="adjustIterations(1)"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <!-- Nested Draggable with left vertical bracket rail -->
        <div
          class="rounded-lg transition-colors duration-150"
          :class="isFocusedContainer ? 'ring-1 ring-amber-400/70 bg-amber-400/5' : ''"
          @click.stop="handleContainerEnsureFocus"
        >
          <VueDraggable
            v-model="children"
            group="program"
            :animation="200"
            handle=".drag-handle"
            class="w-full min-h-[36px] p-1.5 bg-[#0E111B]/80 rounded-lg border border-[#252E4C] border-l-2 border-l-amber-400/80 flex flex-col gap-1.5"
            @add="onAdd"
          >
            <div v-for="(child, childIdx) in children" :key="child.id">
              <ProgramBlock
                :block="child"
                :index="childIdx"
                :active-block-id="activeBlockId"
                :focused-container-id="focusedContainerId"
                :max-commands="maxCommands"
                :command-config="commandConfig"
                @remove="emit('remove', $event)"
                @update:children="updateChildChildren(childIdx, $event)"
                @update:block="updateChildBlock(childIdx, $event)"
                @focus-container="forwardFocusContainer"
                @ensure-focus-container="forwardEnsureFocusContainer"
              />
            </div>
          </VueDraggable>
        </div>
      </template>

      <!-- IF_RUNE Container Block -->
      <template v-else-if="isIfRune">
        <div
          class="flex flex-wrap items-center justify-between gap-2 mb-1.5 py-0.5 pr-5 cursor-pointer"
          @click.stop="handleContainerFocus"
        >
          <div class="flex items-center gap-1.5 min-w-0">
            <RuneMedallion family="condition" :active="isActive" size="sm" />
            <span class="font-mono font-bold uppercase text-[10px] tracking-wider text-violet-200">
              IF {{ resolvedRune }}
            </span>
            <span
              v-if="isFocusedContainer"
              class="px-1.5 py-0.5 rounded bg-violet-400/20 border border-violet-400/60 font-mono text-[9px] font-bold uppercase tracking-wider text-violet-200"
            >
              {{ t("editor.targetSlot") }}
            </span>
          </div>

          <!-- Interactive 4-rune geometric selector -->
          <div
            class="flex flex-wrap items-center gap-1 min-w-0"
            role="group"
            aria-label="Condition rune selector"
          >
            <button
              v-for="rune in RUNE_ORDER"
              :key="rune"
              type="button"
              :data-testid="`rune-select-${rune}`"
              :aria-pressed="resolvedRune === rune"
              :aria-label="t(`editor.runes.${rune}`)"
              :title="t(`editor.runes.${rune}`)"
              class="block-control-btn min-w-[36px] min-h-[36px] sm:min-w-[24px] sm:min-h-[24px] px-1 rounded border text-xs font-bold leading-none flex items-center justify-center cursor-pointer"
              :class="
                resolvedRune === rune ? RUNE_META[rune].activeClass : RUNE_META[rune].inactiveClass
              "
              @click.stop="selectRune(rune)"
            >
              {{ RUNE_META[rune].symbol }}
            </button>
          </div>
        </div>

        <!-- Nested Draggable with left vertical bracket rail -->
        <div
          class="rounded-lg transition-colors duration-150"
          :class="isFocusedContainer ? 'ring-1 ring-violet-400/70 bg-violet-400/5' : ''"
          @click.stop="handleContainerEnsureFocus"
        >
          <VueDraggable
            v-model="children"
            group="program"
            :animation="200"
            handle=".drag-handle"
            class="w-full min-h-[36px] p-1.5 bg-[#0E111B]/80 rounded-lg border border-[#252E4C] border-l-2 border-l-violet-400/80 flex flex-col gap-1.5"
            @add="onAdd"
          >
            <div v-for="(child, childIdx) in children" :key="child.id">
              <ProgramBlock
                :block="child"
                :index="childIdx"
                :active-block-id="activeBlockId"
                :focused-container-id="focusedContainerId"
                :max-commands="maxCommands"
                :command-config="commandConfig"
                @remove="emit('remove', $event)"
                @update:children="updateChildChildren(childIdx, $event)"
                @update:block="updateChildBlock(childIdx, $event)"
                @focus-container="forwardFocusContainer"
                @ensure-focus-container="forwardEnsureFocusContainer"
              />
            </div>
          </VueDraggable>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.program-block-card {
  transition:
    transform 160ms var(--ease-out),
    opacity 160ms var(--ease-out),
    border-color 150ms ease,
    box-shadow 150ms ease;
}

.program-block-delete {
  transition:
    opacity 150ms var(--ease-out),
    background-color 150ms ease,
    transform 150ms var(--ease-out);
}

.program-block-delete:active,
.block-control-btn:not(:disabled):active {
  transform: scale(0.95);
}

.block-control-btn {
  transition:
    transform 150ms var(--ease-out),
    border-color 150ms ease,
    color 150ms ease,
    background-color 150ms ease;
}

.loop-ember-pip {
  transition:
    transform 140ms var(--ease-out),
    opacity 140ms var(--ease-out);
}

@starting-style {
  .program-block-card {
    opacity: 0;
    transform: scale(0.95);
  }

  .loop-ember-pip {
    opacity: 0;
    transform: scale(0.9);
  }
}

@media (prefers-reduced-motion: reduce) {
  .program-block-card,
  .program-block-delete,
  .block-control-btn,
  .loop-ember-pip {
    transition:
      opacity 150ms ease,
      border-color 150ms ease,
      background-color 150ms ease;
  }

  .program-block-card,
  .program-block-delete:active,
  .block-control-btn:not(:disabled):active {
    transform: none;
  }

  @starting-style {
    .program-block-card,
    .loop-ember-pip {
      opacity: 0;
      transform: none;
    }
  }
}
</style>
