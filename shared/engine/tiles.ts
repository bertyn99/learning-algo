import type { Level, Position, Tile, TileType } from "../schemas/level.zod";

export interface TileEnterOutcome {
  interactiveState: Record<string, boolean>;
  teleportedTo?: Position;
  toggledTarget?: {
    id: string;
    state: boolean;
  };
}

export interface TileLeaveOutcome {
  interactiveState: Record<string, boolean>;
  crackedTileId?: string;
}

export interface TileBehaviorHandler {
  isWalkable: (tile: Tile, interactiveState: Readonly<Record<string, boolean>>) => boolean;
  onEnter?: (
    level: Level,
    tile: Tile,
    interactiveState: Readonly<Record<string, boolean>>,
  ) => TileEnterOutcome;
  onLeave?: (tile: Tile, interactiveState: Readonly<Record<string, boolean>>) => TileLeaveOutcome;
}

/**
 * Finds the tile at (x, y) within grid bounds, or undefined if out of bounds or missing.
 */
export function getTileAt(level: Level, x: number, y: number): Tile | undefined {
  if (x < 0 || y < 0 || x >= level.gridSize || y >= level.gridSize) {
    return undefined;
  }
  return level.layout.find((tile) => tile.x === x && tile.y === y);
}

/**
 * Builds the initial interactive state map for all stateful tiles in a level.
 * Doors default to closed (false) and cracked tiles default to intact (true) when state is omitted.
 */
export function initInteractiveState(level: Level): Record<string, boolean> {
  const state: Record<string, boolean> = {};
  for (const tile of level.layout) {
    if (!tile.id) {
      continue;
    }
    if (tile.state !== undefined) {
      state[tile.id] = tile.state;
    } else if (tile.type === "door") {
      state[tile.id] = false;
    } else if (tile.type === "cracked") {
      state[tile.id] = true;
    }
  }
  return state;
}

function isDoorOpen(tile: Tile, interactiveState: Readonly<Record<string, boolean>>): boolean {
  if (tile.id && tile.id in interactiveState) {
    return interactiveState[tile.id] === true;
  }
  return tile.state === true;
}

function isCrackedIntact(tile: Tile, interactiveState: Readonly<Record<string, boolean>>): boolean {
  if (tile.id && tile.id in interactiveState) {
    return interactiveState[tile.id] !== false;
  }
  return tile.state !== false;
}

export const TileBehaviorRegistry: Record<TileType, TileBehaviorHandler> = {
  ground: {
    isWalkable: () => true,
  },
  void: {
    isWalkable: () => false,
  },
  door: {
    isWalkable: (tile, interactiveState) => isDoorOpen(tile, interactiveState),
  },
  cracked: {
    isWalkable: (tile, interactiveState) => isCrackedIntact(tile, interactiveState),
    onLeave: (tile, interactiveState) => {
      const nextState = { ...interactiveState };
      if (tile.id) {
        nextState[tile.id] = false;
        return {
          interactiveState: nextState,
          crackedTileId: tile.id,
        };
      }
      return { interactiveState: nextState };
    },
  },
  switch: {
    isWalkable: () => true,
    onEnter: (level, tile, interactiveState) => {
      const nextState = { ...interactiveState };
      if (!tile.targetId) {
        return { interactiveState: nextState };
      }
      const targetTile = level.layout.find((t) => t.id === tile.targetId);
      const defaultState =
        targetTile?.type === "cracked" ? (targetTile.state ?? true) : (targetTile?.state ?? false);
      const current = nextState[tile.targetId] ?? defaultState;
      const toggled = !current;
      nextState[tile.targetId] = toggled;
      return {
        interactiveState: nextState,
        toggledTarget: {
          id: tile.targetId,
          state: toggled,
        },
      };
    },
  },
  teleport: {
    isWalkable: () => true,
    onEnter: (level, tile, interactiveState) => {
      const nextState = { ...interactiveState };
      if (!tile.targetId) {
        return { interactiveState: nextState };
      }
      const targetTile = level.layout.find((t) => t.id === tile.targetId);
      if (!targetTile || !isTileWalkable(targetTile, nextState)) {
        return { interactiveState: nextState };
      }
      return {
        interactiveState: nextState,
        teleportedTo: {
          x: targetTile.x,
          y: targetTile.y,
        },
      };
    },
  },
};

/**
 * Checks whether a tile can currently be occupied by the robot.
 */
export function isTileWalkable(
  tile: Tile | undefined,
  interactiveState: Readonly<Record<string, boolean>>,
): boolean {
  if (!tile) {
    return false;
  }
  return TileBehaviorRegistry[tile.type].isWalkable(tile, interactiveState);
}

/**
 * Applies entry triggers (switch toggle, single-hop teleportation) for a tile.
 */
export function onEnterTile(
  level: Level,
  tile: Tile,
  interactiveState: Readonly<Record<string, boolean>>,
): TileEnterOutcome {
  const handler = TileBehaviorRegistry[tile.type];
  if (handler.onEnter) {
    return handler.onEnter(level, tile, interactiveState);
  }
  return {
    interactiveState: { ...interactiveState },
  };
}

/**
 * Applies exit triggers (cracked tile collapse) when leaving a tile.
 */
export function onLeaveTile(
  tile: Tile,
  interactiveState: Readonly<Record<string, boolean>>,
): TileLeaveOutcome {
  const handler = TileBehaviorRegistry[tile.type];
  if (handler.onLeave) {
    return handler.onLeave(tile, interactiveState);
  }
  return {
    interactiveState: { ...interactiveState },
  };
}
