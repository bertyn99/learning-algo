<script setup lang="ts">
import type { SortableEvent } from "sortablejs";
import type {
  Command,
  ConditionExpr,
  CrystalSlot,
  NumberExpr,
  ProgramBlock,
  SayExpr,
} from "#shared/schemas/level.zod";
import type { RuneGlyph } from "#shared/schemas/world.zod";

type PrimitiveCommand = Exclude<Command, "P1">;
import { computed, ref } from "vue";
import { VueDraggable } from "vue-draggable-plus";
import { useLocalize, useSafeI18n } from "~/composables/useLocalize";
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
  commandConfig: Record<PrimitiveCommand, CommandConfigItem>;
}>();

const emit = defineEmits<{
  (e: "remove", id: string): void;
  (e: "update:children", children: ProgramBlock[]): void;
  (e: "update:block", block: ProgramBlock): void;
  (e: "focus-container", id: string): void;
  (e: "ensure-focus-container", id: string): void;
}>();

const store = useGameStore();
const { localize } = useLocalize();

const { t } = useSafeI18n({
  "editor.limitReached": "Limite atteinte",
  "toasts.limitReachedDesc": "Tu ne peux utiliser que {limit} commandes maximum !",
  "editor.targetSlot": "Cible",
  "editor.elseBranch": "SINON",
  "editor.runes.circle": "Cercle",
  "editor.runes.triangle": "Triangle",
  "editor.runes.diamond": "Diamant",
  "editor.runes.hexagon": "Hexagone",
  "editor.decreaseLoop": "Réduire les répétitions",
  "editor.increaseLoop": "Augmenter les répétitions",
});

const RUNE_ORDER: RuneGlyph[] = ["circle", "triangle", "diamond", "hexagon"];
const NUMERIC_SLOTS: ("A" | "B")[] = ["A", "B"];
const CRYSTAL_SLOTS: CrystalSlot[] = ["A", "B", "E"];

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

const isContainer = computed(
  () =>
    props.block.type === "LOOP" || props.block.type === "IF_ELSE" || props.block.type === "WHILE",
);

const children = computed<ProgramBlock[]>({
  get: () => {
    if (
      props.block.type === "LOOP" ||
      props.block.type === "IF_ELSE" ||
      props.block.type === "WHILE"
    ) {
      return props.block.children;
    }
    return [];
  },
  set: (value) => {
    emit("update:children", value);
  },
});

const elseChildren = computed<ProgramBlock[]>({
  get: () => (props.block.type === "IF_ELSE" ? (props.block.elseChildren ?? []) : []),
  set: (value) => {
    if (props.block.type === "IF_ELSE") {
      emit("update:block", { ...props.block, elseChildren: value });
    }
  },
});

const hasElseBranch = computed(
  () => props.block.type === "IF_ELSE" && props.block.elseChildren !== undefined,
);

const isFocusedContainer = computed(
  () => isContainer.value && props.focusedContainerId === props.block.id,
);

const isActive = computed(() => {
  if (props.activeBlockId !== undefined && props.activeBlockId !== null) {
    return props.activeBlockId === props.block.id;
  }
  return props.currentCommandIndex === props.index;
});

function formatNumberExpr(expr: NumberExpr): string {
  if (expr.kind === "literal") return String(expr.value);
  if (expr.kind === "var") return `[${expr.slot}]`;
  return "n";
}

function formatSayExpr(expr: SayExpr): string {
  if (expr.kind === "literal_num") return String(expr.value);
  if (expr.kind === "literal_word") return `"${expr.value}"`;
  if (expr.kind === "var") return `[${expr.slot}]`;
  return "n";
}

function formatCondition(cond: ConditionExpr): string {
  switch (cond.kind) {
    case "on_rune":
      return `on ${RUNE_META[cond.rune].symbol}`;
    case "on_exit":
      return "on EXIT";
    case "on_lamp":
      return cond.state === "unlit" ? "lamp OFF" : cond.state === "lit" ? "lamp ON" : "on lamp";
    case "front_clear":
      return "front clear";
    case "not":
      return `NOT (${formatCondition(cond.expr)})`;
    case "and":
      return `(${formatCondition(cond.left)} AND ${formatCondition(cond.right)})`;
    case "or":
      return `(${formatCondition(cond.left)} OR ${formatCondition(cond.right)})`;
    case "compare_num":
      return `${formatNumberExpr(cond.left)} ${cond.op} ${formatNumberExpr(cond.right)}`;
    case "compare_word": {
      const left = cond.left.kind === "literal" ? `"${cond.left.value}"` : "[E]";
      const right = cond.right.kind === "literal" ? `"${cond.right.value}"` : "[E]";
      return `${left} ${cond.op} ${right}`;
    }
  }
}

const clampedIterations = computed(() => {
  if (props.block.type !== "LOOP") return 2;
  if (props.block.count.kind === "literal") {
    return Math.max(1, Math.min(9, props.block.count.value));
  }
  return 2;
});

const loopCountLabel = computed(() => {
  if (props.block.type !== "LOOP") return "2x";
  if (props.block.count.kind === "literal") return `${clampedIterations.value}x`;
  return `${formatNumberExpr(props.block.count)}x`;
});

const resolvedRune = computed<RuneGlyph | null>(() => {
  if (props.block.type === "IF_ELSE") {
    if (props.block.condition.kind === "on_rune") return props.block.condition.rune;
    if (props.block.condition.kind === "not" && props.block.condition.expr.kind === "on_rune") {
      return props.block.condition.expr.rune;
    }
  }
  if (props.block.type === "WHILE") {
    if (props.block.condition.kind === "on_rune") return props.block.condition.rune;
    if (props.block.condition.kind === "not" && props.block.condition.expr.kind === "on_rune") {
      return props.block.condition.expr.rune;
    }
  }
  return null;
});

const blockSurfaceClass = computed(() => {
  switch (props.block.type) {
    case "COMMAND": {
      const cfg = props.commandConfig[props.block.command];
      return cfg ? `bg-[#181D2E] ${cfg.neon}` : "bg-[#181D2E]";
    }
    case "LOOP":
    case "WHILE":
      return "bg-[#181D2E] border-rune-amber";
    case "IF_ELSE":
      return "bg-[#181D2E] border-rune-violet";
    case "PROC_CALL":
      return "bg-[#181D2E] border-rune-emerald";
    case "VAR_SET":
    case "VAR_CHANGE":
    case "VAR_READ":
    case "VAR_DIV2":
      return "bg-[#181D2E] border-emerald-400/70";
    case "INPUT_ASK":
    case "INPUT_LISTEN":
    case "OUTPUT_SAY":
      return "bg-[#181D2E] border-sky-400/70";
  }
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
  if (props.block.type === "IF_ELSE") {
    const cond: ConditionExpr =
      props.block.condition.kind === "not"
        ? { kind: "not", expr: { kind: "on_rune", rune } }
        : { kind: "on_rune", rune };
    emit("update:block", { ...props.block, condition: cond });
  } else if (props.block.type === "WHILE") {
    const cond: ConditionExpr =
      props.block.condition.kind === "not"
        ? { kind: "not", expr: { kind: "on_rune", rune } }
        : { kind: "on_rune", rune };
    emit("update:block", { ...props.block, condition: cond });
  }
}

const isCompareWord = computed<boolean>(() => {
  return (
    props.block.type === "IF_ELSE" &&
    props.block.condition.kind === "compare_word" &&
    props.block.condition.right.kind === "literal"
  );
});

const compareWordValue = computed<string>(() => {
  if (
    props.block.type === "IF_ELSE" &&
    props.block.condition.kind === "compare_word" &&
    props.block.condition.right.kind === "literal"
  ) {
    return props.block.condition.right.value;
  }
  return "";
});

const compareWordOptions = computed<Array<{ value: string; label: string }>>(() => {
  const specs = store.currentLevel?.inputSpecs ?? [];
  const seen = new Set<string>();
  const out: Array<{ value: string; label: string }> = [];
  for (const spec of specs) {
    if (spec.kind === "choice") {
      for (const opt of spec.options) {
        if (!seen.has(opt.value)) {
          seen.add(opt.value);
          out.push({ value: opt.value, label: localize(opt.label) });
        }
      }
    }
  }
  return out;
});

function updateCompareWord(nextWord: string) {
  if (props.block.type !== "IF_ELSE" || props.block.condition.kind !== "compare_word") return;
  emit("update:block", {
    ...props.block,
    condition: {
      ...props.block.condition,
      right: { kind: "literal", value: nextWord },
    },
  });
}

function adjustIterations(delta: number) {
  if (props.block.type !== "LOOP") return;
  const current = clampedIterations.value;
  const next = Math.max(1, Math.min(9, current + delta));
  emit("update:block", { ...props.block, count: { kind: "literal", value: next } });
}

function cycleLoopCountSource() {
  if (props.block.type !== "LOOP") return;
  const curr = props.block.count;
  let next: NumberExpr;
  if (curr.kind === "literal") {
    next = { kind: "var", slot: "A" };
  } else if (curr.kind === "var" && curr.slot === "A") {
    next = { kind: "var", slot: "B" };
  } else if (curr.kind === "var" && curr.slot === "B") {
    next = { kind: "param" };
  } else {
    next = { kind: "literal", value: 2 };
  }
  emit("update:block", { ...props.block, count: next });
}

function cycleNumericTarget() {
  if (
    props.block.type === "VAR_SET" ||
    props.block.type === "VAR_CHANGE" ||
    props.block.type === "VAR_DIV2"
  ) {
    const idx = NUMERIC_SLOTS.indexOf(props.block.target);
    const next = NUMERIC_SLOTS[(idx + 1) % NUMERIC_SLOTS.length] ?? "A";
    emit("update:block", { ...props.block, target: next });
  }
}

function cycleCrystalTarget() {
  if (
    props.block.type === "VAR_READ" ||
    props.block.type === "INPUT_ASK" ||
    props.block.type === "INPUT_LISTEN"
  ) {
    const idx = CRYSTAL_SLOTS.indexOf(props.block.target);
    const next = CRYSTAL_SLOTS[(idx + 1) % CRYSTAL_SLOTS.length] ?? "A";
    emit("update:block", { ...props.block, target: next });
  }
}

const isSayPickerOpen = ref(false);

function isSayVarSelected(slot: CrystalSlot): boolean {
  return (
    props.block.type === "OUTPUT_SAY" &&
    props.block.value.kind === "var" &&
    props.block.value.slot === slot
  );
}

function selectSayVar(slot: CrystalSlot) {
  if (props.block.type !== "OUTPUT_SAY") return;
  emit("update:block", { ...props.block, value: { kind: "var", slot } });
  isSayPickerOpen.value = false;
}

function adjustVarLiteral(delta: number) {
  if (props.block.type === "VAR_SET" && props.block.value.kind === "literal") {
    const nextVal = Math.max(-99, Math.min(99, props.block.value.value + delta));
    emit("update:block", { ...props.block, value: { kind: "literal", value: nextVal } });
  } else if (props.block.type === "VAR_CHANGE" && props.block.delta.kind === "literal") {
    const nextVal = Math.max(1, Math.min(99, props.block.delta.value + delta));
    emit("update:block", { ...props.block, delta: { kind: "literal", value: nextVal } });
  } else if (props.block.type === "PROC_CALL" && props.block.arg?.kind === "literal") {
    const nextVal = Math.max(1, Math.min(9, props.block.arg.value + delta));
    emit("update:block", { ...props.block, arg: { kind: "literal", value: nextVal } });
  }
}

function toggleVarChangeOp() {
  if (props.block.type !== "VAR_CHANGE") return;
  emit("update:block", { ...props.block, op: props.block.op === "add" ? "sub" : "add" });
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

function updateNestedChildren(
  list: ProgramBlock[],
  childIdx: number,
  val: ProgramBlock[],
): ProgramBlock[] {
  const next = [...list];
  const current = next[childIdx];
  if (
    current &&
    (current.type === "LOOP" || current.type === "IF_ELSE" || current.type === "WHILE")
  ) {
    next[childIdx] = { ...current, children: val };
  }
  return next;
}

function updateChildChildren(childIdx: number, val: ProgramBlock[]) {
  children.value = updateNestedChildren(children.value, childIdx, val);
}

function updateChildBlock(childIdx: number, val: ProgramBlock) {
  const next = [...children.value];
  next[childIdx] = val;
  children.value = next;
}

function updateElseChildChildren(childIdx: number, val: ProgramBlock[]) {
  elseChildren.value = updateNestedChildren(elseChildren.value, childIdx, val);
}

function updateElseChildBlock(childIdx: number, val: ProgramBlock) {
  const next = [...elseChildren.value];
  next[childIdx] = val;
  elseChildren.value = next;
}
</script>

<template>
  <div
    class="stone-chip program-block-card flex flex-col cursor-move group relative min-w-0"
    :class="[
      block.type === 'COMMAND' ? 'p-1.5 rounded-full min-h-[36px]' : 'p-2 rounded-md min-h-[40px]',
      isContainer ? 'max-lg:w-full' : '',
      blockSurfaceClass,
      isDragging && draggedIndex === index ? 'opacity-50 scale-95' : 'hover:brightness-110',
      isActive
        ? 'ring-2 ring-mint-300 shadow-[0_0_16px_rgba(140,229,198,0.35)] scale-[1.02] z-20'
        : '',
      !isActive && isFocusedContainer && (block.type === 'LOOP' || block.type === 'WHILE')
        ? 'ring-2 ring-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.32)] z-10'
        : '',
      !isActive && isFocusedContainer && block.type === 'IF_ELSE'
        ? 'ring-2 ring-violet-400 shadow-[0_0_16px_rgba(192,132,252,0.32)] z-10'
        : '',
    ]"
    :data-focused-container="isFocusedContainer ? 'true' : undefined"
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
      class="program-block-delete absolute -top-1 -right-1 w-4 h-4 bg-red-600/95 hover:bg-red-500 border border-[#0B0E17] text-white rounded-full flex items-center justify-center opacity-80 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 shadow z-30 cursor-pointer"
      @click.stop="emit('remove', block.id)"
    >
      <UIcon name="i-ph-x-bold" class="w-2 h-2" />
    </button>

    <!-- Block Content -->
    <div class="flex flex-col flex-1 pl-1 min-w-0">
      <!-- 1. Primitive Command (compact: icon + medallion only) -->
      <template v-if="block.type === 'COMMAND'">
        <div
          class="flex items-center justify-center gap-1.5 py-0.5 pr-5"
          :title="commandConfig[block.command].label"
        >
          <RuneMedallion family="sequence" :active="isActive" size="sm" />
          <UIcon
            :name="commandConfig[block.command].icon"
            class="w-4 h-4 text-stone-100 shrink-0"
          />
        </div>
      </template>

      <!-- 2. Procedure Call P1 / P1(arg) -->
      <template v-else-if="block.type === 'PROC_CALL'">
        <div class="flex flex-wrap items-center justify-between gap-2 py-0.5 pr-5">
          <div class="flex items-center gap-2">
            <RuneMedallion family="procedure" :active="isActive" size="sm" />
            <UIcon name="i-ph-function-bold" class="w-4 h-4 text-emerald-300 shrink-0" />
            <span class="font-mono font-bold uppercase text-[10px] tracking-wider text-emerald-200">
              {{ block.arg ? `P1(${formatNumberExpr(block.arg)})` : "P1" }}
            </span>
          </div>
          <div v-if="block.arg?.kind === 'literal'" class="flex items-center gap-1">
            <button
              type="button"
              class="block-control-btn min-w-[24px] min-h-[24px] rounded bg-[#0E111B]/90 border border-emerald-500/45 text-emerald-200 text-xs font-mono font-bold cursor-pointer"
              @click.stop="adjustVarLiteral(-1)"
            >
              -
            </button>
            <button
              type="button"
              class="block-control-btn min-w-[24px] min-h-[24px] rounded bg-[#0E111B]/90 border border-emerald-500/45 text-emerald-200 text-xs font-mono font-bold cursor-pointer"
              @click.stop="adjustVarLiteral(1)"
            >
              +
            </button>
          </div>
        </div>
      </template>

      <!-- 3. LOOP Container Block -->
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
              REPEAT {{ loopCountLabel }}
            </span>
            <span
              v-if="isFocusedContainer"
              class="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/60 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-200"
            >
              {{ t("editor.targetSlot") }}
            </span>
          </div>

          <div class="flex items-center gap-1.5">
            <template v-if="block.count.kind === 'literal'">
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
            </template>

            <button
              v-if="
                store.currentLevel?.availableBlocks.includes('LOOP_VAR') ||
                store.currentLevel?.availableBlocks.includes('PROC_1_ARG')
              "
              type="button"
              class="block-control-btn px-1.5 py-0.5 rounded bg-[#0E111B]/90 border border-amber-500/45 text-amber-200 text-[10px] font-mono font-bold cursor-pointer"
              @click.stop="cycleLoopCountSource"
            >
              {{ formatNumberExpr(block.count) }}
            </button>
          </div>
        </div>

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

      <!-- 4. WHILE Container Block -->
      <template v-else-if="block.type === 'WHILE'">
        <div
          class="flex flex-wrap items-center justify-between gap-2 mb-1.5 py-0.5 pr-5 cursor-pointer"
          @click.stop="handleContainerFocus"
        >
          <div class="flex items-center gap-1.5 min-w-0">
            <RuneMedallion family="loop" :active="isActive" size="sm" />
            <span class="font-mono font-bold uppercase text-[10px] tracking-wider text-amber-200">
              WHILE {{ formatCondition(block.condition) }}
            </span>
          </div>
          <div v-if="resolvedRune" class="flex items-center gap-1">
            <button
              v-for="rune in RUNE_ORDER"
              :key="rune"
              type="button"
              :aria-pressed="resolvedRune === rune"
              class="block-control-btn min-w-[24px] min-h-[24px] px-1 rounded border text-xs font-bold leading-none flex items-center justify-center cursor-pointer"
              :class="
                resolvedRune === rune ? RUNE_META[rune].activeClass : RUNE_META[rune].inactiveClass
              "
              @click.stop="selectRune(rune)"
            >
              {{ RUNE_META[rune].symbol }}
            </button>
          </div>
        </div>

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

      <!-- 5. IF / IF_ELSE Container Block -->
      <template v-else-if="block.type === 'IF_ELSE'">
        <div
          class="flex flex-wrap items-center justify-between gap-2 mb-1.5 py-0.5 pr-5 cursor-pointer"
          @click.stop="handleContainerFocus"
        >
          <div class="flex items-center gap-1.5 min-w-0">
            <RuneMedallion family="condition" :active="isActive" size="sm" />
            <span class="font-mono font-bold uppercase text-[10px] tracking-wider text-violet-200">
              {{
                isCompareWord
                  ? "IF [E] ="
                  : `IF ${resolvedRune ? resolvedRune : formatCondition(block.condition)}`
              }}
            </span>
            <input
              v-if="isCompareWord"
              type="text"
              data-testid="compare-word-input"
              :value="compareWordValue"
              aria-label="Word to compare"
              class="w-20 px-1.5 py-0.5 rounded bg-[#0E111B] border border-violet-400/50 text-[10px] font-mono font-bold text-stone-100 focus:outline-none focus:border-violet-300"
              @click.stop
              @input="updateCompareWord(($event.target as HTMLInputElement).value)"
            />
            <button
              v-for="opt in isCompareWord ? compareWordOptions : []"
              :key="opt.value"
              type="button"
              :data-testid="`compare-word-chip-${opt.value}`"
              class="px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors"
              :class="
                compareWordValue === opt.value
                  ? 'bg-violet-400/30 border-violet-300 text-violet-100'
                  : 'bg-[#0E111B] border-[#3E4C6E] text-stone-300 hover:border-violet-400/60'
              "
              @click.stop="updateCompareWord(opt.value)"
            >
              {{ opt.label }}
            </button>
            <span
              v-if="isFocusedContainer"
              class="px-1.5 py-0.5 rounded bg-violet-400/20 border border-violet-400/60 font-mono text-[9px] font-bold uppercase tracking-wider text-violet-200"
            >
              {{ t("editor.targetSlot") }}
            </span>
          </div>

          <div
            v-if="resolvedRune"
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

        <div v-if="hasElseBranch" class="mt-1.5">
          <div
            class="text-[9px] font-mono font-bold uppercase tracking-wider text-violet-300/80 mb-1 pl-1"
          >
            {{ t("editor.elseBranch") }}
          </div>
          <VueDraggable
            v-model="elseChildren"
            group="program"
            :animation="200"
            handle=".drag-handle"
            class="w-full min-h-[32px] p-1.5 bg-[#0E111B]/70 rounded-lg border border-[#252E4C] border-l-2 border-l-violet-500/60 flex flex-col gap-1.5"
            @add="onAdd"
          >
            <div v-for="(child, childIdx) in elseChildren" :key="child.id">
              <ProgramBlock
                :block="child"
                :index="childIdx"
                :active-block-id="activeBlockId"
                :focused-container-id="focusedContainerId"
                :max-commands="maxCommands"
                :command-config="commandConfig"
                @remove="emit('remove', $event)"
                @update:children="updateElseChildChildren(childIdx, $event)"
                @update:block="updateElseChildBlock(childIdx, $event)"
                @focus-container="forwardFocusContainer"
                @ensure-focus-container="forwardEnsureFocusContainer"
              />
            </div>
          </VueDraggable>
        </div>
      </template>

      <!-- 6. Variable Blocks -->
      <template v-else-if="block.type === 'VAR_SET'">
        <div class="flex items-center justify-between gap-2 py-0.5 pr-5">
          <button
            type="button"
            class="font-mono font-bold text-[10px] tracking-wider text-emerald-200 cursor-pointer"
            @click.stop="cycleNumericTarget"
          >
            SET [{{ block.target }}] = {{ formatNumberExpr(block.value) }}
          </button>
          <div v-if="block.value.kind === 'literal'" class="flex items-center gap-1">
            <button
              type="button"
              class="block-control-btn min-w-[24px] min-h-[24px] rounded bg-[#0E111B]/90 border border-emerald-500/45 text-emerald-200 text-xs font-mono font-bold cursor-pointer"
              @click.stop="adjustVarLiteral(-1)"
            >
              -
            </button>
            <button
              type="button"
              class="block-control-btn min-w-[24px] min-h-[24px] rounded bg-[#0E111B]/90 border border-emerald-500/45 text-emerald-200 text-xs font-mono font-bold cursor-pointer"
              @click.stop="adjustVarLiteral(1)"
            >
              +
            </button>
          </div>
        </div>
      </template>

      <template v-else-if="block.type === 'VAR_CHANGE'">
        <div class="flex items-center justify-between gap-2 py-0.5 pr-5">
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="font-mono font-bold text-[10px] tracking-wider text-emerald-200 cursor-pointer"
              @click.stop="cycleNumericTarget"
            >
              [{{ block.target }}]
            </button>
            <button
              type="button"
              class="px-1.5 py-0.5 rounded bg-[#0E111B] border border-emerald-500/45 font-mono text-[10px] font-bold text-emerald-300 cursor-pointer"
              @click.stop="toggleVarChangeOp"
            >
              {{ block.op === "add" ? "+=" : "-=" }}
            </button>
            <span class="font-mono font-bold text-[10px] text-emerald-100">
              {{ formatNumberExpr(block.delta) }}
            </span>
          </div>
          <div v-if="block.delta.kind === 'literal'" class="flex items-center gap-1">
            <button
              type="button"
              class="block-control-btn min-w-[24px] min-h-[24px] rounded bg-[#0E111B]/90 border border-emerald-500/45 text-emerald-200 text-xs font-mono font-bold cursor-pointer"
              @click.stop="adjustVarLiteral(-1)"
            >
              -
            </button>
            <button
              type="button"
              class="block-control-btn min-w-[24px] min-h-[24px] rounded bg-[#0E111B]/90 border border-emerald-500/45 text-emerald-200 text-xs font-mono font-bold cursor-pointer"
              @click.stop="adjustVarLiteral(1)"
            >
              +
            </button>
          </div>
        </div>
      </template>

      <template v-else-if="block.type === 'VAR_READ'">
        <button
          type="button"
          class="flex items-center gap-2 py-0.5 pr-5 font-mono font-bold text-[10px] tracking-wider text-emerald-200 cursor-pointer text-left"
          @click.stop="cycleCrystalTarget"
        >
          <UIcon name="i-ph-scan-bold" class="w-4 h-4 text-emerald-300 shrink-0" />
          <span>READ → [{{ block.target }}]</span>
        </button>
      </template>

      <template v-else-if="block.type === 'VAR_DIV2'">
        <button
          type="button"
          class="flex items-center gap-2 py-0.5 pr-5 font-mono font-bold text-[10px] tracking-wider text-emerald-200 cursor-pointer text-left"
          @click.stop="cycleNumericTarget"
        >
          <UIcon name="i-ph-divide-bold" class="w-4 h-4 text-emerald-300 shrink-0" />
          <span>[{{ block.target }}] ÷ 2</span>
        </button>
      </template>

      <!-- 7. Input / Output Blocks -->
      <template v-else-if="block.type === 'INPUT_ASK'">
        <button
          type="button"
          class="flex items-center gap-2 py-0.5 pr-5 font-mono font-bold text-[10px] tracking-wider text-sky-200 cursor-pointer text-left"
          @click.stop="cycleCrystalTarget"
        >
          <UIcon name="i-ph-keyboard-bold" class="w-4 h-4 text-sky-300 shrink-0" />
          <span>ASK → [{{ block.target }}]</span>
        </button>
      </template>

      <template v-else-if="block.type === 'INPUT_LISTEN'">
        <button
          type="button"
          class="flex items-center gap-2 py-0.5 pr-5 font-mono font-bold text-[10px] tracking-wider text-sky-200 cursor-pointer text-left"
          @click.stop="cycleCrystalTarget"
        >
          <UIcon name="i-ph-microphone-bold" class="w-4 h-4 text-sky-300 shrink-0" />
          <span>LISTEN → [{{ block.target }}]</span>
        </button>
      </template>

      <template v-else-if="block.type === 'OUTPUT_SAY'">
        <div
          class="flex items-center gap-2 py-0.5 pr-5 font-mono font-bold text-[10px] tracking-wider text-sky-200"
          @click.stop
        >
          <UIcon name="i-ph-speaker-high-bold" class="w-4 h-4 text-sky-300 shrink-0" />
          <span>SAY</span>
          <UPopover
            v-model:open="isSayPickerOpen"
            :content="{ align: 'start', sideOffset: 8, collisionPadding: 12 }"
            :ui="{
              content:
                'bg-slate-950/95 border border-sky-500/30 backdrop-blur-md shadow-2xl shadow-black/70 rounded-xl p-2.5 w-44 ring-0',
            }"
          >
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-md border border-sky-400/45 bg-slate-950/80 px-2 py-1 font-mono font-bold text-[10px] tracking-wider text-emerald-300 transition-transform duration-100 active:scale-95 hover:border-sky-300/75 cursor-pointer"
              :aria-label="`SAY ${formatSayExpr(block.value)}`"
            >
              <span>{{ formatSayExpr(block.value) }}</span>
              <UIcon name="i-ph-caret-down-bold" class="w-2.5 h-2.5 text-sky-400/80" />
            </button>

            <template #content>
              <div class="flex flex-col gap-1.5 select-none">
                <span
                  class="text-[9px] font-mono font-bold uppercase tracking-[0.16em] text-sky-400/80"
                >
                  Variables
                </span>
                <div class="grid grid-cols-3 gap-1.5">
                  <button
                    v-for="slot in CRYSTAL_SLOTS"
                    :key="`var-${slot}`"
                    type="button"
                    class="h-10 rounded-lg border font-mono text-xs font-bold tracking-wider transition-transform duration-100 active:scale-95 cursor-pointer flex items-center justify-center"
                    :class="
                      isSayVarSelected(slot)
                        ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200 shadow-inner shadow-emerald-400/20'
                        : 'border-sky-500/25 bg-slate-900/80 text-emerald-300 hover:border-sky-400/60 hover:bg-sky-500/15'
                    "
                    @click="selectSayVar(slot)"
                  >
                    [{{ slot }}]
                  </button>
                </div>
              </div>
            </template>
          </UPopover>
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
