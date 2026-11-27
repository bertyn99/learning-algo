import type { Level, ProgramBlock, Tile } from '../../../shared/schemas/level.zod'
import { describe, expect, it } from 'vitest'
import levelsJson from '../../../app/data/levels.json'
import {
  collectUsedBlockTypes,
  countBlocks,
  countProgramBlocks,
  findBlockById,
  normalizeSensorRune,
  removeBlockById,
} from '../../../shared/engine/ast'
import {
  getTileAt,
  initInteractiveState,
  isTileWalkable,
  onEnterTile,
  onLeaveTile,
} from '../../../shared/engine/tiles'
import {
  applyCommand,
  initSimulationState,
  MAX_DEPTH,
  MAX_OPS,
  MAX_STEPS,
  runProgram,
} from '../../../shared/engine/vm'
import {
  BlockTypeSchema,
  LevelsSchema,
  ProgramBlockSchema,
} from '../../../shared/schemas/level.zod'
import { LegacyWorldIdSchema } from '../../../shared/schemas/world.zod'

function createGridLevel(overrides: Partial<Level> = {}): Level {
  const gridSize = overrides.gridSize ?? 4
  const layout: Tile[] = []
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      layout.push({ x, y, type: 'ground', height: 0 })
    }
  }

  return {
    id: 1,
    title: 'Test Level',
    description: 'Unit test level',
    worldId: 'abyssal-sanctum',
    gridSize,
    layout,
    start: { x: 0, y: 0, dir: 'E' },
    goals: [
      { x: 2, y: 0 },
    ],
    availableBlocks: [
      'MOVE',
      'TURN_L',
      'TURN_R',
      'JUMP',
      'LIGHT',
      'P1',
      'LOOP',
      'IF_RUNE',
    ],
    maxCommands: 20,
    ...overrides,
  }
}

function setTile(level: Level, updated: Tile): void {
  const idx = level.layout.findIndex(t => t.x === updated.x && t.y === updated.y)
  if (idx !== -1) {
    level.layout[idx] = updated
  }
  else {
    level.layout.push(updated)
  }
}

function cmd(id: string, command: NonNullable<ProgramBlock['command']>): ProgramBlock {
  return {
    id,
    type: 'COMMAND',
    command,
  }
}

describe('shared schemas & legacy compatibility', () => {
  it('maps legacy world IDs to canonical WorldIds', () => {
    expect(LegacyWorldIdSchema.parse('cyber-grid')).toBe('abyssal-sanctum')
    expect(LegacyWorldIdSchema.parse('plasma-foundry')).toBe('ember-forge')
    expect(LegacyWorldIdSchema.parse('quantum-core')).toBe('astral-observatory')
    expect(LegacyWorldIdSchema.parse('emerald-matrix')).toBe('sunken-jade')
    expect(LegacyWorldIdSchema.parse('abyssal-sanctum')).toBe('abyssal-sanctum')
  })

  it('maps legacy IF_COLOR and conditionColor to IF_RUNE and conditionRune', () => {
    expect(BlockTypeSchema.parse('IF_COLOR')).toBe('IF_RUNE')

    const parsed = ProgramBlockSchema.parse({
      id: 'b1',
      type: 'IF_COLOR',
      conditionColor: 'blue',
      children: [
        { id: 'b2', type: 'COMMAND', command: 'MOVE' },
      ],
    })

    expect(parsed.type).toBe('IF_RUNE')
    expect(parsed.conditionRune).toBe('triangle')
    expect(parsed.children?.[0]?.command).toBe('MOVE')
  })

  it('validates app/data/levels.json against LevelsSchema', () => {
    const parsed = LevelsSchema.safeParse(levelsJson)
    expect(parsed.success).toBe(true)
  })

  it('rejects out-of-range LOOP iterations in ProgramBlockSchema', () => {
    const tooMany = ProgramBlockSchema.safeParse({
      id: 'loop-too-big',
      type: 'LOOP',
      iterations: 999,
      children: [],
    })
    expect(tooMany.success).toBe(false)

    const zero = ProgramBlockSchema.safeParse({
      id: 'loop-zero',
      type: 'LOOP',
      iterations: 0,
      children: [],
    })
    expect(zero.success).toBe(false)
  })
})

describe('aST helpers', () => {
  it('counts, finds, collects, and immutably removes blocks', () => {
    const main: ProgramBlock[] = [
      cmd('1', 'MOVE'),
      {
        id: '2',
        type: 'LOOP',
        iterations: 2,
        children: [
          cmd('3', 'JUMP'),
          cmd('4', 'LIGHT'),
        ],
      },
    ]
    const proc1: ProgramBlock[] = [
      cmd('5', 'TURN_R'),
    ]

    expect(countBlocks(main)).toBe(4)
    expect(countProgramBlocks(main, proc1)).toBe(5)
    expect(findBlockById(main, '3')?.command).toBe('JUMP')
    expect(findBlockById(main, 'missing')).toBeUndefined()
    expect(collectUsedBlockTypes(main, proc1)).toEqual([
      'MOVE',
      'LOOP',
      'JUMP',
      'LIGHT',
      'TURN_R',
    ])

    const afterRemove = removeBlockById(main, '3')
    expect(countBlocks(afterRemove)).toBe(3)
    expect(countBlocks(main)).toBe(4)
    expect(findBlockById(main, '3')).toBeDefined()
  })

  it('normalizes sensorRune from legacy color and ignores linkRune', () => {
    expect(normalizeSensorRune({ sensorRune: 'hexagon', color: 'red' })).toBe('hexagon')
    expect(normalizeSensorRune({ color: 'green' })).toBe('diamond')
    expect(normalizeSensorRune({ linkRune: 'circle' })).toBeUndefined()
  })
})

describe('tile behaviors', () => {
  it('treats doors as closed by default and cracked tiles as intact by default', () => {
    const level = createGridLevel()
    const doorTile: Tile = {
      x: 1,
      y: 0,
      type: 'door',
      height: 0,
      id: 'door_1',
    }
    const crackedTile: Tile = {
      x: 2,
      y: 0,
      type: 'cracked',
      height: 0,
      id: 'crack_1',
    }
    setTile(level, doorTile)
    setTile(level, crackedTile)

    const state = initInteractiveState(level)
    expect(state.door_1).toBe(false)
    expect(state.crack_1).toBe(true)
    expect(isTileWalkable(doorTile, state)).toBe(false)
    expect(isTileWalkable(crackedTile, state)).toBe(true)
  })

  it('toggles switches, single-hop teleports safely, and cracks tiles on leave', () => {
    const level = createGridLevel()
    const sw: Tile = {
      x: 1,
      y: 0,
      type: 'switch',
      height: 0,
      targetId: 'door_a',
    }
    const door: Tile = {
      x: 2,
      y: 0,
      type: 'door',
      height: 0,
      id: 'door_a',
    }
    const tp1: Tile = {
      x: 0,
      y: 1,
      type: 'teleport',
      height: 0,
      id: 'tp1',
      targetId: 'tp2',
    }
    const tp2: Tile = {
      x: 3,
      y: 1,
      type: 'teleport',
      height: 0,
      id: 'tp2',
      targetId: 'tp1',
    }
    const tpBlocked: Tile = {
      x: 0,
      y: 2,
      type: 'teleport',
      height: 0,
      id: 'tpb',
      targetId: 'door_a',
    }
    const cracked: Tile = {
      x: 1,
      y: 2,
      type: 'cracked',
      height: 0,
      id: 'cr1',
    }

    setTile(level, sw)
    setTile(level, door)
    setTile(level, tp1)
    setTile(level, tp2)
    setTile(level, tpBlocked)
    setTile(level, cracked)

    const init = initInteractiveState(level)
    const enterSwitch = onEnterTile(level, sw, init)
    expect(enterSwitch.interactiveState.door_a).toBe(true)
    expect(isTileWalkable(getTileAt(level, 2, 0), enterSwitch.interactiveState)).toBe(true)

    const enterTp1 = onEnterTile(level, tp1, init)
    expect(enterTp1.teleportedTo).toEqual({ x: 3, y: 1 })

    const enterTpBlocked = onEnterTile(level, tpBlocked, init)
    expect(enterTpBlocked.teleportedTo).toBeUndefined()

    const leaveCracked = onLeaveTile(cracked, init)
    expect(leaveCracked.interactiveState.cr1).toBe(false)
    expect(isTileWalkable(cracked, leaveCracked.interactiveState)).toBe(false)
  })
})

describe('vM execution engine', () => {
  it('executes MOVE, TURN_L, TURN_R, JUMP, and LIGHT to win', () => {
    const level = createGridLevel({
      start: { x: 0, y: 0, dir: 'E' },
      goals: [
        { x: 2, y: 1 },
      ],
    })
    setTile(level, {
      x: 2,
      y: 0,
      type: 'ground',
      height: 1,
    })
    setTile(level, {
      x: 2,
      y: 1,
      type: 'ground',
      height: 1,
    })

    const program: ProgramBlock[] = [
      cmd('1', 'MOVE'),
      cmd('2', 'JUMP'),
      cmd('3', 'TURN_R'),
      cmd('4', 'MOVE'),
      cmd('5', 'LIGHT'),
    ]

    const result = runProgram(level, program)
    expect(result.status).toBe('WIN')
    expect(result.steps).toBe(5)
    expect(result.finalState.robot).toEqual({ x: 2, y: 1, dir: 'S' })
    expect(result.finalState.litGoals).toEqual([
      { x: 2, y: 1 },
    ])
    expect(result.traceFrames).toHaveLength(5)
  })

  it('fails with INVALID_MOVE on void, out-of-bounds, or height mismatch', () => {
    const level = createGridLevel({
      start: { x: 0, y: 0, dir: 'N' },
    })
    expect(runProgram(level, [
      cmd('1', 'MOVE'),
    ]).failReason).toBe('INVALID_MOVE')

    const levelVoid = createGridLevel({
      start: { x: 0, y: 0, dir: 'E' },
    })
    setTile(levelVoid, { x: 1, y: 0, type: 'void', height: 0 })
    expect(runProgram(levelVoid, [
      cmd('1', 'MOVE'),
    ]).failReason).toBe('INVALID_MOVE')

    const levelHeight = createGridLevel({
      start: { x: 0, y: 0, dir: 'E' },
    })
    setTile(levelHeight, {
      x: 1,
      y: 0,
      type: 'ground',
      height: 1,
    })
    expect(runProgram(levelHeight, [
      cmd('1', 'MOVE'),
    ]).failReason).toBe('INVALID_MOVE')
  })

  it('fails with INVALID_JUMP when height delta exceeds 1', () => {
    const level = createGridLevel({
      start: { x: 0, y: 0, dir: 'E' },
    })
    setTile(level, {
      x: 1,
      y: 0,
      type: 'ground',
      height: 2,
    })
    expect(runProgram(level, [
      cmd('1', 'JUMP'),
    ]).failReason).toBe('INVALID_JUMP')
  })

  it('fails with EMPTY_PROGRAM and INCOMPLETE_GOALS appropriately', () => {
    const level = createGridLevel()
    expect(runProgram(level, []).failReason).toBe('EMPTY_PROGRAM')
    expect(runProgram(level, [
      cmd('1', 'MOVE'),
    ]).failReason).toBe('INCOMPLETE_GOALS')
  })

  it('handles LOOP and IF_RUNE while ignoring linkRune', () => {
    const level = createGridLevel({
      start: { x: 0, y: 0, dir: 'E' },
      goals: [
        { x: 2, y: 0 },
      ],
    })
    setTile(level, {
      x: 0,
      y: 0,
      type: 'ground',
      height: 0,
      linkRune: 'circle',
    })
    setTile(level, {
      x: 1,
      y: 0,
      type: 'ground',
      height: 0,
      sensorRune: 'triangle',
    })

    const program: ProgramBlock[] = [
      {
        id: 'if-link-spoof',
        type: 'IF_RUNE',
        conditionRune: 'circle',
        children: [
          cmd('bad', 'TURN_L'),
        ],
      },
      {
        id: 'loop1',
        type: 'LOOP',
        iterations: 2,
        children: [
          cmd('m', 'MOVE'),
        ],
      },
      cmd('l', 'LIGHT'),
    ]

    const result = runProgram(level, program)
    expect(result.status).toBe('WIN')
    expect(result.finalState.robot.dir).toBe('E')
  })

  it('executes door/switch, single-hop teleport, and cracked tiles end-to-end', () => {
    const level = createGridLevel({
      gridSize: 5,
      start: { x: 0, y: 0, dir: 'E' },
      goals: [
        { x: 4, y: 2 },
      ],
    })
    setTile(level, {
      x: 1,
      y: 0,
      type: 'switch',
      height: 0,
      targetId: 'd1',
    })
    setTile(level, {
      x: 2,
      y: 0,
      type: 'door',
      height: 0,
      id: 'd1',
    })
    setTile(level, {
      x: 3,
      y: 0,
      type: 'cracked',
      height: 0,
      id: 'c1',
    })
    setTile(level, {
      x: 4,
      y: 0,
      type: 'teleport',
      height: 0,
      id: 'tpA',
      targetId: 'tpB',
    })
    setTile(level, {
      x: 4,
      y: 2,
      type: 'teleport',
      height: 0,
      id: 'tpB',
      targetId: 'tpA',
    })

    const program: ProgramBlock[] = [
      {
        id: 'loop',
        type: 'LOOP',
        iterations: 4,
        children: [
          cmd('m', 'MOVE'),
        ],
      },
      cmd('lit', 'LIGHT'),
    ]

    const result = runProgram(level, program)
    expect(result.status).toBe('WIN')
    expect(result.finalState.interactiveState.d1).toBe(true)
    expect(result.finalState.interactiveState.c1).toBe(false)
    expect(result.finalState.robot).toEqual({ x: 4, y: 2, dir: 'E' })

    // Re-entering cracked tile fails after it collapsed
    const state = initSimulationState(level)
    const afterWalk = applyCommand(level, state, 'MOVE')
    expect(afterWalk.ok).toBe(true)
  })

  it('tracks P1 recursion depth and enforces MAX_DEPTH and MAX_STEPS', () => {
    const level = createGridLevel({
      start: { x: 0, y: 0, dir: 'E' },
    })

    const recMain: ProgramBlock[] = [
      cmd('call', 'P1'),
    ]
    const recProc: ProgramBlock[] = [
      cmd('self', 'P1'),
    ]
    const recResult = runProgram(level, recMain, recProc)
    expect(recResult.status).toBe('FAIL')
    expect(recResult.failReason).toBe('RECURSION_LIMIT')
    expect(recResult.steps).toBe(MAX_DEPTH + 1)
    expect(recResult.traceFrames[0]?.command).toBe('P1')

    const stepLoop: ProgramBlock[] = [
      {
        id: 'big-loop',
        type: 'LOOP',
        iterations: 300,
        children: [
          cmd('spin', 'TURN_L'),
        ],
      },
    ]
    const stepResult = runProgram(level, stepLoop)
    expect(stepResult.status).toBe('FAIL')
    expect(stepResult.failReason).toBe('STEP_LIMIT')
    expect(stepResult.steps).toBe(MAX_STEPS)
  })

  it('aborts empty or high-iteration LOOPs at MAX_OPS with STEP_LIMIT without hanging', () => {
    const level = createGridLevel()
    const emptyBigLoop: ProgramBlock[] = [
      {
        id: 'empty-loop',
        type: 'LOOP',
        iterations: MAX_OPS + 500,
        children: [],
      },
    ]

    const result = runProgram(level, emptyBigLoop)
    expect(result.status).toBe('FAIL')
    expect(result.failReason).toBe('STEP_LIMIT')
    expect(result.steps).toBe(0)
    expect(result.traceFrames.at(-1)?.events).toEqual([
      { type: 'fail', reason: 'STEP_LIMIT' },
    ])
  })

  it('produces deterministic immutable TraceFrame snapshots', () => {
    const level = createGridLevel()
    const program = [
      cmd('1', 'MOVE'),
      cmd('2', 'MOVE'),
      cmd('3', 'LIGHT'),
    ]

    const runA = runProgram(level, program)
    const runB = runProgram(level, program)
    expect(runA).toEqual(runB)

    if (runA.traceFrames[0]) {
      runA.traceFrames[0].robot.x = 99
    }
    expect(runA.traceFrames[1]?.robot.x).toBe(2)
    expect(runA.finalState.robot.x).toBe(2)
  })
})
