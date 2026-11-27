<script setup lang="ts">
import type { SortableEvent } from 'sortablejs'
import type { BlockType, Command, ProgramBlock } from '#shared/schemas/level.zod'
import { computed, ref } from 'vue'
import { VueDraggable } from 'vue-draggable-plus'
import { createProgramBlock } from '#shared/engine/ast'
import { useSafeI18n } from '~/composables/useLocalize'
import { useGameStore } from '~/stores/game'
import ProgramBlockComponent from './ProgramBlock.vue'

type ToolboxEntry = Command | BlockType | 'IF_COLOR'

const store = useGameStore()

// Safe i18n access (falls back to FR defaults in isolated unit tests without vue-i18n)
const FR_FALLBACK: Record<string, string> = {
  'editor.mainProgram': 'Programme Principal',
  'editor.toolbox': 'Boîte à outils',
  'editor.emptyHint': 'Glissez des blocs ici pour programmer le robot',
  'editor.limitReached': 'Limite atteinte',
  'editor.limitDesc': 'Nombre maximum d\'instructions atteint pour ce niveau.',
  'editor.blocks.MOVE': 'Avancer',
  'editor.blocks.TURN_L': 'Tourner à gauche',
  'editor.blocks.TURN_R': 'Tourner à droite',
  'editor.blocks.JUMP': 'Sauter',
  'editor.blocks.LIGHT': 'Allumer',
  'editor.blocks.P1': 'Procédure P1',
  'editor.blocks.LOOP': 'Répéter',
  'editor.blocks.IF_RUNE': 'Si Rune',
}

const { t: tLabel } = useSafeI18n(FR_FALLBACK)

const level = computed(() => store.currentLevel)
const program = computed<ProgramBlock[]>({
  get: () => store.program,
  set: value => store.setProgram(value),
})

const activeBlockId = computed<string | null>(() => {
  if ('activeBlockId' in store) {
    return (store as { activeBlockId?: string | null }).activeBlockId ?? null
  }
  return null
})

function updateBlockChildren(index: number, val: ProgramBlock[]) {
  const next = [...program.value]
  const current = next[index]
  if (current) {
    next[index] = { ...current, children: val }
    program.value = next
  }
}

function updateBlockItem(index: number, val: ProgramBlock) {
  const next = [...program.value]
  next[index] = val
  program.value = next
}
const isDragging = ref(false)
const draggedIndex = ref<number | null>(null)

const commandConfig = computed<Record<Command, { label: string, icon: string, color: string, neon: string, bgGradient: string }>>(() => ({
  MOVE: {
    label: tLabel('editor.blocks.MOVE'),
    icon: 'i-ph-arrow-up-bold',
    color: 'mint',
    neon: 'border-rune-mint',
    bgGradient: 'from-[#182B2B] to-[#131C28]',
  },
  TURN_L: {
    label: tLabel('editor.blocks.TURN_L'),
    icon: 'i-ph-arrow-counter-clockwise-bold',
    color: 'mint',
    neon: 'border-rune-mint',
    bgGradient: 'from-[#1B253A] to-[#141A29]',
  },
  TURN_R: {
    label: tLabel('editor.blocks.TURN_R'),
    icon: 'i-ph-arrow-clockwise-bold',
    color: 'mint',
    neon: 'border-rune-mint',
    bgGradient: 'from-[#1B253A] to-[#141A29]',
  },
  JUMP: {
    label: tLabel('editor.blocks.JUMP'),
    icon: 'i-ph-unite-bold',
    color: 'mint',
    neon: 'border-rune-mint',
    bgGradient: 'from-[#182B2B] to-[#131C28]',
  },
  LIGHT: {
    label: tLabel('editor.blocks.LIGHT'),
    icon: 'i-ph-lightbulb-fill',
    color: 'mint',
    neon: 'border-rune-mint',
    bgGradient: 'from-[#1E2E2B] to-[#151D26]',
  },
  P1: {
    label: tLabel('editor.blocks.P1'),
    icon: 'i-ph-function-bold',
    color: 'emerald',
    neon: 'border-rune-emerald',
    bgGradient: 'from-[#142D25] to-[#111C1B]',
  },
}))

// Normalize legacy IF_COLOR to IF_RUNE cleanly
function normalizeToolboxEntry(entry: ToolboxEntry): Command | BlockType {
  return entry === 'IF_COLOR'
    ? 'IF_RUNE'
    : entry
}

const availableBlocks = computed<(Command | BlockType)[]>(() => {
  if (!level.value)
    return []
  return level.value.availableBlocks.map(b => normalizeToolboxEntry(b as ToolboxEntry))
})

const commandCount = computed(() => store.programLength)
const maxCommands = computed(() => level.value?.maxCommands ?? 0)
const canAddMore = computed(() => commandCount.value < maxCommands.value)
const progress = computed(() => {
  if (maxCommands.value <= 0)
    return 0
  return Math.min(100, (commandCount.value / maxCommands.value) * 100)
})

function showLimitToast() {
  try {
    const toast = useToast()
    toast.add({
      title: tLabel('editor.limitReached'),
      description: tLabel('editor.limitDesc'),
      color: 'warning',
      icon: 'i-ph-warning-circle',
    })
  }
  catch {
    // Toast is unavailable in standalone unit tests
  }
}

function onAdd(evt: SortableEvent) {
  if (store.programLength > maxCommands.value && evt.newIndex !== undefined) {
    showLimitToast()
    const next = [...program.value]
    next.splice(evt.newIndex, 1)
    program.value = next
  }
}

function onDragStart(evt: SortableEvent) {
  isDragging.value = true
  draggedIndex.value = evt.oldIndex ?? null
}

function onDragEnd() {
  isDragging.value = false
  draggedIndex.value = null
}

function removeBlock(id: string) {
  store.removeCommand(id)
}

function cloneBlock(rawBlock: ToolboxEntry): ProgramBlock {
  return createProgramBlock(rawBlock)
}

function addBlock(command: ToolboxEntry) {
  if (!canAddMore.value) {
    showLimitToast()
    return
  }
  const cloned = cloneBlock(command)
  program.value = [...program.value, cloned]
}

function getToolboxIcon(entry: Command | BlockType): string {
  if (entry === 'LOOP')
    return 'i-ph-repeat-bold'
  if (entry === 'IF_RUNE')
    return 'i-ph-git-fork-bold'
  return commandConfig.value[entry as Command]?.icon || 'i-ph-cube'
}

function getToolboxLabel(entry: Command | BlockType): string {
  if (entry === 'LOOP')
    return tLabel('editor.blocks.LOOP')
  if (entry === 'IF_RUNE')
    return tLabel('editor.blocks.IF_RUNE')
  return commandConfig.value[entry as Command]?.label || entry
}

function getToolboxSurfaceClass(entry: Command | BlockType): string {
  if (entry === 'LOOP') {
    return 'border-rune-amber bg-gradient-to-b from-[#2E2114]/90 to-[#1A1512]/95'
  }
  if (entry === 'IF_RUNE') {
    return 'border-rune-violet bg-gradient-to-b from-[#2B2046]/90 to-[#181529]/95'
  }
  const cfg = commandConfig.value[entry as Command]
  if (cfg) {
    return `${cfg.neon} bg-gradient-to-b ${cfg.bgGradient}`
  }
  return 'border-stone-700 bg-stone-800'
}

function getMedallionClass(entry: Command | BlockType): string {
  if (entry === 'LOOP')
    return 'bg-amber-400'
  if (entry === 'IF_RUNE')
    return 'bg-violet-400'
  if (entry === 'P1')
    return 'bg-emerald-400'
  return 'bg-mint-300'
}
</script>

<template>
  <div v-if="level" class="flex flex-col gap-3 h-full min-h-0">
    <!-- Zone Programme Principal Header -->
    <div class="flex items-center justify-between">
      <h3 class="text-[11px] font-display font-bold uppercase tracking-[0.18em] text-violet-300 flex items-center gap-2">
        <UIcon name="i-ph-terminal-window-fill" class="text-mint-300" />
        {{ tLabel('editor.mainProgram') }}
      </h3>
      <!-- Progress indicator -->
      <div class="flex items-center gap-3">
        <div class="text-xs font-mono font-bold text-stone-300 tabular-nums">
          <span :class="canAddMore ? 'text-mint-300 font-bold' : 'text-amber-400'">{{ commandCount }}</span>
          <span class="text-stone-500">/</span>
          <span>{{ maxCommands }}</span>
        </div>
        <div class="w-20 h-1.5 bg-[#0E111B] rounded-full overflow-hidden border border-[#252E4C]">
          <div
            class="h-full bg-gradient-to-r from-mint-300 to-violet-400 transition-all duration-300"
            :style="{ width: `${progress}%` }"
          />
        </div>
      </div>
    </div>

    <!-- Programme area -->
    <div
      class="flex-1 min-h-[240px] p-2.5 bg-[#0E111B]/80 border border-[#252E4C] rounded-2xl overflow-y-auto custom-scrollbar relative transition-colors duration-200"
      :class="isDragging && 'border-mint-300/60 bg-[#0E111B]'"
    >
      <VueDraggable
        v-model="program"
        group="program"
        :animation="200"
        handle=".drag-handle"
        class="flex flex-col gap-2 min-h-full"
        @add="onAdd"
        @start="onDragStart"
        @end="onDragEnd"
      >
        <!-- Command blocks -->
        <ProgramBlockComponent
          v-for="(block, index) in program"
          :key="block.id"
          :block="block"
          :index="index"
          :is-dragging="isDragging"
          :dragged-index="draggedIndex"
          :current-command-index="store.currentCommandIndex"
          :active-block-id="activeBlockId"
          :max-commands="maxCommands"
          :command-config="commandConfig"
          @remove="removeBlock"
          @update:children="updateBlockChildren(index, $event)"
          @update:block="updateBlockItem(index, $event)"
        />

        <!-- Empty state -->
        <div
          v-if="program.length === 0"
          class="flex-1 flex flex-col items-center justify-center py-8 text-stone-400"
        >
          <div class="mb-2.5 p-3 rounded-2xl bg-[#181D2E]/70 border border-[#252E4C]">
            <UIcon name="i-ph-code-block-duotone" class="w-10 h-10 text-mint-300/60" />
          </div>
          <p class="text-[11px] font-mono tracking-wide text-center text-stone-400 px-4">
            {{ tLabel('editor.emptyHint') }}
          </p>
        </div>
      </VueDraggable>
    </div>

    <!-- Divider -->
    <div class="h-px bg-gradient-to-r from-transparent via-[#252E4C] to-transparent" />

    <!-- Toolbox - Available Algorithmic Runes -->
    <div>
      <h3 class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-mint-300 mb-2 px-1 flex items-center gap-2">
        <UIcon name="i-ph-stack-fill" />
        {{ tLabel('editor.toolbox') }}
      </h3>

      <VueDraggable
        :model-value="availableBlocks"
        :group="{ name: 'program', pull: 'clone', put: false }"
        :sort="false"
        :clone="cloneBlock"
        class="flex flex-wrap gap-1.5"
      >
        <button
          v-for="command in availableBlocks"
          :key="command"
          type="button"
          class="flex flex-col items-center gap-1 px-2.5 py-2 min-w-[70px] rounded-xl border-b-[3px] transition-all font-mono font-bold uppercase text-[9px] tracking-wider relative"
          :class="[
            getToolboxSurfaceClass(command),
            !canAddMore
              ? 'opacity-40 cursor-not-allowed grayscale'
              : 'hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 group cursor-pointer',
          ]"
          @click="addBlock(command)"
        >
          <span
            class="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
            :class="getMedallionClass(command)"
          />
          <UIcon
            :name="getToolboxIcon(command)"
            class="w-4 h-4 text-stone-100 transition-transform group-hover:scale-110"
          />
          <span class="text-stone-200 group-hover:text-white transition-colors leading-tight text-center">
            {{ getToolboxLabel(command) }}
          </span>
        </button>
      </VueDraggable>
    </div>
  </div>
</template>
