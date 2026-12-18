import type { Tile } from "~/types/game";
import { isTileWalkable, getTileAt as sharedGetTileAt } from "#shared/engine/tiles";
import { useGameStore } from "~/stores/game";

export function useGrid() {
  const store = useGameStore();

  const getTileAt = (x: number, y: number): Tile | null => {
    const level = store.currentLevel;
    if (!level) {
      return null;
    }
    return sharedGetTileAt(level, x, y) ?? null;
  };

  /**
   * Checks if a position is within the grid bounds and is a walkable tile
   */
  const isValidPosition = (x: number, y: number): boolean => {
    const tile = getTileAt(x, y);
    return isTileWalkable(tile ?? undefined, store.interactiveState);
  };

  /**
   * Checks if a position is a goal cell
   */
  const isGoal = (x: number, y: number): boolean => {
    const level = store.currentLevel;
    if (!level) {
      return false;
    }
    return level.goals.some((goal) => goal.x === x && goal.y === y);
  };

  return {
    getTileAt,
    isValidPosition,
    isGoal,
  };
}
