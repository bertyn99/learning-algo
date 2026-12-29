import type { Level } from "~/types/game";
import { computed } from "vue";
import { useGameStore } from "~/stores/game";

export function useLevelManager() {
  const store = useGameStore();

  /**
   * Returns the already-validated campaign levels held by `useGameStore()`
   * (parsed once at module init without re-bundling or re-validating `levels.json`).
   */
  const validateLevels = (): readonly Level[] => {
    return store.campaignLevels;
  };

  /**
   * Loads a specific level by ID
   */
  const loadLevel = (levelId: number) => {
    store.loadLevel(levelId);
  };

  /**
   * Advances to the next available level
   */
  const nextLevel = () => {
    store.nextLevel();
  };

  /**
   * Resets the current level state
   */
  const resetLevel = () => {
    store.reset();
  };

  return {
    validateLevels,
    loadLevel,
    nextLevel,
    resetLevel,
    currentLevel: computed(() => store.currentLevel),
    hasNextLevel: computed(() => store.hasNextLevel),
    currentLevelId: computed(() => store.currentLevelId),
  };
}
