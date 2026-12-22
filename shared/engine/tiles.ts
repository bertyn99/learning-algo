import type { Floor, Level, Position, Tile, TileType } from "../schemas/level.zod";
import type { MemoryState } from "../schemas/program.zod";

export interface TileWalkContext {
  interactiveState: Readonly<Record<string, boolean>>;
  vars: Readonly<MemoryState>;
  shardsCollected: number;
}

export interface TileEnterOutcome {
  interactiveState: Record<string, boolean>;
  teleportedTo?: Position;
  toggledTarget?: {
    id: string;
    state: boolean;
  };
  shardCollected?: {
    tileId: string;
    total: number;
  };
}

export interface TileLeaveOutcome {
  interactiveState: Record<string, boolean>;
  crackedTileId?: string;
}

export interface VisibilityIssue {
  x: number;
  y: number;
  reason: "OCCLUDED_WALKABLE_FLOOR0" | "AMBIGUOUS_STAIR_OVERLAP";
}

export interface TileBehaviorHandler {
  isWalkable: (tile: Tile, ctx: TileWalkContext) => boolean;
  onEnter?: (level: Level, tile: Tile, ctx: TileWalkContext) => TileEnterOutcome;
  onLeave?: (tile: Tile, interactiveState: Readonly<Record<string, boolean>>) => TileLeaveOutcome;
}

/**
 * Computes a deterministic interactive state key for a tile even if `tile.id` is omitted.
 */
export function getTileStateKey(tile: Pick<Tile, "id" | "type" | "x" | "y" | "floor">): string {
  if (tile.id) {
    return tile.id;
  }
  return `${tile.type}:${tile.x}:${tile.y}:${tile.floor}`;
}

/**
 * Finds the tile at (x, y, floor) within grid bounds, or undefined if out of bounds or missing.
 */
export function getTileAt(level: Level, x: number, y: number, floor: Floor = 0): Tile | undefined {
  if (x < 0 || y < 0 || x >= level.topology.gridWidth || y >= level.topology.gridHeight) {
    return undefined;
  }
  return level.layout.find((tile) => tile.x === x && tile.y === y && tile.floor === floor);
}

/**
 * Builds the initial interactive state map for all stateful tiles in a level.
 * - `door`: defaults to closed (`false`)
 * - `cracked`: defaults to intact (`true`)
 * - `shard`: defaults to uncollected (`true`)
 * - `whisper_gate`: defaults to closed (`false`) unless `tile.state` is set
 */
export function initInteractiveState(level: Level): Record<string, boolean> {
  const state: Record<string, boolean> = {};
  for (const tile of level.layout) {
    if (
      tile.type !== "door" &&
      tile.type !== "cracked" &&
      tile.type !== "shard" &&
      tile.type !== "whisper_gate" &&
      !tile.id
    ) {
      continue;
    }
    const key = getTileStateKey(tile);
    if (tile.state !== undefined) {
      state[key] = tile.state;
    } else if (tile.type === "door" || tile.type === "whisper_gate") {
      state[key] = false;
    } else if (tile.type === "cracked" || tile.type === "shard") {
      state[key] = true;
    }
  }
  return state;
}

function isFlagTrue(
  tile: Tile,
  interactiveState: Readonly<Record<string, boolean>>,
  fallback: boolean,
): boolean {
  const key = getTileStateKey(tile);
  if (key in interactiveState) {
    return interactiveState[key] === true;
  }
  return tile.state ?? fallback;
}

export const TileBehaviorRegistry: Record<TileType, TileBehaviorHandler> = {
  ground: {
    isWalkable: () => true,
  },
  void: {
    isWalkable: () => false,
  },
  echo_monolith: {
    isWalkable: () => true,
  },
  exit: {
    isWalkable: () => true,
  },
  door: {
    isWalkable: (tile, ctx) => isFlagTrue(tile, ctx.interactiveState, false),
  },
  whisper_gate: {
    isWalkable: (tile, ctx) => isFlagTrue(tile, ctx.interactiveState, false),
  },
  threshold_gate: {
    isWalkable: (tile, ctx) => {
      if (!tile.threshold) {
        return true;
      }
      const val = ctx.vars[tile.threshold.slot];
      if (val < tile.threshold.minVar) {
        return false;
      }
      if (ctx.shardsCollected < tile.threshold.minShards) {
        return false;
      }
      if (tile.threshold.matchShards && val !== ctx.shardsCollected) {
        return false;
      }
      return true;
    },
  },
  shard: {
    isWalkable: () => true,
    onEnter: (_level, tile, ctx) => {
      const nextState = { ...ctx.interactiveState };
      const key = getTileStateKey(tile);
      const uncollected = isFlagTrue(tile, ctx.interactiveState, true);
      if (uncollected) {
        nextState[key] = false;
        return {
          interactiveState: nextState,
          shardCollected: {
            tileId: key,
            total: ctx.shardsCollected + 1,
          },
        };
      }
      return { interactiveState: nextState };
    },
  },
  cracked: {
    isWalkable: (tile, ctx) => isFlagTrue(tile, ctx.interactiveState, true),
    onLeave: (tile, interactiveState) => {
      const nextState = { ...interactiveState };
      const key = getTileStateKey(tile);
      if (tile.id || tile.type === "cracked") {
        nextState[key] = false;
        return {
          interactiveState: nextState,
          crackedTileId: key,
        };
      }
      return { interactiveState: nextState };
    },
  },
  switch: {
    isWalkable: () => true,
    onEnter: (level, tile, ctx) => {
      const nextState = { ...ctx.interactiveState };
      if (!tile.targetId) {
        return { interactiveState: nextState };
      }
      const targetTile = level.layout.find((t) => t.id === tile.targetId);
      const defaultState =
        targetTile?.type === "cracked" || targetTile?.type === "shard"
          ? (targetTile.state ?? true)
          : (targetTile?.state ?? false);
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
    onEnter: (level, tile, ctx) => {
      const nextState = { ...ctx.interactiveState };
      if (!tile.targetId) {
        return { interactiveState: nextState };
      }
      const targetTile = level.layout.find((t) => t.id === tile.targetId);
      if (!targetTile || !isTileWalkable(targetTile, ctx)) {
        return { interactiveState: nextState };
      }
      return {
        interactiveState: nextState,
        teleportedTo: {
          x: targetTile.x,
          y: targetTile.y,
          floor: targetTile.floor,
        },
      };
    },
  },
};

/**
 * Checks whether a tile can currently be occupied by the robot.
 */
export function isTileWalkable(tile: Tile | undefined, ctx: TileWalkContext): boolean {
  if (!tile || tile.decorative) {
    return false;
  }
  return TileBehaviorRegistry[tile.type].isWalkable(tile, ctx);
}

/**
 * Applies entry triggers (switch toggle, shard pickup, single-hop teleportation) for a tile.
 */
export function onEnterTile(level: Level, tile: Tile, ctx: TileWalkContext): TileEnterOutcome {
  const handler = TileBehaviorRegistry[tile.type];
  if (handler.onEnter) {
    return handler.onEnter(level, tile, ctx);
  }
  return {
    interactiveState: { ...ctx.interactiveState },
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

/**
 * Validates the 2-floor isometric visibility invariant:
 * - No walkable floor 0 tile may be completely hidden beneath a non-cutaway floor 1 slab.
 * - No floor 0 H0 tile may sit directly beneath a floor 1 H2 stair entry (ambiguous JUMP).
 */
export function validateTwoFloorVisibility(level: Level): VisibilityIssue[] {
  const issues: VisibilityIssue[] = [];
  const floor0Map = new Map<string, Tile>();
  const floor1Map = new Map<string, Tile>();

  for (const tile of level.layout) {
    if (tile.type === "void") {
      continue;
    }
    const key = `${tile.x}:${tile.y}`;
    if (tile.floor === 0) {
      floor0Map.set(key, tile);
    } else {
      floor1Map.set(key, tile);
    }
  }

  for (const [key, f1] of floor1Map.entries()) {
    const f0 = floor0Map.get(key);
    if (!f0) {
      continue;
    }
    if (!f1.cutaway) {
      issues.push({
        x: f1.x,
        y: f1.y,
        reason: "OCCLUDED_WALKABLE_FLOOR0",
      });
    }
    if ((f0.height === 0 || f0.height === 1) && f1.height === 2) {
      issues.push({
        x: f1.x,
        y: f1.y,
        reason: "AMBIGUOUS_STAIR_OVERLAP",
      });
    }
  }

  return issues;
}
