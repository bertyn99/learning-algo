<script setup lang="ts">
import { computed } from 'vue'
import { useGameEngine } from '~/composables/useGameEngine'
import { useLocalize, useSafeI18n } from '~/composables/useLocalize'
import { useGameStore } from '~/stores/game'

const store = useGameStore()
const engine = useGameEngine()
const { localize } = useLocalize()

const FR_FALLBACK: Record<string, string> = {
  'controls.execution': 'Exécution',
  'controls.speedSlow': 'Lent',
  'controls.speedNormal': 'Normal',
  'controls.speedFast': 'Rapide',
  'controls.winTitle': 'Niveau terminé !',
  'controls.winDesc': 'Toutes les balises ont été activées avec succès.',
  'controls.failTitle': 'Oups !',
  'controls.failDesc': 'Le robot n\'a pas atteint tous les objectifs.',
  'common.execute': 'Exécuter',
  'common.reset': 'Réinitialiser',
  'common.next': 'Suivant',
  'common.retry': 'Réessayer',
}

const { t: tLabel } = useSafeI18n(FR_FALLBACK)

const level = computed(() => store.currentLevel)
const levelTitle = computed(() => localize(level.value?.title))
const levelDescription = computed(() => localize(level.value?.description))

const status = computed(() => store.status)
const canExecute = computed(() => store.canExecute)
const hasNextLevel = computed(() => store.hasNextLevel)

const speeds = computed(() => [
  {
    value: 1000,
    label: tLabel('controls.speedSlow'),
    icon: 'i-ph-turtle-bold',
  },
  {
    value: 500,
    label: tLabel('controls.speedNormal'),
    icon: 'i-ph-clock-bold',
  },
  {
    value: 250,
    label: tLabel('controls.speedFast'),
    icon: 'i-ph-lightning-bold',
  },
])

const currentSpeedIndex = computed(() => {
  const index = speeds.value.findIndex(s => s.value === store.executionSpeed)
  return index >= 0
    ? index
    : 1
})

const currentSpeed = computed(() => speeds.value[currentSpeedIndex.value] || speeds.value[1])

function toggleSpeed() {
  const nextIndex = (currentSpeedIndex.value + 1) % speeds.value.length
  const nextSpeed = speeds.value[nextIndex]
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
  engine?.stop()
  store.reset()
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
        <div
          class="shrink-0 text-[10px] font-mono font-bold text-stone-300 uppercase tracking-widest bg-[#0E111B] px-2 py-0.5 rounded-md border border-[#252E4C] tabular-nums"
        >
          {{ level.id >= 90 ? 'CUSTOM' : `LVL ${level.id} / ${store.campaignLevels.length}` }}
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
            :icon="currentSpeed?.icon"
            color="secondary"
            variant="outline"
            size="lg"
            class="flex-1 border border-[#3E4C6E] bg-[#181D2E] hover:border-mint-300 hover:bg-[#252E4C] text-violet-300 font-mono font-bold uppercase tracking-wider text-[10px] min-w-[90px] transition-all cursor-pointer"
            @click="toggleSpeed"
          >
            {{ currentSpeed?.label }}
          </UButton>
        </div>
      </div>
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
          <div class="relative z-10 flex items-center justify-between gap-3">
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
