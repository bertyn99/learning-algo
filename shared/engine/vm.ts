import type {
  BigOSeal,
  Command,
  ConditionExpr,
  CrystalSlot,
  Direction,
  Floor,
  GoalLamp,
  InputSpec,
  Level,
  LocalizedText,
  NumberExpr,
  OracleCase,
  Position,
  ProgramBlock,
  Robot,
  SayExpr,
  Tile,
  WhisperTarget,
  WordExpr,
} from "../schemas/level.zod";
import type { MemoryState } from "../schemas/program.zod";
import type { TileWalkContext } from "./tiles";
import { normalizeInputForSpec, normalizeSpokenWord } from "./phonetic";
import {
  getTileAt,
  getTileStateKey,
  initInteractiveState,
  isTileWalkable,
  onEnterTile,
  onLeaveTile,
} from "./tiles";

export type { MemoryState };

export const MAX_STEPS = 250;
export const MAX_DEPTH = 64;
export const MAX_OPS = 2000;
export const MAX_WHILE_ITERATIONS = 100;
export const MAX_INPUTS = 30;

export type InputValue = number | string;

export interface SpokenRecord {
  step: number;
  value: string;
  normalized: string;
  atPos: Position;
  facingPos: Position;
  /** Gate/probe tile ID spoken at, regardless of whether the speech matched. */
  gateId?: string;
  /** Set only when the speech matched the gate's target. */
  matchedGateId?: string;
}

export interface SimulationState {
  robot: Robot;
  litLampIds: string[];
  interactiveState: Record<string, boolean>;
  dynamicSensorWords: Record<string, string>;
  vars: MemoryState;
  shardsCollected: number;
  spokenLog: SpokenRecord[];
  inputCursor: number;
}

export type FailReason =
  | "EMPTY_PROGRAM"
  | "INVALID_MOVE"
  | "INVALID_JUMP"
  | "STEP_LIMIT"
  | "RECURSION_LIMIT"
  | "INFINITE_LOOP"
  | "INPUT_LIMIT"
  | "ORACLE_INPUT_EXHAUSTED"
  | "INCOMPLETE_GOALS"
  | "WRONG_LAMP_STATE"
  | "WRONG_SPEECH"
  | "EXIT_NOT_REACHED";

export type SimEvent =
  | { type: "move"; from: Position; to: Position }
  | { type: "turn"; dir: Direction }
  | { type: "jump"; from: Position; to: Position }
  | { type: "light"; pos: Position; lampId?: string; lit: boolean }
  | { type: "switch"; targetId: string; state: boolean }
  | { type: "teleport"; from: Position; to: Position }
  | { type: "crack"; tileId: string; pos: Position }
  | { type: "shard"; tileId: string; total: number }
  | { type: "var_update"; slot: CrystalSlot; value: number | string }
  | { type: "input_wait"; tapeIndex: number; target: CrystalSlot }
  | { type: "input"; tapeIndex: number; target: CrystalSlot; value: InputValue }
  | { type: "say"; value: string; matchedGateId?: string }
  | { type: "whisper_unlock"; gateId: string }
  | { type: "if_branch"; matched: boolean }
  | { type: "call"; proc: "P1"; arg?: number; depth: number }
  | { type: "fail"; reason: FailReason }
  | { type: "win" };

export interface PendingInputPrompt {
  tapeIndex: number;
  blockId: string;
  mode: "ask" | "listen";
  target: CrystalSlot;
  spec: InputSpec;
}

export interface WinMetrics {
  optionalLampsLit: number;
  optionalLampsTotal: number;
}

export interface TraceFrame {
  step: number;
  blockId: string | null;
  command?: Command;
  robot: Robot;
  litLampIds: string[];
  interactiveState: Record<string, boolean>;
  dynamicSensorWords: Record<string, string>;
  vars: MemoryState;
  shardsCollected: number;
  spokenText?: string;
  events: SimEvent[];
}

export type SimulationResult =
  | {
      status: "WAITING_FOR_INPUT";
      prompt: PendingInputPrompt;
      promptFrameIndex: number;
      steps: number;
      finalState: SimulationState;
      traceFrames: TraceFrame[];
    }
  | {
      status: "WIN";
      steps: number;
      finalState: SimulationState;
      traceFrames: TraceFrame[];
      winMetrics: WinMetrics;
    }
  | {
      status: "FAIL";
      failReason: FailReason;
      steps: number;
      finalState: SimulationState;
      traceFrames: TraceFrame[];
    };

export interface RunProgramOptions {
  isOracleMode?: boolean;
  oracleCase?: OracleCase;
}

export interface OracleCaseResult {
  caseId: string;
  label: LocalizedText;
  n?: number;
  result: SimulationResult;
}

export interface OracleSuiteResult {
  passed: boolean;
  failedCase?: OracleCaseResult;
  cases: OracleCaseResult[];
  earnedBigO?: BigOSeal;
}

export type ApplyCommandResult =
  | { ok: true; state: SimulationState; events: SimEvent[] }
  | {
      ok: false;
      reason: "INVALID_MOVE" | "INVALID_JUMP";
      state: SimulationState;
      events: SimEvent[];
    };

const DIRECTIONS: readonly Direction[] = ["N", "E", "S", "W"];

function clampInt(n: number): number {
  return Math.max(-999, Math.min(999, Math.trunc(n)));
}

function toWalkContext(state: SimulationState): TileWalkContext {
  return {
    interactiveState: state.interactiveState,
    vars: state.vars,
    shardsCollected: state.shardsCollected,
  };
}

/**
 * Returns a deep copy of the simulation state so frames and steps remain immutable.
 */
export function cloneSimulationState(state: SimulationState): SimulationState {
  return {
    robot: { ...state.robot },
    litLampIds: [...state.litLampIds],
    interactiveState: { ...state.interactiveState },
    dynamicSensorWords: { ...state.dynamicSensorWords },
    vars: { ...state.vars },
    shardsCollected: state.shardsCollected,
    spokenLog: state.spokenLog.map((rec) => ({
      ...rec,
      atPos: { ...rec.atPos },
      facingPos: { ...rec.facingPos },
    })),
    inputCursor: state.inputCursor,
  };
}

/**
 * Applies an OracleCase's tileOverrides and goalOverrides immutably to a level.
 */
export function applyOracleCaseToLevel(level: Level, oracleCase?: OracleCase): Level {
  if (!oracleCase) {
    return level;
  }

  let layout = level.layout.map((t) => ({ ...t }));
  if (oracleCase.tileOverrides && oracleCase.tileOverrides.length > 0) {
    for (const ov of oracleCase.tileOverrides) {
      const idx = layout.findIndex((t) => t.x === ov.x && t.y === ov.y && t.floor === ov.floor);
      if (idx >= 0) {
        const existing = layout[idx];
        if (!existing) {
          continue;
        }
        const updated: Tile = {
          ...existing,
          ...(ov.type !== undefined ? { type: ov.type } : {}),
          ...(ov.height !== undefined ? { height: ov.height } : {}),
          ...(ov.state !== undefined ? { state: ov.state } : {}),
        };
        if (ov.sensorRune === null) {
          delete updated.sensorRune;
        } else if (ov.sensorRune !== undefined) {
          updated.sensorRune = ov.sensorRune;
        }
        if (ov.tileValue === null) {
          delete updated.tileValue;
        } else if (ov.tileValue !== undefined) {
          updated.tileValue = ov.tileValue;
        }
        if (ov.sensorWord === null) {
          delete updated.sensorWord;
        } else if (ov.sensorWord !== undefined) {
          updated.sensorWord = ov.sensorWord;
        }
        if (ov.threshold === null) {
          delete updated.threshold;
        } else if (ov.threshold !== undefined) {
          updated.threshold = { ...ov.threshold };
        }
        if (ov.whisperTarget === null) {
          delete updated.whisperTarget;
        } else if (ov.whisperTarget !== undefined) {
          updated.whisperTarget = ov.whisperTarget;
        }
        layout[idx] = updated;
      } else {
        const inserted: Tile = {
          x: ov.x,
          y: ov.y,
          floor: ov.floor,
          type: ov.type ?? "ground",
          height: ov.height ?? ov.floor * 2,
          strictGate: true,
          probeMode: false,
          ...(ov.sensorRune ? { sensorRune: ov.sensorRune } : {}),
          ...(ov.tileValue !== undefined && ov.tileValue !== null
            ? { tileValue: ov.tileValue }
            : {}),
          ...(ov.sensorWord !== undefined && ov.sensorWord !== null
            ? { sensorWord: ov.sensorWord }
            : {}),
          ...(ov.threshold !== undefined && ov.threshold !== null
            ? { threshold: { ...ov.threshold } }
            : {}),
          ...(ov.whisperTarget !== undefined && ov.whisperTarget !== null
            ? { whisperTarget: ov.whisperTarget }
            : {}),
          ...(ov.state !== undefined ? { state: ov.state } : {}),
        };
        layout.push(inserted);
      }
    }
  }

  const goals: GoalLamp[] = oracleCase.goalOverrides
    ? oracleCase.goalOverrides.map((g) => ({ ...g }))
    : level.goals;

  return {
    ...level,
    layout,
    goals,
  };
}

/**
 * Creates the initial simulation state for a level (including initially-lit Eclipse lamps).
 */
export function initSimulationState(level: Level): SimulationState {
  return {
    robot: { ...level.start },
    litLampIds: level.goals.filter((g) => g.initialLit).map((g) => g.id),
    interactiveState: initInteractiveState(level),
    dynamicSensorWords: {},
    vars: { A: 0, B: 0, E: "" },
    shardsCollected: 0,
    spokenLog: [],
    inputCursor: 0,
  };
}

/**
 * Maps a cardinal direction to grid coordinate deltas.
 */
export function getDirectionDelta(dir: Direction): { dx: number; dy: number } {
  switch (dir) {
    case "N":
      return { dx: 0, dy: -1 };
    case "E":
      return { dx: 1, dy: 0 };
    case "S":
      return { dx: 0, dy: 1 };
    case "W":
      return { dx: -1, dy: 0 };
  }
}

export function getTurnLeftDirection(dir: Direction): Direction {
  const index = DIRECTIONS.indexOf(dir);
  if (index === -1) {
    return "N";
  }
  return DIRECTIONS[(index + 3) % 4] ?? "N";
}

export function getTurnRightDirection(dir: Direction): Direction {
  const index = DIRECTIONS.indexOf(dir);
  if (index === -1) {
    return "N";
  }
  return DIRECTIONS[(index + 1) % 4] ?? "N";
}

/**
 * Resolves a JUMP target across same floor or adjacent floor (ignoring void tiles).
 */
function resolveJumpTarget(
  level: Level,
  currentTile: Tile,
  newX: number,
  newY: number,
  ctx: TileWalkContext,
): Tile | undefined {
  const sameFloor = getTileAt(level, newX, newY, currentTile.floor);
  const otherFloorNum: Floor = currentTile.floor === 0 ? 1 : 0;
  const otherFloor = getTileAt(level, newX, newY, otherFloorNum);

  const sameValid =
    sameFloor &&
    sameFloor.type !== "void" &&
    isTileWalkable(sameFloor, ctx) &&
    Math.abs(sameFloor.height - currentTile.height) <= 1;

  const otherValid =
    otherFloor &&
    otherFloor.type !== "void" &&
    isTileWalkable(otherFloor, ctx) &&
    Math.abs(otherFloor.height - currentTile.height) === 1;

  if (sameValid && otherValid) {
    // Prefer ascending from F0 H1 stair to F1 H2 bridge
    if (currentTile.floor === 0 && currentTile.height === 1 && otherFloor.height === 2) {
      return otherFloor;
    }
    return sameFloor;
  }

  if (sameValid) {
    return sameFloor;
  }
  if (otherValid) {
    return otherFloor;
  }
  return undefined;
}

function executeMovement(
  level: Level,
  state: SimulationState,
  mode: "MOVE" | "JUMP",
): ApplyCommandResult {
  const nextState = cloneSimulationState(state);
  const { dx, dy } = getDirectionDelta(nextState.robot.dir);
  const oldX = nextState.robot.x;
  const oldY = nextState.robot.y;
  const oldFloor = nextState.robot.floor;
  const newX = oldX + dx;
  const newY = oldY + dy;

  const currentTile = getTileAt(level, oldX, oldY, oldFloor);
  const failReason = mode === "MOVE" ? "INVALID_MOVE" : "INVALID_JUMP";
  const walkCtx = toWalkContext(nextState);

  if (!currentTile) {
    return {
      ok: false,
      reason: failReason,
      state: nextState,
      events: [{ type: "fail", reason: failReason }],
    };
  }

  let targetTile: Tile | undefined;
  if (mode === "MOVE") {
    const candidate = getTileAt(level, newX, newY, oldFloor);
    if (
      candidate &&
      candidate.type !== "void" &&
      isTileWalkable(candidate, walkCtx) &&
      candidate.height === currentTile.height
    ) {
      targetTile = candidate;
    }
  } else {
    targetTile = resolveJumpTarget(level, currentTile, newX, newY, walkCtx);
  }

  if (!targetTile) {
    return {
      ok: false,
      reason: failReason,
      state: nextState,
      events: [{ type: "fail", reason: failReason }],
    };
  }

  nextState.robot.x = targetTile.x;
  nextState.robot.y = targetTile.y;
  nextState.robot.floor = targetTile.floor;

  const fromPos: Position = { x: oldX, y: oldY, floor: oldFloor };
  const toPos: Position = { x: targetTile.x, y: targetTile.y, floor: targetTile.floor };

  const events: SimEvent[] = [
    mode === "MOVE"
      ? { type: "move", from: fromPos, to: toPos }
      : { type: "jump", from: fromPos, to: toPos },
  ];

  const leaveOutcome = onLeaveTile(currentTile, nextState.interactiveState);
  nextState.interactiveState = leaveOutcome.interactiveState;
  if (leaveOutcome.crackedTileId) {
    events.push({
      type: "crack",
      tileId: leaveOutcome.crackedTileId,
      pos: fromPos,
    });
  }

  const enterOutcome = onEnterTile(level, targetTile, toWalkContext(nextState));
  nextState.interactiveState = enterOutcome.interactiveState;
  if (enterOutcome.toggledTarget) {
    events.push({
      type: "switch",
      targetId: enterOutcome.toggledTarget.id,
      state: enterOutcome.toggledTarget.state,
    });
  }
  if (enterOutcome.shardCollected) {
    nextState.shardsCollected = enterOutcome.shardCollected.total;
    events.push({
      type: "shard",
      tileId: enterOutcome.shardCollected.tileId,
      total: enterOutcome.shardCollected.total,
    });
  }
  if (enterOutcome.teleportedTo) {
    nextState.robot.x = enterOutcome.teleportedTo.x;
    nextState.robot.y = enterOutcome.teleportedTo.y;
    nextState.robot.floor = enterOutcome.teleportedTo.floor;
    events.push({
      type: "teleport",
      from: toPos,
      to: { ...enterOutcome.teleportedTo },
    });
  }

  return {
    ok: true,
    state: nextState,
    events,
  };
}

/**
 * Purely applies a single primitive command (or P1 no-op) to a simulation state.
 */
export function applyCommand(
  level: Level,
  state: SimulationState,
  command: Command,
): ApplyCommandResult {
  switch (command) {
    case "MOVE":
      return executeMovement(level, state, "MOVE");

    case "JUMP":
      return executeMovement(level, state, "JUMP");

    case "TURN_L": {
      const nextState = cloneSimulationState(state);
      const dir = getTurnLeftDirection(nextState.robot.dir);
      nextState.robot.dir = dir;
      return {
        ok: true,
        state: nextState,
        events: [{ type: "turn", dir }],
      };
    }

    case "TURN_R": {
      const nextState = cloneSimulationState(state);
      const dir = getTurnRightDirection(nextState.robot.dir);
      nextState.robot.dir = dir;
      return {
        ok: true,
        state: nextState,
        events: [{ type: "turn", dir }],
      };
    }

    case "LIGHT": {
      const nextState = cloneSimulationState(state);
      const { x, y, floor } = nextState.robot;
      const lamp = level.goals.find((g) => g.x === x && g.y === y && g.floor === floor);
      let lit = false;

      if (lamp) {
        const idx = nextState.litLampIds.indexOf(lamp.id);
        const currentlyLit = idx >= 0;
        if (level.lightMode === "toggle") {
          if (currentlyLit) {
            nextState.litLampIds.splice(idx, 1);
            lit = false;
          } else {
            nextState.litLampIds.push(lamp.id);
            lit = true;
          }
        } else {
          // ignite_only
          if (!currentlyLit) {
            nextState.litLampIds.push(lamp.id);
          }
          lit = true;
        }
      }

      return {
        ok: true,
        state: nextState,
        events: [
          {
            type: "light",
            pos: { x, y, floor },
            ...(lamp ? { lampId: lamp.id } : {}),
            lit,
          },
        ],
      };
    }

    case "P1":
      return {
        ok: true,
        state: cloneSimulationState(state),
        events: [],
      };
  }
}

function evalNumberExpr(expr: NumberExpr, state: SimulationState, paramValue: number): number {
  switch (expr.kind) {
    case "literal":
      return clampInt(expr.value);
    case "var":
      return state.vars[expr.slot];
    case "param":
      return clampInt(paramValue);
  }
}

function evalWordExpr(expr: WordExpr, state: SimulationState): string {
  switch (expr.kind) {
    case "literal":
      return normalizeSpokenWord(expr.value);
    case "var":
      return normalizeSpokenWord(state.vars[expr.slot]);
  }
}

function evalSayExpr(expr: SayExpr, state: SimulationState, paramValue: number): string {
  switch (expr.kind) {
    case "literal_num":
      return String(clampInt(expr.value));
    case "literal_word":
      return expr.value.trim().slice(0, 32);
    case "var":
      return String(state.vars[expr.slot]).trim().slice(0, 32);
    case "param":
      return String(clampInt(paramValue));
  }
}

const MAX_CONDITION_DEPTH = 8;

function evalCondition(
  level: Level,
  state: SimulationState,
  cond: ConditionExpr,
  paramValue: number,
  depth = 0,
): boolean {
  if (depth > MAX_CONDITION_DEPTH) {
    return false;
  }
  switch (cond.kind) {
    case "on_rune": {
      const tile = getTileAt(level, state.robot.x, state.robot.y, state.robot.floor);
      return tile?.sensorRune === cond.rune;
    }
    case "on_exit": {
      const tile = getTileAt(level, state.robot.x, state.robot.y, state.robot.floor);
      return tile?.type === "exit";
    }
    case "on_lamp": {
      const lamp = level.goals.find(
        (g) => g.x === state.robot.x && g.y === state.robot.y && g.floor === state.robot.floor,
      );
      if (!lamp) {
        return false;
      }
      const isLit = state.litLampIds.includes(lamp.id);
      if (cond.state === "lit") {
        return isLit;
      }
      if (cond.state === "unlit") {
        return !isLit;
      }
      return true;
    }
    case "front_clear": {
      const currentTile = getTileAt(level, state.robot.x, state.robot.y, state.robot.floor);
      if (!currentTile) {
        return false;
      }
      const { dx, dy } = getDirectionDelta(state.robot.dir);
      const target = getTileAt(level, state.robot.x + dx, state.robot.y + dy, state.robot.floor);
      return Boolean(
        target &&
        target.type !== "void" &&
        isTileWalkable(target, toWalkContext(state)) &&
        target.height === currentTile.height,
      );
    }
    case "compare_num": {
      const left = evalNumberExpr(cond.left, state, paramValue);
      const right = evalNumberExpr(cond.right, state, paramValue);
      switch (cond.op) {
        case "=":
          return left === right;
        case "!=":
          return left !== right;
        case ">":
          return left > right;
        case "<":
          return left < right;
        case ">=":
          return left >= right;
        case "<=":
          return left <= right;
      }
    }
    case "compare_word": {
      const left = evalWordExpr(cond.left, state);
      const right = evalWordExpr(cond.right, state);
      return cond.op === "=" ? left === right : left !== right;
    }
    case "not":
      return !evalCondition(level, state, cond.expr, paramValue, depth + 1);
    case "and":
      return (
        evalCondition(level, state, cond.left, paramValue, depth + 1) &&
        evalCondition(level, state, cond.right, paramValue, depth + 1)
      );
    case "or":
      return (
        evalCondition(level, state, cond.left, paramValue, depth + 1) ||
        evalCondition(level, state, cond.right, paramValue, depth + 1)
      );
  }
}

function resolveWhisperTargetValue(
  level: Level,
  target: WhisperTarget,
  inputTape: readonly InputValue[],
  oracleCase?: OracleCase,
): string | undefined {
  switch (target.kind) {
    case "literal":
      return normalizeSpokenWord(target.value);
    case "input": {
      const val = inputTape[target.index];
      return val !== undefined ? normalizeSpokenWord(val) : undefined;
    }
    case "shards_total":
      return String(level.layout.filter((t) => t.type === "shard").length);
    case "oracle_expected": {
      const val = oracleCase?.expectedSpeech ?? level.oracleCases?.[0]?.expectedSpeech;
      return val !== undefined ? normalizeSpokenWord(val) : undefined;
    }
  }
}

function computeWinMetrics(level: Level, state: SimulationState): WinMetrics {
  const optionalLamps = level.goals.filter((g) => g.optional);
  const optionalLampsLit = optionalLamps.filter((g) => state.litLampIds.includes(g.id)).length;
  return {
    optionalLampsLit,
    optionalLampsTotal: optionalLamps.length,
  };
}

function evaluatePrimaryWin(
  level: Level,
  state: SimulationState,
  primary: Exclude<Level["winCondition"], { mode: "hybrid" }>,
  inputTape: readonly InputValue[],
  oracleCase?: OracleCase,
): { ok: true } | { ok: false; reason: FailReason } {
  const requiredLamps = level.goals.filter((g) => !g.optional);

  switch (primary.mode) {
    case "all_lit": {
      const allLit = requiredLamps.every((g) => state.litLampIds.includes(g.id));
      return allLit ? { ok: true } : { ok: false, reason: "INCOMPLETE_GOALS" };
    }

    case "at_least": {
      const litCount = requiredLamps.filter((g) => state.litLampIds.includes(g.id)).length;
      return litCount >= primary.minLit ? { ok: true } : { ok: false, reason: "INCOMPLETE_GOALS" };
    }

    case "exact_state": {
      const valid = requiredLamps.every((g) => state.litLampIds.includes(g.id) === g.targetLit);
      return valid ? { ok: true } : { ok: false, reason: "WRONG_LAMP_STATE" };
    }

    case "dynamic_count": {
      let expected: number;
      if (primary.truth.kind === "input") {
        const raw = inputTape[primary.truth.index];
        if (
          raw === undefined ||
          (typeof raw === "string" && raw.trim() === "") ||
          Number.isNaN(Number(raw))
        ) {
          return { ok: false, reason: "INCOMPLETE_GOALS" };
        }
        expected = Number(raw);
      } else if (primary.truth.kind === "shards_total") {
        expected = level.layout.filter((t) => t.type === "shard").length;
      } else {
        expected =
          oracleCase?.expectedLitCount ??
          level.oracleCases?.[0]?.expectedLitCount ??
          requiredLamps.length;
      }

      const litCount = requiredLamps.filter((g) => state.litLampIds.includes(g.id)).length;
      if (litCount !== expected) {
        return { ok: false, reason: "INCOMPLETE_GOALS" };
      }
      if (primary.alsoReachExit) {
        const tile = getTileAt(level, state.robot.x, state.robot.y, state.robot.floor);
        if (tile?.type !== "exit") {
          return { ok: false, reason: "EXIT_NOT_REACHED" };
        }
      }
      return { ok: true };
    }

    case "reach_exit": {
      const tile = getTileAt(level, state.robot.x, state.robot.y, state.robot.floor);
      return tile?.type === "exit" ? { ok: true } : { ok: false, reason: "EXIT_NOT_REACHED" };
    }

    case "whisper_speech": {
      const expected = resolveWhisperTargetValue(level, primary.target, inputTape, oracleCase);
      if (expected === undefined) {
        return { ok: false, reason: "WRONG_SPEECH" };
      }
      const gateRecords = state.spokenLog.filter((rec) =>
        primary.gateId ? rec.gateId === primary.gateId : Boolean(rec.gateId),
      );
      const lastRecord = gateRecords[gateRecords.length - 1];
      if (!lastRecord || lastRecord.normalized !== expected) {
        return { ok: false, reason: "WRONG_SPEECH" };
      }
      if (primary.alsoExactState) {
        const valid = requiredLamps.every((g) => state.litLampIds.includes(g.id) === g.targetLit);
        if (!valid) {
          return { ok: false, reason: "WRONG_LAMP_STATE" };
        }
      }
      return { ok: true };
    }
  }
}

/**
 * Evaluates a level's win condition against the final simulation state.
 */
export function evaluateWinCondition(
  level: Level,
  state: SimulationState,
  inputTape: readonly InputValue[],
  oracleCase?: OracleCase,
): { ok: true; winMetrics: WinMetrics } | { ok: false; reason: FailReason } {
  const primary =
    level.winCondition.mode === "hybrid" ? level.winCondition.primary : level.winCondition;

  const res = evaluatePrimaryWin(level, state, primary, inputTape, oracleCase);
  if (!res.ok) {
    return res;
  }
  return {
    ok: true,
    winMetrics: computeWinMetrics(level, state),
  };
}

/**
 * Deterministically simulates a program (`main` and optional `proc1`) on a level
 * using Pure Input-Tape Replay.
 */
export function runProgram(
  baseLevel: Level,
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
  inputTape: readonly InputValue[] = [],
  options: RunProgramOptions = {},
): SimulationResult {
  const level = applyOracleCaseToLevel(baseLevel, options.oracleCase);
  let state = initSimulationState(level);
  const traceFrames: TraceFrame[] = [];
  let steps = 0;
  let ops = 0;
  let inputCount = 0;

  if (main.length === 0) {
    return {
      status: "FAIL",
      failReason: "EMPTY_PROGRAM",
      steps: 0,
      finalState: state,
      traceFrames,
    };
  }

  const pushFrame = (
    blockId: string | null,
    command: Command | undefined,
    events: SimEvent[],
    spokenText?: string,
  ): void => {
    const snapshot = cloneSimulationState(state);
    traceFrames.push({
      step: steps,
      blockId,
      command,
      robot: snapshot.robot,
      litLampIds: snapshot.litLampIds,
      interactiveState: snapshot.interactiveState,
      dynamicSensorWords: snapshot.dynamicSensorWords,
      vars: snapshot.vars,
      shardsCollected: snapshot.shardsCollected,
      ...(spokenText !== undefined ? { spokenText } : {}),
      events,
    });
  };

  const consumeOp = (blockId: string, command?: Command): boolean => {
    ops += 1;
    if (ops > MAX_OPS) {
      pushFrame(blockId, command, [{ type: "fail", reason: "STEP_LIMIT" }]);
      return false;
    }
    return true;
  };

  type ExecOutcome =
    | { ok: true }
    | { ok: false; reason: FailReason }
    | { ok: "WAIT"; prompt: PendingInputPrompt; promptFrameIndex: number };

  const execBlocks = (
    blocks: readonly ProgramBlock[],
    depth: number,
    paramValue: number,
  ): ExecOutcome => {
    for (const block of blocks) {
      switch (block.type) {
        case "LOOP": {
          const rawIterations = evalNumberExpr(block.count, state, paramValue);
          if (rawIterations > MAX_STEPS) {
            pushFrame(block.id, undefined, [{ type: "fail", reason: "STEP_LIMIT" }]);
            return { ok: false, reason: "STEP_LIMIT" };
          }
          const iterations = Math.max(0, rawIterations);
          for (let i = 0; i < iterations; i++) {
            if (!consumeOp(block.id)) {
              return { ok: false, reason: "STEP_LIMIT" };
            }
            const loopRes = execBlocks(block.children, depth, paramValue);
            if (loopRes.ok !== true) {
              return loopRes;
            }
          }
          break;
        }

        case "WHILE": {
          let guard = 0;
          while (evalCondition(level, state, block.condition, paramValue)) {
            guard += 1;
            if (guard > MAX_WHILE_ITERATIONS) {
              pushFrame(block.id, undefined, [{ type: "fail", reason: "INFINITE_LOOP" }]);
              return { ok: false, reason: "INFINITE_LOOP" };
            }
            if (!consumeOp(block.id)) {
              return { ok: false, reason: "STEP_LIMIT" };
            }
            const whileRes = execBlocks(block.children, depth, paramValue);
            if (whileRes.ok !== true) {
              return whileRes;
            }
          }
          break;
        }

        case "IF_ELSE": {
          if (!consumeOp(block.id)) {
            return { ok: false, reason: "STEP_LIMIT" };
          }
          const matched = evalCondition(level, state, block.condition, paramValue);
          pushFrame(block.id, undefined, [{ type: "if_branch", matched }]);
          const branch = matched ? block.children : (block.elseChildren ?? []);
          if (branch.length > 0) {
            const condRes = execBlocks(branch, depth, paramValue);
            if (condRes.ok !== true) {
              return condRes;
            }
          }
          break;
        }

        case "VAR_SET": {
          if (!consumeOp(block.id)) {
            return { ok: false, reason: "STEP_LIMIT" };
          }
          const val = evalNumberExpr(block.value, state, paramValue);
          state.vars[block.target] = val;
          pushFrame(block.id, undefined, [{ type: "var_update", slot: block.target, value: val }]);
          break;
        }

        case "VAR_CHANGE": {
          if (!consumeOp(block.id)) {
            return { ok: false, reason: "STEP_LIMIT" };
          }
          const delta = evalNumberExpr(block.delta, state, paramValue);
          const next =
            block.op === "sub"
              ? clampInt(state.vars[block.target] - delta)
              : clampInt(state.vars[block.target] + delta);
          state.vars[block.target] = next;
          pushFrame(block.id, undefined, [{ type: "var_update", slot: block.target, value: next }]);
          break;
        }

        case "VAR_DIV2": {
          if (!consumeOp(block.id)) {
            return { ok: false, reason: "STEP_LIMIT" };
          }
          const next = clampInt(Math.floor(state.vars[block.target] / 2));
          state.vars[block.target] = next;
          pushFrame(block.id, undefined, [{ type: "var_update", slot: block.target, value: next }]);
          break;
        }

        case "VAR_READ": {
          if (!consumeOp(block.id)) {
            return { ok: false, reason: "STEP_LIMIT" };
          }
          const tile = getTileAt(level, state.robot.x, state.robot.y, state.robot.floor);
          if (block.target === "E") {
            const key = tile ? getTileStateKey(tile) : "";
            let word = state.dynamicSensorWords[key] ?? tile?.sensorWord;
            if (word === undefined) {
              const { dx, dy } = getDirectionDelta(state.robot.dir);
              const facingTile = getTileAt(
                level,
                state.robot.x + dx,
                state.robot.y + dy,
                state.robot.floor,
              );
              if (facingTile?.probeMode) {
                const facingKey = getTileStateKey(facingTile);
                word = state.dynamicSensorWords[facingKey] ?? facingTile.sensorWord;
              }
            }
            const normalized = normalizeSpokenWord(word ?? "");
            state.vars.E = normalized;
            pushFrame(block.id, undefined, [{ type: "var_update", slot: "E", value: normalized }]);
          } else {
            const num = clampInt(tile?.tileValue ?? 0);
            state.vars[block.target] = num;
            pushFrame(block.id, undefined, [
              { type: "var_update", slot: block.target, value: num },
            ]);
          }
          break;
        }

        case "INPUT_ASK":
        case "INPUT_LISTEN": {
          if (!consumeOp(block.id)) {
            return { ok: false, reason: "STEP_LIMIT" };
          }
          inputCount += 1;
          if (inputCount > MAX_INPUTS) {
            pushFrame(block.id, undefined, [{ type: "fail", reason: "INPUT_LIMIT" }]);
            return { ok: false, reason: "INPUT_LIMIT" };
          }
          const tapeIndex = state.inputCursor;
          const rawVal = inputTape[tapeIndex];
          const spec: InputSpec =
            level.inputSpecs?.[tapeIndex] ??
            level.inputSpecs?.[0] ??
            (block.target === "E"
              ? {
                  kind: "choice",
                  options: [{ value: "open", label: "open" }],
                  allowFreeText: true,
                  prompt: { fr: "Mot ?", en: "Word?" },
                }
              : {
                  kind: "integer",
                  min: 1,
                  max: 9,
                  prompt: { fr: "Nombre ?", en: "Number?" },
                });

          if (rawVal === undefined) {
            if (options.isOracleMode) {
              pushFrame(block.id, undefined, [{ type: "fail", reason: "ORACLE_INPUT_EXHAUSTED" }]);
              return { ok: false, reason: "ORACLE_INPUT_EXHAUSTED" };
            }

            pushFrame(block.id, undefined, [
              { type: "input_wait", tapeIndex, target: block.target },
            ]);
            return {
              ok: "WAIT",
              prompt: {
                tapeIndex,
                blockId: block.id,
                mode: block.type === "INPUT_LISTEN" ? "listen" : "ask",
                target: block.target,
                spec,
              },
              promptFrameIndex: traceFrames.length - 1,
            };
          }

          state.inputCursor += 1;
          const specNormalized = normalizeInputForSpec(rawVal, spec);
          const effectiveVal = specNormalized ?? rawVal;

          if (block.target === "E") {
            const word = normalizeSpokenWord(effectiveVal);
            state.vars.E = word;
            pushFrame(block.id, undefined, [
              { type: "input", tapeIndex, target: "E", value: word },
            ]);
          } else {
            const num =
              typeof effectiveVal === "number"
                ? clampInt(effectiveVal)
                : clampInt(Number(effectiveVal) || 0);
            state.vars[block.target] = num;
            pushFrame(block.id, undefined, [
              { type: "input", tapeIndex, target: block.target, value: num },
            ]);
          }
          break;
        }

        case "OUTPUT_SAY": {
          if (!consumeOp(block.id)) {
            return { ok: false, reason: "STEP_LIMIT" };
          }
          steps += 1;
          if (steps > MAX_STEPS) {
            pushFrame(block.id, undefined, [{ type: "fail", reason: "STEP_LIMIT" }]);
            return { ok: false, reason: "STEP_LIMIT" };
          }
          const rawText = evalSayExpr(block.value, state, paramValue);
          const normalized = normalizeSpokenWord(rawText);
          const { x, y, floor, dir } = state.robot;
          const { dx, dy } = getDirectionDelta(dir);
          const standingTile = getTileAt(level, x, y, floor);
          const facingTile = getTileAt(level, x + dx, y + dy, floor);
          const gateTile =
            standingTile?.type === "whisper_gate" || standingTile?.probeMode
              ? standingTile
              : facingTile?.type === "whisper_gate" || facingTile?.probeMode
                ? facingTile
                : undefined;

          const events: SimEvent[] = [];
          const gateId = gateTile ? getTileStateKey(gateTile) : undefined;
          let matchedGateId: string | undefined;

          if (gateTile?.probeMode) {
            const tileKey = getTileStateKey(gateTile);
            const probeKind = gateTile.probeKind ?? "numeric_hi_lo";

            if (probeKind === "word_hint") {
              const targetSpec: WhisperTarget = gateTile.whisperTarget ?? {
                kind: "oracle_expected",
              };
              const expected = resolveWhisperTargetValue(
                level,
                targetSpec,
                inputTape,
                options.oracleCase,
              );
              if (expected !== undefined && normalized === expected) {
                state.dynamicSensorWords[tileKey] = "ok";
                matchedGateId = tileKey;
                state.interactiveState[tileKey] = true;
                events.push({ type: "whisper_unlock", gateId: tileKey });
              } else {
                // Keep hint concise & non-punitive during Echo Probe experimentation
                state.dynamicSensorWords[tileKey] = gateTile.sensorWord ?? "non";
              }
            } else if (probeKind === "threshold_test") {
              const thresholdVal =
                gateTile.threshold?.minVar ??
                (() => {
                  const targetRaw = resolveWhisperTargetValue(
                    level,
                    gateTile.whisperTarget ?? { kind: "oracle_expected" },
                    inputTape,
                    options.oracleCase,
                  );
                  return targetRaw !== undefined && /^-?\d+$/.test(targetRaw)
                    ? Number.parseInt(targetRaw, 10)
                    : Number.NaN;
                })();
              const guessNum = /^-?\d+$/.test(normalized)
                ? Number.parseInt(normalized, 10)
                : Number.NaN;
              if (!Number.isNaN(thresholdVal) && !Number.isNaN(guessNum)) {
                if (guessNum < thresholdVal) {
                  state.dynamicSensorWords[tileKey] = "plus";
                } else {
                  state.dynamicSensorWords[tileKey] = "ok";
                  matchedGateId = tileKey;
                  state.interactiveState[tileKey] = true;
                  events.push({ type: "whisper_unlock", gateId: tileKey });
                }
              }
            } else {
              // Default "numeric_hi_lo" (preserves exact M2 Binary Vault behavior)
              const targetSpec: WhisperTarget = gateTile.whisperTarget ?? {
                kind: "oracle_expected",
              };
              const targetRaw = resolveWhisperTargetValue(
                level,
                targetSpec,
                inputTape,
                options.oracleCase,
              );
              const targetNum =
                targetRaw !== undefined && /^-?\d+$/.test(targetRaw)
                  ? Number.parseInt(targetRaw, 10)
                  : Number.NaN;
              const guessNum = /^-?\d+$/.test(normalized)
                ? Number.parseInt(normalized, 10)
                : Number.NaN;
              if (!Number.isNaN(targetNum) && !Number.isNaN(guessNum)) {
                if (guessNum < targetNum) {
                  state.dynamicSensorWords[tileKey] = "plus";
                } else if (guessNum > targetNum) {
                  state.dynamicSensorWords[tileKey] = "moins";
                } else {
                  state.dynamicSensorWords[tileKey] = "ok";
                  matchedGateId = tileKey;
                  state.interactiveState[tileKey] = true;
                  events.push({ type: "whisper_unlock", gateId: tileKey });
                }
              }
            }
          } else if (gateTile && gateTile.type === "whisper_gate") {
            const gateKey = getTileStateKey(gateTile);
            const targetSpec: WhisperTarget | undefined =
              gateTile.whisperTarget ??
              (level.winCondition.mode === "whisper_speech"
                ? level.winCondition.target
                : level.winCondition.mode === "hybrid" &&
                    level.winCondition.primary.mode === "whisper_speech"
                  ? level.winCondition.primary.target
                  : undefined);
            const expected = targetSpec
              ? resolveWhisperTargetValue(level, targetSpec, inputTape, options.oracleCase)
              : undefined;

            if (expected !== undefined && normalized === expected) {
              matchedGateId = gateKey;
              state.interactiveState[gateKey] = true;
              events.push({ type: "whisper_unlock", gateId: gateKey });
            } else if (gateTile.strictGate) {
              state.spokenLog.push({
                step: steps,
                value: rawText,
                normalized,
                atPos: { x, y, floor },
                facingPos: { x: x + dx, y: y + dy, floor },
                gateId: gateKey,
              });
              events.unshift({ type: "say", value: rawText });
              events.push({ type: "fail", reason: "WRONG_SPEECH" });
              pushFrame(block.id, undefined, events, rawText);
              return { ok: false, reason: "WRONG_SPEECH" };
            }
          }

          state.spokenLog.push({
            step: steps,
            value: rawText,
            normalized,
            atPos: { x, y, floor },
            facingPos: { x: x + dx, y: y + dy, floor },
            ...(gateId ? { gateId } : {}),
            ...(matchedGateId ? { matchedGateId } : {}),
          });
          events.unshift({
            type: "say",
            value: rawText,
            ...(matchedGateId ? { matchedGateId } : {}),
          });
          pushFrame(block.id, undefined, events, rawText);
          break;
        }

        case "PROC_CALL": {
          if (!consumeOp(block.id, "P1")) {
            return { ok: false, reason: "STEP_LIMIT" };
          }
          if (depth >= MAX_DEPTH) {
            pushFrame(block.id, "P1", [{ type: "fail", reason: "RECURSION_LIMIT" }]);
            return { ok: false, reason: "RECURSION_LIMIT" };
          }
          const nextArg = block.arg ? evalNumberExpr(block.arg, state, paramValue) : 0;
          pushFrame(block.id, "P1", [{ type: "call", proc: "P1", arg: nextArg, depth: depth + 1 }]);
          const procRes = execBlocks(proc1, depth + 1, nextArg);
          if (procRes.ok !== true) {
            return procRes;
          }
          break;
        }

        case "COMMAND": {
          ops += 1;
          steps += 1;
          if (ops > MAX_OPS || steps > MAX_STEPS) {
            pushFrame(block.id, block.command, [{ type: "fail", reason: "STEP_LIMIT" }]);
            return { ok: false, reason: "STEP_LIMIT" };
          }
          const cmdRes = applyCommand(level, state, block.command);
          state = cmdRes.state;
          pushFrame(block.id, block.command, cmdRes.events);
          if (!cmdRes.ok) {
            return { ok: false, reason: cmdRes.reason };
          }
          break;
        }
      }
    }

    return { ok: true };
  };

  const execResult = execBlocks(main, 0, 0);
  if (execResult.ok === "WAIT") {
    return {
      status: "WAITING_FOR_INPUT",
      prompt: execResult.prompt,
      promptFrameIndex: execResult.promptFrameIndex,
      steps,
      finalState: cloneSimulationState(state),
      traceFrames,
    };
  }

  if (!execResult.ok) {
    return {
      status: "FAIL",
      failReason: execResult.reason,
      steps,
      finalState: cloneSimulationState(state),
      traceFrames,
    };
  }

  const winOutcome = evaluateWinCondition(level, state, inputTape, options.oracleCase);
  if (winOutcome.ok) {
    const lastFrame = traceFrames[traceFrames.length - 1];
    if (lastFrame) {
      lastFrame.events.push({ type: "win" });
    }
    return {
      status: "WIN",
      steps,
      finalState: cloneSimulationState(state),
      traceFrames,
      winMetrics: winOutcome.winMetrics,
    };
  }

  const lastFrame = traceFrames[traceFrames.length - 1];
  if (lastFrame) {
    lastFrame.events.push({ type: "fail", reason: winOutcome.reason });
  }
  return {
    status: "FAIL",
    failReason: winOutcome.reason,
    steps,
    finalState: cloneSimulationState(state),
    traceFrames,
  };
}

const BIG_O_RANK: Record<BigOSeal, number> = {
  "O(1)": 4,
  "O(log n)": 3,
  "O(n)": 2,
  "O(n^2)": 1,
};

/**
 * Runs all Oracle verification cases for a level and evaluates Oracle-scaled Big-O badges.
 */
export function runOracleSuite(
  level: Level,
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
): OracleSuiteResult {
  const cases: OracleCaseResult[] = [];
  const oracleCases = level.oracleCases ?? [];

  for (const oracleCase of oracleCases) {
    const rawTape = oracleCase.inputTape ?? [];
    const normalizedTape = rawTape.map((val, idx) => {
      const spec = level.inputSpecs?.[idx] ?? level.inputSpecs?.[0];
      if (!spec) {
        return val;
      }
      return normalizeInputForSpec(val, spec) ?? val;
    });

    const result = runProgram(level, main, proc1, normalizedTape, {
      isOracleMode: true,
      oracleCase,
    });
    const entry: OracleCaseResult = {
      caseId: oracleCase.id,
      label: oracleCase.label,
      ...(oracleCase.n !== undefined ? { n: oracleCase.n } : {}),
      result,
    };
    cases.push(entry);

    if (result.status !== "WIN") {
      return {
        passed: false,
        failedCase: entry,
        cases,
      };
    }
  }

  let earnedBigO: BigOSeal | undefined;
  if (cases.length > 0) {
    const caseMap = new Map(cases.map((c) => [c.caseId, c]));
    for (const rule of level.sealRules) {
      if (!rule.bigOBadge || !rule.maxStepsByOracleCase) {
        continue;
      }
      const entries = Object.entries(rule.maxStepsByOracleCase);
      if (entries.length === 0) {
        continue;
      }
      const satisfiesAll = entries.every(([caseId, limit]) => {
        const match = caseMap.get(caseId);
        return match !== undefined && match.result.steps <= limit;
      });
      if (satisfiesAll && (!earnedBigO || BIG_O_RANK[rule.bigOBadge] > BIG_O_RANK[earnedBigO])) {
        earnedBigO = rule.bigOBadge;
      }
    }
  }

  return {
    passed: true,
    cases,
    ...(earnedBigO ? { earnedBigO } : {}),
  };
}
