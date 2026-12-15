<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { PLAYBACK_SPEEDS } from '#shared/engine/constants'
import TimeTravelBar from '~/components/game/TimeTravelBar.vue'
import { useGameEngine } from '~/composables/useGameEngine'
import { useLocalize, useSafeI18n } from '~/composables/useLocalize'
import { useGameStore } from '~/stores/game'

const emit = defineEmits<{
  (e: 'openVictory'): void
}>()

const store = useGameStore()
const engine = useGameEngine()
const { localize } = useLocalize()

const FR_FALLBACK: Record<string, string> = {
  'controls.execution': 'Exécution',
  'controls.winTitle': 'Niveau terminé !',
  'controls.winDesc': 'Toutes les balises ont été activées avec succès.',
  'controls.failTitle': 'Oups !',
  'controls.failDesc': 'Le robot n\'a pas atteint tous les objectifs.',
  'controls.elapsedTime': 'Temps',
  'controls.openVictory': 'Score / Sceau',
  'common.execute': 'Exécuter',
  'common.reset': 'Réinitialiser',
  'common.next': 'Suivant',
  'common.retry': 'Réessayer',
  'dda.title': 'Indice d\'assistance',
  'dda.subtitle': 'Besoin d\'un coup de pouce après plusieurs essais ?',
  'dda.nextHint': 'Indice suivant',
  'dda.fallbackInvalidMove': 'Vérifie la case devant le robot : évite le vide et assure-toi que la hauteur est identique.',
  'dda.fallbackInvalidJump': 'Le saut ne permet de monter ou descendre que d\'un seul niveau de hauteur à la fois.',
  'dda.fallbackStepLimit': 'Réduis le nombre de répétitions ou ajoute une condition Si Rune pour éviter une boucle infinie.',
  'dda.fallbackRecursionLimit': 'Protège l\'appel à P1 avec une condition Si Rune pour arrêter la récursion.',
  'dda.fallbackIncompleteGoals': 'Assure-toi d\'exécuter ALLUMER (LIGHT) sur chaque balise cible.',
}

const { t: tLabel } = useSafeI18n(FR_FALLBACK)

const level = computed(() => store.currentLevel)
const levelTitle = computed(() => localize(level.value?.title))
const levelDescription = computed(() => localize(level.value?.description))

const status = computed(() => store.status)
const canExecute = computed(() => store.canExecute)
const hasNextLevel = computed(() => store.hasNextLevel)

// Soft elapsed timer (mm:ss), freezes on WIN
const nowMs = ref(Date.now())
let timerInterval: ReturnType<typeof setInterval> | null = null

const elapsedSeconds = computed<number>(() => {
  if (store.status === 'WIN' && store.lastRunResult?.elapsedSec !== undefined) {
    return store.lastRunResult.elapsedSec
  }
  return Math.max(0, Math.floor((nowMs.value - store.levelLoadedAt) / 1000))
})

const formattedElapsed = computed<string>(() => {
  const total = elapsedSeconds.value
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
})

onMounted(() => {
  timerInterval = setInterval(() => {
    if (store.status !== 'WIN') {
      nowMs.value = Date.now()
    }
  }, 1000)
})

onUnmounted(() => {
  if (timerInterval !== null) {
    clearInterval(timerInterval)
    timerInterval = null
  }
})

// 2-Fail Gentle DDA Safety Net
const hintIndex = ref(0)

watch(() => store.levelLoadedAt, () => {
  hintIndex.value = 0
  nowMs.value = Date.now()
})

const showDdaSafetyNet = computed<boolean>(() => {
  return store.consecutiveFails >= 2 && store.status !== 'WIN'
})

const levelHints = computed(() => level.value?.hints ?? [])

const activeDdaHint = computed<string>(() => {
  if (levelHints.value.length > 0) {
    const safeIdx = hintIndex.value % levelHints.value.length
    return localize(levelHints.value[safeIdx])
  }
  switch (store.lastRunResult?.failReason) {
    case 'INVALID_MOVE':
      return tLabel('dda.fallbackInvalidMove')
    case 'INVALID_JUMP':
      return tLabel('dda.fallbackInvalidJump')
    case 'STEP_LIMIT':
      return tLabel('dda.fallbackStepLimit')
    case 'RECURSION_LIMIT':
      return tLabel('dda.fallbackRecursionLimit')
    case 'INCOMPLETE_GOALS':
    default:
      return tLabel('dda.fallbackIncompleteGoals')
  }
})

function handleNextHint() {
  if (levelHints.value.length <= 1) {
    return
  }
  hintIndex.value = (hintIndex.value + 1) % levelHints.value.length
}

const currentSpeedIndex = computed(() => {
  const index = PLAYBACK_SPEEDS.findIndex(s => s.value === store.executionSpeed)
  return index >= 0
    ? index
    : 1
})

const currentSpeed = computed(() => PLAYBACK_SPEEDS[currentSpeedIndex.value] || PLAYBACK_SPEEDS[1])

function toggleSpeed() {
  const nextIndex = (currentSpeedIndex.value + 1) % PLAYBACK_SPEEDS.length
  const nextSpeed = PLAYBACK_SPEEDS[nextIndex]
  if (nextSpeed && engine) {
    engine.setSpeed(nextSpeed.value)
  }
}

async function handlePlay() {
  if (canExecute.value && engine) {
    await engine.execute()
  }
}

function handleReset() {
  if (engine) {
    engine.stop()
  }
  else {
    store.reset()
  }
}

function handleNextLevel() {
  store.nextLevel()
}
</script>

<template>
  <div v-if="level" class="flex flex-col gap-3">
    <!-- Level Context Card (Title & Description) -->
    <div class="p-3.5 bg-[#181D2E] border border-[#252E4C] rounded-xl shadow-[0_8px_24px_-10px_rgba(7,9,15,0.8)]">
      <div class="flex items-start justify-between gap-2 mb-2">
        <h2 class="text-lg sm:text-xl font-display font-bold text-mint-300 tracking-tight leading-snug">
          {{ levelTitle }}
        </h2>
        <div class="flex items-center gap-1.5 shrink-0">
          <div
            data-testid="elapsed-timer"
            :aria-label="tLabel('controls.elapsedTime')"
            class="flex items-center gap-1 text-[10px] font-mono font-semibold text-stone-400 bg-[#0E111B] px-2 py-0.5 rounded-md border border-[#252E4C] tabular-nums"
          >
            <UIcon name="i-ph-clock-bold" class="w-3 h-3 text-stone-400" />
            <span>{{ formattedElapsed }}</span>
          </div>
          <div
            class="text-[10px] font-mono font-bold text-stone-300 uppercase tracking-widest bg-[#0E111B] px-2 py-0.5 rounded-md border border-[#252E4C] tabular-nums"
          >
            {{ level.id >= 90 ? 'CUSTOM' : `LVL ${level.id} / ${store.campaignLevels.length}` }}
          </div>
        </div>
      </div>
      <p class="text-xs text-stone-200 font-medium leading-relaxed border-l-2 border-violet-400/60 pl-3 py-0.5">
        {{ levelDescription }}
      </p>
    </div>

    <!-- Execution Controls (Play, Reset, Speed) -->
    <div class="flex flex-col gap-2">
      <div class="flex items-center gap-2 mb-0.5 px-1">
        <UIcon name="i-ph-play-bold" class="text-mint-300 w-3.5 h-3.5" />
        <span class="text-[10px] font-display font-bold text-stone-300 uppercase tracking-[0.18em]">
          {{ tLabel('controls.execution') }}
        </span>
      </div>

      <div class="flex flex-col sm:flex-row gap-2">
        <!-- Main Run Button -->
        <UButton
          size="lg"
          :disabled="!canExecute"
          class="flex-2 py-2.5 font-display font-bold uppercase tracking-[0.15em] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          :class="canExecute
            ? 'bg-mint-300 hover:bg-mint-200 text-[#0E111B] border-b-[3px] border-mint-500'
            : 'bg-[#252E4C] text-stone-400'"
          @click="handlePlay"
        >
          <template #leading>
            <UIcon name="i-ph-play-fill" class="w-4 h-4" />
          </template>
          {{ tLabel('common.execute') }}
        </UButton>

        <!-- Action Buttons Row -->
        <div class="flex flex-1 gap-2">
          <!-- Reset Sub-button -->
          <UButton
            icon="i-ph-arrow-clockwise-bold"
            color="neutral"
            variant="outline"
            size="lg"
            class="flex-1 border border-[#3E4C6E] bg-[#181D2E] hover:border-violet-400 hover:bg-[#252E4C] text-stone-200 transition-all font-mono font-bold uppercase tracking-wider text-[10px] cursor-pointer"
            @click="handleReset"
          >
            {{ tLabel('common.reset') }}
          </UButton>

          <!-- Speed Toggle -->
          <UButton
            data-testid="controls-speed"
            :icon="currentSpeed?.icon"
            color="secondary"
            variant="outline"
            size="lg"
            class="flex-1 border border-[#3E4C6E] bg-[#181D2E] hover:border-mint-300 hover:bg-[#252E4C] text-violet-300 font-mono font-bold uppercase tracking-wider text-[10px] tabular-nums min-w-[90px] transition-all cursor-pointer"
            @click="toggleSpeed"
          >
            {{ currentSpeed?.label }}
          </UButton>
        </div>
      </div>

      <!-- Time-Travel Debugger Transport Bar -->
      <TimeTravelBar />
    </div>

    <!-- 2-Fail Gentle DDA Safety Net -->
    <div
      v-if="showDdaSafetyNet"
      data-testid="dda-safety-net"
      class="p-3 bg-[#181D2E] border border-amber-400/35 rounded-xl flex flex-col gap-2"
    >
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-2">
          <div class="p-1.5 rounded-lg bg-amber-400/15 border border-amber-400/30 shrink-0">
            <UIcon name="i-ph-lightbulb-bold" class="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <h3 class="text-xs font-display font-bold text-amber-200 uppercase tracking-wider leading-tight">
              {{ tLabel('dda.title') }}
            </h3>
            <p class="text-[10px] text-stone-400 leading-snug">
              {{ tLabel('dda.subtitle') }}
            </p>
          </div>
        </div>

        <UButton
          v-if="levelHints.length > 1"
          data-testid="dda-next-hint"
          size="xs"
          color="neutral"
          variant="outline"
          icon="i-ph-arrow-right-bold"
          class="border-amber-400/35 bg-[#0E111B] text-amber-200 hover:border-amber-300 text-[10px] font-mono uppercase tracking-wider shrink-0 cursor-pointer"
          @click="handleNextHint"
        >
          {{ tLabel('dda.nextHint') }}
        </UButton>
      </div>

      <p
        data-testid="dda-hint-text"
        class="text-xs text-stone-200 leading-relaxed pl-2 border-l-2 border-mint-300/50"
      >
        {{ activeDdaHint }}
      </p>
    </div>

    <!-- Success/Failure Feedback Banner -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="transform scale-95 opacity-0"
      enter-to-class="transform scale-100 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="transform scale-100 opacity-100"
      leave-to-class="transform scale-95 opacity-0"
    >
      <div v-if="status === 'WIN' || status === 'FAIL'" class="mt-2 flex flex-col gap-3">
        <!-- Success Banner -->
        <div
          v-if="status === 'WIN'"
          class="p-3.5 border-rune-mint bg-[#181D2E] rounded-xl relative overflow-hidden"
        >
          <div class="relative z-10 flex items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-3 flex-1 min-w-0">
              <div class="p-2 bg-mint-300/15 border border-mint-300/35 rounded-lg shrink-0">
                <UIcon name="i-ph-trophy-bold" class="w-5 h-5 text-mint-300" />
              </div>
              <div class="flex-1 min-w-0">
                <h3 class="text-sm font-display font-bold text-mint-300 uppercase tracking-wide leading-tight mb-0.5">
                  {{ tLabel('controls.winTitle') }}
                </h3>
                <p class="text-[11px] text-stone-300 leading-snug">
                  {{ tLabel('controls.winDesc') }}
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <UButton
                data-testid="win-open-victory"
                icon="i-ph-seal-check-bold"
                size="sm"
                variant="outline"
                color="neutral"
                class="border-[#3E4C6E] bg-[#0E111B] hover:border-mint-300 text-mint-200 font-mono font-bold uppercase tracking-wider text-[10px] cursor-pointer"
                @click="emit('openVictory')"
              >
                {{ tLabel('controls.openVictory') }}
              </UButton>

              <UButton
                v-if="hasNextLevel"
                icon="i-ph-arrow-right-bold"
                size="md"
                variant="solid"
                color="primary"
                class="font-display font-bold uppercase tracking-wider py-2 px-4 bg-mint-300 hover:bg-mint-200 text-[#0E111B] shrink-0 cursor-pointer"
                @click="handleNextLevel"
              >
                {{ tLabel('common.next') }}
              </UButton>
            </div>
          </div>
        </div>

        <!-- Failure Banner -->
        <div
          v-if="status === 'FAIL'"
          class="p-3.5 border-rune-violet bg-[#181D2E] rounded-xl relative overflow-hidden flex items-center justify-between gap-3"
        >
          <div class="relative z-10 flex items-center gap-3 min-w-0">
            <div class="p-2 bg-violet-400/15 border border-violet-400/35 rounded-lg shrink-0">
              <UIcon name="i-ph-warning-bold" class="w-5 h-5 text-violet-300" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-display font-bold text-violet-300 uppercase tracking-wide leading-tight mb-0.5">
                {{ tLabel('controls.failTitle') }}
              </h3>
              <p class="text-[11px] text-stone-300 leading-snug">
                {{ tLabel('controls.failDesc') }}
              </p>
            </div>
          </div>

          <UButton
            icon="i-ph-arrow-clockwise-bold"
            size="sm"
            variant="solid"
            color="secondary"
            class="relative z-10 font-display font-bold uppercase tracking-wider py-2 px-3.5 bg-violet-400 hover:bg-violet-300 text-[#0E111B] text-xs shrink-0 cursor-pointer"
            @click="handleReset"
          >
            {{ tLabel('common.retry') }}
          </UButton>
        </div>
      </div>
    </Transition>
  </div>
</template>
