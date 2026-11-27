import type { BlockType, Command, ProgramBlock, Tile } from '../schemas/level.zod'
import type { RuneGlyph } from '../schemas/world.zod'
import { LEGACY_COLOR_TO_RUNE } from '../schemas/level.zod'

let blockIdCounter = 0

function generateBlockId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 8)
  }
  blockIdCounter += 1
  return `blk_${blockIdCounter}_${Math.random().toString(36).slice(2, 6)}`
}

/**
 * Creates a normalized ProgramBlock instance from a command, block type, or legacy IF_COLOR entry.
 */
export function createProgramBlock(
  entry: Command | BlockType | 'IF_COLOR',
  id?: string,
): ProgramBlock {
  const resolvedId = id ?? generateBlockId()
  const normalized: Command | BlockType = entry === 'IF_COLOR'
    ? 'IF_RUNE'
    : entry

  if (normalized === 'LOOP') {
    return {
      id: resolvedId,
      type: 'LOOP',
      children: [],
      iterations: 2,
    }
  }

  if (normalized === 'IF_RUNE') {
    return {
      id: resolvedId,
      type: 'IF_RUNE',
      children: [],
      conditionRune: 'circle',
    }
  }

  if (normalized === 'COMMAND') {
    return {
      id: resolvedId,
      type: 'COMMAND',
      command: 'MOVE',
    }
  }

  return {
    id: resolvedId,
    type: 'COMMAND',
    command: normalized,
  }
}

/**
 * Recursively counts all blocks in a block tree, including nested children.
 */
export function countBlocks(blocks: readonly ProgramBlock[]): number {
  let total = 0
  for (const block of blocks) {
    total += 1
    if (block.children && block.children.length > 0) {
      total += countBlocks(block.children)
    }
  }
  return total
}

/**
 * Counts total blocks across main program and optional P1 subroutine.
 */
export function countProgramBlocks(
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
): number {
  return countBlocks(main) + countBlocks(proc1)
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
      return block
    }
    if (block.children && block.children.length > 0) {
      const found = findBlockById(block.children, id)
      if (found) {
        return found
      }
    }
  }
  return undefined
}

/**
 * Returns a new block tree with the matching block ID removed without mutating the input.
 */
export function removeBlockById(
  blocks: readonly ProgramBlock[],
  id: string,
): ProgramBlock[] {
  const result: ProgramBlock[] = []
  for (const block of blocks) {
    if (block.id === id) {
      continue
    }
    if (block.children) {
      result.push({
        ...block,
        children: removeBlockById(block.children, id),
      })
    }
    else {
      result.push({ ...block })
    }
  }
  return result
}

/**
 * Resolves the effective sensor rune on a tile.
 * Intentionally ignores `tile.linkRune` so visual portal links never spoof IF_RUNE sensors.
 */
export function normalizeSensorRune(
  tile: Pick<Tile, 'sensorRune' | 'color' | 'linkRune'> | undefined,
): RuneGlyph | undefined {
  if (!tile) {
    return undefined
  }
  if (tile.sensorRune) {
    return tile.sensorRune
  }
  if (tile.color) {
    return LEGACY_COLOR_TO_RUNE[tile.color]
  }
  return undefined
}

/**
 * Collects unique Command and BlockType tokens used across main and proc1 programs.
 */
export function collectUsedBlockTypes(
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
): (Command | BlockType)[] {
  const seen = new Set<Command | BlockType>()

  const visit = (blocks: readonly ProgramBlock[]): void => {
    for (const block of blocks) {
      if (block.type === 'COMMAND' && block.command) {
        seen.add(block.command)
      }
      else {
        seen.add(block.type)
      }
      if (block.children && block.children.length > 0) {
        visit(block.children)
      }
    }
  }

  visit(main)
  visit(proc1)
  return Array.from(seen)
}
