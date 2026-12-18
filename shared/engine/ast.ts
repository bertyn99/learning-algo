import type { BlockType, Command, ProgramBlock, Tile } from "../schemas/level.zod";
import type { RuneGlyph } from "../schemas/world.zod";
import { LEGACY_COLOR_TO_RUNE } from "../schemas/level.zod";

let blockIdCounter = 0;

function generateBlockId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().slice(0, 8);
  }
  blockIdCounter += 1;
  return `blk_${blockIdCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Creates a normalized ProgramBlock instance from a command, block type, or legacy IF_COLOR entry.
 */
export function createProgramBlock(
  entry: Command | BlockType | "IF_COLOR",
  id?: string,
): ProgramBlock {
  const resolvedId = id ?? generateBlockId();
  const normalized: Command | BlockType = entry === "IF_COLOR" ? "IF_RUNE" : entry;

  if (normalized === "LOOP") {
    return {
      id: resolvedId,
      type: "LOOP",
      children: [],
      iterations: 2,
    };
  }

  if (normalized === "IF_RUNE") {
    return {
      id: resolvedId,
      type: "IF_RUNE",
      children: [],
      conditionRune: "circle",
    };
  }

  if (normalized === "COMMAND") {
    return {
      id: resolvedId,
      type: "COMMAND",
      command: "MOVE",
    };
  }

  return {
    id: resolvedId,
    type: "COMMAND",
    command: normalized,
  };
}

/**
 * Recursively counts all blocks in a block tree, including nested children.
 */
export function countBlocks(blocks: readonly ProgramBlock[]): number {
  let total = 0;
  for (const block of blocks) {
    total += 1;
    if (block.children && block.children.length > 0) {
      total += countBlocks(block.children);
    }
  }
  return total;
}

/**
 * Counts total blocks across main program and optional P1 subroutine.
 */
export function countProgramBlocks(
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
): number {
  return countBlocks(main) + countBlocks(proc1);
}

/**
 * Recursively searches for a block by its ID.
 */
export function findBlockById(
  blocks: readonly ProgramBlock[],
  id: string,
): ProgramBlock | undefined {
  for (const block of blocks) {
    if (block.id === id) {
      return block;
    }
    if (block.children && block.children.length > 0) {
      const found = findBlockById(block.children, id);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

/**
 * Returns a new block tree with the matching block ID removed without mutating the input.
 */
export function removeBlockById(blocks: readonly ProgramBlock[], id: string): ProgramBlock[] {
  const result: ProgramBlock[] = [];
  for (const block of blocks) {
    if (block.id === id) {
      continue;
    }
    if (block.children) {
      result.push({
        ...block,
        children: removeBlockById(block.children, id),
      });
    } else {
      result.push({ ...block });
    }
  }
  return result;
}

/**
 * Resolves the effective sensor rune on a tile.
 * Intentionally ignores `tile.linkRune` so visual portal links never spoof IF_RUNE sensors.
 */
export function normalizeSensorRune(
  tile: Pick<Tile, "sensorRune" | "color" | "linkRune"> | undefined,
): RuneGlyph | undefined {
  if (!tile) {
    return undefined;
  }
  if (tile.sensorRune) {
    return tile.sensorRune;
  }
  if (tile.color) {
    return LEGACY_COLOR_TO_RUNE[tile.color];
  }
  return undefined;
}

/**
 * Collects unique Command and BlockType tokens used across main and proc1 programs.
 */
export function collectUsedBlockTypes(
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
): (Command | BlockType)[] {
  const seen = new Set<Command | BlockType>();

  const visit = (blocks: readonly ProgramBlock[]): void => {
    for (const block of blocks) {
      if (block.type === "COMMAND" && block.command) {
        seen.add(block.command);
      } else {
        seen.add(block.type);
      }
      if (block.children && block.children.length > 0) {
        visit(block.children);
      }
    }
  };

  visit(main);
  visit(proc1);
  return Array.from(seen);
}

export function cloneProgramBlock(block: ProgramBlock): ProgramBlock {
  const copy: ProgramBlock = {
    id: block.id,
    type: block.type,
  };
  if (block.command !== undefined) {
    copy.command = block.command;
  }
  if (block.iterations !== undefined) {
    copy.iterations = block.iterations;
  }
  if (block.conditionRune !== undefined) {
    copy.conditionRune = block.conditionRune;
  }
  if (block.conditionColor !== undefined) {
    copy.conditionColor = block.conditionColor;
  }
  if (block.children !== undefined) {
    copy.children = block.children.map(cloneProgramBlock);
  }
  return copy;
}

/**
 * Inserts a new block into the container block matching `containerId` (LOOP or IF_RUNE)
 * without mutating the input array.
 */
export function insertBlockIntoContainer(
  blocks: readonly ProgramBlock[],
  containerId: string,
  newBlock: ProgramBlock,
): { blocks: ProgramBlock[]; inserted: boolean } {
  let inserted = false;

  const visit = (items: readonly ProgramBlock[]): ProgramBlock[] => {
    return items.map((block) => {
      if (
        !inserted &&
        block.id === containerId &&
        (block.type === "LOOP" || block.type === "IF_RUNE")
      ) {
        inserted = true;
        const nextChildren = (block.children ?? []).map(cloneProgramBlock);
        nextChildren.push(cloneProgramBlock(newBlock));
        return {
          ...cloneProgramBlock({ ...block, children: undefined }),
          children: nextChildren,
        };
      }

      if (block.children !== undefined) {
        return {
          ...cloneProgramBlock({ ...block, children: undefined }),
          children: visit(block.children),
        };
      }

      return cloneProgramBlock(block);
    });
  };

  return {
    blocks: visit(blocks),
    inserted,
  };
}

/**
 * Returns a new block tree where the block matching `id` is transformed by `updater`,
 * without mutating the input array.
 */
export function updateBlockById(
  blocks: readonly ProgramBlock[],
  id: string,
  updater: (block: ProgramBlock) => ProgramBlock,
): ProgramBlock[] {
  return blocks.map((block) => {
    const clonedChildren =
      block.children !== undefined ? updateBlockById(block.children, id, updater) : undefined;
    const current =
      clonedChildren !== undefined
        ? {
            ...cloneProgramBlock({ ...block, children: undefined }),
            children: clonedChildren,
          }
        : cloneProgramBlock(block);

    if (block.id === id) {
      return cloneProgramBlock(updater(current));
    }

    return current;
  });
}

/**
 * Returns true if `proc1` contains a top-level or loop-only `P1` call
 * without an enclosing `IF_RUNE` guard on that call path.
 */
export function hasDirectRecursionWithoutGuard(proc1: readonly ProgramBlock[]): boolean {
  let hasUnguardedP1 = false;

  const visit = (blocks: readonly ProgramBlock[], insideIfRune: boolean): void => {
    for (const block of blocks) {
      if (block.type === "IF_RUNE") {
        if (block.children && block.children.length > 0) {
          visit(block.children, true);
        }
        continue;
      }

      if (block.type === "COMMAND" && block.command === "P1" && !insideIfRune) {
        hasUnguardedP1 = true;
      }

      if (block.children && block.children.length > 0) {
        visit(block.children, insideIfRune);
      }
    }
  };

  visit(proc1, false);
  return hasUnguardedP1;
}
