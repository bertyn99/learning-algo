<script setup lang="ts">
import type { RobotMood } from "#shared/ports/stage.port";
import type { RuneGlyph } from "#shared/schemas/world.zod";
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { getAchievementById } from "#shared/engine/achievements";
import { PLAYBACK_SPEEDS } from "#shared/engine/constants";
import { generateDailyTrial, generateEchoReviewLevel, toLocalDateKey } from "#shared/engine/daily";
import { getDdaPolicy } from "#shared/engine/dda";
import { getConceptById } from "#shared/engine/mastery";
import { COSMETIC_CATALOG } from "#shared/engine/milestones";
import { computeMusicIntensity } from "#shared/engine/musicIntensity";
import { ConceptIdSchema } from "#shared/schemas/progress.zod";
import BlackBoxBar from "~/components/game/BlackBoxBar.vue";
import CompanionTourOverlay from "~/components/game/CompanionTourOverlay.vue";
import GameUtilityStrip from "~/components/game/GameUtilityStrip.vue";
import LiveCodeDrawer from "~/components/game/LiveCodeDrawer.vue";
import LumenPrologueBanner from "~/components/game/LumenPrologueBanner.vue";
import MemoryCrystalHud from "~/components/game/MemoryCrystalHud.vue";
import PromptOrb from "~/components/game/PromptOrb.vue";
import SanctumCompanion from "~/components/game/SanctumCompanion.vue";
import TimeTravelBar from "~/components/game/TimeTravelBar.vue";
import VictorySlabModal from "~/components/game/VictorySlabModal.vue";
import { useGameShortcuts } from "~/composables/game/useGameShortcuts";
import { useGhostReplay } from "~/composables/game/useGhostReplay";
import { useOpeningTutorial } from "~/composables/game/useOpeningTutorial";
import { useProgramDrafts } from "~/composables/game/useProgramDrafts";
import { useAudioSettings } from "~/composables/useAudioSettings";
import { useGameAudio } from "~/composables/useGameAudio";
import { useGameEngine } from "~/composables/useGameEngine";
import { useLocalize } from "~/composables/useLocalize";
import { getWorldTheme } from "~/data/worlds";
import { useGameStore } from "~/stores/game";
import { useNarrativeStore } from "~/stores/narrative";
import { useProgressStore } from "~/stores/progress";

definePageMeta({ layout: "workspace" });

const store = useGameStore();
const progressStore = useProgressStore();
const narrativeStore = useNarrativeStore();
const engine = useGameEngine();
const route = useRoute();
const router = useRouter();
const { locale, t } = useI18n();
const { localize } = useLocalize();
const { loadDraft, saveDraft, loadDraftByKey, saveDraftByKey } = useProgramDrafts();
const ghost = useGhostReplay();
const isDailyRoute = computed(() => route.query.mode === "daily");
const isEchoRoute = computed(() => route.query.mode === "echo");
const ddaPolicy = computed(() => getDdaPolicy(store.currentLevel));
const audioSettings = useAudioSettings();
const toast = useToast();

const isCodeDrawerOpen = shallowRef(false);
const isVictoryOpen = shallowRef(false);
const isFullscreen = shallowRef(false);
const isDebuggerExpanded = shallowRef(false);
const isProgramCollapsed = shallowRef(false);
const isDockCollapsed = shallowRef(false);
const stageZoom = shallowRef(1);
let isRestoringDraft = false;

const openingTour = useOpeningTutorial({
  onEnsureEditorOpen: () => {
    isProgramCollapsed.value = false;
    isDockCollapsed.value = false;
  },
  onStepChime: () => {
    useGameAudio()?.play("crystal");
  },
});

useGameShortcuts({
  onEscape: () => {
    if (openingTour.tour.open.value) {
      openingTour.skipTour();
      return;
    }
    if (isFullscreen.value) {
      isFullscreen.value = false;
    }
  },
});

watch(
  () => progressStore.recentBadgeUnlocks.length,
  (len) => {
    if (len === 0) {
      return;
    }
    const unlockedIds = progressStore.consumeRecentBadgeUnlocks();
    // On WIN, VictorySlabModal displays newly unlocked badges inline (no competing toast storm)
    if (store.status === "WIN" || isVictoryOpen.value) {
      return;
    }
    useGameAudio()?.play("badge");
    for (const badgeId of unlockedIds) {
      const def = getAchievementById(badgeId);
      if (!def) continue;
      toast.add({
        title: t("achievements.toastUnlocked"),
        description: localize(def.title),
        icon: def.icon,
        color: "warning",
      });
    }
  },
);

onBeforeUnmount(() => {
  audioSettings.setBiomeAmbient(null);
});

watch(
  () => store.levelLoadedAt,
  () => {
    isDebuggerExpanded.value = false;
    isDockCollapsed.value = false;
    stageZoom.value = 1;
    progressStore.consumeLastCompletionAwards();
    ghost.stopGhost();
    ghost.clearObservations();
    restoreDraftForCurrentLevel();
    const suppressPrologue = store.sessionMode !== "campaign" || openingTour.tour.open.value;
    narrativeStore.maybeStartPrologueForLevel(store.currentLevelId, suppressPrologue);
  },
);

watch(
  () => store.isPaused,
  (paused) => {
    if (paused) {
      isDebuggerExpanded.value = true;
    }
  },
);

watch(
  () => store.traceCursor,
  (cursor) => {
    if (cursor >= 0 && store.status !== "RUNNING") {
      isDebuggerExpanded.value = true;
    }
  },
);

const theme = computed(() => getWorldTheme(store.currentLevel?.worldId));
const musicIntensity = computed(() =>
  computeMusicIntensity({
    level: store.currentLevel,
    status: store.status,
    consecutiveFails: store.consecutiveFails,
  }),
);

watch(
  () => theme.value.id,
  (worldId) => {
    if (import.meta.client) {
      audioSettings.setBiomeAmbient(worldId);
    }
  },
);

watch(
  musicIntensity,
  (intensity) => {
    if (import.meta.client) {
      audioSettings.setMusicIntensity(intensity);
    }
  },
  { immediate: true },
);
const worldCssVars = computed(() => ({
  "--world-accent": theme.value.accentColor,
  "--world-secondary": theme.value.secondaryColor,
  "--world-glow": theme.value.viewportGlow,
}));
const worldName = computed(() => {
  const key = `worlds.${theme.value.id}.name`;
  const translated = t(key);
  return translated === key ? localize(theme.value.name) : translated;
});

const levelTitle = computed(() => localize(store.currentLevel?.title));
const savedLevelProgress = computed(() => {
  const id = store.currentLevel?.id;
  return id !== undefined && id < 90 ? progressStore.getLevelProgress(id) : undefined;
});

const beaconPips = computed<boolean[]>(() => {
  const level = store.currentLevel;
  if (!level) {
    return [];
  }
  return level.goals.map((goal) => store.litLampIds.includes(goal.id));
});

const showMemoryHud = computed<boolean>(() => {
  const blocks = store.currentLevel?.availableBlocks ?? [];
  return blocks.some(
    (b) =>
      b.startsWith("VAR_") ||
      b.startsWith("INPUT_") ||
      b === "OUTPUT_SAY" ||
      b === "LOOP_VAR" ||
      b === "IF_WORD" ||
      b === "IF_COMPARE",
  );
});

const currentSpeedIndex = computed<number>(() => {
  const idx = PLAYBACK_SPEEDS.findIndex((s) => s.value === store.executionSpeed);
  return idx >= 0 ? idx : 1;
});

const currentSpeed = computed(() => PLAYBACK_SPEEDS[currentSpeedIndex.value] ?? PLAYBACK_SPEEDS[1]);

function cycleSpeed(): void {
  const nextIndex = (currentSpeedIndex.value + 1) % PLAYBACK_SPEEDS.length;
  const next = PLAYBACK_SPEEDS[nextIndex];
  if (next) {
    engine.setSpeed(next.value);
  }
}

const showFullscreenDebugger = computed<boolean>(() => isDebuggerExpanded.value);

function handleOpenDebugger(): void {
  isDebuggerExpanded.value = true;
}

function zoomOut(): void {
  stageZoom.value = Math.max(0.75, Math.round((stageZoom.value - 0.15) * 100) / 100);
}

function zoomIn(): void {
  stageZoom.value = Math.min(2.5, Math.round((stageZoom.value + 0.15) * 100) / 100);
}

function zoomReset(): void {
  stageZoom.value = 1;
}

function handleMorphExecute(): void {
  if (store.status === "RUNNING" || engine.isExecuting.value) {
    engine.pause();
    return;
  }
  if (store.status === "WIN") {
    isVictoryOpen.value = true;
    return;
  }
  if (store.status === "FAIL") {
    engine.stop();
    return;
  }
  if (store.canExecute) {
    void engine.execute();
  }
}

const robotMood = computed<RobotMood>(() => {
  if (store.status === "WIN") {
    return "win";
  }
  if (store.status === "FAIL") {
    const reason = store.lastRunResult?.failReason;
    if (reason === "INVALID_MOVE" || reason === "INVALID_JUMP") {
      return "bonk";
    }
    if (reason === "STEP_LIMIT" || reason === "RECURSION_LIMIT") {
      return "dizzy";
    }
    return "confused";
  }
  return "idle";
});

const equippedEyeColor = computed<string | null>(() => {
  const id = progressStore.saveData.equippedCosmetics?.eyes;
  return id ? (COSMETIC_CATALOG[id]?.colorHex ?? null) : null;
});

const equippedScarfColor = computed<string | null>(() => {
  const id = progressStore.saveData.equippedCosmetics?.scarf;
  return id ? (COSMETIC_CATALOG[id]?.colorHex ?? null) : null;
});

const hasEternalCrown = computed<boolean>(
  () => progressStore.saveData.equippedCosmetics?.crown === "crown-eternal",
);

function handlePlayEcho(echoId: string | undefined): void {
  if (!store.currentLevel) return;
  ghost.startGhostReplay(store.currentLevel, echoId);
}

function handlePreviewEcho(echoId: string | undefined): void {
  if (!store.currentLevel) return;
  ghost.toggleTargetPreview(store.currentLevel, echoId);
}

function handleFreeProbe(echoId: string | undefined): void {
  const level = store.currentLevel;
  if (!level || store.program.length === 0) return;
  const echoObj = level.oracleCases?.find((c) => c.id === echoId);
  const echoLabel = echoObj ? localize(echoObj.label).replace(/ \(.*\)$/, "") : "Base";
  const res = ghost.runFreeProbe({
    level,
    main: store.program,
    proc1: store.proc1,
    echoCaseId: echoId,
    echoLabel,
  });
  store.recordProbeDiscovery(res.revealedKeys);
}

const ddaHighlightGlyph = computed<RuneGlyph | null>(() => {
  if (
    store.consecutiveFails < ddaPolicy.value.highlightGlyphThreshold ||
    store.status === "WIN" ||
    !store.currentLevel
  ) {
    return null;
  }
  const underRobot = store.currentLevel.layout.find(
    (t) =>
      t.x === store.robot.x &&
      t.y === store.robot.y &&
      t.floor === store.robot.floor &&
      Boolean(t.sensorRune),
  );
  if (underRobot?.sensorRune) {
    return underRobot.sensorRune;
  }
  const tileWithRune = store.currentLevel.layout.find((t) => Boolean(t.sensorRune));
  return tileWithRune?.sensorRune ?? null;
});

watch(
  () => [store.status, store.consecutiveFails] as const,
  ([status, fails]) => {
    if (status === "RUNNING") {
      progressStore.consumeLastCompletionAwards();
      ghost.stopGhost();
    }
    if (status === "FAIL" && fails >= ddaPolicy.value.debuggerThreshold) {
      if (store.traceFrames.length > 0 && store.traceCursor < 0) {
        store.applyTraceFrame(store.traceFrames.length - 1);
      }
      isDebuggerExpanded.value = true;
    }
  },
);

watch(
  () => store.status,
  (status, prevStatus) => {
    if (status === "WIN" && prevStatus !== "WIN" && store.lastRunResult?.score) {
      narrativeStore.recordRunComplete();
      isVictoryOpen.value = true;
    } else if (status === "FAIL" && prevStatus !== "FAIL") {
      narrativeStore.recordRunComplete();
    } else if (status === "IDLE") {
      isVictoryOpen.value = false;
    }
  },
);

function handleVictoryNext(): void {
  isVictoryOpen.value = false;
  progressStore.consumeLastCompletionAwards();
  store.nextLevel();
}

function handleVictoryTrail(): void {
  isVictoryOpen.value = false;
  progressStore.consumeLastCompletionAwards();
  void router.push("/worlds");
}

function handleVictoryReplay(): void {
  engine.stop();
  progressStore.consumeLastCompletionAwards();
  isVictoryOpen.value = false;
}

function toggleFullscreen(): void {
  isFullscreen.value = !isFullscreen.value;
  if (!isFullscreen.value) {
    isDockCollapsed.value = false;
  }
}

function toggleProgramCollapsed(): void {
  isProgramCollapsed.value = !isProgramCollapsed.value;
}

function toggleDockCollapsed(): void {
  isDockCollapsed.value = !isDockCollapsed.value;
}

function restoreDraftForCurrentLevel(): void {
  if (!import.meta.client || route.query.custom === "1") {
    return;
  }
  const draft =
    store.sessionMode === "daily" && store.dailyDateKey
      ? loadDraftByKey(`daily:${store.dailyDateKey}`)
      : store.sessionMode === "echo" && store.dailyDateKey && store.echoConceptId
        ? loadDraftByKey(`echo:${store.dailyDateKey}:${store.echoConceptId}`)
        : loadDraft(store.currentLevelId);
  if (!draft) {
    return;
  }
  isRestoringDraft = true;
  store.program = draft.program;
  store.proc1 = draft.proc1;
  isRestoringDraft = false;
}

function resolveLevelIdFromQuery(raw: unknown): number {
  const parsed = raw ? Number(raw) : 1;
  return store.levels.some((l) => l.id === parsed) ? parsed : 1;
}

if (route.query.custom !== "1" && !isDailyRoute.value && !isEchoRoute.value) {
  const initialLevelId = resolveLevelIdFromQuery(route.query.level);
  engine.loadLevel(initialLevelId);
}

watch(
  () => route.query.level,
  (rawLevel) => {
    if (route.query.custom === "1" || isDailyRoute.value || isEchoRoute.value) {
      return;
    }
    const targetLevel = resolveLevelIdFromQuery(rawLevel);
    if (store.currentLevelId !== targetLevel) {
      engine.loadLevel(targetLevel);
    }
  },
);

watch(
  () => store.currentLevelId,
  (id) => {
    if (
      !import.meta.client ||
      route.query.custom === "1" ||
      isDailyRoute.value ||
      isEchoRoute.value ||
      id >= 90
    ) {
      return;
    }
    if (String(route.query.level ?? "") !== String(id)) {
      void router.replace({ query: { ...route.query, level: String(id) } });
    }
  },
);

function loadDailySession(): void {
  const dateKey =
    typeof route.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(route.query.date)
      ? route.query.date
      : toLocalDateKey();
  const salt = progressStore.ensureDailySalt();
  const { level: dailyLevel } = generateDailyTrial(dateKey, salt);
  ghost.clearObservations();
  store.loadDailyLevel(dailyLevel, dateKey);
  audioSettings.setBiomeAmbient(theme.value.id);
}

function loadEchoSession(): void {
  const dateKey =
    typeof route.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(route.query.date)
      ? route.query.date
      : toLocalDateKey();
  const salt = progressStore.ensureDailySalt();
  const parsedConcept = ConceptIdSchema.safeParse(route.query.concept);
  const conceptDef =
    getConceptById(parsedConcept.success ? parsedConcept.data : "if_rune") ??
    getConceptById("if_rune")!;
  const echoLevel = generateEchoReviewLevel(conceptDef.id, conceptDef.dailyTemplate, dateKey, salt);
  ghost.clearObservations();
  store.loadEchoReviewLevel(echoLevel, dateKey, conceptDef.id);
  audioSettings.setBiomeAmbient(theme.value.id);
}

watch(
  () => [route.query.mode, route.query.date, route.query.concept] as const,
  ([mode, date, concept], [prevMode, prevDate, prevConcept]) => {
    if (
      !import.meta.client ||
      (mode === prevMode && date === prevDate && concept === prevConcept)
    ) {
      return;
    }
    if (mode === "daily") {
      loadDailySession();
    } else if (mode === "echo") {
      loadEchoSession();
    } else if (route.query.custom !== "1") {
      engine.loadLevel(resolveLevelIdFromQuery(route.query.level));
      audioSettings.setBiomeAmbient(theme.value.id);
    }
  },
);

onMounted(async () => {
  audioSettings.init();
  await progressStore.load();
  if (isDailyRoute.value && import.meta.client) {
    loadDailySession();
    return;
  }
  if (isEchoRoute.value && import.meta.client) {
    loadEchoSession();
    return;
  }
  if (route.query.custom === "1" && import.meta.client) {
    const raw = localStorage.getItem("logicbot_custom_level");
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        store.loadCustomLevel(parsed);
        audioSettings.setBiomeAmbient(theme.value.id);
        return;
      } catch {
        // Fallback to default level
      }
    }
    engine.loadLevel(resolveLevelIdFromQuery(route.query.level));
    audioSettings.setBiomeAmbient(theme.value.id);
    return;
  }
  audioSettings.setBiomeAmbient(theme.value.id);
  restoreDraftForCurrentLevel();
  void openingTour.maybeStart();
});

watch(
  [() => store.program, () => store.proc1],
  ([program, proc1]) => {
    if (!import.meta.client || isRestoringDraft || route.query.custom === "1") {
      return;
    }
    if (store.sessionMode === "daily" && store.dailyDateKey) {
      saveDraftByKey(`daily:${store.dailyDateKey}`, program, proc1);
    } else if (store.sessionMode === "echo" && store.dailyDateKey && store.echoConceptId) {
      saveDraftByKey(`echo:${store.dailyDateKey}:${store.echoConceptId}`, program, proc1);
    } else {
      saveDraft(store.currentLevelId, program, proc1);
    }
  },
  { deep: true },
);

const sessionBadgeLabel = computed(() => {
  if (store.sessionMode === "daily") {
    return t("blackBox.dailyBadge");
  }
  if (store.sessionMode === "echo") {
    return t("blackBox.echoBadge");
  }
  if (store.sessionMode === "custom") {
    return t("blackBox.customBadge");
  }
  return `LVL ${store.currentLevelId}/${store.campaignLevels.length}`;
});

const quitTo = computed(() => (store.sessionMode === "custom" ? "/builder" : "/worlds"));

const pageTitle = computed(() => {
  if (store.sessionMode === "daily") {
    return t("blackBox.dailyTitle");
  }
  if (store.sessionMode === "echo") {
    return t("blackBox.echoTitle");
  }
  if (store.sessionMode === "custom") {
    return t("blackBox.customTitle");
  }
  return locale.value.startsWith("en")
    ? `Level ${store.currentLevelId} - Algorune`
    : `Niveau ${store.currentLevelId} - Algorune`;
});

useRobotsRule("noindex, nofollow");

useHead({
  title: pageTitle,
});
</script>

<template>
  <div
    :style="worldCssVars"
    class="game-page h-dvh w-full bg-[#0E111B] text-stone-100 flex flex-col overflow-hidden select-none safe-area-inset"
  >
    <!-- Subtle Monolith Atmospheric Radial Backdrop (World-Reactive) -->
    <div
      class="fixed inset-0 pointer-events-none z-0"
      :style="{
        background:
          'radial-gradient(ellipse 70% 55% at 35% 45%, var(--world-glow), rgba(14, 17, 27, 0.96) 72%)',
      }"
    />

    <!-- NORMAL VIEW HEADER (hidden in fullscreen) -->
    <header
      v-if="!isFullscreen"
      class="relative z-20 h-11 shrink-0 flex items-center justify-between gap-2 px-3 sm:px-4 bg-[#181D2E] border-b-2 border-[#252E4C] overflow-hidden"
    >
      <!-- Left: Quit + World Dot + LVL + Title -->
      <div class="flex items-center gap-2 min-w-0 flex-1">
        <UButton
          :to="quitTo"
          icon="i-ph-caret-left-bold"
          variant="ghost"
          color="neutral"
          size="xs"
          :aria-label="t('common.quit')"
          :title="t('common.quit')"
          class="group h-7 px-1 py-0 gap-1 rounded-none max-sm:w-7 max-sm:justify-center text-stone-300 hover:text-[var(--world-accent)] hover:bg-transparent active:bg-transparent font-display font-bold uppercase tracking-wider text-xs shrink-0 tap-target-expand"
          :ui="{ leadingIcon: 'w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5' }"
        >
          <span class="max-sm:hidden">{{ t("common.quit") }}</span>
        </UButton>

        <span class="text-stone-600 text-xs shrink-0 max-sm:hidden">·</span>

        <span
          class="w-2 h-2 rounded-full shrink-0 max-sm:hidden"
          :style="{ backgroundColor: 'var(--world-accent)' }"
        />

        <span
          v-if="store.currentLevel"
          class="text-[10px] font-mono font-bold text-stone-300 uppercase tracking-wider bg-[#0E111B] px-1.5 py-0.5 rounded-md border border-[#252E4C] tabular-nums shrink-0 max-sm:hidden"
        >
          {{ sessionBadgeLabel }}
        </span>

        <span
          v-if="savedLevelProgress"
          data-testid="saved-stars-badge"
          class="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-amber-300 bg-amber-400/10 px-1.5 py-0.5 rounded-md border border-amber-400/30 tabular-nums shrink-0"
        >
          ★ {{ savedLevelProgress.stars }}/3
        </span>

        <h1
          class="hidden sm:block text-xs sm:text-sm font-display font-bold text-stone-100 truncate min-w-0"
        >
          {{ levelTitle }}
        </h1>
      </div>

      <!-- Center: Live Beacon Pips -->
      <div class="flex items-center gap-2.5 shrink-0">
        <div v-if="beaconPips.length > 0" class="flex items-center gap-1" aria-label="Beacons">
          <template v-if="beaconPips.length <= 5">
            <span
              v-for="(lit, idx) in beaconPips"
              :key="idx"
              class="text-xs leading-none transition-colors"
              :class="lit ? 'text-amber-300' : 'text-stone-500'"
            >
              {{ lit ? "◆" : "◇" }}
            </span>
          </template>
          <span v-else class="text-[11px] font-mono font-bold text-amber-300 tabular-nums">
            ◆ {{ store.litLampIds.length }}/{{ beaconPips.length }}
          </span>
        </div>
      </div>

      <!-- Right: Uniform 28px Carved-Stone Utility Strip (Icon-only on mobile) -->
      <div class="flex items-center gap-1.5 max-sm:gap-4 shrink-0 flex-1 justify-end">
        <GameUtilityStrip variant="stone" compact />
        <UButton
          icon="i-ph-code-bold"
          variant="ghost"
          color="neutral"
          size="xs"
          :aria-expanded="isCodeDrawerOpen"
          :aria-label="t('codeDrawer.button')"
          :title="t('codeDrawer.button')"
          class="h-7 w-7 sm:w-auto justify-center gap-1.5 p-0 sm:px-2 rounded-md border font-mono font-bold text-[11px] cursor-pointer tap-target-expand"
          :class="
            isCodeDrawerOpen
              ? 'border-[var(--world-accent)] bg-[var(--world-accent)]/15 text-[var(--world-accent)] hover:bg-[var(--world-accent)]/15 active:bg-[var(--world-accent)]/15'
              : 'border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] hover:bg-[#0E111B] active:bg-[#0E111B]'
          "
          :ui="{ leadingIcon: 'w-3.5 h-3.5' }"
          @click="isCodeDrawerOpen = !isCodeDrawerOpen"
        >
          <span class="hidden sm:inline">{{ t("codeDrawer.button") }}</span>
        </UButton>
        <UButton
          data-testid="toggle-fullscreen-btn"
          icon="i-ph-arrows-out-bold"
          variant="ghost"
          color="neutral"
          size="xs"
          :aria-pressed="isFullscreen"
          :aria-label="t('controls.fullscreenEnter')"
          :title="t('controls.fullscreenEnter')"
          class="h-7 w-7 md:w-auto justify-center gap-1.5 p-0 md:px-2 rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] hover:bg-[#0E111B] active:bg-[#0E111B] font-mono font-bold text-[11px] cursor-pointer tap-target-expand"
          :ui="{ leadingIcon: 'w-3.5 h-3.5' }"
          @click="toggleFullscreen"
        >
          <span class="hidden md:inline">{{ t("controls.fullscreenEnter") }}</span>
        </UButton>
      </div>
    </header>

    <!-- UNIFIED STAGE & WORKSPACE (never unmounts stage or Lumen on fullscreen toggle) -->
    <main
      :data-testid="isFullscreen ? 'fullscreen-hud' : undefined"
      class="relative z-10 flex-1 min-h-0 overflow-hidden"
      :class="isFullscreen ? 'w-full' : 'flex flex-col lg:flex-row'"
    >
      <!-- Stage Layer -->
      <section
        :class="
          isFullscreen
            ? 'absolute inset-0'
            : 'relative flex-1 min-w-0 min-h-[28vh] lg:min-h-0 flex flex-col gap-2 items-center justify-center p-2.5 sm:p-4'
        "
      >
        <BlackBoxBar
          v-if="!isFullscreen && store.currentLevel?.blackBox"
          :level="store.currentLevel"
          :consecutive-fails="store.consecutiveFails"
          :is-ghost-playing="ghost.isGhostPlaying.value"
          :is-preview-active="ghost.isPreviewActive.value"
          :ghost-active-echo-id="ghost.ghostActiveEchoId.value"
          :observations="ghost.probeObservations.value"
          :can-probe="store.canExecute"
          @play-echo="handlePlayEcho"
          @preview-echo="handlePreviewEcho"
          @probe="handleFreeProbe"
        />
        <LogicBotStage
          :data-tour="isFullscreen ? undefined : 'stage-viewport'"
          v-model:zoom="stageZoom"
          :level="store.currentLevel"
          :robot="store.robot"
          :lit-lamp-ids="store.litLampIds"
          :interactive-state="store.interactiveState"
          :dynamic-sensor-words="store.dynamicSensorWords"
          :vars="store.vars"
          :shards-collected="store.shardsCollected"
          :spoken-bubble="store.spokenBubble"
          :active-action="store.activeAction"
          :robot-mood="robotMood"
          :step-duration-ms="store.executionSpeed"
          :full-bleed="isFullscreen"
          :hide-world-badge="!isFullscreen"
          :highlight-glyph="ddaHighlightGlyph"
          :oracle-state="store.oracleState"
          :eye-color="equippedEyeColor"
          :scarf-color="equippedScarfColor"
          :show-crown="hasEternalCrown"
          :ghost-robot="ghost.ghostRobot.value"
          :ghost-lit-lamp-ids="ghost.ghostLitLampIds.value"
          :veiled-features="store.currentLevel?.blackBox?.veiledFeatures ?? []"
          :revealed-tile-keys="store.revealedTileKeys"
          class="w-full h-full"
        />
        <LumenPrologueBanner
          v-if="!openingTour.tour.open.value && store.sessionMode === 'campaign'"
        />
        <MemoryCrystalHud
          v-if="showMemoryHud"
          :vars="store.vars"
          :shards-collected="store.shardsCollected"
          :class="
            isFullscreen
              ? store.currentLevel?.blackBox
                ? 'absolute top-28 left-3 sm:left-4 z-20'
                : 'absolute top-16 left-4 z-20'
              : 'absolute top-4 left-4 z-20'
          "
        />
        <SanctumCompanion
          :placement="
            isFullscreen
              ? isDebuggerExpanded
                ? 'above-dock-expanded'
                : 'above-dock'
              : 'stage-bottom-left'
          "
          :hide-avatar="openingTour.tour.open.value"
          :suppress-win-bubble="isVictoryOpen"
          :show-replay-tour="store.sessionMode === 'campaign' && store.currentLevelId === 1"
          @open-victory="isVictoryOpen = true"
          @open-debugger="handleOpenDebugger"
          @replay-tour="openingTour.replay()"
        />
      </section>

      <!-- Normal View: Right Compact Carved-Stone Console (Collapsible) -->
      <aside
        v-if="!isFullscreen"
        data-testid="program-aside"
        class="min-w-0 flex flex-col border-t-2 lg:border-t-0 lg:border-l-2 border-[#252E4C] bg-[#141928]/95 min-h-0 transition-[background-color,border-color] duration-150 motion-reduce:transition-none"
        :class="
          isProgramCollapsed
            ? 'w-full h-12 lg:h-auto lg:w-14 shrink-0'
            : 'w-full lg:w-[340px] xl:w-[360px] max-h-[68vh] lg:max-h-none lg:shrink-0'
        "
      >
        <!-- Collapsed Bar / Rail -->
        <div
          v-if="isProgramCollapsed"
          class="flex lg:flex-col items-center gap-2 px-3 py-2 lg:py-3 h-full"
        >
          <button
            type="button"
            data-testid="toggle-program-collapse-btn"
            :aria-expanded="!isProgramCollapsed"
            :aria-label="t('controls.expandProgram')"
            :title="t('controls.expandProgram')"
            class="flex-1 lg:flex-none flex items-center justify-center gap-2 px-3 py-1.5 rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] hover:text-[var(--world-accent)] hover:bg-[var(--world-accent)]/5 active:bg-[var(--world-accent)]/10 active:scale-[0.97] font-mono font-bold text-[10px] uppercase tracking-wider cursor-pointer transition-[transform,color,border-color,background-color] duration-150 ease-[var(--ease-out)] motion-reduce:transition-colors motion-reduce:active:scale-100 max-sm:min-h-11"
            @click="toggleProgramCollapsed"
          >
            <UIcon name="i-ph-caret-up-bold" class="w-3.5 h-3.5 lg:hidden" />
            <UIcon name="i-ph-caret-left-bold" class="w-3.5 h-3.5 hidden lg:inline" />
            <span class="lg:hidden">{{ t("controls.expandProgram") }}</span>
          </button>

          <button
            type="button"
            data-testid="collapsed-execute-btn"
            :disabled="store.status === 'IDLE' && !store.canExecute"
            :aria-label="
              store.status === 'RUNNING'
                ? t('debugger.pause')
                : store.status === 'FAIL'
                  ? t('common.retry')
                  : t('common.execute')
            "
            class="w-8 h-8 max-sm:w-11 max-sm:h-11 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
            :class="
              store.status === 'RUNNING'
                ? 'bg-mint-300/20 border-mint-300 text-mint-200 animate-pulse motion-reduce:animate-none'
                : store.status === 'FAIL'
                  ? 'bg-violet-400 hover:bg-violet-300 border-violet-600 text-[#0E111B]'
                  : store.canExecute
                    ? 'bg-mint-300 hover:bg-mint-200 border-mint-500 text-[#0E111B]'
                    : 'stone-btn-disabled'
            "
            @click="handleMorphExecute"
          >
            <UIcon
              :name="
                store.status === 'RUNNING'
                  ? 'i-ph-pause-bold'
                  : store.status === 'FAIL'
                    ? 'i-ph-arrow-clockwise-bold'
                    : 'i-ph-play-fill'
              "
              class="w-4 h-4"
            />
          </button>
        </div>

        <!-- Expanded Console -->
        <div
          v-else
          class="flex-1 flex flex-col min-h-0 p-2 gap-1.5 sm:p-2.5 sm:gap-2 overflow-y-auto overflow-x-hidden custom-scrollbar"
        >
          <div class="flex items-center justify-between gap-2 shrink-0 h-6 max-sm:h-9">
            <span
              class="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-400 px-0.5 tabular-nums"
            >
              {{ t("editor.mainProgram") }} · {{ store.programLength }}
            </span>
            <button
              type="button"
              data-testid="toggle-program-collapse-btn"
              :aria-expanded="!isProgramCollapsed"
              :aria-label="t('controls.collapseProgram')"
              :title="t('controls.collapseProgram')"
              class="h-6 w-6 sm:w-auto sm:px-2 rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-300 hover:border-[var(--world-accent)] hover:text-[var(--world-accent)] flex items-center justify-center gap-1 font-mono font-bold text-[10px] uppercase tracking-wider cursor-pointer transition-colors max-sm:h-9 max-sm:w-9"
              @click="toggleProgramCollapsed"
            >
              <UIcon name="i-ph-caret-down-bold" class="w-3 h-3 lg:hidden" />
              <UIcon name="i-ph-caret-right-bold" class="w-3 h-3 hidden lg:inline" />
              <span class="hidden sm:inline">{{ t("controls.collapseProgram") }}</span>
            </button>
          </div>

          <GameControls
            v-model:debugger-expanded="isDebuggerExpanded"
            compact
            @open-victory="isVictoryOpen = true"
          />

          <div
            class="flex-1 flex flex-col min-h-[140px] sm:min-h-[200px] lg:min-h-0 min-w-0 stone-card px-2 pb-2 pt-1.5 sm:px-2.5 sm:pb-2.5 sm:pt-2"
          >
            <GameEditor layout="vertical" />
          </div>
        </div>
      </aside>

      <!-- Collapsible Live Code Drawer (Normal View) -->
      <LiveCodeDrawer
        v-if="!isFullscreen"
        :open="isCodeDrawerOpen"
        @close="isCodeDrawerOpen = false"
      />

      <!-- FULLSCREEN OVERLAYS ("Dofus-Inspired Floating HUD") -->
      <template v-if="isFullscreen">
        <div
          data-tour="stage-viewport"
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-4 top-16 bottom-28 rounded-xl"
        />

        <!-- Subtle Biome-Matched Ambient Motes -->
        <div class="pointer-events-none absolute inset-0 overflow-hidden">
          <span
            class="hud-mote hud-mote-1 absolute w-1.5 h-1.5 rounded-full opacity-35"
            :style="{ backgroundColor: theme.accentColor, top: '22%', left: '18%' }"
          />
          <span
            class="hud-mote hud-mote-2 absolute w-2 h-2 rounded-full opacity-25"
            :style="{ backgroundColor: theme.accentColor, top: '34%', right: '22%' }"
          />
          <span
            class="hud-mote hud-mote-3 absolute w-1 h-1 rounded-full opacity-40"
            :style="{ backgroundColor: theme.accentColor, bottom: '36%', left: '32%' }"
          />
        </div>

        <!-- Top-Left Zone Plaque (Carved Stone) -->
        <div
          v-if="store.currentLevel"
          data-testid="hud-zone-pill"
          class="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex flex-wrap items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0E111B]/90 border-2 border-[#252E4C] shadow-lg max-w-[calc(100vw-160px)] max-sm:max-w-[168px]"
        >
          <div class="flex items-center gap-1.5">
            <span
              class="w-2 h-2 rounded-full shrink-0"
              :style="{ backgroundColor: 'var(--world-accent)' }"
            />
            <span class="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-300">
              {{ worldName }}
            </span>
          </div>

          <span class="text-stone-600 text-xs">•</span>

          <span
            class="text-xs font-display font-bold text-stone-100 truncate max-w-[180px] sm:max-w-[260px]"
          >
            {{ levelTitle }}
          </span>

          <span
            class="text-[10px] font-mono font-bold text-stone-300 bg-[#181D2E] px-1.5 py-0.5 rounded-md border border-[#252E4C] tabular-nums"
          >
            {{ sessionBadgeLabel }}
          </span>

          <!-- Live Beacon Pips -->
          <div class="flex items-center gap-1" aria-label="Beacons">
            <template v-if="beaconPips.length <= 5">
              <span
                v-for="(lit, idx) in beaconPips"
                :key="idx"
                class="text-xs leading-none transition-colors"
                :class="lit ? 'text-amber-300' : 'text-stone-500'"
              >
                {{ lit ? "◆" : "◇" }}
              </span>
            </template>
            <span v-else class="text-[11px] font-mono font-bold text-amber-300 tabular-nums">
              ◆ {{ store.litLampIds.length }}/{{ beaconPips.length }}
            </span>
          </div>
        </div>

        <!-- Fullscreen Black-Box Bar (compact floating strip below zone plaque) -->
        <div
          v-if="store.currentLevel?.blackBox"
          class="absolute top-14 left-3 right-3 sm:left-4 sm:right-auto sm:max-w-lg z-20"
        >
          <BlackBoxBar
            :level="store.currentLevel"
            :consecutive-fails="store.consecutiveFails"
            :is-ghost-playing="ghost.isGhostPlaying.value"
            :is-preview-active="ghost.isPreviewActive.value"
            :ghost-active-echo-id="ghost.ghostActiveEchoId.value"
            :observations="ghost.probeObservations.value"
            :can-probe="store.canExecute"
            @play-echo="handlePlayEcho"
            @preview-echo="handlePreviewEcho"
            @probe="handleFreeProbe"
          />
        </div>

        <!-- Top-Right Utility Strip -->
        <div
          data-testid="hud-top-right"
          class="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex items-center gap-1.5"
        >
          <GameUtilityStrip variant="stone" compact />
          <NuxtLink :to="quitTo">
            <UButton
              icon="i-ph-sign-out-bold"
              variant="outline"
              color="neutral"
              size="xs"
              :aria-label="t('common.quit')"
              :title="t('common.quit')"
              class="rounded-md border border-[#3E4C6E] bg-[#0E111B]/90 text-stone-200 hover:border-[var(--world-accent)] cursor-pointer max-sm:min-h-10 max-sm:min-w-10 max-sm:px-2"
            />
          </NuxtLink>
          <UButton
            icon="i-ph-code-bold"
            :variant="isCodeDrawerOpen ? 'soft' : 'outline'"
            :color="isCodeDrawerOpen ? 'primary' : 'neutral'"
            size="xs"
            :aria-label="t('codeDrawer.button')"
            :title="t('codeDrawer.button')"
            class="rounded-md border border-[#3E4C6E] bg-[#0E111B]/90 text-stone-200 hover:border-[var(--world-accent)] cursor-pointer max-sm:min-h-10 max-sm:min-w-10 max-sm:px-2"
            @click="isCodeDrawerOpen = !isCodeDrawerOpen"
          />
          <UButton
            data-testid="toggle-fullscreen-btn"
            icon="i-ph-arrows-in-bold"
            variant="outline"
            color="primary"
            size="xs"
            :aria-label="t('controls.fullscreenExit')"
            :title="t('controls.fullscreenExit')"
            :aria-pressed="isFullscreen"
            class="rounded-md border border-[var(--world-accent)] bg-[#0E111B]/90 text-[var(--world-accent)] cursor-pointer max-sm:min-h-10 max-sm:min-w-10 max-sm:px-2"
            @click="toggleFullscreen"
          />
        </div>

        <!-- Bottom-Right Zoom / Recenter Controls -->
        <div
          data-testid="hud-zoom-pill"
          class="hidden sm:flex items-center gap-1 absolute bottom-4 right-4 z-20 px-1.5 py-1 rounded-md bg-[#0E111B]/90 border-2 border-[#252E4C] shadow-lg"
        >
          <button
            type="button"
            data-testid="zoom-out-btn"
            :aria-label="t('controls.zoomOut')"
            class="w-6 h-6 rounded-sm flex items-center justify-center text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E] transition-colors cursor-pointer font-mono font-bold text-xs"
            @click="zoomOut"
          >
            −
          </button>
          <button
            type="button"
            data-testid="zoom-reset-btn"
            :aria-label="t('controls.zoomReset')"
            class="px-1.5 text-[11px] font-mono font-bold text-stone-200 hover:text-[var(--world-accent)] tabular-nums cursor-pointer"
            @click="zoomReset"
          >
            {{ Math.round(stageZoom * 100) }}%
          </button>
          <button
            type="button"
            data-testid="zoom-in-btn"
            :aria-label="t('controls.zoomIn')"
            class="w-6 h-6 rounded-sm flex items-center justify-center text-stone-300 hover:text-[var(--world-accent)] hover:bg-[#181D2E] transition-colors cursor-pointer font-mono font-bold text-xs"
            @click="zoomIn"
          >
            +
          </button>
        </div>

        <!-- Bottom-Center Floating Stone Dock (Collapsible) -->
        <section
          data-testid="fullscreen-command-dock"
          class="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col gap-2 transition-opacity duration-150 ease-[var(--ease-out)] motion-reduce:transition-none"
          :class="isDockCollapsed ? 'w-auto' : 'w-[min(94vw,820px)] md:max-w-[calc(100vw-11rem)]'"
        >
          <!-- Slim Time-Travel Scrubber (revealed above dock only when active) -->
          <TimeTravelBar
            v-if="showFullscreenDebugger && !isDockCollapsed"
            compact
            class="shadow-2xl"
          />

          <!-- Collapsed Bar -->
          <div
            v-if="isDockCollapsed"
            class="rounded-lg bg-[#141928]/95 border-2 border-[#252E4C] px-3 py-2 shadow-[0_20px_50px_-12px_rgba(4,6,12,0.95)] flex items-center gap-2"
          >
            <button
              type="button"
              data-testid="dock-expand-btn"
              :aria-expanded="false"
              :aria-label="t('controls.expandDock')"
              :title="t('controls.expandDock')"
              class="flex items-center gap-1.5 px-2 py-1 rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] hover:text-[var(--world-accent)] font-mono font-bold text-[10px] uppercase tracking-wider cursor-pointer transition-colors"
              @click="toggleDockCollapsed"
            >
              <UIcon name="i-ph-caret-up-bold" class="w-3.5 h-3.5" />
              <span class="hidden sm:inline">{{ t("controls.expandDock") }}</span>
            </button>

            <button
              type="button"
              data-testid="collapsed-dock-execute-btn"
              :disabled="store.status === 'IDLE' && !store.canExecute"
              :aria-label="
                store.status === 'RUNNING'
                  ? t('debugger.pause')
                  : store.status === 'WIN'
                    ? t('controls.openVictory')
                    : store.status === 'FAIL'
                      ? t('common.retry')
                      : t('common.execute')
              "
              class="w-10 h-10 rounded-lg border-2 border-b-[3px] flex items-center justify-center transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed"
              :class="
                store.status === 'RUNNING'
                  ? 'bg-mint-300/20 border-mint-300 text-mint-200 animate-pulse motion-reduce:animate-none'
                  : store.status === 'WIN'
                    ? 'bg-amber-300 hover:bg-amber-200 border-amber-500 text-[#0E111B]'
                    : store.status === 'FAIL'
                      ? 'bg-violet-400 hover:bg-violet-300 border-violet-600 text-[#0E111B]'
                      : store.canExecute
                        ? 'bg-mint-300 hover:bg-mint-200 border-mint-500 text-[#0E111B]'
                        : 'stone-btn-disabled'
              "
              @click="handleMorphExecute"
            >
              <UIcon
                :name="
                  store.status === 'RUNNING'
                    ? 'i-ph-pause-bold'
                    : store.status === 'WIN'
                      ? 'i-ph-trophy-fill'
                      : store.status === 'FAIL'
                        ? 'i-ph-arrow-clockwise-bold'
                        : 'i-ph-play-fill'
                "
                class="w-5 h-5"
              />
            </button>
          </div>

          <!-- Expanded Dock Shell -->
          <div
            v-else
            class="rounded-lg bg-[#141928]/95 border-2 border-[#252E4C] p-2.5 sm:p-3 shadow-[0_20px_50px_-12px_rgba(4,6,12,0.95)] flex flex-col sm:flex-row items-stretch gap-3"
          >
            <!-- Left Cluster: Morphing Execute Block + Reset + Speed + Debug -->
            <div
              class="flex sm:flex-col items-center justify-between sm:justify-center gap-2 shrink-0 sm:pr-3 sm:border-r-2 border-[#252E4C]"
            >
              <!-- Morphing Execute Block -->
              <button
                type="button"
                data-testid="morph-execute-btn"
                data-tour="execute-btn"
                :disabled="store.status === 'IDLE' && !store.canExecute"
                :aria-label="
                  store.status === 'RUNNING'
                    ? t('debugger.pause')
                    : store.status === 'WIN'
                      ? t('controls.openVictory')
                      : store.status === 'FAIL'
                        ? t('common.retry')
                        : t('common.execute')
                "
                class="relative w-12 h-12 rounded-lg border-2 border-b-[3px] flex items-center justify-center transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed"
                :class="
                  store.status === 'RUNNING'
                    ? 'bg-mint-300/20 border-mint-300 text-mint-200 animate-pulse'
                    : store.status === 'WIN'
                      ? 'bg-amber-300 hover:bg-amber-200 border-amber-500 text-[#0E111B]'
                      : store.status === 'FAIL'
                        ? 'bg-violet-400 hover:bg-violet-300 border-violet-600 text-[#0E111B]'
                        : store.canExecute
                          ? 'bg-mint-300 hover:bg-mint-200 border-mint-500 text-[#0E111B]'
                          : 'stone-btn-disabled'
                "
                @click="handleMorphExecute"
              >
                <UIcon
                  :name="
                    store.status === 'RUNNING'
                      ? 'i-ph-pause-bold'
                      : store.status === 'WIN'
                        ? 'i-ph-trophy-fill'
                        : store.status === 'FAIL'
                          ? 'i-ph-arrow-clockwise-bold'
                          : 'i-ph-play-fill'
                  "
                  class="w-6 h-6"
                />
              </button>

              <div class="flex items-center gap-1">
                <UButton
                  data-testid="dock-reset-btn"
                  icon="i-ph-arrow-clockwise-bold"
                  size="xs"
                  color="neutral"
                  variant="outline"
                  :aria-label="t('common.reset')"
                  :title="t('common.reset')"
                  class="rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] cursor-pointer max-sm:min-h-10 max-sm:min-w-10 max-sm:px-2"
                  @click="engine.stop()"
                />
                <UButton
                  data-testid="dock-speed-btn"
                  size="xs"
                  color="neutral"
                  variant="outline"
                  class="rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] font-mono font-bold text-[10px] tabular-nums cursor-pointer max-sm:min-h-10 max-sm:px-2"
                  @click="cycleSpeed"
                >
                  {{ currentSpeed?.label }}
                </UButton>
                <UButton
                  data-testid="toggle-debugger-btn"
                  icon="i-ph-clock-counter-clockwise-bold"
                  size="xs"
                  :color="showFullscreenDebugger ? 'primary' : 'neutral'"
                  :variant="showFullscreenDebugger ? 'soft' : 'outline'"
                  :aria-expanded="showFullscreenDebugger"
                  :aria-label="t('controls.debugToggle')"
                  :title="t('controls.debugToggle')"
                  class="rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] cursor-pointer max-sm:min-h-10 max-sm:min-w-10 max-sm:px-2"
                  @click="isDebuggerExpanded = !isDebuggerExpanded"
                />
                <UButton
                  data-testid="dock-collapse-btn"
                  icon="i-ph-caret-down-bold"
                  size="xs"
                  color="neutral"
                  variant="outline"
                  :aria-expanded="true"
                  :aria-label="t('controls.collapseDock')"
                  :title="t('controls.collapseDock')"
                  class="rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] cursor-pointer max-sm:min-h-10 max-sm:min-w-10 max-sm:px-2"
                  @click="toggleDockCollapsed"
                />
              </div>
            </div>

            <!-- Right Rows: Row 1 Sequence + Row 2 Stacked Toolbox -->
            <div class="flex-1 min-w-0 flex flex-col">
              <GameEditor layout="horizontal" />
            </div>
          </div>
        </section>

        <!-- Collapsible Live Code Drawer (overlay on right in Fullscreen) -->
        <div
          v-if="isCodeDrawerOpen"
          class="fixed top-14 right-3 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-30 flex"
        >
          <LiveCodeDrawer
            :open="isCodeDrawerOpen"
            class="rounded-lg border-2 border-[#252E4C] shadow-2xl"
            @close="isCodeDrawerOpen = false"
          />
        </div>
      </template>
    </main>

    <!-- Interactive Input Prompt Orb (ASK / LISTEN) -->
    <div
      v-if="store.status === 'WAITING_FOR_INPUT' && store.pendingPrompt"
      class="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070A12]/55 backdrop-blur-[2px]"
    >
      <PromptOrb
        :prompt="store.pendingPrompt"
        class="w-full max-w-md shadow-2xl"
        @submit="engine.submitInput"
      />
    </div>

    <!-- Victory Slab Modal -->
    <VictorySlabModal
      :open="isVictoryOpen"
      :level="store.currentLevel"
      :evaluation="store.lastRunResult?.score"
      :elapsed-sec="store.lastRunResult?.elapsedSec"
      :has-next-level="store.hasNextLevel"
      :near-miss-hint="store.lastRunResult?.nearMissHint"
      :awards="progressStore.lastCompletionAwards"
      :epilogue="
        store.sessionMode === 'campaign'
          ? narrativeStore.getBossEpilogueRibbon(store.currentLevelId)
          : null
      "
      :commands-used="store.programLength"
      :steps-used="store.lastRunResult?.steps"
      @close="isVictoryOpen = false"
      @next="handleVictoryNext"
      @trail="handleVictoryTrail"
      @replay="handleVictoryReplay"
      @inspect-trace="isVictoryOpen = false"
    />

    <!-- Opening Tutorial Overlay (Lumen · Level 1.1) -->
    <CompanionTourOverlay
      :tour="openingTour.tour"
      :step="openingTour.activeStep.value"
      :move-count="openingTour.moveCount.value"
      :light-count="openingTour.lightCount.value"
      @next="openingTour.nextStep()"
      @prev="openingTour.prevStep()"
      @skip="openingTour.skipTour()"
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

@keyframes hud-mote-float {
  0%,
  100% {
    transform: translateY(0) translateX(0);
  }
  50% {
    transform: translateY(-10px) translateX(6px);
  }
}

.hud-mote-1 {
  animation: hud-mote-float 6s ease-in-out infinite;
}

.hud-mote-2 {
  animation: hud-mote-float 7.5s ease-in-out infinite 1s;
}

.hud-mote-3 {
  animation: hud-mote-float 5.5s ease-in-out infinite 0.5s;
}

@media (prefers-reduced-motion: reduce) {
  .hud-mote {
    animation: none !important;
  }
}
</style>
