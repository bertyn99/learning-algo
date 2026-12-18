<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { PLAYBACK_SPEEDS } from "#shared/engine/constants";
import TimeTravelBar from "~/components/game/TimeTravelBar.vue";
import { useElapsedTimer } from "~/composables/game/useElapsedTimer";
import { useGameEngine } from "~/composables/useGameEngine";
import { useLocalize, useSafeI18n } from "~/composables/useLocalize";
import { useGameStore } from "~/stores/game";

const props = withDefaults(
  defineProps<{
    compact?: boolean;
    debuggerExpanded?: boolean;
  }>(),
  {
    compact: false,
    debuggerExpanded: false,
  },
);

const emit = defineEmits<{
  (e: "openVictory"): void;
  (e: "update:debuggerExpanded", value: boolean): void;
}>();

const store = useGameStore();
const engine = useGameEngine();
const { localize } = useLocalize();

const FR_FALLBACK: Record<string, string> = {
  "controls.execution": "Exécution",
  "controls.winTitle": "Niveau terminé !",
  "controls.winDesc": "Toutes les balises ont été activées avec succès.",
  "controls.elapsedTime": "Temps",
  "controls.openVictory": "Score / Sceau",
  "controls.debugToggle": "Débogueur",
  "common.execute": "Exécuter",
  "common.reset": "Réinitialiser",
  "common.next": "Suivant",
};

const { t: tLabel } = useSafeI18n(FR_FALLBACK);

const level = computed(() => store.currentLevel);
const levelTitle = computed(() => localize(level.value?.title));
const levelDescription = computed(() => localize(level.value?.description));

const status = computed(() => store.status);
const canExecute = computed(() => store.canExecute);
const hasNextLevel = computed(() => store.hasNextLevel);

const { formattedElapsed } = useElapsedTimer();

// Progressive disclosure for Debugger: tucked away by default, auto-opens on pause/stepping, always collapsible
const manualDebuggerOpen = ref(props.debuggerExpanded);

watch(
  () => props.debuggerExpanded,
  (val) => {
    manualDebuggerOpen.value = val;
  },
);

watch(
  () => store.levelLoadedAt,
  () => {
    manualDebuggerOpen.value = false;
    emit("update:debuggerExpanded", false);
  },
);

watch(
  () => store.isPaused,
  (paused) => {
    if (paused) {
      manualDebuggerOpen.value = true;
      emit("update:debuggerExpanded", true);
    }
  },
);

watch(
  () => store.traceCursor,
  (cursor) => {
    if (cursor >= 0 && store.status !== "RUNNING") {
      manualDebuggerOpen.value = true;
      emit("update:debuggerExpanded", true);
    }
  },
);

const showDebugger = computed<boolean>(() => manualDebuggerOpen.value);

function toggleDebugger() {
  manualDebuggerOpen.value = !manualDebuggerOpen.value;
  emit("update:debuggerExpanded", manualDebuggerOpen.value);
}

const currentSpeedIndex = computed(() => {
  const index = PLAYBACK_SPEEDS.findIndex((s) => s.value === store.executionSpeed);
  return index >= 0 ? index : 1;
});

const currentSpeed = computed(() => PLAYBACK_SPEEDS[currentSpeedIndex.value] || PLAYBACK_SPEEDS[1]);

function toggleSpeed() {
  const nextIndex = (currentSpeedIndex.value + 1) % PLAYBACK_SPEEDS.length;
  const nextSpeed = PLAYBACK_SPEEDS[nextIndex];
  if (nextSpeed && engine) {
    engine.setSpeed(nextSpeed.value);
  }
}

async function handlePlay() {
  if (canExecute.value && engine) {
    await engine.execute();
  }
}

function handleReset() {
  if (engine) {
    engine.stop();
  } else {
    store.reset();
  }
}

function handleNextLevel() {
  store.nextLevel();
}
</script>

<template>
  <div v-if="level" class="flex flex-col gap-2">
    <!-- Level Context Card (hidden in compact /play mode where Top Bar + Companion handle it) -->
    <div
      v-if="!props.compact"
      class="p-2.5 bg-[#181D2E] border-2 border-[#252E4C] rounded-lg shadow-[0_8px_24px_-10px_rgba(7,9,15,0.8)]"
    >
      <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1.5 min-w-0">
        <h2
          class="text-sm sm:text-base font-display font-bold text-mint-300 tracking-tight leading-snug min-w-0"
        >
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
            {{ level.id >= 90 ? "CUSTOM" : `LVL ${level.id} / ${store.campaignLevels.length}` }}
          </div>
        </div>
      </div>
      <p
        class="text-xs text-stone-200 font-medium leading-relaxed border-l-2 border-[var(--world-accent,#8ce5c6)] pl-3 py-0.5"
      >
        {{ levelDescription }}
      </p>
    </div>

    <!-- Single-Row Execution Bar -->
    <div class="flex flex-col gap-2">
      <div class="flex items-center gap-1.5 min-w-0">
        <!-- Main Run Button -->
        <UButton
          size="sm"
          :disabled="!canExecute"
          class="flex-1 min-w-0 py-1.5 max-sm:min-h-11 rounded-md font-display font-bold uppercase tracking-[0.12em] transition-colors duration-150 cursor-pointer disabled:opacity-100 disabled:cursor-not-allowed"
          :class="
            canExecute
              ? 'bg-mint-300 hover:bg-mint-200 text-[#0E111B] border-b-[3px] border-mint-500'
              : 'stone-btn-disabled'
          "
          @click="handlePlay"
        >
          <template #leading>
            <UIcon name="i-ph-play-fill" class="w-4 h-4 shrink-0" />
          </template>
          <span class="truncate">{{ tLabel("common.execute") }}</span>
        </UButton>

        <!-- Compact Action Buttons -->
        <div class="flex items-center gap-1 shrink-0">
          <!-- Reset Sub-button -->
          <UButton
            data-testid="controls-reset"
            icon="i-ph-arrow-clockwise-bold"
            color="neutral"
            variant="outline"
            size="sm"
            :aria-label="tLabel('common.reset')"
            :title="tLabel('common.reset')"
            class="rounded-md border border-[#3E4C6E] bg-[#181D2E] hover:border-[var(--world-accent,#8ce5c6)] hover:bg-[#252E4C] text-stone-200 transition-colors duration-150 cursor-pointer max-sm:min-h-11 max-sm:min-w-11"
            @click="handleReset"
          />

          <!-- Speed Toggle -->
          <UButton
            data-testid="controls-speed"
            :icon="currentSpeed?.icon"
            color="neutral"
            variant="outline"
            size="sm"
            class="rounded-md border border-[#3E4C6E] bg-[#181D2E] hover:border-[var(--world-accent,#8ce5c6)] hover:bg-[#252E4C] text-stone-200 font-mono font-bold uppercase tracking-wider text-[10px] tabular-nums min-w-[50px] max-sm:min-h-11 max-sm:min-w-11 justify-center transition-colors duration-150 cursor-pointer"
            @click="toggleSpeed"
          >
            {{ currentSpeed?.label }}
          </UButton>

          <!-- Debugger Progressive Disclosure Toggle -->
          <UButton
            data-testid="toggle-debugger-btn"
            icon="i-ph-clock-counter-clockwise-bold"
            :color="showDebugger ? 'primary' : 'neutral'"
            :variant="showDebugger ? 'soft' : 'outline'"
            size="sm"
            :aria-expanded="showDebugger"
            :aria-label="tLabel('controls.debugToggle')"
            :title="tLabel('controls.debugToggle')"
            class="rounded-md border border-[#3E4C6E] bg-[#181D2E] hover:border-[var(--world-accent,#8ce5c6)] text-stone-200 transition-colors duration-150 cursor-pointer max-sm:min-h-11 max-sm:min-w-11"
            @click="toggleDebugger"
          />
        </div>
      </div>

      <!-- Time-Travel Debugger Transport Bar (auto-expands when toggled, paused, or stepping) -->
      <TimeTravelBar v-if="showDebugger" compact />
    </div>

    <!-- Win Banner (standalone non-compact mode only; /play uses SanctumCompanion + VictorySlabModal) -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="transform scale-95 opacity-0"
      enter-to-class="transform scale-100 opacity-100"
      leave-active-class="transition duration-150 ease-out"
      leave-from-class="transform scale-100 opacity-100"
      leave-to-class="transform scale-95 opacity-0"
    >
      <div
        v-if="!props.compact && status === 'WIN'"
        class="p-3 border-2 border-mint-300/45 bg-[#181D2E] rounded-lg relative overflow-hidden"
      >
        <div class="relative z-10 flex items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-2.5 flex-1 min-w-0">
            <div class="p-1.5 bg-mint-300/15 border border-mint-300/35 rounded-lg shrink-0">
              <UIcon name="i-ph-trophy-bold" class="w-4 h-4 text-mint-300" />
            </div>
            <div class="flex-1 min-w-0">
              <h3
                class="text-xs font-display font-bold text-mint-300 uppercase tracking-wide leading-tight"
              >
                {{ tLabel("controls.winTitle") }}
              </h3>
              <p class="text-[11px] text-stone-300 leading-snug truncate">
                {{ tLabel("controls.winDesc") }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <UButton
              data-testid="win-open-victory"
              icon="i-ph-seal-check-bold"
              size="xs"
              variant="outline"
              color="neutral"
              class="border-[#3E4C6E] bg-[#0E111B] hover:border-mint-300 text-mint-200 font-mono font-bold uppercase tracking-wider text-[10px] cursor-pointer"
              @click="emit('openVictory')"
            >
              {{ tLabel("controls.openVictory") }}
            </UButton>

            <UButton
              v-if="hasNextLevel"
              icon="i-ph-arrow-right-bold"
              size="sm"
              variant="solid"
              color="primary"
              class="font-display font-bold uppercase tracking-wider px-3 bg-mint-300 hover:bg-mint-200 text-[#0E111B] shrink-0 cursor-pointer"
              @click="handleNextLevel"
            >
              {{ tLabel("common.next") }}
            </UButton>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
