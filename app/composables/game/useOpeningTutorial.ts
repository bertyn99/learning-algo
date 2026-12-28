import { useTour } from "@nuxt/ui/composables/useTour";
import { computed, nextTick, ref, watch } from "vue";
import { useGameStore } from "~/stores/game";
import { useProgressStore } from "~/stores/progress";
import type { LumenExpression } from "~/components/game/LumenAvatar.vue";

export type LumenMood = Exclude<LumenExpression, "swirl">;

export interface OpeningTourStep {
  id: "awakening" | "goal" | "move" | "light" | "execute";
  target: string | null;
  titleKey: string;
  bodyKey: string;
  mood: LumenMood;
  side?: "top" | "right" | "bottom" | "left";
  command?: "MOVE" | "LIGHT";
  targetCount?: number;
}

export const OPENING_TOUR_STEPS: readonly OpeningTourStep[] = [
  {
    id: "awakening",
    target: null,
    titleKey: "tutorial.steps.awakening.title",
    bodyKey: "tutorial.steps.awakening.body",
    mood: "curious",
  },
  {
    id: "goal",
    target: '[data-tour="stage-viewport"]',
    titleKey: "tutorial.steps.goal.title",
    bodyKey: "tutorial.steps.goal.body",
    mood: "idle",
    side: "right",
  },
  {
    id: "move",
    target: '[data-tour="toolbox-MOVE"]',
    titleKey: "tutorial.steps.move.title",
    bodyKey: "tutorial.steps.move.body",
    mood: "thinking",
    side: "left",
    command: "MOVE",
    targetCount: 3,
  },
  {
    id: "light",
    target: '[data-tour="toolbox-LIGHT"]',
    titleKey: "tutorial.steps.light.title",
    bodyKey: "tutorial.steps.light.body",
    mood: "spark",
    side: "left",
    command: "LIGHT",
    targetCount: 1,
  },
  {
    id: "execute",
    target: '[data-tour="execute-btn"]',
    titleKey: "tutorial.steps.execute.title",
    bodyKey: "tutorial.steps.execute.body",
    mood: "celebrate",
    side: "left",
  },
];

export interface OpeningTutorialOptions {
  /** Ensures the program editor / execute controls are expanded in the DOM. */
  onEnsureEditorOpen?: () => void;
  /** Optional sound cue triggered when advancing steps. */
  onStepChime?: () => void;
}

/**
 * Interactive opening tutorial for Level 1.1 driven by Nuxt UI's `useTour` and Lumen.
 * Uses `progressStore.saveData.introTour` as the single source of truth (local + cloud sync).
 * Replaying is ephemeral so it never overwrites a completed cloud state.
 */
export function useOpeningTutorial(options?: OpeningTutorialOptions) {
  const store = useGameStore();
  const progressStore = useProgressStore();

  const tour = useTour([...OPENING_TOUR_STEPS], { scrollIntoView: false });
  const isReplaying = ref(false);

  const moveCount = computed(
    () => store.program.filter((b) => b.type === "COMMAND" && b.command === "MOVE").length,
  );
  const lightCount = computed(
    () => store.program.filter((b) => b.type === "COMMAND" && b.command === "LIGHT").length,
  );

  const activeStep = computed<OpeningTourStep | undefined>(
    () => OPENING_TOUR_STEPS[tour.index.value],
  );

  const persistProgress = (step: number, completed: boolean, sync: boolean): void => {
    if (isReplaying.value) return;
    const clampedStep = Math.max(0, Math.min(OPENING_TOUR_STEPS.length - 1, step));
    void progressStore.updateIntroTour({ step: clampedStep, completed, sync });
  };

  const ensureEditorVisibleForStep = async (stepIndex: number): Promise<void> => {
    if (stepIndex >= 2) {
      options?.onEnsureEditorOpen?.();
      await nextTick();
    }
  };

  const maybeStart = async (): Promise<void> => {
    if (typeof window === "undefined") return;
    if (store.sessionMode !== "campaign" || store.currentLevelId !== 1) return;

    // Skip automatically for players who already cleared Level 1
    const level1 = progressStore.getLevelProgress(1);
    if (level1 && level1.stars >= 1) return;

    const saved = progressStore.saveData.introTour;
    if (saved?.completed) return;

    isReplaying.value = false;
    const resumeIndex = Math.max(0, Math.min(OPENING_TOUR_STEPS.length - 1, saved?.step ?? 0));
    await ensureEditorVisibleForStep(resumeIndex);
    tour.start(resumeIndex);
  };

  const nextStep = async (): Promise<void> => {
    if (!tour.hasNext.value) {
      completeTour();
      return;
    }
    const nextIdx = tour.index.value + 1;
    await ensureEditorVisibleForStep(nextIdx);
    tour.next();
    persistProgress(nextIdx, false, false);
    options?.onStepChime?.();
  };

  const prevStep = async (): Promise<void> => {
    if (!tour.hasPrev.value) return;
    const prevIdx = Math.max(0, tour.index.value - 1);
    await ensureEditorVisibleForStep(prevIdx);
    tour.prev();
    persistProgress(prevIdx, false, false);
  };

  const completeTour = (): void => {
    const finalIdx = Math.max(tour.index.value, OPENING_TOUR_STEPS.length - 1);
    tour.finish();
    if (isReplaying.value) {
      isReplaying.value = false;
      return;
    }
    persistProgress(finalIdx, true, true);
  };

  const skipTour = (): void => {
    const currentIdx = tour.index.value;
    tour.finish();
    if (isReplaying.value) {
      isReplaying.value = false;
      return;
    }
    persistProgress(currentIdx, true, true);
  };

  const replay = async (): Promise<void> => {
    if (store.currentLevelId !== 1 || store.sessionMode !== "campaign") return;
    isReplaying.value = true;
    await nextTick();
    tour.start(0);
    options?.onStepChime?.();
  };

  // Auto-advance when the player completes the requested rune action
  watch(moveCount, (count) => {
    const step = activeStep.value;
    if (tour.open.value && step?.command === "MOVE" && count >= (step.targetCount ?? 3)) {
      void nextStep();
    }
  });

  watch(lightCount, (count) => {
    const step = activeStep.value;
    if (tour.open.value && step?.command === "LIGHT" && count >= (step.targetCount ?? 1)) {
      void nextStep();
    }
  });

  watch(
    () => store.status,
    (status) => {
      if (tour.open.value && activeStep.value?.id === "execute" && status === "RUNNING") {
        completeTour();
      }
    },
  );

  // Sync if cloud session loads a completed or further-along tour state (ignored during replay)
  watch(
    () => progressStore.saveData.introTour,
    (cloudState) => {
      if (!cloudState || !tour.open.value || isReplaying.value) return;
      if (cloudState.completed) {
        tour.finish();
      } else if (cloudState.step > tour.index.value) {
        const targetIdx = Math.min(OPENING_TOUR_STEPS.length - 1, cloudState.step);
        void ensureEditorVisibleForStep(targetIdx).then(() => {
          if (tour.open.value && !isReplaying.value) {
            tour.goTo(targetIdx);
          }
        });
      }
    },
    { deep: true },
  );

  // Close cleanly if the player navigates away from Level 1
  watch(
    () => [store.sessionMode, store.currentLevelId] as const,
    ([mode, id]) => {
      if (tour.open.value && (mode !== "campaign" || id !== 1)) {
        isReplaying.value = false;
        tour.finish();
      }
    },
  );

  return {
    tour,
    activeStep,
    isReplaying,
    moveCount,
    lightCount,
    maybeStart,
    nextStep,
    prevStep,
    skipTour,
    completeTour,
    replay,
  };
}
