import type { Level } from "~/types/game";
import { computed } from "vue";
import { LevelsSchema } from "#shared/schemas/level.zod";
import levelsData from "~/data/levels.json";
import { useGameStore } from "~/stores/game";

let cachedValidatedLevels: Level[] | null = null;

export function useLevelManager() {
  const store = useGameStore();

  /**
   * Validates the external levels data against the schema once and caches the result.
   * Returns the validated data or throws if invalid.
   */
  const validateLevels = (): Level[] => {
    if (cachedValidatedLevels) {
      return cachedValidatedLevels;
    }
    try {
      cachedValidatedLevels = LevelsSchema.parse(levelsData);
      return cachedValidatedLevels;
    } catch (error) {
      console.error("❌ Levels data validation failed:", error);
      throw error;
    }
  };

  /**
   * Loads a specific level by ID
   */
  const loadLevel = (levelId: number) => {
    validateLevels();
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
