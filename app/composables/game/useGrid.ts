import type { Floor, Tile } from "~/types/game";
import { isTileWalkable, getTileAt as sharedGetTileAt } from "#shared/engine/tiles";
import { useGameStore } from "~/stores/game";

export function useGrid() {
  const store = useGameStore();

  const getTileAt = (x: number, y: number, floor: Floor = 0): Tile | null => {
    const level = store.currentLevel;
    if (!level) {
      return null;
    }
    return sharedGetTileAt(level, x, y, floor) ?? null;
  };

  /**
   * Checks if a position is within the grid bounds and is a walkable tile.
   */
  const isValidPosition = (x: number, y: number, floor: Floor = 0): boolean => {
    const tile = getTileAt(x, y, floor);
    return isTileWalkable(tile ?? undefined, {
      interactiveState: store.interactiveState,
      vars: store.vars,
      shardsCollected: store.shardsCollected,
    });
  };

  /**
   * Checks if a position is a goal cell.
   */
  const isGoal = (x: number, y: number, floor: Floor = 0): boolean => {
    const level = store.currentLevel;
    if (!level) {
      return false;
    }
    return level.goals.some((goal) => goal.x === x && goal.y === y && goal.floor === floor);
  };

  return {
    getTileAt,
    isValidPosition,
    isGoal,
  };
}
