import type { ProgressSave } from "#shared/schemas/progress.zod";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { mergeIntroTour, mergeProgressSaves } from "#shared/engine/progressMerge";
import { createDefaultProgressSave } from "#shared/schemas/progress.zod";
import { OPENING_TOUR_STEPS, useOpeningTutorial } from "~/composables/game/useOpeningTutorial";
import { useGameStore } from "~/stores/game";
import { useProgressStore } from "~/stores/progress";

describe("opening tutorial (Lumen) state & cloud sync merge", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("defines 5 coherent Level 1.1 steps with action metadata", () => {
    expect(OPENING_TOUR_STEPS.map((s) => s.id)).toEqual([
      "awakening",
      "goal",
      "move",
      "light",
      "execute",
    ]);
    expect(OPENING_TOUR_STEPS.find((s) => s.id === "move")).toMatchObject({
      command: "MOVE",
      targetCount: 3,
    });
    expect(OPENING_TOUR_STEPS.find((s) => s.id === "light")).toMatchObject({
      command: "LIGHT",
      targetCount: 1,
    });
  });

  it("trusts newer updatedAt while incomplete so Back persists, and keeps furthest step once completed", () => {
    const step3Older = {
      completed: false,
      step: 3,
      updatedAt: "2026-12-28T10:00:00.000Z",
    };
    const step2Newer = {
      completed: false,
      step: 2,
      updatedAt: "2026-12-28T10:05:00.000Z",
    };
    expect(mergeIntroTour(step2Newer, step3Older)).toEqual({
      completed: false,
      step: 2,
      updatedAt: "2026-12-28T10:05:00.000Z",
    });

    const completedRemote = {
      completed: true,
      step: 4,
      updatedAt: "2026-12-28T09:00:00.000Z",
    };
    expect(mergeIntroTour(step2Newer, completedRemote)).toEqual({
      completed: true,
      step: 4,
      updatedAt: "2026-12-28T10:05:00.000Z",
    });
  });

  it("merges introTour inside ProgressSave preserving completion from either source", () => {
    const local: ProgressSave = {
      ...createDefaultProgressSave(),
      introTour: { completed: false, step: 1, updatedAt: "2026-12-28T09:00:00.000Z" },
    };
    const remote: ProgressSave = {
      ...createDefaultProgressSave(),
      introTour: { completed: false, step: 3, updatedAt: "2026-12-28T10:00:00.000Z" },
    };

    const mergedIncomplete = mergeProgressSaves(local, remote);
    expect(mergedIncomplete.introTour).toEqual({
      completed: false,
      step: 3,
      updatedAt: "2026-12-28T10:00:00.000Z",
    });

    const completedLocal: ProgressSave = {
      ...createDefaultProgressSave(),
      introTour: { completed: true, step: 4, updatedAt: "2026-12-28T12:00:00.000Z" },
    };
    const mergedDone = mergeProgressSaves(completedLocal, remote);
    expect(mergedDone.introTour).toEqual({
      completed: true,
      step: 4,
      updatedAt: "2026-12-28T12:00:00.000Z",
    });
  });

  it("skips auto-start for players who already cleared Level 1", async () => {
    const gameStore = useGameStore();
    const progressStore = useProgressStore();
    gameStore.loadLevel(1);
    progressStore.loaded = true;
    progressStore.saveData.levels[1] = {
      stars: 2,
      bestScore: 900,
      bestCommands: 4,
      bestSteps: 4,
      bestTimeSec: 12,
      runicSeals: [],
      completedAt: "2026-12-28T08:00:00.000Z",
    };

    const tutorial = useOpeningTutorial();
    await tutorial.maybeStart();
    expect(tutorial.tour.open.value).toBe(false);
  });

  it("keeps replay ephemeral so cloud completed state never closes or resets the tour", async () => {
    const gameStore = useGameStore();
    const progressStore = useProgressStore();
    gameStore.loadLevel(1);
    progressStore.loaded = true;
    progressStore.saveData.introTour = {
      completed: true,
      step: 4,
      updatedAt: "2026-12-28T08:00:00.000Z",
    };
    const updateSpy = vi.spyOn(progressStore, "updateIntroTour").mockResolvedValue();

    const tutorial = useOpeningTutorial();
    await tutorial.replay();
    expect(tutorial.isReplaying.value).toBe(true);
    expect(tutorial.tour.open.value).toBe(true);
    expect(tutorial.tour.index.value).toBe(0);
    expect(updateSpy).not.toHaveBeenCalled();

    // Simulate incoming cloud sync response confirming completed: true
    progressStore.saveData.introTour = {
      completed: true,
      step: 4,
      updatedAt: "2026-12-28T09:00:00.000Z",
    };
    await nextTick();
    expect(tutorial.tour.open.value).toBe(true);

    await tutorial.nextStep();
    expect(tutorial.tour.index.value).toBe(1);
    expect(updateSpy).not.toHaveBeenCalled();

    tutorial.skipTour();
    expect(tutorial.tour.open.value).toBe(false);
    expect(tutorial.isReplaying.value).toBe(false);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("expands the editor before advancing to step 2 and only syncs locally on intermediate steps", async () => {
    const gameStore = useGameStore();
    const progressStore = useProgressStore();
    gameStore.loadLevel(1);
    progressStore.loaded = true;

    const updateSpy = vi.spyOn(progressStore, "updateIntroTour").mockResolvedValue();
    const onEnsureEditorOpen = vi.fn();
    const tutorial = useOpeningTutorial({ onEnsureEditorOpen });

    await tutorial.maybeStart();
    expect(tutorial.tour.open.value).toBe(true);
    expect(tutorial.tour.index.value).toBe(0);

    await tutorial.nextStep(); // 0 -> 1
    expect(onEnsureEditorOpen).not.toHaveBeenCalled();
    expect(updateSpy).toHaveBeenLastCalledWith({ step: 1, completed: false, sync: false });

    await tutorial.nextStep(); // 1 -> 2 (editor required)
    expect(onEnsureEditorOpen).toHaveBeenCalledTimes(1);
    expect(tutorial.tour.index.value).toBe(2);
    expect(updateSpy).toHaveBeenLastCalledWith({ step: 2, completed: false, sync: false });

    tutorial.completeTour();
    expect(updateSpy).toHaveBeenLastCalledWith({ step: 4, completed: true, sync: true });
  });
});
