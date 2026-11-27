import type {
  Command,
  Direction,
  Level,
  Position,
  ProgramBlock,
  Robot,
} from '../schemas/level.zod'
import { LEGACY_COLOR_TO_RUNE } from '../schemas/level.zod'
import { normalizeSensorRune } from './ast'
import {
  getTileAt,
  initInteractiveState,
  isTileWalkable,
  onEnterTile,
  onLeaveTile,
} from './tiles'

export const MAX_STEPS = 250
export const MAX_DEPTH = 64
export const MAX_OPS = 2000

export interface SimulationState {
  robot: Robot
  litGoals: Position[]
  interactiveState: Record<string, boolean>
}

export type FailReason
  = | 'INVALID_MOVE'
    | 'INVALID_JUMP'
    | 'STEP_LIMIT'
    | 'RECURSION_LIMIT'
    | 'INCOMPLETE_GOALS'
    | 'EMPTY_PROGRAM'

export type SimEvent
  = | { type: 'move', from: Position, to: Position }
    | { type: 'turn', dir: Direction }
    | { type: 'jump', from: Position, to: Position }
    | { type: 'light', pos: Position, lit: boolean }
    | { type: 'switch', targetId: string, state: boolean }
    | { type: 'teleport', from: Position, to: Position }
    | { type: 'crack', tileId: string, pos: Position }
    | { type: 'call', proc: 'P1', depth: number }
    | { type: 'fail', reason: FailReason }
    | { type: 'win' }

export interface TraceFrame {
  step: number
  blockId: string | null
  command?: Command
  robot: Robot
  litGoals: Position[]
  interactiveState: Record<string, boolean>
  events: SimEvent[]
}

export interface SimulationResult {
  status: 'WIN' | 'FAIL'
  failReason?: FailReason
  steps: number
  finalState: SimulationState
  traceFrames: TraceFrame[]
}

export type ApplyCommandResult
  = | { ok: true, state: SimulationState, events: SimEvent[] }
    | { ok: false, reason: 'INVALID_MOVE' | 'INVALID_JUMP', state: SimulationState, events: SimEvent[] }

const DIRECTIONS: readonly Direction[] = ['N', 'E', 'S', 'W']

/**
 * Returns a deep copy of the simulation state so frames and steps remain immutable.
 */
export function cloneSimulationState(state: SimulationState): SimulationState {
  return {
    robot: { ...state.robot },
    litGoals: state.litGoals.map(pos => ({ ...pos })),
    interactiveState: { ...state.interactiveState },
  }
}

/**
 * Creates the initial simulation state for a level.
 */
export function initSimulationState(level: Level): SimulationState {
  return {
    robot: { ...level.start },
    litGoals: [],
    interactiveState: initInteractiveState(level),
  }
}

/**
 * Maps a cardinal direction to grid coordinate deltas.
 */
export function getDirectionDelta(dir: Direction): { dx: number, dy: number } {
  switch (dir) {
    case 'N':
      return { dx: 0, dy: -1 }
    case 'E':
      return { dx: 1, dy: 0 }
    case 'S':
      return { dx: 0, dy: 1 }
    case 'W':
      return { dx: -1, dy: 0 }
  }
}

/**
 * Returns the direction 90 degrees counter-clockwise from `dir`.
 */
export function getTurnLeftDirection(dir: Direction): Direction {
  const index = DIRECTIONS.indexOf(dir)
  if (index === -1) {
    return 'N'
  }
  return DIRECTIONS[(index + 3) % 4] ?? 'N'
}

/**
 * Returns the direction 90 degrees clockwise from `dir`.
 */
export function getTurnRightDirection(dir: Direction): Direction {
  const index = DIRECTIONS.indexOf(dir)
  if (index === -1) {
    return 'N'
  }
  return DIRECTIONS[(index + 1) % 4] ?? 'N'
}

/**
 * Checks whether every goal cell in the level has been lit.
 */
export function areAllGoalsLit(level: Level, litGoals: readonly Position[]): boolean {
  return level.goals.every(goal =>
    litGoals.some(lit => lit.x === goal.x && lit.y === goal.y),
  )
}

function executeMovement(
  level: Level,
  state: SimulationState,
  mode: 'MOVE' | 'JUMP',
): ApplyCommandResult {
  const nextState = cloneSimulationState(state)
  const { dx, dy } = getDirectionDelta(nextState.robot.dir)
  const oldX = nextState.robot.x
  const oldY = nextState.robot.y
  const newX = oldX + dx
  const newY = oldY + dy

  const currentTile = getTileAt(level, oldX, oldY)
  const targetTile = getTileAt(level, newX, newY)
  const failReason = mode === 'MOVE'
    ? 'INVALID_MOVE'
    : 'INVALID_JUMP'

  if (!currentTile || !targetTile || !isTileWalkable(targetTile, nextState.interactiveState)) {
    return {
      ok: false,
      reason: failReason,
      state: nextState,
      events: [
        { type: 'fail', reason: failReason },
      ],
    }
  }

  const heightDiff = targetTile.height - currentTile.height
  const canStep = mode === 'MOVE'
    ? heightDiff === 0
    : Math.abs(heightDiff) <= 1
  if (!canStep) {
    return {
      ok: false,
      reason: failReason,
      state: nextState,
      events: [
        { type: 'fail', reason: failReason },
      ],
    }
  }

  nextState.robot.x = newX
  nextState.robot.y = newY

  const events: SimEvent[] = [
    mode === 'MOVE'
      ? {
          type: 'move',
          from: { x: oldX, y: oldY },
          to: { x: newX, y: newY },
        }
      : {
          type: 'jump',
          from: { x: oldX, y: oldY },
          to: { x: newX, y: newY },
        },
  ]

  const enterOutcome = onEnterTile(level, targetTile, nextState.interactiveState)
  nextState.interactiveState = enterOutcome.interactiveState
  if (enterOutcome.toggledTarget) {
    events.push({
      type: 'switch',
      targetId: enterOutcome.toggledTarget.id,
      state: enterOutcome.toggledTarget.state,
    })
  }
  if (enterOutcome.teleportedTo) {
    nextState.robot.x = enterOutcome.teleportedTo.x
    nextState.robot.y = enterOutcome.teleportedTo.y
    events.push({
      type: 'teleport',
      from: { x: newX, y: newY },
      to: { ...enterOutcome.teleportedTo },
    })
  }

  const leaveOutcome = onLeaveTile(currentTile, nextState.interactiveState)
  nextState.interactiveState = leaveOutcome.interactiveState
  if (leaveOutcome.crackedTileId) {
    events.push({
      type: 'crack',
      tileId: leaveOutcome.crackedTileId,
      pos: { x: oldX, y: oldY },
    })
  }

  return {
    ok: true,
    state: nextState,
    events,
  }
}

/**
 * Purely applies a single primitive command to a simulation state, returning the next state and events.
 */
export function applyCommand(
  level: Level,
  state: SimulationState,
  command: Command,
): ApplyCommandResult {
  switch (command) {
    case 'MOVE':
      return executeMovement(level, state, 'MOVE')

    case 'JUMP':
      return executeMovement(level, state, 'JUMP')

    case 'TURN_L': {
      const nextState = cloneSimulationState(state)
      const dir = getTurnLeftDirection(nextState.robot.dir)
      nextState.robot.dir = dir
      return {
        ok: true,
        state: nextState,
        events: [
          { type: 'turn', dir },
        ],
      }
    }

    case 'TURN_R': {
      const nextState = cloneSimulationState(state)
      const dir = getTurnRightDirection(nextState.robot.dir)
      nextState.robot.dir = dir
      return {
        ok: true,
        state: nextState,
        events: [
          { type: 'turn', dir },
        ],
      }
    }

    case 'LIGHT': {
      const nextState = cloneSimulationState(state)
      const { x, y } = nextState.robot
      const isGoal = level.goals.some(goal => goal.x === x && goal.y === y)
      const alreadyLit = nextState.litGoals.some(lit => lit.x === x && lit.y === y)
      let lit = false

      if (isGoal && !alreadyLit) {
        nextState.litGoals.push({ x, y })
        lit = true
      }

      return {
        ok: true,
        state: nextState,
        events: [
          {
            type: 'light',
            pos: { x, y },
            lit,
          },
        ],
      }
    }

    case 'P1':
      return {
        ok: true,
        state: cloneSimulationState(state),
        events: [],
      }
  }
}

/**
 * Deterministically simulates a program (`main` and optional `proc1`) on a level,
 * returning the final outcome and an immutable frame-by-frame execution trace.
 */
export function runProgram(
  level: Level,
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
): SimulationResult {
  let state = initSimulationState(level)
  const traceFrames: TraceFrame[] = []
  let steps = 0
  let ops = 0

  if (main.length === 0) {
    return {
      status: 'FAIL',
      failReason: 'EMPTY_PROGRAM',
      steps: 0,
      finalState: state,
      traceFrames,
    }
  }

  const pushFrame = (
    blockId: string | null,
    command: Command | undefined,
    events: SimEvent[],
  ): void => {
    const snapshot = cloneSimulationState(state)
    traceFrames.push({
      step: steps,
      blockId,
      command,
      robot: snapshot.robot,
      litGoals: snapshot.litGoals,
      interactiveState: snapshot.interactiveState,
      events,
    })
  }

  const execBlocks = (
    blocks: readonly ProgramBlock[],
    depth: number,
  ): { ok: true } | { ok: false, reason: FailReason } => {
    for (const block of blocks) {
      if (block.type === 'LOOP') {
        const iterations = Math.max(0, Math.floor(block.iterations ?? 0))
        for (let i = 0; i < iterations; i++) {
          ops += 1
          if (ops > MAX_OPS) {
            pushFrame(block.id, block.command, [
              { type: 'fail', reason: 'STEP_LIMIT' },
            ])
            return { ok: false, reason: 'STEP_LIMIT' }
          }
          const loopRes = execBlocks(block.children ?? [], depth)
          if (!loopRes.ok) {
            return loopRes
          }
        }
        continue
      }

      if (block.type === 'IF_RUNE') {
        ops += 1
        if (ops > MAX_OPS) {
          pushFrame(block.id, block.command, [
            { type: 'fail', reason: 'STEP_LIMIT' },
          ])
          return { ok: false, reason: 'STEP_LIMIT' }
        }
        const currentTile = getTileAt(level, state.robot.x, state.robot.y)
        const tileRune = normalizeSensorRune(currentTile)
        const expectedRune = block.conditionRune
          ?? (block.conditionColor ? LEGACY_COLOR_TO_RUNE[block.conditionColor] : undefined)

        if (tileRune !== undefined && expectedRune !== undefined && tileRune === expectedRune) {
          const condRes = execBlocks(block.children ?? [], depth)
          if (!condRes.ok) {
            return condRes
          }
        }
        continue
      }

      if (block.type === 'COMMAND' && block.command) {
        ops += 1
        if (ops > MAX_OPS || steps >= MAX_STEPS) {
          pushFrame(block.id, block.command, [
            { type: 'fail', reason: 'STEP_LIMIT' },
          ])
          return { ok: false, reason: 'STEP_LIMIT' }
        }

        if (block.command === 'P1') {
          steps += 1
          if (depth >= MAX_DEPTH) {
            pushFrame(block.id, 'P1', [
              { type: 'fail', reason: 'RECURSION_LIMIT' },
            ])
            return { ok: false, reason: 'RECURSION_LIMIT' }
          }
          pushFrame(block.id, 'P1', [
            { type: 'call', proc: 'P1', depth: depth + 1 },
          ])
          const procRes = execBlocks(proc1, depth + 1)
          if (!procRes.ok) {
            return procRes
          }
          continue
        }

        steps += 1
        const cmdRes = applyCommand(level, state, block.command)
        state = cmdRes.state
        pushFrame(block.id, block.command, cmdRes.events)

        if (!cmdRes.ok) {
          return { ok: false, reason: cmdRes.reason }
        }
      }
    }

    return { ok: true }
  }

  const execResult = execBlocks(main, 0)
  if (!execResult.ok) {
    return {
      status: 'FAIL',
      failReason: execResult.reason,
      steps,
      finalState: cloneSimulationState(state),
      traceFrames,
    }
  }

  if (areAllGoalsLit(level, state.litGoals)) {
    return {
      status: 'WIN',
      steps,
      finalState: cloneSimulationState(state),
      traceFrames,
    }
  }

  return {
    status: 'FAIL',
    failReason: 'INCOMPLETE_GOALS',
    steps,
    finalState: cloneSimulationState(state),
    traceFrames,
  }
}
