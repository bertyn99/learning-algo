<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { PLAYBACK_SPEEDS } from '#shared/engine/constants'
import { useGameEngine } from '~/composables/useGameEngine'
import { useSafeI18n } from '~/composables/useLocalize'
import { useOverlayStack } from '~/composables/useOverlayStack'
import { useGameStore } from '~/stores/game'

const store = useGameStore()
const engine = useGameEngine()
const overlayStack = useOverlayStack()

const FR_FALLBACK: Record<string, string> = {
  'debugger.title': 'Débogueur',
  'debugger.stepBack': 'Étape précédente',
  'debugger.play': 'Lecture',
  'debugger.pause': 'Pause',
  'debugger.stepForward': 'Étape suivante',
  'debugger.stepCounter': 'Étape {current} / {total}',
  'debugger.speedLabel': 'Vitesse',
  'debugger.idleHint': 'Lancez l\'exécution ou avancez pas à pas pour inspecter la trace.',
  'debugger.failReason.INVALID_MOVE': 'Déplacement impossible : vide, obstacle ou hauteur incompatible.',
  'debugger.failReason.INVALID_JUMP': 'Saut impossible : écart de hauteur trop grand ou cible hors grille.',
  'debugger.failReason.STEP_LIMIT': 'Limite d\'étapes atteinte : votre programme boucle trop longtemps.',
  'debugger.failReason.RECURSION_LIMIT': 'Limite de récursion atteinte : la procédure P1 s\'appelle trop profondément.',
  'debugger.failReason.INCOMPLETE_GOALS': 'Toutes les balises n\'ont pas été allumées.',
  'common.reset': 'Réinitialiser',
}

const { t: tLabel } = useSafeI18n(FR_FALLBACK)

const traceFrames = computed(() => store.traceFrames)
const traceCursor = computed(() => store.traceCursor)
const isExecuting = computed(() => engine.isExecuting.value)

const canStepBack = computed<boolean>(() => {
  return traceFrames.value.length > 0 && traceCursor.value >= 0
})

const canStepForward = computed<boolean>(() => {
  if (store.program.length === 0) {
    return false
  }
  if (traceFrames.value.length > 0 && traceCursor.value >= traceFrames.value.length - 1) {
    return false
  }
  return true
})

const canPlayOrPause = computed<boolean>(() => {
  return isExecuting.value || store.canExecute
})

const currentSpeedIndex = computed<number>(() => {
  const idx = PLAYBACK_SPEEDS.findIndex(s => s.value === store.executionSpeed)
  return idx >= 0
    ? idx
    : 1
})

const currentSpeedLabel = computed<string>(() => {
  return PLAYBACK_SPEEDS[currentSpeedIndex.value]?.label ?? '1×'
})

const scrubberMax = computed<number>(() => {
  return Math.max(0, traceFrames.value.length - 1)
})

const stepCounterLabel = computed<string>(() => {
  if (traceFrames.value.length === 0) {
    return tLabel('debugger.idleHint')
  }
  return tLabel('debugger.stepCounter', {
    current: Math.max(0, traceCursor.value + 1),
    total: traceFrames.value.length,
  })
})

const failReasonMessage = computed<string | null>(() => {
  if (store.status !== 'FAIL') {
    return null
  }
  const reason = store.lastRunResult?.failReason
  if (!reason) {
    return null
  }
  return tLabel(`debugger.failReason.${reason}`)
})

function handleStepBack() {
  if (!canStepBack.value) {
    return
  }
  engine.stepBackward()
}

function handlePlayPause() {
  if (isExecuting.value) {
    engine.pause()
    return
  }
  if (store.canExecute) {
    void engine.execute()
  }
}

function handleStepForward() {
  if (!canStepForward.value) {
    return
  }
  engine.stepForward()
}

function handleReset() {
  engine.stop()
}

function handleCycleSpeed() {
  const nextIndex = (currentSpeedIndex.value + 1) % PLAYBACK_SPEEDS.length
  const nextOption = PLAYBACK_SPEEDS[nextIndex]
  if (nextOption) {
    engine.setSpeed(nextOption.value)
  }
}

function handleScrub(event: Event) {
  const target = event.target as HTMLInputElement | null
  if (!target) {
    return
  }
  engine.seekTrace(Number(target.value))
}

function isInteractiveOrEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
    return true
  }
  return Boolean(target.closest('button, a, [role="button"], [role="tab"], [role="slider"], [role="menuitem"]'))
}

function handleKeydown(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) {
    return
  }
  if (overlayStack.topOverlay.value !== null) {
    return
  }
  if (isInteractiveOrEditableTarget(event.target)) {
    return
  }

  if (event.code === 'Space' || event.key === ' ') {
    if (store.program.length > 0) {
      event.preventDefault()
      handlePlayPause()
    }
    return
  }

  if (event.key === 'ArrowLeft') {
    if (traceFrames.value.length > 0) {
      event.preventDefault()
      engine.stepBackward()
    }
    return
  }

  if (event.key === 'ArrowRight') {
    if (store.program.length > 0) {
      event.preventDefault()
      engine.stepForward()
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <section
    data-testid="time-travel-bar"
    :aria-label="tLabel('debugger.title')"
    class="p-2.5 bg-[#181D2E] border border-[#252E4C] rounded-xl shadow-[0_6px_18px_-8px_rgba(7,9,15,0.8)] flex flex-col gap-2"
  >
    <!-- Header & Transport Controls -->
    <div class="flex items-center justify-between gap-2 flex-wrap">
      <div class="flex items-center gap-1.5 px-1">
        <UIcon name="i-ph-clock-counter-clockwise-bold" class="w-3.5 h-3.5 text-violet-300" />
        <span class="text-[10px] font-display font-bold text-stone-300 uppercase tracking-[0.16em]">
          {{ tLabel('debugger.title') }}
        </span>
      </div>

      <div class="flex items-center gap-1">
        <UButton
          data-testid="tt-step-back"
          icon="i-ph-skip-back-bold"
          size="xs"
          color="neutral"
          variant="outline"
          :disabled="!canStepBack"
          :aria-label="tLabel('debugger.stepBack')"
          :title="tLabel('debugger.stepBack')"
          class="border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-violet-400 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          @click="handleStepBack"
        />

        <UButton
          data-testid="tt-play-pause"
          :icon="isExecuting ? 'i-ph-pause-bold' : 'i-ph-play-fill'"
          size="xs"
          color="primary"
          variant="solid"
          :disabled="!canPlayOrPause"
          :aria-label="isExecuting ? tLabel('debugger.pause') : tLabel('debugger.play')"
          :title="isExecuting ? tLabel('debugger.pause') : tLabel('debugger.play')"
          class="bg-mint-300 hover:bg-mint-200 text-[#0E111B] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          @click="handlePlayPause"
        />

        <UButton
          data-testid="tt-step-forward"
          icon="i-ph-skip-forward-bold"
          size="xs"
          color="neutral"
          variant="outline"
          :disabled="!canStepForward"
          :aria-label="tLabel('debugger.stepForward')"
          :title="tLabel('debugger.stepForward')"
          class="border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-violet-400 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          @click="handleStepForward"
        />

        <UButton
          data-testid="tt-reset"
          icon="i-ph-arrow-clockwise-bold"
          size="xs"
          color="neutral"
          variant="outline"
          :aria-label="tLabel('common.reset')"
          :title="tLabel('common.reset')"
          class="border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-violet-400 cursor-pointer"
          @click="handleReset"
        />

        <UButton
          data-testid="tt-speed"
          size="xs"
          color="secondary"
          variant="outline"
          :aria-label="`${tLabel('debugger.speedLabel')}: ${currentSpeedLabel}`"
          :title="tLabel('debugger.speedLabel')"
          class="border-[#3E4C6E] bg-[#0E111B] text-violet-300 font-mono font-bold text-[10px] tabular-nums min-w-[44px] justify-center hover:border-mint-300 cursor-pointer"
          @click="handleCycleSpeed"
        >
          {{ currentSpeedLabel }}
        </UButton>
      </div>
    </div>

    <!-- Scrubber & Step Counter -->
    <div class="flex flex-col gap-1 px-1">
      <div class="flex items-center gap-2">
        <input
          data-testid="tt-scrubber"
          type="range"
          :min="-1"
          :max="scrubberMax"
          :value="traceCursor"
          :disabled="traceFrames.length === 0"
          :aria-label="tLabel('debugger.title')"
          class="w-full accent-mint-300 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed h-1.5 bg-[#0E111B] rounded-lg"
          @input="handleScrub"
        >
      </div>
      <div
        data-testid="tt-step-counter"
        class="text-[11px] font-mono text-stone-400 tabular-nums leading-snug"
      >
        {{ stepCounterLabel }}
      </div>
    </div>

    <!-- Localized Failure Reason Chip -->
    <div
      v-if="failReasonMessage"
      data-testid="tt-fail-reason"
      role="status"
      class="px-2.5 py-1.5 rounded-lg bg-violet-400/10 border border-violet-400/35 flex items-start gap-2 text-[11px] text-violet-200 leading-snug"
    >
      <UIcon name="i-ph-warning-circle-bold" class="w-3.5 h-3.5 text-violet-300 shrink-0 mt-0.5" />
      <span>{{ failReasonMessage }}</span>
    </div>
  </section>
</template>
