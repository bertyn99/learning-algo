<script setup lang="ts">
import type { SortableEvent } from 'sortablejs'
import type { BlockType, Command, ProgramBlock } from '#shared/schemas/level.zod'
import type { RuneGlyph } from '#shared/schemas/world.zod'
import { computed } from 'vue'
import { VueDraggable } from 'vue-draggable-plus'
import { LEGACY_COLOR_TO_RUNE } from '#shared/schemas/level.zod'
import { useSafeI18n } from '~/composables/useLocalize'
import { useGameStore } from '~/stores/game'

export interface CommandConfigItem {
  label: string
  icon: string
  color: string
  neon: string
  bgGradient: string
}

const props = defineProps<{
  block: ProgramBlock
  index: number
  isDragging?: boolean
  draggedIndex?: number | null
  currentCommandIndex?: number
  activeBlockId?: string | null
  maxCommands?: number
  commandConfig: Record<Command, CommandConfigItem>
}>()

const emit = defineEmits<{
  (e: 'remove', id: string): void
  (e: 'update:children', children: ProgramBlock[]): void
  (e: 'update:block', block: ProgramBlock): void
}>()

const store = useGameStore()

const { t } = useSafeI18n({
  'editor.limitReached': 'Limite atteinte',
  'toasts.limitReachedDesc': 'Tu ne peux utiliser que {limit} commandes maximum !',
})

const RUNE_ORDER: RuneGlyph[] = [
  'circle',
  'triangle',
  'diamond',
  'hexagon',
]

const RUNE_META: Record<RuneGlyph, { symbol: string, pillClass: string }> = {
  circle: { symbol: '○', pillClass: 'text-red-300 border-red-400/50 bg-red-500/15' },
  triangle: { symbol: '△', pillClass: 'text-sky-300 border-sky-400/50 bg-sky-500/15' },
  diamond: { symbol: '◇', pillClass: 'text-emerald-300 border-emerald-400/50 bg-emerald-500/15' },
  hexagon: { symbol: '⬡', pillClass: 'text-amber-300 border-amber-400/50 bg-amber-500/15' },
}

const children = computed({
  get: () => props.block.children || [],
  set: value => emit('update:children', value),
})

const isIfRune = computed(() => {
  const t: string = props.block.type
  return t === 'IF_RUNE' || t === 'IF_COLOR'
})

const isActive = computed(() => {
  if (props.activeBlockId !== undefined && props.activeBlockId !== null) {
    return props.activeBlockId === props.block.id
  }
  return props.currentCommandIndex === props.index
})

const resolvedRune = computed<RuneGlyph>(() => {
  if (props.block.conditionRune)
    return props.block.conditionRune
  if (props.block.conditionColor && props.block.conditionColor in LEGACY_COLOR_TO_RUNE) {
    return LEGACY_COLOR_TO_RUNE[props.block.conditionColor] ?? 'circle'
  }
  return 'circle'
})

const runeMeta = computed(() => RUNE_META[resolvedRune.value])

const blockSurfaceClass = computed(() => {
  if (props.block.command && props.commandConfig[props.block.command]) {
    const cfg = props.commandConfig[props.block.command]
    return `${cfg.neon} bg-gradient-to-br ${cfg.bgGradient}`
  }
  if (props.block.type === 'LOOP') {
    return 'border-rune-amber bg-gradient-to-br from-[#2E2114]/90 to-[#1A1512]/95'
  }
  return 'border-rune-violet bg-gradient-to-br from-[#2B2046]/90 to-[#181529]/95'
})

function showLimitToast(limit: number) {
  try {
    const toast = useToast()
    toast.add({
      title: t('editor.limitReached'),
      description: t('toasts.limitReachedDesc', { limit }),
      color: 'warning',
      icon: 'i-ph-warning-circle',
    })
  }
  catch {
    // Toast is unavailable in standalone unit tests
  }
}

function onAdd(evt: SortableEvent) {
  const limit = props.maxCommands ?? store.currentLevel?.maxCommands
  if (limit !== undefined && store.programLength > limit && evt.newIndex !== undefined) {
    const trimmed = [...children.value]
    trimmed.splice(evt.newIndex, 1)
    children.value = trimmed
    showLimitToast(limit)
  }
}

function cycleRune() {
  const nextIdx = (RUNE_ORDER.indexOf(resolvedRune.value) + 1) % RUNE_ORDER.length
  const nextRune = RUNE_ORDER[nextIdx] ?? 'circle'
  const updated: ProgramBlock = {
    ...props.block,
    type: 'IF_RUNE' as BlockType,
    conditionRune: nextRune,
  }
  emit('update:block', updated)
}

function adjustIterations(delta: number) {
  const current = props.block.iterations ?? 2
  const next = Math.max(1, Math.min(9, current + delta))
  const updated: ProgramBlock = { ...props.block, iterations: next }
  emit('update:block', updated)
}

function updateChildChildren(childIdx: number, val: ProgramBlock[]) {
  const next = [...children.value]
  const current = next[childIdx]
  if (current) {
    next[childIdx] = { ...current, children: val }
    children.value = next
  }
}

function updateChildBlock(childIdx: number, val: ProgramBlock) {
  const next = [...children.value]
  next[childIdx] = val
  children.value = next
}
</script>

<template>
  <div
    class="flex flex-col p-2 rounded-xl border-b-[3px] transition-all duration-200 cursor-move group relative min-h-[38px]"
    :class="[
      blockSurfaceClass,
      isDragging && draggedIndex === index ? 'opacity-50 scale-95 border-violet-400' : 'hover:brightness-110',
      isActive ? 'ring-2 ring-mint-300 shadow-[0_0_16px_rgba(140,229,198,0.35)] scale-[1.02] z-20' : '',
    ]"
  >
    <!-- Step number badge -->
    <div
      class="absolute -top-1.5 -left-1.5 w-4 h-4 bg-[#252E4C] border border-[#3E4C6E] rounded-full flex items-center justify-center font-mono text-[8px] font-bold text-stone-100 shadow z-10"
    >
      {{ index + 1 }}
    </div>

    <!-- Drag handle -->
    <div
      class="absolute top-1 right-1 drag-handle cursor-grab active:cursor-grabbing text-stone-400 hover:text-mint-300 p-0.5 transition-colors z-10"
    >
      <UIcon name="i-ph-dots-six-vertical-bold" class="w-3.5 h-3.5" />
    </div>

    <!-- Delete button -->
    <button
      type="button"
      aria-label="Remove block"
      class="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-600/90 hover:bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all shadow z-30 cursor-pointer"
      @click.stop="emit('remove', block.id)"
    >
      <UIcon name="i-ph-x-bold" class="w-2.5 h-2.5" />
    </button>

    <!-- Block Content -->
    <div class="flex flex-col flex-1 pl-1">
      <template v-if="block.type === 'COMMAND' && block.command && commandConfig[block.command]">
        <div class="flex items-center gap-2 py-0.5">
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :class="block.command === 'P1' ? 'bg-emerald-400' : 'bg-mint-300'"
          />
          <UIcon :name="commandConfig[block.command].icon" class="w-4 h-4 text-stone-100" />
          <span class="font-mono font-bold uppercase text-[10px] tracking-wider text-stone-100 leading-none">
            {{ commandConfig[block.command].label }}
          </span>
        </div>
      </template>

      <template v-else-if="block.type === 'LOOP'">
        <div class="flex items-center justify-between gap-2 mb-1.5 py-0.5 pr-5">
          <div class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
            <UIcon name="i-ph-repeat-bold" class="w-3.5 h-3.5 text-amber-300" />
            <span class="font-mono font-bold uppercase text-[10px] tracking-wider text-amber-200">
              REPEAT {{ block.iterations }}x
            </span>
          </div>
          <div class="flex items-center gap-1">
            <button
              type="button"
              class="w-4 h-4 rounded bg-[#0E111B]/80 border border-amber-500/40 text-amber-200 hover:border-amber-300 text-[10px] font-mono leading-none flex items-center justify-center cursor-pointer"
              @click.stop="adjustIterations(-1)"
            >
              -
            </button>
            <button
              type="button"
              class="w-4 h-4 rounded bg-[#0E111B]/80 border border-amber-500/40 text-amber-200 hover:border-amber-300 text-[10px] font-mono leading-none flex items-center justify-center cursor-pointer"
              @click.stop="adjustIterations(1)"
            >
              +
            </button>
          </div>
        </div>

        <!-- Nested Draggable with left vertical bracket rail -->
        <VueDraggable
          v-model="children"
          group="program"
          :animation="200"
          handle=".drag-handle"
          class="w-full min-h-[32px] p-1.5 bg-[#0E111B]/75 rounded-lg border border-[#252E4C] border-l-2 border-l-amber-400/75 flex flex-col gap-1.5"
          @add="onAdd"
        >
          <div v-for="(child, childIdx) in children" :key="child.id">
            <ProgramBlock
              :block="child"
              :index="childIdx"
              :active-block-id="activeBlockId"
              :max-commands="maxCommands"
              :command-config="commandConfig"
              @remove="emit('remove', $event)"
              @update:children="updateChildChildren(childIdx, $event)"
              @update:block="updateChildBlock(childIdx, $event)"
            />
          </div>
        </VueDraggable>
      </template>

      <template v-else-if="isIfRune">
        <div class="flex items-center justify-between gap-2 mb-1.5 py-0.5 pr-5">
          <div class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-violet-400 shrink-0" />
            <UIcon name="i-ph-git-fork-bold" class="w-3.5 h-3.5 text-violet-300" />
            <span class="font-mono font-bold uppercase text-[10px] tracking-wider text-violet-200">
              IF {{ resolvedRune }}
            </span>
          </div>
          <button
            type="button"
            class="px-2 py-0.5 rounded border text-xs font-bold leading-none transition-transform hover:scale-105 cursor-pointer"
            :class="runeMeta.pillClass"
            title="Changer la rune"
            @click.stop="cycleRune"
          >
            {{ runeMeta.symbol }}
          </button>
        </div>

        <!-- Nested Draggable with left vertical bracket rail -->
        <VueDraggable
          v-model="children"
          group="program"
          :animation="200"
          handle=".drag-handle"
          class="w-full min-h-[32px] p-1.5 bg-[#0E111B]/75 rounded-lg border border-[#252E4C] border-l-2 border-l-violet-400/75 flex flex-col gap-1.5"
          @add="onAdd"
        >
          <div v-for="(child, childIdx) in children" :key="child.id">
            <ProgramBlock
              :block="child"
              :index="childIdx"
              :active-block-id="activeBlockId"
              :max-commands="maxCommands"
              :command-config="commandConfig"
              @remove="emit('remove', $event)"
              @update:children="updateChildChildren(childIdx, $event)"
              @update:block="updateChildBlock(childIdx, $event)"
            />
          </div>
        </VueDraggable>
      </template>
    </div>
  </div>
</template>
