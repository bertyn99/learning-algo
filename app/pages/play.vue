<script setup lang="ts">
import type { RobotMood } from '#shared/ports/stage.port'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import LiveCodeDrawer from '~/components/game/LiveCodeDrawer.vue'
import VictorySlabModal from '~/components/game/VictorySlabModal.vue'
import { useGameEngine } from '~/composables/useGameEngine'
import { useOverlayStack } from '~/composables/useOverlayStack'
import { useGameStore } from '~/stores/game'

const store = useGameStore()
const engine = useGameEngine()
const route = useRoute()
const { locale, setLocale, t } = useI18n()
const overlayStack = useOverlayStack()

const isCodeDrawerOpen = ref(false)
const isVictoryOpen = ref(false)

const robotMood = computed<RobotMood>(() => {
  if (store.status === 'WIN') {
    return 'win'
  }
  if (store.status === 'FAIL') {
    const reason = store.lastRunResult?.failReason
    if (reason === 'INVALID_MOVE' || reason === 'INVALID_JUMP') {
      return 'bonk'
    }
    if (reason === 'STEP_LIMIT' || reason === 'RECURSION_LIMIT') {
      return 'dizzy'
    }
    return 'confused'
  }
  return 'idle'
})

watch(
  () => store.status,
  (status, prevStatus) => {
    if (status === 'WIN' && prevStatus !== 'WIN' && store.lastRunResult?.score) {
      isVictoryOpen.value = true
    }
    else if (status === 'IDLE') {
      isVictoryOpen.value = false
    }
  },
)

function handleVictoryNext(): void {
  isVictoryOpen.value = false
  store.nextLevel()
}

function handleVictoryReplay(): void {
  engine.stop()
  isVictoryOpen.value = false
}

function toggleLocale() {
  setLocale(locale.value.startsWith('en')
    ? 'fr'
    : 'en')
}

onMounted(() => {
  if (import.meta.client) {
    window.addEventListener('keydown', overlayStack.handleKeydown)
  }
  if (route.query.custom === '1' && import.meta.client) {
    const raw = localStorage.getItem('logicbot_custom_level')
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        store.loadCustomLevel(parsed)
        return
      }
      catch {
        // Fallback to default level
      }
    }
  }
  const levelId = route.query.level
    ? Number(route.query.level)
    : 1
  const validLevel = store.levels.some(l => l.id === levelId)
    ? levelId
    : 1
  engine.loadLevel(validLevel)
})

onBeforeUnmount(() => {
  if (import.meta.client) {
    window.removeEventListener('keydown', overlayStack.handleKeydown)
  }
})

const pageTitle = computed(() =>
  locale.value.startsWith('en')
    ? `Level ${store.currentLevelId} - LogicBot`
    : `Niveau ${store.currentLevelId} - LogicBot`,
)

useHead({
  title: pageTitle,
})
</script>

<template>
  <div class="game-page h-screen w-screen bg-[#0E111B] text-stone-100 flex flex-col overflow-hidden select-none safe-area-inset">
    <!-- Subtle Monolith Atmospheric Radial Backdrop -->
    <div
      class="fixed inset-0 pointer-events-none z-0"
      style="background: radial-gradient(ellipse 75% 60% at 35% 45%, rgba(37, 46, 76, 0.35), rgba(14, 17, 27, 0.96) 72%)"
    />

    <!-- Compact Top Bar -->
    <header
      class="relative z-20 h-12 flex items-center justify-between px-4 bg-[#181D2E]/95 backdrop-blur-md border-b border-[#252E4C]"
    >
      <div class="flex items-center gap-3">
        <NuxtLink
          to="/"
          class="group flex items-center gap-1.5 text-stone-300 hover:text-mint-300 transition-colors font-display font-bold uppercase tracking-wider text-xs"
        >
          <UIcon name="i-ph-caret-left-bold" class="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
          <span>{{ t('common.quit') }}</span>
        </NuxtLink>
      </div>

      <div class="flex items-center gap-2">
        <UIcon name="i-ph-compass-bold" class="text-mint-300 w-5 h-5" />
        <h1 class="text-base sm:text-lg font-display font-bold tracking-[0.14em] text-stone-100 uppercase">
          {{ locale.startsWith('en') ? 'LEVEL' : 'NIVEAU' }}
          <span class="text-violet-300 font-mono tabular-nums">{{ store.currentLevelId }}</span>
        </h1>
      </div>

      <div class="flex items-center gap-1.5">
        <UButton
          icon="i-ph-code-bold"
          :variant="isCodeDrawerOpen ? 'soft' : 'outline'"
          :color="isCodeDrawerOpen ? 'primary' : 'neutral'"
          size="xs"
          :aria-expanded="isCodeDrawerOpen"
          class="border-[#252E4C] bg-[#0E111B] text-stone-200 hover:border-mint-300 font-mono font-bold text-xs cursor-pointer"
          @click="isCodeDrawerOpen = !isCodeDrawerOpen"
        >
          {{ t('codeDrawer.button') }}
        </UButton>
        <UButton
          icon="i-ph-translate-bold"
          variant="outline"
          color="neutral"
          size="xs"
          class="border-[#252E4C] bg-[#0E111B] text-stone-200 hover:border-mint-300 font-mono font-bold text-xs cursor-pointer"
          @click="toggleLocale"
        >
          {{ t('common.langToggle') }}
        </UButton>
        <NuxtLink to="/builder">
          <UButton
            icon="i-ph-cube-transparent-bold"
            variant="ghost"
            color="neutral"
            size="xs"
            class="font-display font-bold uppercase tracking-wider text-xs text-stone-200 hover:text-mint-300 cursor-pointer"
          >
            {{ t('common.editor') }}
          </UButton>
        </NuxtLink>
        <UButton
          icon="i-ph-arrow-clockwise-bold"
          variant="ghost"
          color="neutral"
          size="xs"
          class="font-display font-bold uppercase tracking-wider text-xs text-stone-200 hover:text-violet-300 cursor-pointer"
          @click="engine.stop()"
        >
          {{ t('common.reset') }}
        </UButton>
      </div>
    </header>

    <!-- Main Game Layout - Full Screen -->
    <main class="relative z-10 flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
      <!-- Left: Viewport Area (The 3D Isometric Sanctum) -->
      <section class="flex-[1.2] flex items-center justify-center p-3 sm:p-4 lg:p-6 min-h-0">
        <div class="w-full h-full max-w-[700px] max-h-full aspect-square relative">
          <div
            class="w-full h-full border border-[#252E4C] rounded-3xl bg-[#181D2E]/85 p-3 sm:p-4 shadow-[0_18px_40px_-14px_rgba(7,9,15,0.85)] flex items-center justify-center relative z-10 overflow-hidden"
          >
            <!-- Carved Corner Brackets -->
            <div class="absolute top-3.5 left-3.5 w-6 h-6 border-t-2 border-l-2 border-mint-300/35 rounded-tl-lg pointer-events-none" />
            <div class="absolute top-3.5 right-3.5 w-6 h-6 border-t-2 border-r-2 border-mint-300/35 rounded-tr-lg pointer-events-none" />
            <div class="absolute bottom-3.5 left-3.5 w-6 h-6 border-b-2 border-l-2 border-mint-300/35 rounded-bl-lg pointer-events-none" />
            <div class="absolute bottom-3.5 right-3.5 w-6 h-6 border-b-2 border-r-2 border-mint-300/35 rounded-br-lg pointer-events-none" />

            <LogicBotStage
              :level="store.currentLevel"
              :robot="store.robot"
              :lit-goals="store.litGoals"
              :interactive-state="store.interactiveState"
              :active-action="store.activeAction"
              :robot-mood="robotMood"
              :step-duration-ms="store.executionSpeed"
            />
          </div>
        </div>
      </section>

      <!-- Right: Control Center -->
      <aside class="flex-1 flex flex-col border-t lg:border-t-0 lg:border-l border-[#252E4C] bg-[#141928]/90 backdrop-blur-md min-h-0">
        <!-- Scrollable content area -->
        <div class="flex-1 flex flex-col min-h-0 p-3 gap-3 overflow-y-auto custom-scrollbar">
          <!-- Level Description & Controls Card -->
          <GameControls @open-victory="isVictoryOpen = true" />

          <!-- Editor Zone -->
          <div
            class="flex-1 flex flex-col min-h-[280px] lg:min-h-0 border border-[#252E4C] rounded-2xl bg-[#181D2E]/90 p-3 shadow-[0_12px_30px_-12px_rgba(7,9,15,0.8)]"
          >
            <GameEditor />
          </div>
        </div>
      </aside>

      <!-- Collapsible Live Code Drawer -->
      <LiveCodeDrawer
        :open="isCodeDrawerOpen"
        @close="isCodeDrawerOpen = false"
      />
    </main>

    <!-- Victory Slab Modal -->
    <VictorySlabModal
      :open="isVictoryOpen"
      :level="store.currentLevel"
      :evaluation="store.lastRunResult?.score"
      :elapsed-sec="store.lastRunResult?.elapsedSec"
      :has-next-level="store.hasNextLevel"
      @close="isVictoryOpen = false"
      @next="handleVictoryNext"
      @replay="handleVictoryReplay"
      @inspect-trace="isVictoryOpen = false"
    />
  </div>
</template>

<style>
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: rgba(14, 17, 27, 0.5);
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(140, 229, 198, 0.22);
  border-radius: 10px;
}

.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(140, 229, 198, 0.42);
}
</style>
